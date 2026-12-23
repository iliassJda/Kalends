import { describe, expect, it } from 'vitest';
import { analyticsUrl } from './analytics';

const site = 'https://kalends.me';
const record = (path: string) =>
  decodeURI(analyticsUrl(site + path)).slice(site.length);

describe('analyticsUrl', () => {
  it('leaves public pages as they are', () => {
    expect(record('/')).toBe('/');
    expect(record('/blog/kids-id-belgium')).toBe('/blog/kids-id-belgium');
    expect(record('/app/items/new')).toBe('/app/items/new');
  });

  it('hides the secret of an invite link', () => {
    expect(record('/invite/s3cret')).toBe('/invite/[token]');
    for (const page of ['/login', '/register']) {
      expect(record(`${page}?next=%2Finvite%2Fs3cret`)).toBe(page);
      expect(record(`${page}?next=/invite/s3cret`)).toBe(page);
    }
  });

  it('hides item ids and calendar feeds', () => {
    expect(record('/app/items/123?forwarded=9')).toBe('/app/items/[id]');
    expect(record('/calendar/s3cret.ics')).toBe('/calendar/[file]');
  });

  it('keeps campaign tags and drops the rest', () => {
    expect(
      record('/register?utm_source=news&email=a%40b.be&code=1&ref=x#token=2'),
    ).toBe('/register?utm_source=news&ref=x');
  });
});
