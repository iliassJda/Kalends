import { describe, expect, it } from 'vitest';
import { homepageStructuredData, jsonLd } from './structured-data';

describe('homepageStructuredData', () => {
  const graph = homepageStructuredData()['@graph'];
  const app = graph.find((node) => node['@type'] === 'WebApplication');

  it('lists the free tier and both Plus prices as plain numbers in euros', () => {
    expect(app?.offers?.map((o) => [o.price, o.priceCurrency])).toEqual([
      ['0', 'EUR'],
      ['3', 'EUR'],
      ['30', 'EUR'],
    ]);
  });

  it('makes no claims there is no evidence for', () => {
    const text = JSON.stringify(graph);
    expect(text).not.toContain('aggregateRating');
    expect(text).not.toContain('review');
  });
});

describe('jsonLd', () => {
  it('cannot close the script tag it sits in', () => {
    expect(jsonLd({ a: '</script><b>' })).not.toContain('</script>');
  });
});
