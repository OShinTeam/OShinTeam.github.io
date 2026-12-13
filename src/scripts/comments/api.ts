/** GitHub / giscus 反代的网络请求与数据转换。 */

import {
  GRAPHQL_URL,
  HttpError,
  TOKEN_KEY,
  VIEWER_KEY,
  isAbort,
  toReactionMap,
  writeStorage,
  type CommentData,
  type CommentsState,
  type DiscussionData,
  type Viewer,
  type ViewerReactionState,
} from './common';

const CREATE_DISCUSSION = `mutation ($input: CreateDiscussionInput!) {
  createDiscussion(input: $input) {
    discussion { id url number }
  }
}`;

const ADD_COMMENT = `mutation ($discussionId: ID!, $body: String!, $replyToId: ID) {
  addDiscussionComment(input: { discussionId: $discussionId, body: $body, replyToId: $replyToId }) {
    comment {
      id
      url
      bodyHTML
      createdAt
      deletedAt
      isMinimized
      authorAssociation
      viewerDidAuthor
      author { login avatarUrl url }
      reactionGroups { content users { totalCount } }
      replyTo { id }
    }
  }
}`;

const TOGGLE_REACTION = (mode: 'add' | 'remove') => `mutation ($content: ReactionContent!, $subjectId: ID!) {
  toggleReaction: ${mode}Reaction(input: { content: $content, subjectId: $subjectId }) {
    reactionGroups { content viewerHasReacted users { totalCount } }
  }
}`;

const DISCUSSION_REACTIONS = `query ($id: ID!, $ids: [ID!]!) {
  node(id: $id) {
    ... on Discussion {
      reactions { totalCount }
      reactionGroups { content viewerHasReacted users { totalCount } }
    }
  }
  nodes(ids: $ids) {
    ... on DiscussionComment {
      id
      reactionGroups { content viewerHasReacted users { totalCount } }
    }
  }
}`;

interface GqlResult {
  status: number;
  ok: boolean;
  payload: any;
  data: any;
}

function graphqlHeaders(state: CommentsState) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  return headers;
}

function clearToken(state: CommentsState) {
  state.token = '';
  writeStorage(TOKEN_KEY, '');
  writeStorage(VIEWER_KEY, '');
}

async function gqlRequest(
  state: CommentsState,
  query: string,
  variables?: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<GqlResult> {
  const response = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: graphqlHeaders(state),
    body: JSON.stringify({ query, variables }),
    signal,
  });
  const payload = await response.json().catch(() => null);
  return { status: response.status, ok: response.ok, payload, data: payload && payload.data };
}

export async function graphql(
  state: CommentsState,
  query: string,
  variables?: Record<string, unknown>,
) {
  const { status, ok, payload, data } = await gqlRequest(state, query, variables);
  if (!ok) {
    if (status === 401) clearToken(state);
    throw new Error((payload && payload.message) || `请求失败（${status}）`);
  }
  if (payload && Array.isArray(payload.errors) && payload.errors.length) {
    throw new Error(
      payload.errors
        .map((item: any) => item.message)
        .filter(Boolean)
        .join('；'),
    );
  }
  return data || {};
}

export function createDiscussion(state: CommentsState) {
  return graphql(state, CREATE_DISCUSSION, {
    input: {
      repositoryId: state.cfg.repoId,
      categoryId: state.cfg.categoryId,
      title: state.term,
      body: `# ${state.term}\n\n来自 ${location.origin}${location.pathname} 的讨论。`,
    },
  });
}

export function addComment(state: CommentsState, discussionId: string, body: string, replyToId: string | null) {
  return graphql(state, ADD_COMMENT, { discussionId, body, replyToId });
}

export function toggleReactionRequest(
  state: CommentsState,
  content: string,
  subjectId: string,
  removing: boolean,
) {
  return graphql(state, TOGGLE_REACTION(removing ? 'remove' : 'add'), { content, subjectId });
}

