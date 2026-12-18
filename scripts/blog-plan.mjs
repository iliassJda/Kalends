// The blog content plan (content/blog-plan.csv) and which article is next.
//
//   node scripts/blog-plan.mjs next       → the next unwritten article as
//                                           JSON, or nothing when the plan
//                                           is done
//   node scripts/blog-plan.mjs remaining  → how many planned articles are
//                                           not written yet
//
// Used by .github/workflows/blog-autopilot.yml, blog-plan-refill.yml and by
// the content tests.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLAN_FILE = path.join(root, 'content', 'blog-plan.csv');
export const BLOG_DIR = path.join(root, 'content', 'blog');

/** Minimal CSV: commas, double-quoted fields, "" for a quote inside one. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);

  const [header, ...body] = rows;
  return body.map((cells) =>
    Object.fromEntries(
      header.map((key, i) => [key.trim(), (cells[i] ?? '').trim()]),
    ),
  );
}

export function readPlan() {
  return parseCsv(readFileSync(PLAN_FILE, 'utf8'));
}

/**
 * The first article in plan order that has no file in content/blog yet and
 * isn't in `skip` (slugs that already have a draft waiting for review).
 */
export function nextTopic(plan = readPlan(), dir = BLOG_DIR, skip = []) {
  return (
    plan.find(
      (topic) =>
        !skip.includes(topic.slug) &&
        !existsSync(path.join(dir, `${topic.slug}.md`)),
    ) ?? null
  );
}

/** Planned articles that have no file in content/blog yet. */
export function remainingTopics(plan = readPlan(), dir = BLOG_DIR) {
  return plan.filter(
    (topic) => !existsSync(path.join(dir, `${topic.slug}.md`)),
  );
}

if (
  process.argv[1] === fileURLToPath(import.meta.url) &&
  process.argv[2] === 'remaining'
) {
  process.stdout.write(String(remainingTopics().length));
}

if (
  process.argv[1] === fileURLToPath(import.meta.url) &&
  process.argv[2] === 'next'
) {
  // BLOG_SKIP: slugs separated by spaces or new lines.
  const skip = (process.env.BLOG_SKIP ?? '').split(/\s+/).filter(Boolean);
  const topic = nextTopic(readPlan(), BLOG_DIR, skip);
  if (topic) process.stdout.write(JSON.stringify(topic));
}
