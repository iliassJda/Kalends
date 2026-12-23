'use client';

import { Analytics } from '@vercel/analytics/next';
import { analyticsUrl } from '@/lib/core/analytics';

/** Cookieless visitor statistics, without secrets or ids in the addresses. */
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => ({ ...event, url: analyticsUrl(event.url) })}
    />
  );
}
