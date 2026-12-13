/** 评论区入口：状态初始化、加载流程、事件与生命周期。 */

import {
  TOKEN_KEY,
  VIEWER_KEY,
  isAbort,
  readStorage,
  writeStorage,
  type CommentsConfig,
  type CommentsState,
} from './common';
import {
  consumeSession,
  fetchDiscussionPage,
  fetchViewer,
  fetchViewerReactions,
} from './api';
import {
  applyCommentStates,
  applyReactedCache,
  loadedCommentIds,
  parseViewer,
  writeReactedCache,
} from './store';
import { closeReactionPickers, escapeSelector, pick, reactionAreaHTML } from './dom';
import {
  discussionErrorMessage,
  hideError,
  render,
  renderComposer,
  setStatus,
  showError,
  showLoginError,
  showSkeleton,
  updateMoreButton,
} from './view';
import { login, logout, openReply, showPreview, submit, toggleReaction } from './actions';

let activeController: AbortController | null = null;

async function load(state: CommentsState) {
  const { root } = state;
  root.dataset.state = 'loading';
  hideError(state);
  showLoginError(state, '');
  showSkeleton(state);
  setStatus(state, '评论加载中');

  const controller = new AbortController();
  if (activeController) activeController.abort();
  activeController = controller;

  try {
    await consumeSession(state, controller.signal);
  } catch (error) {
    if (isAbort(error)) return;
    showLoginError(state, '登录未完成，请重新登录。');
  }

  if (state.token) {
    const viewer = await fetchViewer(state, controller.signal);
    if (viewer === null) {
      state.token = '';
      state.viewer = null;
      writeStorage(TOKEN_KEY, '');
      writeStorage(VIEWER_KEY, '');
    } else if (viewer) {
      state.viewer = viewer;
      writeStorage(VIEWER_KEY, JSON.stringify(viewer));
    }
  } else {
    state.viewer = null;
  }

  // 先把登录态画出来，避免等评论请求时一直显示登录按钮
  renderComposer(state);

  try {
    const [back, front] = await Promise.all([
      fetchDiscussionPage(state, { last: state.cfg.pageSize }, controller.signal),
      fetchDiscussionPage(state, { first: state.cfg.pageSize }, controller.signal),
    ]);
    state.discussion = back;
    state.frontComments =
      front && Array.isArray(front.comments) && front.comments.length ? [front.comments] : [];
    state.frontPageInfo = front ? front.pageInfo || null : null;
  } catch (error) {
    if (isAbort(error)) return;
    showError(state, discussionErrorMessage(error));
    return;
  }

  // 登录后补拉一次 viewer 状态：我是否已对文章 / 评论点过 reaction
  // 匿名读取接口只能拿到数量，拿不到「我是否已反应」
  if (state.discussion && state.token) {
    // 先用本地缓存兜底，接口返回后再覆盖
    applyReactedCache(state);
    try {
      const viewerState = await fetchViewerReactions(
        state,
        state.discussion.id || '',
        loadedCommentIds(state),
        controller.signal,
      );
      if (viewerState) {
        state.discussion.reactions = viewerState.reactions;
        state.discussion.reactionCount = viewerState.reactionCount;
        applyCommentStates(state, viewerState.commentStates);
        writeReactedCache(state);
      }
    } catch (error) {
      if (isAbort(error)) return;
    }
  }

  render(state);
}

// giscus 的做法：加载更早的评论时继续请求 first 页，用 after 游标往后翻
async function loadMore(state: CommentsState) {
  if (state.loadingMore || !state.discussion) return;
  const pageInfo = state.frontPageInfo;
  if (!pageInfo || !pageInfo.hasNextPage) return;

  state.loadingMore = true;
  updateMoreButton(state);
  try {
    const page = await fetchDiscussionPage(state, {
      first: state.cfg.pageSize,
      after: pageInfo.endCursor,
    });
    if (!page) return;
    state.frontComments.push(page.comments || []);
    state.frontPageInfo = page.pageInfo || null;

    if (state.token) {
      applyReactedCache(state);
      try {
        const viewerState = await fetchViewerReactions(
          state,
          state.discussion.id || '',
          loadedCommentIds(state),
        );
        if (viewerState) applyCommentStates(state, viewerState.commentStates);
      } catch {
        // 状态同步失败时保留本地缓存
      }
    }
    render(state);
  } catch {
    // 加载失败时保持现有列表，按钮恢复可点
  } finally {
    state.loadingMore = false;
    updateMoreButton(state);
  }
}

function setOrder(state: CommentsState, order: 'oldest' | 'newest') {
  if (state.order === order) return;
  state.order = order;
  render(state);
}

// 简单动作统一按选择器分发，reaction / 预览 / 回复等需要上下文的分支单独处理
const quickActions: Array<[string, (state: CommentsState) => void]> = [
  ['[data-comments-login]', () => login()],
  ['[data-comments-logout]', (state) => logout(state)],
  ['[data-comments-retry]', (state) => load(state)],
  ['[data-sort-oldest]', (state) => setOrder(state, 'oldest')],
  ['[data-sort-newest]', (state) => setOrder(state, 'newest')],
  ['[data-comments-more-button]', (state) => loadMore(state)],
];