// giscus 的分页方式：first/last 配合 after 游标取更多
export async function fetchDiscussionPage(
  state: CommentsState,
  { first, last, after }: { first?: number; last?: number; after?: string | null },
  signal?: AbortSignal,
): Promise<DiscussionData | null> {
  const params = new URLSearchParams({
    repo: state.cfg.repo,
    term: state.term,
    category: state.cfg.category,
    number: '0',
    strict: 'false',
  });
  if (first) params.set('first', String(first));
  if (last) params.set('last', String(last));
  if (after) params.set('after', after);

  // 带上 token 让 giscus 用本人身份读取，viewerHasReacted 才是真实状态
  const headers: Record<string, string> = {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(`${state.cfg.proxy}/api/discussions?${params.toString()}`, {
    headers,
    signal,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new HttpError(response.status);
  const payload = await response.json();
  return payload && payload.discussion ? payload.discussion : null;
}

export async function fetchViewer(
  state: CommentsState,
  signal?: AbortSignal,
): Promise<Viewer | null | undefined> {
  try {
    const { status, ok, data } = await gqlRequest(
      state,
      'query { viewer { login avatarUrl url } }',
      undefined,
      signal,
    );
    // token 失效时返回 null；网络异常返回 undefined，避免误删本地登录态
    if (status === 401 || status === 403) return null;
    if (!ok) return undefined;
    return data && data.viewer ? data.viewer : null;
  } catch (error) {
    if (isAbort(error)) throw error;
    return undefined;
  }
}

export async function fetchViewerReactions(
  state: CommentsState,
  discussionId: string,
  commentIds: string[],
  signal?: AbortSignal,
): Promise<ViewerReactionState | null> {
  try {
    const { ok, data } = await gqlRequest(
      state,
      DISCUSSION_REACTIONS,
      { id: discussionId, ids: commentIds || [] },
      signal,
    );
    if (!ok) return null;
    const node = data && data.node;
    if (!node || !Array.isArray(node.reactionGroups)) return null;

    const commentStates: Record<string, { reactions: ReturnType<typeof toReactionMap> }> = {};
    (data.nodes || []).forEach((comment: any) => {
      if (!comment || !comment.id) return;
      commentStates[comment.id] = { reactions: toReactionMap(comment.reactionGroups) };
    });

    return {
      reactions: toReactionMap(node.reactionGroups),
      reactionCount: node.reactions ? node.reactions.totalCount : 0,
      commentStates,
    };
  } catch (error) {
    if (isAbort(error)) throw error;
    return null;
  }
}

export async function consumeSession(state: CommentsState, signal: AbortSignal) {
  const url = new URL(location.href);
  const session = url.searchParams.get('giscus');
  if (!session) return;

  // 先把 session 从地址栏摘掉，避免刷新时重复兑换
  url.searchParams.delete('giscus');
  history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);

  // 用表单编码发送：属于 CORS 简单请求，不需要预检，反代无需处理 OPTIONS
  const response = await fetch(`${state.cfg.proxy}/api/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ session }).toString(),
    signal,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || !payload.token) {
    throw new Error((payload && payload.error) || '登录失败');
  }
  state.token = payload.token;
  writeStorage(TOKEN_KEY, payload.token);
}

export async function fetchMarkdown(state: CommentsState, text: string) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/vnd.github+json',
  };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch('https://api.github.com/markdown', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, mode: 'gfm', context: state.cfg.repo }),
  });
  if (!response.ok) throw new Error(`请求失败（${response.status}）`);
  return response.text();
}

export function friendlyError(error: unknown, prefix = '发布失败：') {
  const message = error instanceof Error ? error.message : String(error);
  if (/rate limit/i.test(message)) return '操作过于频繁，请稍后再试。';
  if (/permission|forbidden|not accessible/i.test(message)) return '没有权限执行该操作。';
  return `${prefix}${message}`;
}

export function adaptComment(raw: any): CommentData {
  return {
    id: raw.id,
    url: raw.url,
    bodyHTML: raw.bodyHTML,
    createdAt: raw.createdAt,
    deletedAt: raw.deletedAt,
    isMinimized: raw.isMinimized,
    authorAssociation: raw.authorAssociation,
    viewerDidAuthor: raw.viewerDidAuthor,
    author: raw.author,
    reactions: toReactionMap(raw.reactionGroups),
    replies: [],
  };
}
