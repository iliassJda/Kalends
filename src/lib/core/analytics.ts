/** Addresses whose last part must stay out of the statistics. */
const PRIVATE_PATHS: [RegExp, string][] = [
  [/^\/invite\/[^/]+/, '/invite/[token]'],
  [/^\/calendar\/[^/]+/, '/calendar/[file]'],
  [/^\/app\/items\/(?!new(?:\/|$))[^/]+/, '/app/items/[id]'],
];

/** Campaign tags say where a visitor came from and hold nothing personal. */
const isCampaignTag = (name: string) => name === 'ref' || /^utm_/.test(name);

/**
 * The address to record for a page view. Secrets and ids are replaced by
 * their placeholder, and everything after the ? goes except campaign tags:
 * /login?next=/invite/… carries an invite's secret there.
 */
export function analyticsUrl(address: string): string {
  const url = new URL(address);
  for (const [pattern, placeholder] of PRIVATE_PATHS) {
    if (pattern.test(url.pathname)) {
      url.pathname = url.pathname.replace(pattern, placeholder);
      break;
    }
  }
  for (const name of new Set(url.searchParams.keys())) {
    if (!isCampaignTag(name)) url.searchParams.delete(name);
  }
  url.hash = '';
  return url.href;
}
