import { loadBlogArticlesFromRecord } from './blog';

const rawBlogFiles = import.meta.glob('../content/blog/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export const blogArticles = loadBlogArticlesFromRecord(rawBlogFiles);
