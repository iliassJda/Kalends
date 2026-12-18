import { describe, expect, it } from 'vitest';
// Plain JavaScript, shared with the rankings and plan-refill workflows.
import {
  formatQueries,
  formatReport,
  pathOf,
  weekRanges,
} from '../../../scripts/search-console.mjs';

type Row = {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

const row = (
  keys: string[],
  clicks: number,
  impressions: number,
  position: number,
): Row => ({
  keys,
  clicks,
  impressions,
  ctr: impressions ? clicks / impressions : 0,
  position,
});

const ARTICLE = 'https://kalends.me/blog/belgian-eid-renewal';

describe('search console report', () => {
  it('compares the last full week of data with the week before', () => {
    const ranges = weekRanges(new Date('2026-12-21T07:00:00Z'));
    expect(ranges.current).toEqual({
      startDate: '2026-12-12',
      endDate: '2026-12-18',
    });
    expect(ranges.previous).toEqual({
      startDate: '2026-12-05',
      endDate: '2026-12-11',
    });
  });

  it('shortens page addresses to paths', () => {
    expect(pathOf(ARTICLE)).toBe('/blog/belgian-eid-renewal');
    expect(pathOf('not a url')).toBe('not a url');
  });

  it('reports totals, articles, top searches and near misses', () => {
    const report = formatReport({
      ranges: weekRanges(new Date('2026-12-21T07:00:00Z')),
      site: 'sc-domain:kalends.me',
      pagesNow: [
        row([ARTICLE], 4, 100, 9),
        row(['https://kalends.me/'], 6, 50, 3),
      ],
      pagesBefore: [row([ARTICLE], 1, 40, 14)],
      queries: [
        row(['belgian eid renewal', ARTICLE], 3, 60, 12),
        row(['kalends', 'https://kalends.me/'], 6, 20, 1),
      ],
    });

    expect(report).toContain('| Clicks | 10 | +9 ▲ |');
    expect(report).toContain('| Impressions | 150 | +110 ▲ |');
    // Position went from 14 to 9: lower is better.
    expect(report).toContain(
      '| /blog/belgian-eid-renewal | 4 | 100 | 9 | −5 ▲ |',
    );
    expect(report).not.toMatch(/^\| \/ \|/m); // the home page isn't an article
    expect(report).toContain('| kalends | / | 6 | 20 | 30% | 1 |');
    expect(report).toMatch(
      /## Almost on page one[\s\S]*\| belgian eid renewal \| \/blog\/belgian-eid-renewal \| 60 \| 12 \|/,
    );
  });

  it('says so when there is nothing yet', () => {
    const report = formatReport({
      ranges: weekRanges(new Date('2026-12-21T07:00:00Z')),
      site: 'sc-domain:kalends.me',
      pagesNow: [],
      pagesBefore: [],
      queries: [],
    });
    expect(report).toContain('No article showed up');
    expect(report).toContain('| Average position | 0 | new |');
    expect(report).toContain('No searches yet.');
    expect(report).toContain('Nothing between positions 8 and 20 yet.');
  });

  it('writes queries as CSV, most seen first, quoting where needed', () => {
    expect(
      formatQueries([
        row(
          ['cancel netflix', 'https://kalends.me/cancel/netflix'],
          1,
          5,
          7.25,
        ),
        row(['eid "renewal", cost', ARTICLE], 0, 30, 18),
      ]),
    ).toBe(
      [
        'query,page,clicks,impressions,position',
        '"eid ""renewal"", cost",/blog/belgian-eid-renewal,0,30,18',
        'cancel netflix,/cancel/netflix,1,5,7.3',
      ].join('\n'),
    );
  });
});
