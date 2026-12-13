import { getCollection, type CollectionEntry } from 'astro:content';

/** 列表每页展示的文章数；分页文件在构建时生成，不会把所有文章塞进同一个 HTML */
export const BLOG_PAGE_SIZE = 10;

export type BlogPost = CollectionEntry<'blog'>;

export interface BlogIndex {
  posts: BlogPost[];
  categories: string[];
  totalPages: number;
}

export async function loadBlogIndex(): Promise<BlogIndex> {
  const posts = sortPosts(await getCollection('blog'));

  return {
    posts,
    categories: getCategories(posts),
    totalPages: getPageCount(posts.length),
  };
}

/** 日期从新到旧，同日期按 slug 稳定排序 */
export function sortPosts(posts: BlogPost[]): BlogPost[] {
  return [...posts].sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id),
  );
}

/** 分类按最新文章的出现顺序排列；未分类文章不属于任何分类 */
export function getCategories(posts: BlogPost[]): string[] {
  return [
    ...new Set(
      posts
        .map((post) => post.data.category)
        .filter((category): category is string => Boolean(category)),
    ),
  ];
}

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getExcerpt(post: BlogPost): string {
  if (post.data.description) return post.data.description;

  const text = (post.body ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~[\]()-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

/** 最近更新：不足三篇时只放最新的一篇，一篇都没有时为空 */
export function getFeaturedPosts(posts: BlogPost[]): BlogPost[] {
  return posts.slice(0, posts.length >= 3 ? 3 : 1);
}

/** 一篇文章都没有时也算一页，避免出现“第 0 页” */
export function getPageCount(total: number): number {
  return Math.max(1, Math.ceil(total / BLOG_PAGE_SIZE));
}

export function paginate<T>(items: T[], page: number): T[] {
  const start = (page - 1) * BLOG_PAGE_SIZE;
  return items.slice(start, start + BLOG_PAGE_SIZE);
}

/** 第一页沿用 /blog 或 /blog/category/xxx，后续页才带 /page/n */
export function pageHref(basePath: string, page: number): string {
  return page > 1 ? `${basePath}/page/${page}` : basePath;
}

export function categoryHref(category: string, page = 1): string {
  return pageHref(`/blog/category/${encodeURIComponent(category)}`, page);
}

export type PageItem = number | 'gap';

/** 页码序列：首末页常驻，当前页前后各一页，中间用省略号折叠 */
export function getPageItems(current: number, total: number): PageItem[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const items: PageItem[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) items.push('gap');
  for (let page = start; page <= end; page += 1) items.push(page);
  if (end < total - 1) items.push('gap');
  items.push(total);

  return items;
}
