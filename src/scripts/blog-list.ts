/**
 * 博客列表的局部翻页 / 分类切换：
 * 拦截列表区域内的站内链接，fetch 目标静态页后只替换 [data-blog-region]，
 * 不触发 ClientRouter 的整页切换，也不整页刷新。
 */

const REGION_SELECTOR = '[data-blog-region]';
const LINK_SELECTOR = '[data-blog-filters] a, [data-blog-pagination] a';

const scope = window as Window & { __oshinBlogListBound?: boolean };

if (!scope.__oshinBlogListBound) {
  scope.__oshinBlogListBound = true;

  const DRAG_THRESHOLD = 6;

  let controller: AbortController | undefined;
  let suppressFilterClickUntil = 0;
  let drag:
    | {
        element: HTMLElement;
        pointerId: number;
        startX: number;
        startScroll: number;
        moved: boolean;
      }
    | undefined;

  function getRegion(): HTMLElement | null {
    return document.querySelector<HTMLElement>(REGION_SELECTOR);
  }

  /** 分类行放不下时加可拖动光标；分类少时不显示抓手 */
  function syncFilterScroll() {
    document.querySelectorAll<HTMLElement>('[data-blog-filters]').forEach((strip) => {
      if (strip.scrollWidth > strip.clientWidth + 1) strip.dataset.scrollable = 'true';
      else delete strip.dataset.scrollable;
    });
  }

  // Windows 上隐藏了滚动条后鼠标无法横向拖动，这里补上按住拖动
  function onPointerDown(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;

    const target = event.target;
    const strip =
      target instanceof Element ? target.closest<HTMLElement>('[data-blog-filters]') : null;
    if (!strip || strip.scrollWidth <= strip.clientWidth + 1) return;

    drag = {
      element: strip,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: strip.scrollLeft,
      moved: false,
    };
  }

  function onPointerMove(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return;

    const delta = event.clientX - drag.startX;
    if (!drag.moved) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return;
      drag.moved = true;
      drag.element.classList.add('is-dragging');
      drag.element.setPointerCapture?.(event.pointerId);
    }

    // 阻止拖动时选中文字或触发链接的原生拖拽
    event.preventDefault();
    drag.element.scrollLeft = drag.startScroll - delta;
  }

  function endDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return;

    const { element, moved } = drag;
    drag = undefined;
    element.classList.remove('is-dragging');

    if (moved) {
      // 拖动结束后浏览器还会补发一次 click，短暂抑制以免误触分类链接
      suppressFilterClickUntil = performance.now() + 350;
    }
  }

  async function swapRegion(url: URL, updateHistory: 'push' | 'none') {
    const region = getRegion();
    if (!region) {
      // 当前文档没有列表区域（例如从文章页后退到某个分页条目），交给浏览器整页加载
      window.location.href = url.href;
      return;
    }

    controller?.abort();
    const request = new AbortController();
    controller = request;

    region.setAttribute('aria-busy', 'true');

    try {
      const response = await fetch(url.href, {
        signal: request.signal,
        headers: { Accept: 'text/html' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const html = await response.text();
      if (request.signal.aborted) return;

      const parsed = new DOMParser().parseFromString(html, 'text/html');
      const next = parsed.querySelector<HTMLElement>(REGION_SELECTOR);
      if (!next) throw new Error('目标页面缺少列表区域');

      region.replaceWith(next);
      syncFilterScroll();
      document.title = parsed.title;

      if (updateHistory === 'push') {
        try {
          // 状态留空：ClientRouter 只接管自己写入过 state 的历史条目，
          // 我们自己的条目由下面的 popstate 处理
          window.history.pushState(null, '', url.href);
        } catch {
          // 写入历史失败时保留原地址，列表仍然可用
        }
      }
    } catch (error) {
      if ((error as DOMException | undefined)?.name === 'AbortError') return;
      // 网络或解析失败：退回整页导航，保证目标页可访问
      window.location.href = url.href;
    } finally {
      if (controller === request) {
        controller = undefined;
        getRegion()?.removeAttribute('aria-busy');
      }
    }
  }

  function onClick(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target;
    const strip =
      target instanceof Element ? target.closest<HTMLElement>('[data-blog-filters]') : null;

    // 刚拖动过分类行：这次 click 是拖动的副产物，不当作切换分类
    if (strip && performance.now() < suppressFilterClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    const link = target instanceof Element ? target.closest<HTMLAnchorElement>(LINK_SELECTOR) : null;
    if (!link || (link.target && link.target !== '_self')) return;

    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return;

    // 捕获阶段拦下，避免 ClientRouter 在同一事件里做整页切换
    event.preventDefault();
    event.stopPropagation();

    if (url.href === window.location.href) return;
    void swapRegion(url, 'push');
  }

  document.addEventListener('click', onClick, true);
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('pointermove', onPointerMove, true);
  document.addEventListener('pointerup', endDrag, true);
  document.addEventListener('pointercancel', endDrag, true);

  // 拖动分类行上的链接时不要触发浏览器默认的链接拖拽
  document.addEventListener(
    'dragstart',
    (event) => {
      if (event.target instanceof Element && event.target.closest('[data-blog-filters]')) {
        event.preventDefault();
      }
    },
    true,
  );

  syncFilterScroll();
  window.addEventListener('resize', syncFilterScroll);
  document.addEventListener('astro:page-load', syncFilterScroll);

  window.addEventListener('popstate', (event) => {
    // 带 state 的条目属于 ClientRouter，交给它处理
    if (event.state !== null) return;
    void swapRegion(new URL(window.location.href), 'none');
  });

  // ClientRouter 开始整页切换时，取消还没完成的局部请求
  document.addEventListener('astro:before-swap', () => {
    controller?.abort();
    controller = undefined;
  });
}
