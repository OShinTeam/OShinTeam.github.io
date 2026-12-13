/** 评论区的状态渲染：列表、空态、错误、登录态与分页按钮。 */

import { HttpError, type CommentData, type CommentsState, type ReactionMap } from './common';
import {
  commentNode,
  el,
  escapeSelector,
  pick,
  renderReactionPills,
  safeUrl,
  skeletonRow,
  syncPickerOptions,
} from './dom';
import { COMPOSER_TEMPLATE } from './styles';
import { findLoadedComment, orderedComments } from './store';

function toggle(node: Element | null, hidden: boolean) {
  if (node) node.classList.toggle('hidden', hidden);
}

export function setStatus(state: CommentsState, text: string) {
  const node = pick(state.root, '[data-comments-status]');
  if (node) node.textContent = text;
}

function setCount(state: CommentsState, count?: number | null) {
  const node = pick(state.root, '[data-comments-count]');
  if (node) node.textContent = typeof count === 'number' ? String(count) : '';
}

export function showLoginError(state: CommentsState, message?: string) {
  const node = pick(state.root, '[data-comments-auth-error]');
  if (!node) return;
  node.textContent = message || '';
  node.classList.toggle('hidden', !message);
}

export function hideError(state: CommentsState) {
  pick(state.root, '[data-comments-error]')?.classList.add('hidden');
}

export function showError(state: CommentsState, message?: string) {
  const { root } = state;
  root.dataset.state = 'error';
  const list = pick(root, '[data-comments-list]');
  if (list) {
    list.textContent = '';
    list.classList.add('hidden');
  }
  toggle(pick(root, '[data-comments-empty]'), true);
  const box = pick(root, '[data-comments-error]');
  const text = pick(root, '[data-comments-error-text]');
  if (text) text.textContent = message || '评论加载失败，请稍后重试。';
  if (box) box.classList.remove('hidden');
  toggle(pick(root, '[data-comments-github]'), true);
  // 只有确实拿到讨论地址时才显示 GitHub 入口，未获取到讨论 id 时只保留重试
  const errorGithub = pick<HTMLAnchorElement>(root, '[data-comments-github-error]');
  if (errorGithub) {
    const errorUrl = state.discussion ? safeUrl(state.discussion.url) : '';
    if (errorUrl) {
      errorGithub.href = errorUrl;
      errorGithub.classList.remove('hidden');
    } else {
      errorGithub.classList.add('hidden');
    }
  }
  setCount(state, null);
  setStatus(state, '评论加载失败');
}

// 404 已在 fetchDiscussionPage 中按「讨论未创建」处理，这里只区分其余状态码
export function discussionErrorMessage(error: unknown) {
  const status = error instanceof HttpError ? error.status : 0;
  if (status === 429) return '请求过于频繁，请稍后再试。';
  if (status === 401 || status === 403 || status >= 500) {
    return '评论服务暂时不可用，请稍后再试。';
  }
  return '评论加载失败，请检查网络后重试。';
}

function renderReactionState(state: CommentsState, subjectId: string, reactions: ReactionMap) {
  const selector = escapeSelector(subjectId);
  renderReactionPills(pick(state.root, `[data-reaction-list="${selector}"]`), reactions);
  syncPickerOptions(pick(state.root, `[data-reaction-picker="${selector}"]`), reactions);
}

export function renderCommentReactions(state: CommentsState, commentId: string) {
  const comment = findLoadedComment(state, commentId);
  if (comment) renderReactionState(state, commentId, comment.reactions || {});
}

export function renderDiscussionReactions(state: CommentsState) {
  renderReactionState(state, 'discussion', (state.discussion && state.discussion.reactions) || {});
}

export function renderComposer(state: CommentsState) {
  const { root } = state;
  const guest = pick(root, '[data-composer-guest]');
  const authed = pick(root, '[data-composer-authed]');
  if (!guest || !authed) return;

  toggle(guest, Boolean(state.viewer));
  toggle(authed, !state.viewer);
  if (!state.viewer) return;

  // 登录后的表单结构只在需要时注入，标记与回复表单共用同一套模板
  if (!pick(authed, '[data-comment-form]')) authed.innerHTML = COMPOSER_TEMPLATE;

  const avatar = pick<HTMLImageElement>(root, '[data-viewer-avatar]');
  if (avatar) {
    const avatarSrc = safeUrl(state.viewer.avatarUrl);
    if (avatarSrc) {
      avatar.src = avatarSrc;
      avatar.classList.remove('invisible');
    } else {
      avatar.removeAttribute('src');
      avatar.classList.add('invisible');
    }
  }

  const name = pick<HTMLAnchorElement>(root, '[data-viewer-login]');
  if (name) {
    name.textContent = state.viewer.login || 'GitHub 用户';
    const profileUrl = safeUrl(state.viewer.url);
    if (profileUrl) name.href = profileUrl;
    else name.removeAttribute('href');
  }
}

