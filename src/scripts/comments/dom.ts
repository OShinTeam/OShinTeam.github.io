/** 评论区节点构建与 DOM 小工具。 */

import {
  ASSOCIATIONS,
  REACTIONS,
  type CommentData,
  type CommentsState,
  type ReactionMap,
} from './common';
import { OPTION_CLASS, PICKER_CLASS, PILL_CLASS, SMILEY_ICON, TRIGGER_CLASS } from './styles';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function pick<T extends Element = HTMLElement>(scope: ParentNode, selector: string): T | null {
  return scope.querySelector<T>(selector);
}

export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => `&#${char.charCodeAt(0)};`,
  );
}

// 正文与预览 HTML 均来自 GitHub（GraphQL bodyHTML / /markdown），
// GitHub 已在服务端消毒，这里只额外限制我们自己拼进 DOM 的 URL。
export function safeUrl(value?: string | null) {
  if (!value) return '';
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

export function escapeSelector(value: string) {
  if (window.CSS && typeof CSS.escape === 'function') return CSS.escape(value);
  return String(value).replace(/["\\]/g, '\\$&');
}

export function relativeTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  const minute = 60000;
  const hour = 3600000;
  const day = 86400000;
  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < day * 30) return `${Math.floor(diff / day)} 天前`;
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const dateOfMonth = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${dateOfMonth}`;
}

export function applyBody(body: HTMLElement, html?: string) {
  body.innerHTML = html || '';
  body.querySelectorAll('a[href]').forEach((link) => {
    link.target = '_blank';
    link.rel = 'noopener noreferrer nofollow';
  });
  body.querySelectorAll('img').forEach((image) => {
    image.loading = 'lazy';
    image.decoding = 'async';
  });
}

export function skeletonRow() {
  const row = el('div', 'flex gap-3 sm:gap-4');
  row.setAttribute('aria-hidden', 'true');
  row.appendChild(el('span', 'comments-skeleton size-9 shrink-0 rounded-full'));
  const lines = el('div', 'flex-1 space-y-2.5 pt-1');
  lines.appendChild(el('span', 'comments-skeleton block h-3 w-28 rounded-full'));
  lines.appendChild(el('span', 'comments-skeleton block h-3 w-full rounded-full'));
  lines.appendChild(el('span', 'comments-skeleton block h-3 w-3/5 rounded-full'));
  row.appendChild(lines);
  return row;
}

function toElement(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild as HTMLElement;
}

export function renderReactionPills(container: Element | null, reactions: ReactionMap) {
  if (!container) return;
  const subjectId = escapeHtml(container.getAttribute('data-reaction-list') || 'discussion');
  container.innerHTML = REACTIONS.map(({ content, emoji, label }) => {
    const reaction = reactions[content];
    if (!reaction || !reaction.count) return '';
    const pressed = reaction.viewerHasReacted ? 'true' : 'false';
    return `<button type="button" data-react="${content}" data-react-subject="${subjectId}" data-reaction-pill aria-pressed="${pressed}" aria-label="${label} ${reaction.count}" class="${PILL_CLASS}"><span class="text-[12px] leading-none">${emoji}</span><span class="tabular-nums">${reaction.count}</span></button>`;
  }).join('');
}

export function syncPickerOptions(picker: Element | null, reactions: ReactionMap) {
  if (!picker) return;
  picker.querySelectorAll('[data-react]').forEach((option) => {
    const reaction = reactions[option.getAttribute('data-react') || ''];
    option.setAttribute('aria-pressed', reaction && reaction.viewerHasReacted ? 'true' : 'false');
  });
}

// 文章与评论共用一套 reaction 结构：触发器 + 选择器 + 统计条
export function reactionAreaHTML(subjectId: string) {
  const id = escapeHtml(subjectId);
  const options = REACTIONS.map(
    ({ content, emoji, label }) =>
      `<button type="button" data-react="${content}" data-react-subject="${id}" aria-pressed="false" aria-label="${label}" title="${label}" class="${OPTION_CLASS}">${emoji}</button>`,
  ).join('');
  return `<div class="relative flex flex-wrap items-center gap-1.5"><button type="button" data-reaction-trigger="${id}" aria-expanded="false" aria-label="添加反应" title="添加反应" class="${TRIGGER_CLASS}">${SMILEY_ICON}</button><div data-reaction-picker="${id}" class="${PICKER_CLASS}">${options}</div><div data-reaction-list="${id}" class="flex flex-wrap items-center gap-1"></div></div>`;
}

export function closeReactionPickers(state: CommentsState, except?: Element | null) {
  state.root.querySelectorAll('[data-reaction-picker]').forEach((picker) => {
    if (picker === except) return;
    picker.classList.add('hidden');
    const subjectId = picker.getAttribute('data-reaction-picker') || '';
    const trigger = pick(
      state.root,
      `[data-reaction-trigger="${escapeSelector(subjectId)}"]`,
    );
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  });
}

const AUTHOR_CLASS =
  'text-sm font-medium text-neutral-900 transition-colors duration-200 ease-out hover:text-neutral-500';
const BADGE_CLASS =
  'rounded-full border border-neutral-200 px-1.5 py-px text-[10px] leading-relaxed text-neutral-400';
const REPLY_CLASS =
  'cursor-pointer text-xs text-neutral-400 transition-colors duration-200 ease-out hover:text-neutral-900';

export function commentNode(
  state: CommentsState,
  comment: CommentData,
  isReply: boolean,
  index = 0,
) {
  const author = comment.author || {};
  const avatarSrc = safeUrl(author.avatarUrl);
  const profileUrl = safeUrl(author.url);
  const role = comment.authorAssociation ? ASSOCIATIONS[comment.authorAssociation] : '';
  const isSelf = Boolean(state.viewer && author.login && state.viewer.login === author.login);
  const badgeText = isSelf || comment.viewerDidAuthor ? '你' : role;
  const avatarSize = isReply ? 28 : 36;
  const articleClass = isReply ? 'min-w-0' : `min-w-0${index > 0 ? ' mt-7 border-t border-neutral-100 pt-7' : ''}`;

  const actions: string[] = [];
  if (!comment.deletedAt) actions.push(reactionAreaHTML(comment.id || ''));
  if (!isReply) {
    actions.push(
      `<button type="button" data-reply-to="${escapeHtml(comment.id || '')}" class="${comment.deletedAt ? 'hidden ' : ''}${REPLY_CLASS}">回复</button>`,
    );
  }

  const article = toElement(`
<article data-comment-id="${escapeHtml(comment.id || '')}" class="${articleClass}">
  <div class="${isReply ? 'flex gap-3' : 'flex gap-3 sm:gap-4'}">
    <img ${avatarSrc ? `src="${escapeHtml(avatarSrc)}" ` : ''}class="${isReply ? 'size-7' : 'size-9'} mt-0.5 shrink-0 rounded-full bg-neutral-100${avatarSrc ? '' : ' invisible'}" width="${avatarSize}" height="${avatarSize}" alt="" loading="lazy" decoding="async">
    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <a class="${AUTHOR_CLASS}"${profileUrl ? ` href="${escapeHtml(profileUrl)}" target="_blank" rel="noopener noreferrer"` : ''}>${escapeHtml(author.login || 'ghost')}</a>
        ${badgeText ? `<span class="${BADGE_CLASS}">${escapeHtml(badgeText)}</span>` : ''}
        <time class="text-xs tabular-nums text-neutral-400"${comment.createdAt ? ` datetime="${escapeHtml(comment.createdAt)}"` : ''}>${comment.createdAt ? relativeTime(comment.createdAt) : ''}</time>
      </div>
      <div data-body class="comment-body post-body mt-2"></div>
      ${actions.length ? `<div class="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">${actions.join('')}</div>` : ''}
      ${isReply ? '' : '<div data-reply-slot></div>'}
    </div>
  </div>
</article>`);

  const body = pick(article, '[data-body]');
  if (body) {
    if (comment.deletedAt) {
      body.className = 'mt-2 text-sm text-neutral-400';
      body.textContent = '该评论已删除。';
    } else {
      applyBody(body as HTMLElement, comment.bodyHTML);
    }
  }

  if (!comment.deletedAt) {
    const id = comment.id || '';
    renderReactionPills(
      pick(article, `[data-reaction-list="${escapeSelector(id)}"]`),
      comment.reactions || {},
    );
    syncPickerOptions(
      pick(article, `[data-reaction-picker="${escapeSelector(id)}"]`),
      comment.reactions || {},
    );
  }

  if (!isReply) {
    const slot = pick(article, '[data-reply-slot]');
    if (slot && comment.replies && comment.replies.length) {
      const replies = el('div', 'mt-5 space-y-5 border-l border-neutral-200 pl-4 sm:pl-5');
      replies.setAttribute('data-replies', '');
      comment.replies.forEach((item) => {
        replies.appendChild(commentNode(state, item, true));
      });
      slot.after(replies);
    }
  }

  return article;
}
