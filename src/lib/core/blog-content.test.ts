import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// Plain JavaScript, shared with the autopilot workflow.
import { BLOG_DIR, nextTopic, readPlan } from '../../../scripts/blog-plan.mjs';
import { BLOG_PATH, internalLinks, parseArticle } from './blog';
import { CANCEL_GUIDES } from './cancel-guides';
import { CANCEL_PATH, guidePath } from './cancel-pages';

/**
 * Checks the real files in content/: every article must parse and link only
 * to pages that exist. The autopilot runs this before it opens a pull request.
 */

type Topic = { slug: string; title: string; angle: string; link_to: string };

const files = readdirSync(BLOG_DIR, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
  .map((entry) => entry.name);
const articles = files.map((name) =>
  parseArticle(
    name.slice(0, -3),
    readFileSync(path.join(BLOG_DIR, name), 'utf8'),
  ),
);
const plan = readPlan() as Topic[];

const sitePages = new Set([
  '/',
  '/register',
  '/login',
  '/legal',
  CANCEL_PATH,
  BLOG_PATH,
  ...CANCEL_GUIDES.map(guidePath),
  ...articles.map((article) => `${BLOG_PATH}/${article.slug}`),
]);

describe('blog content', () => {
  it('has a readable plan with unique, address-safe slugs and real link targets', () => {
    expect(plan.length).toBeGreaterThan(0);
    const slugs = plan.map((topic) => topic.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const topic of plan) {
      expect(topic.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(topic.title, topic.slug).toBeTruthy();
      expect(topic.angle, topic.slug).toBeTruthy();
      expect(
        sitePages.has(topic.link_to),
        `${topic.slug} → ${topic.link_to}`,
      ).toBe(true);
    }
  });

  it('picks the first planned article that is not written yet', () => {
    const next = nextTopic();
    const written = new Set(articles.map((article) => article.slug));
    expect(next?.slug ?? null).toBe(
      plan.find((t) => !written.has(t.slug))?.slug ?? null,
    );
  });

  it.each(articles.map((article) => [article.slug, article] as const))(
    '%s links only to pages that exist',
    (_slug, article) => {
      for (const href of internalLinks(article.body)) {
        expect(sitePages.has(href.replace(/\/$/, '') || '/'), href).toBe(true);
      }
    },
  );

  it.each(articles.map((article) => [article.slug, article] as const))(
    '%s has a usable title and description and no top-level heading',
    (_slug, article) => {
      expect(article.title.length).toBeLessThanOrEqual(90);
      expect(article.description.length).toBeGreaterThanOrEqual(50);
      expect(article.description.length).toBeLessThanOrEqual(200);
      expect(article.body).not.toMatch(/^# /m);
    },
  );
});
