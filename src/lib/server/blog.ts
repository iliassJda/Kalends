import 'server-only';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { parseArticle, sortArticles, type Article } from '@/lib/core/blog';

/** Where the article files live, one Markdown file per article. */
export const BLOG_DIR = path.join(process.cwd(), 'content', 'blog');

/** Every published article, newest first. Read at build time. */
export const getArticles = cache((): Article[] => {
  let files: string[];
  try {
    files = readdirSync(BLOG_DIR).filter((name) => name.endsWith('.md'));
  } catch {
    return [];
  }
  return sortArticles(
    files.map((name) =>
      parseArticle(
        name.slice(0, -3),
        readFileSync(path.join(BLOG_DIR, name), 'utf8'),
      ),
    ),
  );
});

export function getArticle(slug: string): Article | null {
  return getArticles().find((article) => article.slug === slug) ?? null;
}
