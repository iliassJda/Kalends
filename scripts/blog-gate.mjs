// Decides whether a reviewed article may be published without a person
// looking at it. Prints one line per reason to wait and exits 1, or prints
// nothing and exits 0.
//
//   node scripts/blog-gate.mjs <article.md> <review.md>
//
// Used by .github/workflows/blog-review.yml, which also checks that the
// pull request changes nothing but the article and that the tests pass.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const READY = '**Verdict: ready to merge**';

/** The reasons this article has to wait for a person; empty when none. */
export function reasonsToWait(article, review) {
  const reasons = [];

  const verdict = review
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/, 1)[0]
    .trim();
  if (verdict !== READY) {
    reasons.push(
      `The last review doesn't say "ready to merge" but: ${verdict.replaceAll('*', '') || '(nothing)'}`,
    );
  }
  if (/^#+\s*must fix/im.test(review)) {
    reasons.push('The last review still lists something under "Must fix".');
  }

  if (/VERIFY/.test(article)) {
    reasons.push('The article still has a VERIFY note.');
  }
  // The site drops raw HTML, so text inside or around it could go missing.
  if (/<[a-z/!?]/i.test(article)) {
    reasons.push('The article contains HTML, which the blog guide forbids.');
  }
  const targets = [
    ...article.matchAll(/\]\(\s*<?([^)\s>]*)/g),
    ...article.matchAll(/^\s*\[[^\]]+\]:\s*<?([^\s>]*)/gm),
  ].map((match) => match[1]);
  const odd = targets.filter(
    (target) => !/^(https:\/\/|\/(?!\/))/.test(target),
  );
  if (odd.length > 0) {
    reasons.push(`The article has unusual links: ${odd.join(', ')}`);
  }

  const words = article
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
    .split(/\s+/)
    .filter(Boolean).length;
  if (words < 700 || words > 2200) {
    reasons.push(
      `The article has ${words} words, far from the 900 to 1,500 in the guide.`,
    );
  }
  return reasons;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [article, review] = process.argv.slice(2);
  const missing = [article, review].filter((f) => !f || !existsSync(f));
  const reasons = missing.length
    ? [`Missing file: ${missing.join(', ') || 'none given'}`]
    : reasonsToWait(
        readFileSync(article, 'utf8'),
        readFileSync(review, 'utf8'),
      );
  for (const reason of reasons) console.log(reason);
  process.exit(reasons.length ? 1 : 0);
}
