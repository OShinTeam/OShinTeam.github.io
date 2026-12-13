/** 内存中的评论集合、本地登录态与 reaction 缓存。 */

import {
  REACTED_KEY,
  readStorage,
  writeStorage,
  type CommentData,
  type CommentsState,
  type DiscussionData,
  type ReactionMap,
  type Viewer,
} from './common';

export function loadedComments(state: CommentsState): CommentData[] {
  const back = (state.discussion && state.discussion.comments) || [];
  const backIds = new Set(back.map((comment) => comment.id));
  const front = state.frontComments.flat().filter((comment) => !backIds.has(comment.id));
  return [...front, ...back];
}

export function orderedComments(state: CommentsState) {
  const oldest = loadedComments(state);
  return state.order === 'newest' ? oldest.slice().reverse() : oldest;
}

export function findComment(comments: CommentData[] | undefined, id: string): CommentData | null {
  for (const comment of comments || []) {
    if (comment.id === id) return comment;
    const found = findComment(comment.replies, id);
    if (found) return found;
  }
  return null;
}

export function findLoadedComment(state: CommentsState, id: string) {
  return findComment(loadedComments(state), id);
}

// 遍历已加载的评论（含回复）的公共入口，缓存与状态同步都用它
export function eachComment(state: CommentsState, callback: (comment: CommentData) => void) {
  const walk = (comments?: CommentData[]) => {
    (comments || []).forEach((comment) => {
      callback(comment);
      walk(comment.replies);
    });
  };
  walk(loadedComments(state));
}

export function loadedCommentIds(state: CommentsState) {
  const ids: string[] = [];
  eachComment(state, (comment) => {
    if (comment.id) ids.push(comment.id);
  });
  return ids;
}

export function applyCommentStates(
  state: CommentsState,
  states: Record<string, { reactions: ReactionMap }>,
) {
  eachComment(state, (comment) => {
    const info = comment.id ? states[comment.id] : null;
    if (info) comment.reactions = info.reactions;
  });
}

export function parseViewer(raw: string): Viewer | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return value && value.login ? value : null;
  } catch {
    return null;
  }
}

function readReactedCache(): Record<string, any> {
  try {
    return JSON.parse(readStorage(REACTED_KEY)) || {};
  } catch {
    return {};
  }
}

// 本地记录「我点过的 reaction」，作为登录态查询失败时的兜底
export function applyReactedCache(state: CommentsState) {
  const discussion = state.discussion;
  if (!discussion) return;
  const entry = readReactedCache()[discussion.id || ''];
  if (!entry) return;

  const apply = (target: CommentData | DiscussionData | undefined, info: any) => {
    if (!info || !target || !target.reactions) return;
    (info.reactions || []).forEach((content: string) => {
      const reaction = target.reactions && target.reactions[content];
      if (reaction) reaction.viewerHasReacted = true;
    });
  };

  apply(discussion, entry.discussion);
  eachComment(state, (comment) => apply(comment, entry.comments && entry.comments[comment.id || '']));
}

export function writeReactedCache(state: CommentsState) {
  const discussion = state.discussion;
  if (!discussion || !discussion.id) return;

  const collect = (target: CommentData | DiscussionData) => ({
    reactions: Object.keys(target.reactions || {}).filter(
      (content) => target.reactions && target.reactions[content].viewerHasReacted,
    ),
  });

  const entry: any = { discussion: collect(discussion), comments: {} };
  eachComment(state, (comment) => {
    entry.comments[comment.id || ''] = collect(comment);
  });

  const cache = readReactedCache();
  cache[discussion.id] = entry;
  writeStorage(REACTED_KEY, JSON.stringify(cache));
}
