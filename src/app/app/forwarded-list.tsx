import Link from 'next/link';
import { formatLocalDate } from '@/lib/core/format';
import { describePriceChange, matchForwarded } from '@/lib/core/matching';
import type { Database } from '@/lib/database.types';
import { dismissForwarded } from './forwarded-actions';

type Forwarded = Pick<
  Database['public']['Tables']['forwarded_emails']['Row'],
  'id' | 'subject' | 'status' | 'fields'
>;

type Item = Pick<
  Database['public']['Tables']['items']['Row'],
  'id' | 'kind' | 'name' | 'key_date' | 'amount' | 'currency'
>;

type Match = ReturnType<typeof matchForwarded<Item>>;

function describe(f: Forwarded, match: Match): string {
  const fields = (f.fields ?? {}) as { name?: string; keyDate?: string };
  if (f.status === 'reading') return 'Reading it now…';
  if (f.status === 'read' && match) {
    const { item, update } = match;
    const date = `Updates your ${item.name}, next date ${formatLocalDate(update.keyDate)}`;
    return update.price
      ? `${date}. Price ${describePriceChange(update.price)}`
      : date;
  }
  if (f.status === 'read' && fields.name) {
    return fields.keyDate
      ? `${fields.name}, next date ${formatLocalDate(fields.keyDate)}`
      : `${fields.name}, no date found`;
  }
  if (f.status === 'failed') return 'Reading it didn’t work this time.';
  return 'We couldn’t find a name or date in it.';
}

/** Forwarded emails waiting for the person to check and add, or dismiss. */
export function ForwardedList({
  items,
  tracked,
}: {
  items: Forwarded[];
  /** The person's items, to spot a receipt for something already tracked. */
  tracked: Item[];
}) {
  if (items.length === 0) return null;
  return (
    <section
      aria-labelledby="forwarded-heading"
      className="mb-12 rounded-[3px] border border-(--st-amber) p-5"
    >
      <h2 id="forwarded-heading" className="st-label mb-2 text-(--st-amber)!">
        Forwarded to you
      </h2>
      <ul>
        {items.map((f) => {
          const match =
            f.status === 'read'
              ? matchForwarded(
                  tracked,
                  f.fields as Record<string, string> | null,
                )
              : null;
          return (
            <li
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-(--st-rule) py-3 last:border-b-0"
            >
              <span className="min-w-0">
                <span className="block truncate text-[16px] font-semibold">
                  {f.subject || 'Forwarded email'}
                </span>
                <span className="block text-[14px] text-(--st-dim)">
                  {describe(f, match)}
                </span>
              </span>
              <span className="flex items-center gap-4">
                {f.status !== 'reading' && (
                  <Link
                    href={`/app/items/new?forwarded=${f.id}`}
                    className="st-btn-outline"
                  >
                    {match
                      ? 'Check and update'
                      : f.status === 'read'
                        ? 'Check and add'
                        : 'Add it yourself'}
                  </Link>
                )}
                <form action={dismissForwarded}>
                  <input type="hidden" name="id" value={f.id} />
                  <button
                    type="submit"
                    className="st-focus py-2 text-[15px] font-semibold text-(--st-dim) underline-offset-4 hover:text-(--st-white) hover:underline"
                  >
                    Dismiss
                  </button>
                </form>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
