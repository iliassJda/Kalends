import type { MetadataRoute } from 'next';
import { articlePath, BLOG_PATH } from '@/lib/core/blog';
import { CANCEL_GUIDES } from '@/lib/core/cancel-guides';
import { CANCEL_PATH, guidePath } from '@/lib/core/cancel-pages';
import { site } from '@/lib/core/site';
import { getArticles } from '@/lib/server/blog';

/** The public pages. Everything behind sign-in stays out. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url, changeFrequency: 'weekly', priority: 1 },
    {
      url: `${site.url}${CANCEL_PATH}`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    ...CANCEL_GUIDES.map((guide) => ({
      url: `${site.url}${guidePath(guide)}`,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    {
      url: `${site.url}${BLOG_PATH}`,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...getArticles().map((article) => ({
      url: `${site.url}${articlePath(article)}`,
      lastModified: article.updated ?? article.date,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    { url: `${site.url}/register`, changeFrequency: 'yearly', priority: 0.6 },
    { url: `${site.url}/login`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${site.url}/legal`, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
