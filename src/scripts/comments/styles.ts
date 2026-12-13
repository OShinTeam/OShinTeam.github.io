/** 评论区重复出现的样式串与静态图标，标记与动态节点共用。 */

export const PICKER_CLASS =
  'absolute top-full left-0 z-20 mt-2 hidden w-max flex flex-nowrap items-center gap-1 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.08)]';
export const TRIGGER_CLASS =
  'inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-neutral-200 text-neutral-400 transition-colors duration-200 ease-out hover:border-neutral-400 hover:text-neutral-900';
export const OPTION_CLASS =
  'inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent text-[15px] leading-none transition-colors duration-150 ease-out hover:bg-neutral-100 aria-pressed:border-[#2f5bff] aria-pressed:bg-[#eef2ff] sm:size-8 sm:text-base';
export const PILL_CLASS =
  'inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-neutral-200 px-2 text-[11px] text-neutral-500 transition-colors duration-200 ease-out hover:border-neutral-400 aria-pressed:border-[#2f5bff] aria-pressed:bg-[#eef2ff] aria-pressed:text-[#2f5bff]';
export const TAB_CLASS =
  'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs text-neutral-500 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-900 aria-pressed:bg-[#eef2ff] aria-pressed:text-[#2f5bff]';

export const SMILEY_ICON =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" class="size-4" aria-hidden="true"><circle cx="8" cy="8" r="5.6"></circle><path d="M5.8 9.5c.5.8 1.3 1.3 2.2 1.3s1.7-.5 2.2-1.3"></path><path d="M6.2 6.4h.01M9.8 6.4h.01"></path></svg>';
export const WRITE_ICON =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" class="size-3.5" aria-hidden="true"><path d="M11.5 2.1a1.33 1.33 0 0 1 2.4.9 1.33 1.33 0 0 1-.4.95L5.2 12.3l-2.9.8.8-2.9 8.4-8.1Z"></path></svg>';
export const PREVIEW_ICON =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" class="size-3.5" aria-hidden="true"><path d="M1.9 8S3.9 3.9 8 3.9 14.1 8 14.1 8 12.1 12.1 8 12.1 1.9 8 1.9 8Z"></path><circle cx="8" cy="8" r="1.9"></circle></svg>';

// 回复表单与主评论框共用同一套视觉，这里用一份静态模板生成
export const REPLY_TEMPLATE = `
  <div class="flex items-center gap-1 border-b border-neutral-100 px-2.5 py-1.5">
    <button type="button" data-write-tab aria-pressed="true" class="${TAB_CLASS}">${WRITE_ICON}<span>编写</span></button>
    <button type="button" data-preview-tab aria-pressed="false" class="${TAB_CLASS}">${PREVIEW_ICON}<span>预览</span></button>
  </div>
  <textarea rows="2" maxlength="65536" data-reply-input placeholder="写下回复…" class="block min-h-20 w-full resize-y border-0 bg-transparent px-3 py-2.5 text-sm leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:outline-none"></textarea>
  <div data-preview class="comment-body post-body hidden min-h-20 px-3 py-2.5"></div>
  <div class="flex items-center justify-between gap-3 border-t border-neutral-100 px-3 py-2">
    <p data-reply-error class="min-w-0 text-xs text-neutral-400"></p>
    <div class="flex shrink-0 items-center gap-2">
      <button type="button" data-reply-cancel class="inline-flex h-8 cursor-pointer items-center rounded-full px-3 text-xs text-neutral-400 transition-colors duration-200 ease-out hover:text-neutral-900">取消</button>
      <button type="submit" class="inline-flex h-8 cursor-pointer items-center rounded-full bg-neutral-900 px-3.5 text-xs text-white transition-colors duration-200 ease-out hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50">回复</button>
    </div>
  </div>`;

// 登录后的主评论表单与回复表单共用标签、预览与提交区域的结构
export const COMPOSER_TEMPLATE = `
  <form data-comment-form class="overflow-hidden rounded-xl border border-neutral-200 bg-white">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4">
      <img data-viewer-avatar alt="" width="20" height="20" class="invisible size-5 shrink-0 rounded-full bg-neutral-100">
      <a data-viewer-login class="max-w-40 truncate text-sm font-medium text-neutral-900 transition-colors duration-200 ease-out hover:text-neutral-500" target="_blank" rel="noopener noreferrer"></a>
      <div class="flex items-center gap-1" data-comment-tabs>
        <button type="button" data-write-tab aria-pressed="true" class="${TAB_CLASS}">${WRITE_ICON}<span>编写</span></button>
        <button type="button" data-preview-tab aria-pressed="false" class="${TAB_CLASS}">${PREVIEW_ICON}<span>预览</span></button>
      </div>
      <button type="button" data-comments-logout class="ml-auto shrink-0 cursor-pointer text-xs text-neutral-400 transition-colors duration-200 ease-out hover:text-neutral-900">退出登录</button>
    </div>
    <div class="border-t border-neutral-100 p-3 sm:p-4">
      <textarea data-comment-input rows="3" maxlength="65536" placeholder="写下你的评论，支持 Markdown…" class="block min-h-24 w-full resize-y border-0 bg-transparent p-0 text-sm leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:outline-none"></textarea>
      <div data-preview class="comment-body post-body hidden min-h-24"></div>
      <div class="mt-3 flex items-center justify-between gap-4 border-t border-neutral-100 pt-3">
        <p class="min-w-0 text-xs text-neutral-400" data-comment-error role="alert"></p>
        <div class="flex shrink-0 items-center gap-3">
          <span class="hidden text-xs text-neutral-300 sm:inline">Ctrl / ⌘ + Enter 发布</span>
          <button type="submit" data-comment-submit class="inline-flex h-9 cursor-pointer items-center rounded-full bg-neutral-900 px-4 text-sm text-white transition-colors duration-200 ease-out hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50">发布</button>
        </div>
      </div>
    </div>
  </form>`;
