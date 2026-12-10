import type { LocalDate } from './dates';
import { formatAmount } from './format';

/** Words that say what kind of thing it is, not which one. */
const FILLER = new Set([
  'subscription',
  'membership',
  'plan',
  'abonnement',
  'abo',
  'the',
]);

/** Shortest name that may match inside a longer one, so "Pro" never does. */
const MIN_PARTIAL = 4;

function tokens(name: string): string[] {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter((t) => t && !FILLER.has(t));
}

type Matchable = { id: string; kind: string; name: string };

/**
 * The item a forwarded receipt most likely belongs to: same kind, and the
 * same name or one name wholly contained in the other ("Netflix" and
 * "Netflix Standard"). Returns null when nothing fits or two fit equally.
 */
export function findMatchingItem<T extends Matchable>(
  items: readonly T[],
  read: { kind?: string; name?: string } | null | undefined,
): T | null {
  if (!read?.name) return null;
  const wanted = tokens(read.name);
  if (wanted.length === 0) return null;

  let best: T | null = null;
  let bestScore = Infinity;
  let tied = false;
  for (const item of items) {
    if (read.kind && item.kind !== read.kind) continue;
    const have = tokens(item.name);
    if (have.length === 0) continue;
    const [short, long] =
      have.length <= wanted.length ? [have, wanted] : [wanted, have];
    if (!short.every((t) => long.includes(t))) continue;
    if (short.length < long.length && short.join(' ').length < MIN_PARTIAL) {
      continue;
    }
    // Fewer extra words is a closer match; 0 is the same name.
    const score = long.length - short.length;
    if (score < bestScore) {
      best = item;
      bestScore = score;
      tied = false;
    } else if (score === bestScore) {
      tied = true;
    }
  }
  return tied ? null : best;
}

export type PriceChange = { from: number; to: number; currency: string };

export type ReceiptUpdate = {
  keyDate: LocalDate;
  amount: number | null;
  currency: string;
  /** Set when the receipt's date is older than the date already saved. */
  olderReceipt: boolean;
  price: PriceChange | null;
};

function parseAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * What a receipt changes on an item it matched: the next date moves forward
 * (never back), and the amount and currency follow the receipt.
 */
export function receiptUpdate(
  item: { keyDate: LocalDate; amount: number | null; currency: string },
  read: { keyDate?: string; amount?: string; currency?: string },
): ReceiptUpdate {
  const receiptDate = /^\d{4}-\d{2}-\d{2}$/.test(read.keyDate ?? '')
    ? (read.keyDate as LocalDate)
    : null;
  const olderReceipt = receiptDate !== null && receiptDate < item.keyDate;
  const keyDate = receiptDate && !olderReceipt ? receiptDate : item.keyDate;

  const newAmount = parseAmount(read.amount);
  const currency =
    newAmount !== null && read.currency ? read.currency : item.currency;
  const amount = newAmount ?? item.amount;
  const price =
    item.amount !== null &&
    newAmount !== null &&
    currency === item.currency &&
    Math.round(newAmount * 100) !== Math.round(item.amount * 100)
      ? { from: item.amount, to: newAmount, currency }
      : null;

  return { keyDate, amount, currency, olderReceipt, price };
}

/** "up from €18.15 to €21.78", or down. */
export function describePriceChange(price: PriceChange): string {
  const from = formatAmount(price.from, price.currency);
  const to = formatAmount(price.to, price.currency);
  return `${price.to > price.from ? 'up' : 'down'} from ${from} to ${to}`;
}

type StoredItem = Matchable & {
  key_date: LocalDate;
  amount: number | null;
  currency: string;
};

/** The item a read receipt updates, and how its price changed. */
export function matchForwarded<T extends StoredItem>(
  items: readonly T[],
  read: Partial<
    Record<'kind' | 'name' | 'keyDate' | 'amount' | 'currency', string>
  > | null,
): { item: T; update: ReceiptUpdate } | null {
  const item = findMatchingItem(items, read);
  if (!item || !read) return null;
  return {
    item,
    update: receiptUpdate(
      { keyDate: item.key_date, amount: item.amount, currency: item.currency },
      read,
    ),
  };
}
