import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatAmount, formatLocalDate } from '@/lib/core/format';
import { describePriceChange, receiptUpdate } from '@/lib/core/matching';
import { describeRise, daysAgo, priceRises } from '@/lib/core/prices';
import { findCancelGuide } from '@/lib/core/cancel-guides';
import { todayIn, parseDate, type LocalDate } from '@/lib/core/dates';
import { DATE_LABELS, KIND_LABELS, repeatValue } from '@/lib/core/items';
import { describeRepeat, yearlyCost } from '@/lib/core/spend';
import { buildUpcoming, describeDaysUntil } from '@/lib/core/upcoming';
import { describeReminderDays } from '@/lib/core/settings';
import { requireUser } from '@/lib/server/auth';
import { deleteItem, removeDocument, updateItem } from '../actions';
import { DeleteButton } from '../delete-button';
import { CancelGuideSection } from './cancel-guide';
import { ItemForm } from '../item-form';
import { MuteToggle } from './mute-toggle';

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

  const { supabase, id: me } = await requireUser();
  const [
    { data: item },
    { data: rules },
    { data: forwarded },
    { data: history },
    { data: members },
    { data: mute },
    { data: profile },
  ] = await Promise.all([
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
    supabase
      .from('price_changes')
      .select('item_id, old_amount, new_amount, currency, changed_at')
      .eq('item_id', id)
      .order('changed_at', { ascending: false })
      .limit(24),
    supabase
      .from('household_members')
      .select('user_id, email, households(name)'),
    supabase
      .from('item_mutes')
      .select('item_id')
      .eq('item_id', id)
      .eq('user_id', me)
      .maybeSingle(),
    supabase
      .from('profiles')
      .select('time_zone, reminder_time')
      .eq('id', me)
      .maybeSingle(),
  ]);
  if (!item) notFound();
  const mine = item.user_id === me;
  const household = (members ?? []).find((m) => m.user_id === me)?.households;
  const addedBy = (members ?? []).find((m) => m.user_id === item.user_id);
  const yearAgo = daysAgo(365);
  const [rise] = priceRises(history ?? [], [item], yearAgo);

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

  // The next date and what it costs, for the summary at the top.
  const today = todayIn(profile?.time_zone ?? 'Europe/Brussels');
  const upcoming = buildUpcoming([item], today);
  const entry = [
    ...upcoming.past,
    ...upcoming.week,
    ...upcoming.month,
    ...upcoming.later,
  ][0];
  const nextDate: LocalDate = entry?.date ?? item.key_date;
  const daysUntil = entry?.daysUntil ?? 0;
  const yearly = yearlyCost({
    ...item,
    amount: item.amount === null ? null : Number(item.amount),
  });
  const reminderDays = (own.length > 0 ? own : defaults).map(
    (r) => r.days_before,
  );
  const reminderTime = (profile?.reminder_time ?? '09:00').slice(0, 5);
  const dayTone =
    daysUntil <= 1
      ? 'text-(--st-red)'
      : daysUntil <= 30
        ? 'text-(--st-amber)'
        : 'text-(--st-white)';
  const longDate = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const { year, month, day } = parseDate(nextDate);
  const nextDateLabel = longDate.format(
    new Date(Date.UTC(year, month - 1, day)),
  );
  const hasSide = Boolean(
    (history && history.length > 0) ||
    (item.kind !== 'document' && cancelGuide) ||
    item.file_path,
  );

  return (
    <div>
      <header>
        <h1 className="st-heading text-[44px] sm:text-[56px]">{item.name}</h1>
        {item.household_id && household && (
          <p className="mt-3 text-[15px] leading-relaxed text-(--st-dim)">
            {`Shared with ${household.name}${mine ? '' : `, added by ${addedBy?.email ?? 'someone who left'}`}.`}{' '}
            <MuteToggle itemId={item.id} muted={Boolean(mute)} />
            {mute && ' You won’t get reminders for it; the others still do.'}
          </p>
        )}

        <dl className="mt-8 grid rounded-[3px] border border-(--st-rule) sm:grid-cols-3">
          <div className="px-5 py-4 sm:py-5">
            <dt className="text-[14px] font-semibold text-(--st-dim)">
              {DATE_LABELS[item.kind]}
            </dt>
            <dd className="mt-1.5">
              <span className={`block text-[22px] font-semibold ${dayTone}`}>
                {describeDaysUntil(daysUntil)}
              </span>
              <span className="mt-0.5 block text-[14px] text-(--st-dim)">
                {nextDateLabel}
              </span>
            </dd>
          </div>
          <div className="border-t border-(--st-rule) px-5 py-4 sm:border-t-0 sm:border-l sm:py-5">
            <dt className="text-[14px] font-semibold text-(--st-dim)">Costs</dt>
            <dd className="mt-1.5">
              {item.amount !== null ? (
                <>
                  <span className="st-num block text-[22px] font-semibold">
                    {formatAmount(Number(item.amount), item.currency)}
                    <span className="ml-1.5 text-[14px] font-normal text-(--st-dim)">
                      {describeRepeat(
                        item.recurrence_unit,
                        item.recurrence_interval,
                      ).toLowerCase()}
                    </span>
                  </span>
                  <span className="st-num mt-0.5 block text-[14px] text-(--st-dim)">
                    {yearly === null
                      ? 'One-off'
                      : item.recurrence_unit === 'year'
                        ? `About ${formatAmount(yearly / 12, item.currency)} a month`
                        : `${formatAmount(yearly, item.currency)} a year`}
                  </span>
                </>
              ) : (
                <span className="block text-[17px] text-(--st-dim)">
                  No amount
                </span>
              )}
            </dd>
          </div>
          <div className="border-t border-(--st-rule) px-5 py-4 sm:border-t-0 sm:border-l sm:py-5">
            <dt className="text-[14px] font-semibold text-(--st-dim)">
              Reminders
            </dt>
            <dd className="mt-1.5">
              {mute ? (
                <span className="block text-[17px] font-semibold">
                  Muted for you
                </span>
              ) : (
                <>
                  <span className="block text-[17px] leading-snug font-semibold">
                    {describeReminderDays(reminderDays)}
                  </span>
                  <span className="mt-0.5 block text-[14px] text-(--st-dim)">
                    At {reminderTime}
                    {own.length > 0 ? ', just for this item' : ', your default'}
                  </span>
                </>
              )}
            </dd>
          </div>
        </dl>
      </header>

      <div
        className={`mt-12 grid gap-12 ${hasSide ? 'lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16' : ''}`}
      >
        {hasSide && (
          <aside className="space-y-10 lg:col-start-2 lg:row-start-1">
            {history && history.length > 0 && (
              <section
                aria-labelledby="prices-heading"
                className={`rounded-[3px] border p-5 ${rise ? 'border-(--st-amber)' : 'border-(--st-rule)'}`}
              >
                <h2 id="prices-heading" className="st-heading text-[26px]">
                  {rise ? 'Price went up' : 'Price history'}
                </h2>
                {rise && (
                  <p className="mt-2 text-[15px] font-semibold text-(--st-amber)">
                    {describeRise(rise, item)} over the last 12 months.
                  </p>
                )}
                <ul className="mt-4 text-[15px]">
                  {history.map((h) => (
                    <li
                      key={h.changed_at}
                      className="st-num flex justify-between gap-6 border-t border-(--st-rule) py-2"
                    >
                      <span className="text-(--st-dim)">
                        {formatLocalDate(h.changed_at.slice(0, 10))}
                      </span>
                      <span>
                        {formatAmount(h.old_amount, h.currency)} →{' '}
                        {formatAmount(h.new_amount, h.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {item.kind !== 'document' && cancelGuide && (
              <CancelGuideSection
                guide={cancelGuide}
                unused={Boolean(item.unused_since)}
              />
            )}

            {item.file_path && (
              <section
                aria-labelledby="document-heading"
                className="rounded-[3px] border border-(--st-rule) p-5"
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
                  {mine && (
                    <form action={removeDocument.bind(null, item.id)}>
                      <button
                        type="submit"
                        className="st-focus text-[15px] font-semibold text-(--st-dim) underline-offset-4 hover:text-(--st-white) hover:underline"
                      >
                        Delete the file, keep the item
                      </button>
                    </form>
                  )}
                </div>
              </section>
            )}
          </aside>
        )}

        <div className="max-w-xl min-w-0 lg:col-start-1 lg:row-start-1">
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
          <h2 className="st-heading mb-6 text-[30px]">Details</h2>
          <ItemForm
            key={forwarded?.id ?? 'item'}
            action={updateItem.bind(null, item.id)}
            submitLabel={forwarded ? 'Update item' : 'Save changes'}
            defaultsLabel={describeReminderDays(
              defaults.map((r) => r.days_before),
            )}
            household={mine && household ? { name: household.name } : null}
            initial={{
              kind: item.kind,
              name: item.name,
              keyDate: update?.keyDate ?? item.key_date,
              repeat: repeatValue(
                item.recurrence_unit,
                item.recurrence_interval,
              ),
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
              shared: item.household_id ? 'on' : '',
            }}
          />
          <form
            action={deleteItem.bind(null, item.id)}
            className="mt-14 border-t border-(--st-rule) pt-6"
          >
            <DeleteButton name={item.name} />
          </form>
        </div>
      </div>
    </div>
  );
}
