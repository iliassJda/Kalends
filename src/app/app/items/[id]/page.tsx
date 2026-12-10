import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatLocalDate } from '@/lib/core/format';
import { describePriceChange, receiptUpdate } from '@/lib/core/matching';
import { findCancelGuide } from '@/lib/core/cancel-guides';
import { repeatValue } from '@/lib/core/items';
import { describeReminderDays } from '@/lib/core/settings';
import { requireUser } from '@/lib/server/auth';
import { deleteItem, removeDocument, updateItem } from '../actions';
import { DeleteButton } from '../delete-button';
import { CancelGuideSection } from './cancel-guide';
import { ItemForm } from '../item-form';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditItemPage(
  props: PageProps<'/app/items/[id]'>,
) {
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();
  const query = await props.searchParams;
  const forwardedId =
    typeof query.forwarded === 'string' && UUID.test(query.forwarded)
      ? query.forwarded
      : null;

  const { supabase } = await requireUser();
  const [{ data: item }, { data: rules }, { data: forwarded }] =
    await Promise.all([
      supabase.from('items').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('reminder_rules')
        .select('item_id, days_before')
        .or(`item_id.is.null,item_id.eq.${id}`),
      forwardedId
        ? supabase
            .from('forwarded_emails')
            .select('id, subject, status, fields')
            .eq('id', forwardedId)
            .eq('status', 'read')
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
  if (!item) notFound();

  // Opened from a forwarded receipt: its date and price fill the form.
  const update = forwarded
    ? receiptUpdate(
        {
          keyDate: item.key_date,
          amount: item.amount,
          currency: item.currency,
        },
        (forwarded.fields ?? {}) as Record<string, string>,
      )
    : null;

  const cancelGuide = findCancelGuide(item.name);
  const own = (rules ?? []).filter((r) => r.item_id === item.id);
  const defaults = (rules ?? []).filter((r) => r.item_id === null);

  return (
    <div className="max-w-xl">
      <h1 className="st-heading mb-10 text-[44px] sm:text-[56px]">
        {item.name}
      </h1>
      {forwarded && update && (
        <div
          role="status"
          className={`mb-10 rounded-[3px] border px-4 py-3 text-[15px] leading-relaxed ${
            update.price && update.price.to > update.price.from
              ? 'border-(--st-amber)'
              : 'border-(--st-rule)'
          }`}
        >
          <p>
            {`Updated from your forwarded email${forwarded.subject ? ` “${forwarded.subject}”` : ''}.`}{' '}
            {update.olderReceipt
              ? `It’s an older receipt, so the date stays ${formatLocalDate(update.keyDate)}.`
              : `Next date ${formatLocalDate(update.keyDate)}.`}{' '}
            {update.price &&
              `The price went ${describePriceChange(update.price)}.`}{' '}
            Check each field before you save.
          </p>
          <p className="mt-2">
            <Link
              href={`/app/items/new?forwarded=${forwarded.id}&new=1`}
              className="st-focus font-semibold underline underline-offset-4"
            >
              It’s something else? Add it as a new item
            </Link>
          </p>
        </div>
      )}
      <ItemForm
        key={forwarded?.id ?? 'item'}
        action={updateItem.bind(null, item.id)}
        submitLabel={forwarded ? 'Update item' : 'Save changes'}
        defaultsLabel={describeReminderDays(defaults.map((r) => r.days_before))}
        initial={{
          kind: item.kind,
          name: item.name,
          keyDate: update?.keyDate ?? item.key_date,
          repeat: repeatValue(item.recurrence_unit, item.recurrence_interval),
          amount:
            (update ? update.amount : item.amount) === null
              ? ''
              : String(update ? update.amount : item.amount),
          currency: update?.currency ?? item.currency,
          notes: item.notes ?? '',
          unused: item.unused_since ? 'on' : '',
          unusedSince: item.unused_since ?? '',
          reminderMode: own.length > 0 ? 'custom' : 'default',
          reminderDays: own.map((r) => r.days_before).join(','),
          ...(forwarded ? { forwardedId: forwarded.id } : {}),
        }}
      />
      {item.kind !== 'document' && cancelGuide && (
        <CancelGuideSection
          guide={cancelGuide}
          unused={Boolean(item.unused_since)}
        />
      )}

      {item.file_path && (
        <section
          aria-labelledby="document-heading"
          className="mt-14 border-t border-(--st-rule) pt-6"
        >
          <h2 id="document-heading" className="st-heading text-[26px]">
            Document
          </h2>
          <p className="mt-2 text-[15px] text-(--st-dim)">
            Stored privately. Links to it expire after a minute.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <a
              href={`/app/items/${item.id}/document`}
              target="_blank"
              rel="noopener noreferrer"
              className="st-btn-outline"
            >
              Open the document
            </a>
            <form action={removeDocument.bind(null, item.id)}>
              <button
                type="submit"
                className="st-focus text-[15px] font-semibold text-(--st-dim) underline-offset-4 hover:text-(--st-white) hover:underline"
              >
                Delete the file, keep the item
              </button>
            </form>
          </div>
        </section>
      )}
      <form
        action={deleteItem.bind(null, item.id)}
        className="mt-14 border-t border-(--st-rule) pt-6"
      >
        <DeleteButton name={item.name} />
      </form>
    </div>
  );
}
