import { addDays, addMonths, type LocalDate } from './dates';
import { formatAmount } from './format';
import { KIND_LABELS, type ItemKind } from './items';
import { nextOccurrence, occurrence, type RecurrenceUnit } from './recurrence';
import { site } from './site';

export type FeedItem = {
  id: string;
  kind: ItemKind;
  name: string;
  key_date: LocalDate;
  recurrence_unit: RecurrenceUnit | null;
  recurrence_interval: number | null;
  amount: number | null;
  currency: string;
  unused_since: string | null;
};

/** How far back and ahead a feed reaches, and a cap for very frequent items. */
const DAYS_BACK = 90;
const MONTHS_AHEAD = 12;
const MAX_PER_ITEM = 60;

const VERB: Record<ItemKind, string> = {
  subscription: 'renews',
  document: 'expires',
  contract: 'renews or ends',
};

/**
 * The dates an item shows up on in the calendar: every occurrence from three
 * months ago to a year ahead, and always the next one, even if it is years
 * away (a passport that expires in 2033 still belongs in the calendar).
 */
export function feedDates(item: FeedItem, today: LocalDate): LocalDate[] {
  const recurrence =
    item.recurrence_unit && item.recurrence_interval
      ? { unit: item.recurrence_unit, interval: item.recurrence_interval }
      : null;
  if (!recurrence) return [item.key_date];

  const from = addDays(today, -DAYS_BACK);
  const until = addMonths(today, MONTHS_AHEAD);
  const first = nextOccurrence(item.key_date, recurrence, from);
  if (!first) return [];

  const dates: LocalDate[] = [first];
  // Find which step `first` is, so later dates are computed from the anchor.
  let n = 0;
  while (occurrence(item.key_date, recurrence, n) < first) n++;
  for (;;) {
    n++;
    const next = occurrence(item.key_date, recurrence, n);
    if (next > until || dates.length >= MAX_PER_ITEM) break;
    dates.push(next);
  }
  return dates;
}

/** Escapes a TEXT value (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

const encoder = new TextEncoder();

/** Folds a content line at 75 octets without splitting a character. */
export function foldLine(line: string): string {
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let size = 0;
  let limit = 75;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > limit) {
      parts.push(current);
      current = '';
      size = 0;
      limit = 74; // continuation lines start with a space
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const compactDate = (date: LocalDate) => date.replace(/-/g, '');

function compactStamp(now: Date): string {
  return now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

export type CalendarInput = {
  items: FeedItem[];
  /** The person's local date. */
  today: LocalDate;
  appUrl: string;
  now?: Date;
};

/** The whole feed as an iCalendar file of all-day events. */
export function buildCalendar(input: CalendarInput): string {
  const { items, today } = input;
  const base = input.appUrl.replace(/\/+$/, '');
  const stamp = compactStamp(input.now ?? new Date());

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${site.name}//Calendar feed//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${site.name}`,
    `X-WR-CALDESC:${escapeText('Renewals, expiry dates and charges you track in Kalends.')}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
  ];

  for (const item of items) {
    const url = `${base}/app/items/${item.id}`;
    const details = [
      item.amount !== null ? formatAmount(item.amount, item.currency) : null,
      KIND_LABELS[item.kind],
      item.unused_since ? 'Marked as no longer used' : null,
    ].filter(Boolean);
    const description = `${details.join(' · ')}\nOpen in ${site.name}: ${url}`;

    for (const date of feedDates(item, today)) {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${item.id}-${compactDate(date)}@kalends.me`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${compactDate(date)}`,
        `DTEND;VALUE=DATE:${compactDate(addDays(date, 1))}`,
        `SUMMARY:${escapeText(`${item.name} ${VERB[item.kind]}`)}`,
        `DESCRIPTION:${escapeText(description)}`,
        `URL:${url}`,
        'TRANSP:TRANSPARENT',
        'END:VEVENT',
      );
    }
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** A feed link token: 32 random bytes, URL-safe. */
export function isFeedToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{40,64}$/.test(value);
}
