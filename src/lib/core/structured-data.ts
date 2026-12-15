import { FREE_LAUNCH, PLUS } from './plan';
import { site } from './site';

/** "€3" → "3", for schema.org prices, which must be plain numbers. */
function amount(price: string): string {
  return price.replace(/[^\d.]/g, '');
}

/**
 * schema.org description of Kalends for search engines (JSON-LD on the
 * homepage). Only facts that are true today: no ratings, reviews or user
 * counts, because there are none yet.
 */
export function homepageStructuredData() {
  const org = `${site.url}/#organization`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': org,
        name: site.name,
        url: site.url,
        logo: `${site.url}/icons/icon-512.png`,
      },
      {
        '@type': 'WebSite',
        '@id': `${site.url}/#website`,
        name: site.name,
        url: site.url,
        description: site.seoDescription,
        inLanguage: 'en',
        publisher: { '@id': org },
      },
      {
        '@type': 'WebApplication',
        '@id': `${site.url}/#app`,
        name: site.name,
        url: site.url,
        description: site.description,
        applicationCategory: 'LifestyleApplication',
        operatingSystem:
          'Any (web browser, installable on iPhone, Android and desktop)',
        browserRequirements: 'Requires a modern web browser',
        inLanguage: 'en',
        publisher: { '@id': org },
        featureList: [
          'Track subscriptions, documents and contracts',
          'Reminders by email, phone and browser notification before renewals, charges and expiry dates',
          'Monthly and yearly subscription spending totals',
          'Price-rise alerts',
          'How-to-cancel guides for common subscriptions',
          'Calendar sync with Google, Apple and Outlook Calendar',
          ...PLUS.features,
        ],
        offers: [
          {
            '@type': 'Offer',
            name: 'Free',
            price: '0',
            priceCurrency: 'EUR',
          },
          ...(FREE_LAUNCH ? [] : plusOffers()),
        ],
      },
    ],
  };
}

/** Plus, once it's on sale. */
function plusOffers() {
  return [
    {
      '@type': 'Offer',
      name: `${site.name} ${PLUS.name}, monthly`,
      price: amount(PLUS.monthly),
      priceCurrency: 'EUR',
    },
    {
      '@type': 'Offer',
      name: `${site.name} ${PLUS.name}, yearly`,
      price: amount(PLUS.yearly),
      priceCurrency: 'EUR',
    },
  ];
}

/** JSON for a <script type="application/ld+json">, safe against "</script>". */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
