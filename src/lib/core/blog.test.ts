import { describe, expect, it } from 'vitest';
import {
  articlePath,
  articleStructuredData,
  formatDay,
  parseArticle,
  readingMinutes,
  renderArticle,
  sortArticles,
  verifyNotes,
} from './blog';

const raw = (head: string, body = '## Hello\n\nSome text.') =>
  `---\n${head}\n---\n\n${body}\n`;

const valid = raw(
  'title: "Renewing a Belgian eID: what to do and when"\ndescription: Short guide.\ndate: 2026-12-14',
);

describe('parseArticle', () => {
  it('reads the front matter and body', () => {
    const article = parseArticle('belgian-eid', valid);
    expect(article).toMatchObject({
      slug: 'belgian-eid',
      title: 'Renewing a Belgian eID: what to do and when',
      description: 'Short guide.',
      date: '2026-12-14',
      updated: null,
    });
    expect(article.body).toContain('## Hello');
  });

  it('handles Windows line endings and a byte order mark', () => {
    const article = parseArticle('a', `﻿${valid.replace(/\n/g, '\r\n')}`);
    expect(article.title).toContain('Belgian eID');
  });

  it('keeps "updated" only when it is later than the publish date', () => {
    expect(
      parseArticle(
        'a',
        raw('title: T\ndescription: D\ndate: 2026-12-14\nupdated: 2027-01-02'),
      ).updated,
    ).toBe('2027-01-02');
    expect(
      parseArticle(
        'a',
        raw('title: T\ndescription: D\ndate: 2026-12-14\nupdated: 2026-12-14'),
      ).updated,
    ).toBeNull();
  });

  it('refuses broken articles with the slug in the message', () => {
    expect(() => parseArticle('x', '## no front matter')).toThrow(/"x"/);
    expect(() => parseArticle('x', raw('title: T\ndate: 2026-12-14'))).toThrow(
      /description/,
    );
    expect(() =>
      parseArticle('x', raw('title: T\ndescription: D\ndate: 14/12/2026')),
    ).toThrow(/YYYY-MM-DD/);
    expect(() =>
      parseArticle('x', raw('title: T\ndescription: D\ndate: 2026-12-14', ' ')),
    ).toThrow(/no text/);
    expect(() => parseArticle('Bad_Slug', valid)).toThrow(/file name/);
  });
});

describe('VERIFY notes', () => {
  const body =
    'Renew it 6 months ahead.<!-- VERIFY: check the 6 months on ibz.be -->\n\nMore.\n\n<!--VERIFY\nprice is €20 -->';

  it('lists them for the review', () => {
    expect(verifyNotes(body)).toEqual([
      'check the 6 months on ibz.be',
      'price is €20',
    ]);
  });

  it('never shows them on the page or counts them as reading', () => {
    const html = renderArticle(body);
    expect(html).not.toContain('VERIFY');
    expect(html).not.toContain('ibz.be');
    expect(readingMinutes(body)).toBe(1);
  });
});

describe('renderArticle', () => {
  it('drops raw HTML, scripts and images', () => {
    const html = renderArticle(
      'Hi <script>alert(1)</script>\n\n<div>x</div>\n\n![a](https://e.com/a.png)',
    );
    expect(html).not.toMatch(/script|<div|<img/);
  });

  it('keeps safe links and neutralises others', () => {
    const html = renderArticle(
      '[ibz](https://www.ibz.be) [home](/cancel) [bad](javascript:alert(1))',
    );
    expect(html).toContain('href="https://www.ibz.be" rel="noopener"');
    expect(html).toContain('href="/cancel"');
    expect(html).not.toContain('javascript:');
  });

  it('renders headings, lists and tables', () => {
    const html = renderArticle(
      '## Steps\n\n1. One\n2. Two\n\n| a | b |\n| - | - |\n| 1 | 2 |',
    );
    expect(html).toContain('<h2');
    expect(html).toContain('<ol>');
    expect(html).toContain('<table>');
  });
});

describe('listing and pages', () => {
  it('sorts newest first', () => {
    const a = parseArticle(
      'a',
      raw('title: A\ndescription: D\ndate: 2026-12-14'),
    );
    const b = parseArticle(
      'b',
      raw('title: B\ndescription: D\ndate: 2026-12-16'),
    );
    expect(sortArticles([a, b]).map((x) => x.slug)).toEqual(['b', 'a']);
  });

  it('gives readable addresses, dates and structured data', () => {
    const article = parseArticle('belgian-eid', valid);
    expect(articlePath(article)).toBe('/blog/belgian-eid');
    expect(formatDay('2026-12-14')).toBe('14 December 2026');
    const graph = articleStructuredData(article)['@graph'];
    expect(graph[0]).toMatchObject({
      '@type': 'BlogPosting',
      datePublished: '2026-12-14',
    });
  });
});
