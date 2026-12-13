/** 评论区共享的类型、常量与小工具。 */

export const GRAPHQL_URL = 'https://api.github.com/graphql';

export const TOKEN_KEY = 'oshin.comments.token';
export const VIEWER_KEY = 'oshin.comments.viewer';
export const REACTED_KEY = 'oshin.comments.reacted';

/** GitHub Discussions 支持的八种 reaction，顺序即选择器与统计条的展示顺序 */
export const REACTIONS = [
  { content: 'THUMBS_UP', emoji: '👍', label: '赞' },
  { content: 'THUMBS_DOWN', emoji: '👎', label: '踩' },
  { content: 'LAUGH', emoji: '😄', label: '笑哭' },
  { content: 'HOORAY', emoji: '🎉', label: '庆祝' },
  { content: 'CONFUSED', emoji: '😕', label: '困惑' },
  { content: 'HEART', emoji: '❤️', label: '爱心' },
  { content: 'ROCKET', emoji: '🚀', label: '火箭' },
  { content: 'EYES', emoji: '👀', label: '关注' },
] as const;

export const ASSOCIATIONS: Record<string, string> = {
  OWNER: '所有者',
  MEMBER: '成员',
  COLLABORATOR: '协作者',
  CONTRIBUTOR: '贡献者',
  FIRST_TIME_CONTRIBUTOR: '新贡献者',
  MANNEQUIN: '机器人',
};

export interface ReactionState {
  count: number;
  viewerHasReacted: boolean;
}

export type ReactionMap = Record<string, ReactionState>;

export interface Author {
  login?: string;
  avatarUrl?: string;
  url?: string;
}

export interface CommentData {
  id?: string;
  url?: string;
  bodyHTML?: string;
  createdAt?: string;
  deletedAt?: string | null;
  isMinimized?: boolean;
  authorAssociation?: string;
  viewerDidAuthor?: boolean;
  author?: Author;
  reactions?: ReactionMap;
  replies?: CommentData[];
  replyCount?: number;
}

export interface DiscussionData {
  id?: string;
  url?: string;
  locked?: boolean;
  reactionCount?: number;
  totalCommentCount?: number;
  comments?: CommentData[];
  reactions?: ReactionMap;
}

export interface PageInfo {
  hasNextPage?: boolean;
  endCursor?: string | null;
}

export interface Viewer {
  login?: string;
  avatarUrl?: string;
  url?: string;
}

export interface ViewerReactionState {
  reactions: ReactionMap;
  reactionCount: number;
  commentStates: Record<string, { reactions: ReactionMap }>;
}

export interface CommentsConfig {
  repo: string;
  repoId: string;
  category: string;
  categoryId: string;
  proxy: string;
  pageSize: number;
}

export interface CommentsState {
  root: HTMLElement;
  cfg: CommentsConfig;
  term: string;
  token: string;
  viewer: Viewer | null;
  discussion: DiscussionData | null;
  pendingDiscussion: Promise<string> | null;
  frontComments: CommentData[][];
  frontPageInfo: PageInfo | null;
  order: 'oldest' | 'newest';
  loadingMore: boolean;
  reacting: boolean;
}

export class HttpError extends Error {
  status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

export function toReactionMap(groups: any[] | null | undefined): ReactionMap {
  const reactions: ReactionMap = {};
  (groups || []).forEach((group) => {
    reactions[group.content] = {
      count: group.users ? group.users.totalCount : 0,
      viewerHasReacted: Boolean(group.viewerHasReacted),
    };
  });
  return reactions;
}

export function isAbort(error: unknown) {
  return error instanceof Error && error.name === 'AbortError';
}

export function readStorage(key: string) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

export function writeStorage(key: string, value: string) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // 隐私模式下写入失败时忽略
  }
}
