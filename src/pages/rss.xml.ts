import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
  const posts = (await getCollection('blog')).sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );

  return rss({
    title: 'OShinTeam 博客',
    description: 'OShinTeam 的技术文章与动态',
    site: context.site ?? 'https://oshin.team',
    // 与站点 trailingSlash: 'never' 保持一致，避免订阅里的链接多出结尾斜杠
    trailingSlash: false,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description ?? '',
      pubDate: post.data.date,
      link: `/blog/${post.id}`,
      author: post.data.author ?? 'OShinTeam',
      categories: post.data.category ? [post.data.category] : undefined,
    })),
    customData: '<language>zh-CN</language>',
  });
}
