export interface SiteSection {
  /** 板块的路由地址 */
  href: string;
  /** 板块序号 */
  index: string;
  /** 导航与标题名称 */
  label: string;
  /** 一句话说明 */
  description: string;
}

export const sections: SiteSection[] = [
  { href: '/projects', index: '01', label: '项目', description: '开源项目与作品' },
  { href: '/members', index: '02', label: '成员', description: '团队成员与贡献者' },
  { href: '/timeline', index: '03', label: '发展历程', description: '重要节点与记录' },
  { href: '/blog', index: '04', label: '博客', description: '技术文章与动态' },
];

/** 按路由地址取板块信息；页面文件与 sections.ts 不一致时直接报错 */
export function getSection(href: string): SiteSection {
  const section = sections.find((item) => item.href === href);
  if (!section) throw new Error(`sections.ts 中没有登记 ${href} 这个板块`);
  return section;
}
