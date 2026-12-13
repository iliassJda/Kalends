import type { MetadataRoute } from 'next';
import { site } from '@/lib/core/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Signed-in screens, private links and endpoints: nothing to find there.
      disallow: ['/app', '/api/', '/auth/', '/calendar/', '/invite/'],
    },
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
