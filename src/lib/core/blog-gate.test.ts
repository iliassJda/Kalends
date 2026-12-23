import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// Plain JavaScript, shared with the blog review workflow.
import { READY, reasonsToWait } from '../../../scripts/blog-gate.mjs';
import { BLOG_DIR } from '../../../scripts/blog-plan.mjs';

const article = (extra = '') =>
  `---\ntitle: "T"\n---\n\n${'word '.repeat(1000)}\n\n[a](https://ibz.be/) and [b](/register)\n${extra}`;
const review = `${READY}\n\n### Optional\n\n- Shorter title.\n`;

describe('reasonsToWait', () => {
  it('lets a clean article with a ready verdict through', () => {
    expect(reasonsToWait(article(), review)).toEqual([]);
  });

  it.each([
    '',
    '**Verdict: merge after the fixes below**',
    '**Verdict: needs rework**',
    '**Verdict: not ready to merge**',
    `Almost there.\n${READY}`,
    `${READY} once the fee is fixed`,
  ])('waits when the first line is %j', (text) => {
    expect(reasonsToWait(article(), text)).toHaveLength(1);
  });

  it('waits when a ready review still lists a must-fix', () => {
    expect(
      reasonsToWait(article(), `${READY}\n\n### Must fix\n\n- The fee.`),
    ).toHaveLength(1);
  });

  it('waits on VERIFY notes, HTML and odd links', () => {
    for (const extra of [
      'VERIFY: the fee',
      '<script>alert(1)</script>',
      '<img src=x onerror=alert(1)>',
      '<!-- hidden -->',
      '[x](javascript:alert(1))',
      '[x](//evil.example)',
      '[x](http://ibz.be)',
      '[x]: javascript:alert(1)',
    ]) {
      expect(reasonsToWait(article(extra), review), extra).toHaveLength(1);
    }
  });

  it('waits when the article is far too short or long', () => {
    expect(reasonsToWait('---\ntitle: "T"\n---\nHi', review)).toHaveLength(1);
    expect(reasonsToWait(article('w '.repeat(1500)), review)).toHaveLength(1);
  });

  it.each(readdirSync(BLOG_DIR).filter((name) => name.endsWith('.md')))(
    'would have let the published %s through',
    (name) => {
      const text = readFileSync(path.join(BLOG_DIR, name), 'utf8');
      expect(reasonsToWait(text, review)).toEqual([]);
    },
  );
});
