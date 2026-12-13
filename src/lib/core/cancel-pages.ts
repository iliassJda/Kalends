import {
  CANCEL_GUIDES,
  GUIDES_CHECKED,
  type CancelGuide,
} from './cancel-guides';
import { site } from './site';

/**
 * The public how-to-cancel pages at /cancel/<slug>, built from the same
 * guides the app shows on an item. Search-facing wording lives here.
 */

/** Where a guide's id doesn't read well as an address. */
const SLUGS: Record<string, string> = {
  disney: 'disney-plus',
  apple: 'apple-subscriptions',
  'google-play': 'google-play-subscriptions',
  telecom: 'internet-tv-and-phone',
  energy: 'electricity-and-gas',
};

/** Guides about switching providers rather than cancelling one service. */
const HEADLINES: Record<string, string> = {
  telecom: 'How to cancel or switch internet, TV and phone',
  energy: 'How to cancel or switch electricity and gas',
};

export const CANCEL_PATH = '/cancel';

export function guideSlug(guide: CancelGuide): string {
  return SLUGS[guide.id] ?? guide.id;
}

export function guidePath(guide: CancelGuide): string {
  return `${CANCEL_PATH}/${guideSlug(guide)}`;
}

export function guideBySlug(slug: string): CancelGuide | null {
  return CANCEL_GUIDES.find((guide) => guideSlug(guide) === slug) ?? null;
}

/** The page's heading, which is also what people type into a search box. */
export function guideHeadline(guide: CancelGuide): string {
  return HEADLINES[guide.id] ?? `How to cancel ${guide.name}`;
}

export function guideDescription(guide: CancelGuide): string {
  const steps = guide.steps.length;
  return `${guideHeadline(guide)} in ${steps} short steps, what to watch out for, and the official help page. Checked ${GUIDES_CHECKED}.`;
}

/** Guides that aren't a single brand, listed apart on the index page. */
export function isProviderGuide(guide: CancelGuide): boolean {
  return guide.id in HEADLINES;
}

/** A few other guides to link to from a guide page, in list order. */
export function relatedGuides(guide: CancelGuide, count = 6): CancelGuide[] {
  const others = CANCEL_GUIDES.filter((g) => g.id !== guide.id);
  const start = CANCEL_GUIDES.findIndex((g) => g.id === guide.id);
  // Rotate so neighbouring pages link to different guides.
  return [...others.slice(start), ...others.slice(0, start)].slice(0, count);
}

/** schema.org for one guide page: the steps, and where it sits on the site. */
export function guideStructuredData(guide: CancelGuide) {
  const url = `${site.url}${guidePath(guide)}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'HowTo',
        '@id': `${url}#howto`,
        name: guideHeadline(guide),
        description: guideDescription(guide),
        inLanguage: 'en',
        step: guide.steps.map((text, i) => ({
          '@type': 'HowToStep',
          position: i + 1,
          text,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: site.name, item: site.url },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Cancel guides',
            item: `${site.url}${CANCEL_PATH}`,
          },
          { '@type': 'ListItem', position: 3, name: guide.name, item: url },
        ],
      },
    ],
  };
}
