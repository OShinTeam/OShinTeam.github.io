import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  // 纯静态导出：构建结果是一组 HTML/CSS/JS 文件，可直接部署到 GitHub Pages
  output: 'static',
  // 样式直接内联进 HTML，避免首屏等待外部 CSS 请求，减少白屏时间
  build: {
    inlineStylesheets: 'always',
  },
  // 站点正式域名，与 public/CNAME 保持一致。
  // 仓库是组织主页（OShinTeam.github.io）并使用自定义域名，所以不需要设置 base。
  site: 'https://oshin.team',
  vite: {
    plugins: [tailwindcss()],
  },
});