export function showSkeleton(state: CommentsState) {
  const list = pick(state.root, '[data-comments-list]');
  if (!list) return;
  list.classList.remove('hidden');
  list.textContent = '';
  for (let index = 0; index < 3; index += 1) list.appendChild(skeletonRow());
  toggle(pick(state.root, '[data-comments-empty]'), true);
  toggle(pick(state.root, '[data-comments-error]'), true);
}

export function updateMoreButton(state: CommentsState) {
  const more = pick(state.root, '[data-comments-more]');
  if (!more) return;
  const total = state.discussion ? state.discussion.totalCommentCount || 0 : 0;
  const hidden = Math.max(0, total - orderedComments(state).length);
  more.classList.toggle('hidden', hidden <= 0);
  const count = pick(more, '[data-comments-more-count]');
  if (count) count.textContent = String(hidden);
  const button = pick<HTMLButtonElement>(more, '[data-comments-more-button]');
  if (button) button.disabled = Boolean(state.loadingMore);
}

export function render(state: CommentsState) {
  const { root } = state;
  if (!root.isConnected) return;

  const discussion = state.discussion;
  const isLocked = Boolean(discussion && discussion.locked);
  root.dataset.state = discussion ? 'ready' : 'empty';

  setCount(state, discussion ? discussion.totalCommentCount || 0 : null);
  renderDiscussionReactions(state);

  const githubLink = pick<HTMLAnchorElement>(root, '[data-comments-github]');
  const discussionUrl = discussion ? safeUrl(discussion.url) : '';
  if (githubLink) {
    if (discussionUrl) githubLink.href = discussionUrl;
    toggle(githubLink, !discussionUrl);
  }

  toggle(pick(root, '[data-comments-composer]'), isLocked);
  toggle(pick(root, '[data-comments-locked]'), !isLocked);
  renderComposer(state);

  const list = pick(root, '[data-comments-list]');
  const empty = pick(root, '[data-comments-empty]');
  if (!list) return;
  list.textContent = '';

  const sortOldest = pick(root, '[data-sort-oldest]');
  const sortNewest = pick(root, '[data-sort-newest]');
  if (sortOldest) sortOldest.setAttribute('aria-pressed', state.order === 'oldest' ? 'true' : 'false');
  if (sortNewest) sortNewest.setAttribute('aria-pressed', state.order === 'newest' ? 'true' : 'false');

  const items = orderedComments(state);
  if (items.length === 0) {
    list.classList.add('hidden');
    updateMoreButton(state);
    // 评论区关闭时只显示关闭提示，不再引导发表评论
    if (isLocked) {
      toggle(empty, true);
      setStatus(state, '评论区已关闭');
      return;
    }
    if (empty) {
      empty.textContent = state.viewer
        ? '还没有评论，写下第一条评论吧。'
        : '还没有评论，登录后即可发表评论。';
      empty.classList.remove('hidden');
    }
    setStatus(state, '暂无评论');
    return;
  }

  toggle(empty, true);
  list.classList.remove('hidden');
  items.forEach((comment, index) => {
    list.appendChild(commentNode(state, comment, false, index));
  });
  updateMoreButton(state);
  setStatus(state, `共 ${discussion ? discussion.totalCommentCount || 0 : 0} 条评论`);
}

export function appendComment(state: CommentsState, comment: CommentData) {
  if (!state.discussion) return;
  if (!Array.isArray(state.discussion.comments)) state.discussion.comments = [];
  state.discussion.comments.push(comment);
  state.discussion.totalCommentCount = (state.discussion.totalCommentCount || 0) + 1;
  render(state);
}

export function appendReply(state: CommentsState, parentId: string, reply: CommentData) {
  const article = pick(state.root, `[data-comment-id="${escapeSelector(parentId)}"]`);
  if (!article) return;
  let replies = pick(article, '[data-replies]');
  if (!replies) {
    replies = el('div', 'mt-5 space-y-5 border-l border-neutral-200 pl-4 sm:pl-5');
    replies.setAttribute('data-replies', '');
    const slot = pick(article, '[data-reply-slot]');
    if (slot) slot.after(replies);
    else article.appendChild(replies);
  }
  replies.appendChild(commentNode(state, reply, true));

  const parent = findLoadedComment(state, parentId);
  if (parent) {
    if (!Array.isArray(parent.replies)) parent.replies = [];
    parent.replies.push(reply);
    parent.replyCount = (parent.replyCount || 0) + 1;
  }
}