function onClick(event: MouseEvent, state: CommentsState) {
  const target = event.target;
  if (!(target instanceof Element)) return;

  for (const [selector, handler] of quickActions) {
    if (target.closest(selector)) {
      event.preventDefault();
      handler(state);
      return;
    }
  }

  const reactionTrigger = target.closest('[data-reaction-trigger]');
  if (reactionTrigger) {
    event.preventDefault();
    const subjectId = reactionTrigger.getAttribute('data-reaction-trigger') || '';
    const picker = pick(state.root, `[data-reaction-picker="${escapeSelector(subjectId)}"]`);
    if (picker) {
      const opening = picker.classList.contains('hidden');
      closeReactionPickers(state, opening ? picker : null);
      picker.classList.toggle('hidden', !opening);
      reactionTrigger.setAttribute('aria-expanded', opening ? 'true' : 'false');
    }
    return;
  }

  const previewTab = target.closest('[data-preview-tab]');
  if (previewTab) {
    event.preventDefault();
    const form = previewTab.closest('form');
    if (form) showPreview(state, form, true);
    return;
  }
  const writeTab = target.closest('[data-write-tab]');
  if (writeTab) {
    event.preventDefault();
    const form = writeTab.closest('form');
    if (form) showPreview(state, form, false);
    return;
  }

  const reactButton = target.closest('[data-react]');
  if (reactButton) {
    event.preventDefault();
    toggleReaction(
      state,
      reactButton.getAttribute('data-react') || '',
      reactButton.getAttribute('data-react-subject') || 'discussion',
    );
    closeReactionPickers(state);
    return;
  }

  const replyButton = target.closest('button[data-reply-to]');
  if (replyButton) {
    event.preventDefault();
    openReply(state, replyButton.getAttribute('data-reply-to') || '');
    return;
  }
  if (target.closest('[data-reply-cancel]')) {
    event.preventDefault();
    const form = target.closest('form');
    if (form) form.remove();
  }
}

function onSubmit(event: SubmitEvent, state: CommentsState) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  if (form.matches('[data-comment-form]')) {
    event.preventDefault();
    submit(state, form, '');
  } else if (form.matches('[data-reply-form]')) {
    event.preventDefault();
    submit(state, form, form.getAttribute('data-reply-to') || '');
  }
}

function getTerm() {
  let path = location.pathname;
  try {
    path = decodeURI(path);
  } catch {
    // 路径本身无法解码时按原样使用
  }
  return path
    .replace(/\.html$/, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
}

function start(root: HTMLElement) {
  const cfg: CommentsConfig = {
    repo: root.dataset.repo || '',
    repoId: root.dataset.repoId || '',
    category: root.dataset.category || '',
    categoryId: root.dataset.categoryId || '',
    proxy: (root.dataset.proxy || '').replace(/\/+$/, ''),
    pageSize: Number(root.dataset.pageSize) || 30,
  };
  if (!cfg.repo || !cfg.proxy) return;

  const token = readStorage(TOKEN_KEY);
  const state: CommentsState = {
    root,
    cfg,
    term: getTerm(),
    token,
    viewer: token ? parseViewer(readStorage(VIEWER_KEY)) : null,
    discussion: null,
    pendingDiscussion: null,
    frontComments: [],
    frontPageInfo: null,
    order: 'oldest',
    loadingMore: false,
    reacting: false,
  };

  // 文章 reaction 与评论内 reaction 用同一个构建函数，避免两套结构各自维护
  const mount = pick(root, '[data-article-reactions]');
  if (mount) mount.innerHTML = reactionAreaHTML('discussion');

  root.addEventListener('click', (event) => onClick(event, state));
  root.addEventListener('submit', (event) => onSubmit(event, state));

  // 本地有登录态时立刻切到已登录界面
  renderComposer(state);
  load(state);
}

function boot() {
  const root = document.querySelector<HTMLElement>('[data-comments]');
  if (!root || root.dataset.booted === 'true') return;
  root.dataset.booted = 'true';
  start(root);
}

let bound = false;

if (!bound) {
  bound = true;
  document.addEventListener('astro:page-load', boot);
  document.addEventListener('astro:before-swap', () => {
    if (activeController) activeController.abort();
  });

  // 点击选择器外部或按 Esc 时收起所有 reaction 选择器
  const closeAllPickers = () => {
    document.querySelectorAll('[data-reaction-picker]').forEach((picker) => {
      picker.classList.add('hidden');
    });
    document.querySelectorAll('[data-reaction-trigger]').forEach((trigger) => {
      trigger.setAttribute('aria-expanded', 'false');
    });
  };
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-reaction-picker]') || target.closest('[data-reaction-trigger]')) {
      return;
    }
    closeAllPickers();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeAllPickers();
  });
}

boot();
