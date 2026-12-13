/** 评论区的写操作：发表、reaction、预览、回复与登录态。 */

import {
  REACTED_KEY,
  TOKEN_KEY,
  VIEWER_KEY,
  writeStorage,
  type CommentsState,
  type ReactionMap,
} from './common';
import {
  adaptComment,
  addComment,
  createDiscussion,
  fetchMarkdown,
  friendlyError,
  toggleReactionRequest,
} from './api';
import { el, escapeSelector, pick } from './dom';
import { REPLY_TEMPLATE } from './styles';
import { eachComment, findLoadedComment, writeReactedCache } from './store';
import {
  appendComment,
  appendReply,
  render,
  renderCommentReactions,
  renderComposer,
  renderDiscussionReactions,
  showLoginError,
} from './view';

export async function ensureDiscussion(state: CommentsState): Promise<string> {
  if (state.discussion && state.discussion.id) return state.discussion.id;
  if (state.pendingDiscussion) return state.pendingDiscussion;

  const request = (async () => {
    const data = await createDiscussion(state);
    const discussion = data && data.createDiscussion && data.createDiscussion.discussion;
    if (!discussion || !discussion.id) throw new Error('无法创建讨论');
    state.discussion = {
      id: discussion.id,
      url: discussion.url,
      locked: false,
      comments: [],
      totalCommentCount: 0,
    };

    // 讨论刚创建时把 GitHub 入口补上，不必等下次加载
    const link = pick<HTMLAnchorElement>(state.root, '[data-comments-github]');
    if (link && discussion.url) {
      link.href = discussion.url;
      link.classList.remove('hidden');
    }

    return discussion.id as string;
  })();

  state.pendingDiscussion = request;
  try {
    return await request;
  } finally {
    state.pendingDiscussion = null;
  }
}

