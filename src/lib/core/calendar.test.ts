import { describe, expect, it } from 'vitest';
import {
  buildCalendar,
  escapeText,
  feedDates,
  foldLine,
  isFeedToken,
  type FeedItem,
} from './calendar';

const item = (over: Partial<FeedItem>): FeedItem => ({
  id: 'item-1',
  kind: 'subscription',
  name: 'Netflix',
  key_date: '2026-01-31',
  recurrence_unit: 'month',
  recurrence_interval: 1,
  amount: 12.99,
  currency: 'EUR',
  unused_since: null,
  ...over,
});

describe('feedDates', () => {
  it('lists a monthly item from three months back to a year ahead', () => {
    const dates = feedDates(item({}), '2026-12-10');
    expect(dates[0]).toBe('2026-09-30');
    expect(dates.at(-1)).toBe('2027-11-30');
    expect(dates).toHaveLength(15);
  });

  it('keeps month-end dates anchored to the original day', () => {
    const dates = feedDates(item({}), '2027-01-15');
    expect(dates).toContain('2027-02-28');
    expect(dates).toContain('2027-03-31');
  });

  it('always includes the next occurrence, even years away', () => {
    const passport = item({
      kind: 'document',
      key_date: '2023-06-01',
      recurrence_unit: 'year',
      recurrence_interval: 10,
    });
    expect(feedDates(passport, '2026-12-10')).toEqual(['2033-06-01']);
  });

  it('shows a one-off item on its own date', () => {
    const once = item({ recurrence_unit: null, recurrence_interval: null });
    expect(feedDates(once, '2026-12-10')).toEqual(['2026-01-31']);
  });

  it('caps very frequent items', () => {
    const daily = item({ key_date: '2020-01-01', recurrence_unit: 'day' });
    expect(feedDates(daily, '2026-12-10')).toHaveLength(60);
  });

  it('starts a future recurring item on its first date', () => {
    const later = item({ key_date: '2027-03-01' });
    expect(feedDates(later, '2026-12-10')[0]).toBe('2027-03-01');
  });
});

describe('escapeText', () => {
  it('escapes the characters iCalendar reserves', () => {
    expect(escapeText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne');
  });
});

describe('foldLine', () => {
  it('leaves short lines alone', () => {
    expect(foldLine('SUMMARY:Netflix')).toBe('SUMMARY:Netflix');
  });

  it('folds at 75 octets without splitting characters', () => {
    const line = `SUMMARY:${'é'.repeat(80)}`;
    const folded = foldLine(line);
    const encoder = new TextEncoder();
    for (const part of folded.split('\r\n')) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(folded.replace(/\r\n /g, '')).toBe(line);
  });
});

describe('buildCalendar', () => {
  const ics = buildCalendar({
    items: [
      item({ recurrence_unit: null, recurrence_interval: null }),
      item({
        id: 'item-2',
        kind: 'document',
        name: 'Passport, Belgian',
        key_date: '2027-04-02',
        recurrence_unit: null,
        recurrence_interval: null,
        amount: null,
      }),
    ],
    today: '2026-12-10',
    appUrl: 'https://kalends.me/',
    now: new Date('2026-12-10T08:00:00.000Z'),
  });

  it('is a well-formed calendar with CRLF line endings', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('writes all-day events with stable ids', () => {
    expect(ics).toContain('UID:item-1-20260131@kalends.me');
    expect(ics).toContain('DTSTART;VALUE=DATE:20260131');
    expect(ics).toContain('DTEND;VALUE=DATE:20260201');
    expect(ics).toContain('DTSTAMP:20261210T080000Z');
  });

  it('says what happens and links back to the item', () => {
    expect(ics).toContain('SUMMARY:Netflix renews');
    expect(ics).toContain('SUMMARY:Passport\\, Belgian expires');
    expect(ics).toContain('URL:https://kalends.me/app/items/item-2');
    expect(ics).toContain('€12.99 · Subscription\\nOpen in Kalends');
  });
});

describe('isFeedToken', () => {
  it('accepts long URL-safe tokens only', () => {
    expect(isFeedToken('a'.repeat(43))).toBe(true);
    expect(isFeedToken('short')).toBe(false);
    expect(isFeedToken(`${'a'.repeat(42)}/`)).toBe(false);
  });
});
