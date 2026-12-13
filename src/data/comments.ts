/**
 * 评论区配置：直接调用自建的 giscus 反代 API，不使用 iframe。
 *
 * 反代需要代理以下路径：
 * - /api/discussions      读取讨论与评论
 * - /api/oauth/token      用回跳的 session 换 GitHub token
 *
 * 登录跳转直接使用官方 https://giscus.app/api/oauth/authorize（顶层跳转无 CORS 限制），
 * 只有 token 兑换需要走反代，因为官方端点仅允许 giscus.app 跨域。
 *
 * 反代侧需要放行站点 Origin 与 Referer（https://oshin.team、https://www.oshin.team、
 * 本地调试时的 http://localhost）。写评论走 api.github.com GraphQL，不经过反代。
 */
export const comments = {
  repo: 'OShinTeam/OShinTeam.github.io',
  repoId: 'R_kgDOWMzuxQ',
  category: 'Announcements',
  categoryId: 'DIC_kwDOWMzuxc4DNNEI',
  // 自建反代基址，结尾不要带斜杠
  proxy: 'https://giscus.oshin.team',
  // 单次拉取的评论条数
  pageSize: 15,
};