export async function submit(
  state: CommentsState,
  form: HTMLFormElement,
  replyToId?: string | null,
) {
  const input = pick<HTMLTextAreaElement>(form, 'textarea');
  const button = pick<HTMLButtonElement>(form, 'button[type="submit"]');
  const errorNode = pick(form, '[data-comment-error], [data-reply-error]');
  if (!input || !button) return;

  const body = input.value.trim();
  if (!body) {
    input.focus();
    return;
  }
  if (!state.token) {
    login();
    return;
  }
  if (button.disabled) return;

  const label = button.textContent;
  button.disabled = true;
  button.textContent = '发布中…';
  if (errorNode) errorNode.textContent = '';

  try {
    const discussionId = await ensureDiscussion(state);
    const data = await addComment(state, discussionId, body, replyToId || null);
    const created = data && data.addDiscussionComment && data.addDiscussionComment.comment;
    input.value = '';
    if (replyToId) form.remove();

    if (created) {
      const adapted = adaptComment(created);
      if (replyToId) appendReply(state, replyToId, adapted);
      else appendComment(state, adapted);
    }
  } catch (error) {
    if (errorNode) errorNode.textContent = friendlyError(error);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

export async function toggleReaction(
  state: CommentsState,
  content: string,
  subjectId = 'discussion',
) {
  if (!content || state.reacting) return;
  if (!state.token) {
    login();
    return;
  }

  const errorNode = pick(state.root, '[data-reactions-error]');
  if (errorNode) {
    errorNode.textContent = '';
    errorNode.classList.add('hidden');
  }

  state.reacting = true;
  try {
    let targetId = subjectId;
    let reactionMap: ReactionMap;
    let refresh: () => void;
    let previousCount = 0;
    let updateDiscussionCount = false;

    if (!subjectId || subjectId === 'discussion') {
      try {
        targetId = await ensureDiscussion(state);
      } catch (error) {
        if (errorNode) {
          errorNode.textContent = friendlyError(error, '操作失败：');
          errorNode.classList.remove('hidden');
        }
        return;
      }
      const discussion = state.discussion;
      if (!discussion) return;
      if (!discussion.reactions) discussion.reactions = {};
      reactionMap = discussion.reactions;
      previousCount = discussion.reactionCount || 0;
      updateDiscussionCount = true;
      refresh = () => renderDiscussionReactions(state);
    } else {
      const comment = findLoadedComment(state, subjectId);
      if (!comment) return;
      if (!comment.reactions) comment.reactions = {};
      reactionMap = comment.reactions;
      refresh = () => renderCommentReactions(state, subjectId);
    }

    const previous = reactionMap[content] || { count: 0, viewerHasReacted: false };
    const removing = previous.viewerHasReacted;

    reactionMap[content] = {
      count: Math.max(0, previous.count + (removing ? -1 : 1)),
      viewerHasReacted: !removing,
    };
    if (updateDiscussionCount && state.discussion) {
      state.discussion.reactionCount = Math.max(0, previousCount + (removing ? -1 : 1));
    }
    refresh();

    try {
      const data = await toggleReactionRequest(state, content, targetId, removing);
      // 以服务端返回的状态为准，避免本地状态过期导致计数或选中态错误
      const groups = data && data.toggleReaction && data.toggleReaction.reactionGroups;
      if (Array.isArray(groups) && groups.length) {
        groups.forEach((group) => {
          reactionMap[group.content] = {
            count: group.users ? group.users.totalCount : 0,
            viewerHasReacted: Boolean(group.viewerHasReacted),
          };
        });
        refresh();
      }
      writeReactedCache(state);
    } catch (error) {
      reactionMap[content] = previous;
      if (updateDiscussionCount && state.discussion) {
        state.discussion.reactionCount = previousCount;
      }
      refresh();
      if (errorNode) {
        errorNode.textContent = friendlyError(error, '操作失败：');
        errorNode.classList.remove('hidden');
      }
    }
  } finally {
    state.reacting = false;
  }
}

const previewCache = new WeakMap<HTMLFormElement, { request?: string; text?: string; html?: string }>();

function setPreviewTab(form: HTMLFormElement, previewing: boolean) {
  form.querySelectorAll('[data-write-tab]').forEach((tab) => {
    tab.setAttribute('aria-pressed', previewing ? 'false' : 'true');
  });
  form.querySelectorAll('[data-preview-tab]').forEach((tab) => {
    tab.setAttribute('aria-pressed', previewing ? 'true' : 'false');
  });
}

export async function showPreview(state: CommentsState, form: HTMLFormElement, previewing: boolean) {
  const textarea = pick<HTMLTextAreaElement>(form, 'textarea');
  const preview = pick(form, '[data-preview]');
  if (!textarea || !preview) return;

  setPreviewTab(form, previewing);

  if (!previewing) {
    preview.classList.add('hidden');
    textarea.classList.remove('hidden');
    textarea.focus();
    return;
  }

  textarea.classList.add('hidden');
  preview.classList.remove('hidden');

  const text = textarea.value.trim();
  if (!text) {
    preview.innerHTML = '<p class="text-sm text-neutral-400">没有可预览的内容</p>';
    return;
  }
  const cached = previewCache.get(form);
  if (cached && cached.text === text && cached.html) {
    preview.innerHTML = cached.html;
    return;
  }

  preview.innerHTML = '<p class="text-sm text-neutral-400">预览加载中…</p>';
  previewCache.set(form, { request: text });
  try {
    const html = await fetchMarkdown(state, text);
    if (previewCache.get(form)?.request !== text) return;
    previewCache.set(form, { request: text, text, html: html || '' });
    if (!preview.classList.contains('hidden')) preview.innerHTML = html || '';
  } catch {
    if (previewCache.get(form)?.request !== text) return;
    preview.innerHTML = '<p class="text-sm text-neutral-400">预览生成失败，请稍后重试。</p>';
  }
}

export function openReply(state: CommentsState, commentId: string) {
  if (!commentId) return;
  const article = pick(state.root, `[data-comment-id="${escapeSelector(commentId)}"]`);
  if (!article) return;
  const slot = pick(article, '[data-reply-slot]');
  if (!slot) return;

  if (slot.firstElementChild) {
    const existing = pick<HTMLTextAreaElement>(slot.firstElementChild, 'textarea');
    if (existing) existing.focus();
    return;
  }

  const form = el('form', 'mt-3 overflow-hidden rounded-xl border border-neutral-200 bg-white');
  form.setAttribute('data-reply-form', '');
  form.setAttribute('data-reply-to', commentId);
  form.innerHTML = REPLY_TEMPLATE;
  slot.appendChild(form);
  pick<HTMLTextAreaElement>(form, 'textarea')?.focus();
}

export function login() {
  const page = `${location.origin}${location.pathname}`;
  // 登录只是一次顶层跳转，不受 CORS 限制，直接走官方 giscus；回跳后的 token 兑换仍用反代
  // （官方 /api/oauth/token 仅允许 giscus.app 跨域，浏览器直连会被拦截）
  location.href = `https://giscus.app/api/oauth/authorize?redirect_uri=${encodeURIComponent(page)}`;
}

export function logout(state: CommentsState) {
  state.token = '';
  writeStorage(TOKEN_KEY, '');
  writeStorage(VIEWER_KEY, '');
  writeStorage(REACTED_KEY, '');
  state.viewer = null;
  showLoginError(state, '');
  // 退出后清掉「我已反应」的高亮，计数保留
  if (state.discussion && state.discussion.reactions) {
    Object.keys(state.discussion.reactions).forEach((key) => {
      state.discussion.reactions![key].viewerHasReacted = false;
    });
  }
  eachComment(state, (comment) => {
    if (!comment.reactions) return;
    Object.keys(comment.reactions).forEach((key) => {
      comment.reactions![key].viewerHasReacted = false;
    });
  });
  // 加载失败时保留错误提示，只刷新登录态
  if (state.root.dataset.state === 'error') renderComposer(state);
  else render(state);
}
