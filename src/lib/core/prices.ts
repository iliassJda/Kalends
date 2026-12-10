import { formatAmount } from './format';
import type { RecurrenceUnit } from './recurrence';
import { yearlyCost } from './spend';

export type PriceChangeRow = {
  item_id: string;
  old_amount: number;
  new_amount: number;
  currency: string;
  changed_at: string;
};

type PricedItem = {
  id: string;
  amount: number | null;
  currency: string;
  recurrence_unit: RecurrenceUnit | null;
  recurrence_interval: number | null;
};

export type PriceRise = {
  itemId: string;
  from: number;
  to: number;
  currency: string;
  /** When the price last changed. */
  changedAt: string;
  /** How much more it costs over a year; null for one-off items. */
  extraYearly: number | null;
};

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Items that cost more now than at the start of the window: compares the
 * first known price after `since` with what the item costs today, so a rise
 * that was later undone doesn't count.
 */
export function priceRises(
  changes: readonly PriceChangeRow[],
  items: readonly PricedItem[],
  since: Date,
): PriceRise[] {
  const byItem = new Map<string, PriceChangeRow[]>();
  for (const c of changes) {
    if (Date.parse(c.changed_at) < since.getTime()) continue;
    const list = byItem.get(c.item_id) ?? [];
    list.push(c);
    byItem.set(c.item_id, list);
  }

  const rises: PriceRise[] = [];
  for (const item of items) {
    const list = byItem
      .get(item.id)
      ?.filter((c) => c.currency === item.currency)
      .sort((a, b) => Date.parse(a.changed_at) - Date.parse(b.changed_at));
    if (!list?.length || item.amount === null) continue;
    const from = Number(list[0].old_amount);
    const to = Number(item.amount);
    if (round(to) <= round(from)) continue;
    const extra = yearlyCost({
      ...item,
      name: '',
      kind: 'subscription',
      unused_since: null,
      amount: to - from,
    });
    rises.push({
      itemId: item.id,
      from,
      to,
      currency: item.currency,
      changedAt: list[list.length - 1].changed_at,
      extraYearly: extra === null ? null : round(extra),
    });
  }
  return rises.sort((a, b) => (b.extraYearly ?? 0) - (a.extraYearly ?? 0));
}

function per(unit: RecurrenceUnit | null, interval: number | null): string {
  if (!unit || !interval) return '';
  return interval === 1 ? ` a ${unit}` : ` every ${interval} ${unit}s`;
}

/** "Up €3.63 a month, €43.56 more a year" */
export function describeRise(
  rise: PriceRise,
  item: Pick<PricedItem, 'recurrence_unit' | 'recurrence_interval'>,
): string {
  const money = (n: number) => formatAmount(n, rise.currency);
  const step = `Up ${money(round(rise.to - rise.from))}${per(item.recurrence_unit, item.recurrence_interval)}`;
  return rise.extraYearly !== null &&
    !(item.recurrence_unit === 'year' && item.recurrence_interval === 1)
    ? `${step}, ${money(rise.extraYearly)} more a year`
    : step;
}

/** The start of a look-back window, such as the last 90 days. */
export function daysAgo(days: number, now: Date = new Date()): Date {
  return new Date(now.getTime() - days * 86_400_000);
}
