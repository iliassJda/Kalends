import { describe, expect, it } from 'vitest';
import { CANCEL_GUIDES } from './cancel-guides';
import {
  guideBySlug,
  guideHeadline,
  guidePath,
  guideSlug,
  guideStructuredData,
  relatedGuides,
} from './cancel-pages';

describe('cancel pages', () => {
  it('gives every guide a unique, address-safe slug that leads back to it', () => {
    const slugs = CANCEL_GUIDES.map(guideSlug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const guide of CANCEL_GUIDES) {
      expect(guideSlug(guide)).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(guideBySlug(guideSlug(guide))).toBe(guide);
    }
  });

  it('uses readable addresses', () => {
    const byId = (id: string) => CANCEL_GUIDES.find((g) => g.id === id)!;
    expect(guidePath(byId('netflix'))).toBe('/cancel/netflix');
    expect(guidePath(byId('disney'))).toBe('/cancel/disney-plus');
    expect(guidePath(byId('energy'))).toBe('/cancel/electricity-and-gas');
  });

  it('finds nothing for an unknown slug', () => {
    expect(guideBySlug('nope')).toBeNull();
    expect(guideBySlug('')).toBeNull();
  });

  it('names what people search for', () => {
    const byId = (id: string) => CANCEL_GUIDES.find((g) => g.id === id)!;
    expect(guideHeadline(byId('spotify'))).toBe('How to cancel Spotify');
    expect(guideHeadline(byId('telecom'))).toContain('switch');
  });

  it('links each guide to others, never to itself', () => {
    for (const guide of CANCEL_GUIDES) {
      const related = relatedGuides(guide);
      expect(related).toHaveLength(6);
      expect(related).not.toContain(guide);
    }
  });

  it('puts the steps in order in the structured data', () => {
    const guide = CANCEL_GUIDES[0];
    const howTo = guideStructuredData(guide)['@graph'][0] as {
      step: { position: number; text: string }[];
    };
    expect(howTo.step.map((s) => s.text)).toEqual(guide.steps);
    expect(howTo.step.map((s) => s.position)).toEqual(
      guide.steps.map((_, i) => i + 1),
    );
  });
});
