import { Marked } from 'marked';
import { site } from './site';

/**
 * The blog at /blog: plain Markdown files in content/blog, one per article,
 * written by the autopilot (.github/workflows/blog-autopilot.yml) or by hand.
 * An article is published once its file is merged into the live branch.
 */

export const BLOG_PATH = '/blog';

export type Article = {
  slug: string;
  title: string;
  /** One or two sentences for search results and link previews. */
  description: string;
  /** First published, YYYY-MM-DD. */
  date: string;
  /** Last checked or changed, YYYY-MM-DD, when later than `date`. */
  updated: string | null;
  /** The Markdown body, VERIFY notes included. */
  body: string;
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function isDay(value: string): boolean {
  return DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

/**
 * Reads one article file: a front matter block of `key: value` lines between
 * `---` lines, then Markdown. Throws with the file's slug on anything missing,
 * so a broken article stops the build instead of publishing half a page.
 */
export function parseArticle(slug: string, raw: string): Article {
  const fail = (why: string) => {
    throw new Error(`Blog article "${slug}": ${why}`);
  };
  if (!SLUG.test(slug))
    fail('the file name must be lowercase-words-with-dashes');

  const match = raw
    .replace(/^﻿/, '')
    .match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) fail('it must start with a front matter block between --- lines');
  const [, head, body] = match!;

  const fields: Record<string, string> = {};
  for (const line of head.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const colon = line.indexOf(':');
    if (colon < 1) fail(`unreadable front matter line "${line}"`);
    const key = line.slice(0, colon).trim();
    let value = line.slice(colon + 1).trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    fields[key] = value;
  }

  for (const key of ['title', 'description', 'date']) {
    if (!fields[key]) fail(`front matter needs "${key}"`);
  }
  if (!isDay(fields.date)) fail('"date" must be YYYY-MM-DD');
  const updated = fields.updated || null;
  if (updated && !isDay(updated)) fail('"updated" must be YYYY-MM-DD');
  if (!body.trim()) fail('the article has no text');

  return {
    slug,
    title: fields.title,
    description: fields.description,
    date: fields.date,
    updated: updated && updated > fields.date ? updated : null,
    body,
  };
}

/** Newest first; ties by title so the order never shuffles between builds. */
export function sortArticles(articles: Article[]): Article[] {
  return [...articles].sort(
    (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title),
  );
}

const VERIFY = /<!--\s*VERIFY:?\s*([\s\S]*?)-->/g;

/** The writer's "check this" notes, for the review. Never shown on the site. */
export function verifyNotes(markdown: string): string[] {
  return [...markdown.matchAll(VERIFY)].map((m) => m[1].trim());
}

const markdown = new Marked({
  gfm: true,
  renderer: {
    // Articles are text only: raw HTML (VERIFY notes included) never reaches the page.
    html: () => '',
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const external = /^https?:\/\//.test(href) && !href.startsWith(site.url);
      const safe = /^(https?:\/\/|\/|#|mailto:)/.test(href) ? href : '#';
      const attrs = [
        `href="${escapeAttr(safe)}"`,
        title ? `title="${escapeAttr(title)}"` : '',
        external ? 'rel="noopener"' : '',
      ];
      return `<a ${attrs.filter(Boolean).join(' ')}>${text}</a>`;
    },
    image: () => '',
  },
});

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

/** The article body as HTML for the page, without VERIFY notes or raw HTML. */
export function renderArticle(body: string): string {
  return markdown.parse(body.replace(VERIFY, ''), { async: false });
}

/** Every link in the body that points inside the site ("/cancel", "/blog/x"). */
export function internalLinks(body: string): string[] {
  const links = [...body.replace(VERIFY, '').matchAll(/\]\((\/[^)\s#?]*)/g)];
  return links.map((m) => m[1]);
}

/** Rough reading time, at 220 words a minute. */
export function readingMinutes(body: string): number {
  const words = body.replace(VERIFY, '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function articlePath(article: Pick<Article, 'slug'>): string {
  return `${BLOG_PATH}/${article.slug}`;
}

/** "2026-12-14" → "14 December 2026". */
export function formatDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** schema.org for one article: what it is, who published it, where it sits. */
export function articleStructuredData(article: Article) {
  const url = `${site.url}${articlePath(article)}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: article.title,
        description: article.description,
        datePublished: article.date,
        dateModified: article.updated ?? article.date,
        inLanguage: 'en',
        mainEntityOfPage: url,
        author: { '@id': `${site.url}/#organization` },
        publisher: { '@id': `${site.url}/#organization` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: site.name, item: site.url },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Blog',
            item: `${site.url}${BLOG_PATH}`,
          },
          { '@type': 'ListItem', position: 3, name: article.title, item: url },
        ],
      },
    ],
  };
}
