import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

/**
 * dev 下 Astro 对带结尾斜杠的地址会返回自带的 trailingSlash 提示页。
 * 这里提前拦截这类请求，改为展示站点的 404 页面，与 GitHub Pages 线上的表现保持一致。
 */
function trailingSlash404Plugin() {
  return {
    name: 'oshin:trailing-slash-404',
    apply: 'serve',
    configureServer(server) {
      const handle = (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
        if (!pathname || pathname === '/' || !pathname.endsWith('/')) return next();

        // 交给 Astro 的 /404 路由渲染，状态码同为 404
        req.url = '/404';
        next();
      };

      // 放到中间件栈最前面，抢在 Astro 的 trailingSlash 校验之前
      return () => {
        server.middlewares.stack.unshift({ route: '', handle });
      };
    },
  };
}

// https://astro.build/config
export default defineConfig({
  // 纯静态导出：构建结果是一组 HTML/CSS/JS 文件，可直接部署到 GitHub Pages
  output: 'static',
  // 地址统一不带结尾斜杠，与站内链接（/projects）保持一致
  trailingSlash: 'never',
  build: {
    // 输出扁平文件（projects.html），GitHub Pages 会直接用 /projects 提供该页面；
    // 若输出 projects/index.html，GitHub Pages 会把 /projects 301 跳到 /projects/，
    // 重定向会让前端路由（ClientRouter）的页面切换失效
    format: 'file',
    // 样式直接内联进 HTML，避免首屏等待外部 CSS 请求，减少白屏时间
    inlineStylesheets: 'always',
  },
  // 站点正式域名，与 public/CNAME 保持一致。
  // 仓库是组织主页（OShinTeam.github.io）并使用自定义域名，所以不需要设置 base。
  site: 'https://oshin.team',
  // 构建时根据 src/pages 下的页面自动生成 sitemap-index.xml 与 sitemap-0.xml
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss(), trailingSlash404Plugin()],
  },
});
