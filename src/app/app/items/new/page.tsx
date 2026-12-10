import Link from 'next/link';
import { redirect } from 'next/navigation';
import { findMatchingItem } from '@/lib/core/matching';
import { findPreset, PRESETS } from '@/lib/core/presets';
import { describeReminderDays } from '@/lib/core/settings';
import { requireUser } from '@/lib/server/auth';
import { NewItemFlow } from './new-item-flow';

// Reading a document with Gemini can take a while.
export const maxDuration = 60;

export default async function NewItemPage(props: PageProps<'/app/items/new'>) {
  const query = await props.searchParams;
  const preset = findPreset(query.preset);
  const forwardedId =
    typeof query.forwarded === 'string' ? query.forwarded : null;
  const { supabase, id } = await requireUser();
  const [
    { data: defaults },
    { data: forwarded },
    { data: items },
    { data: membership },
    { data: plus },
  ] = await Promise.all([
    supabase.from('reminder_rules').select('days_before').is('item_id', null),
    forwardedId && /^[0-9a-f-]{36}$/.test(forwardedId)
      ? supabase
          .from('forwarded_emails')
          .select('id, subject, status, fields, confident')
          .eq('id', forwardedId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    forwardedId
      ? supabase.from('items').select('id, kind, name')
      : Promise.resolve({ data: null }),
    supabase
      .from('household_members')
      .select('households(name)')
      .eq('user_id', id)
      .maybeSingle(),
    supabase.rpc('my_plus'),
  ]);
  const read =
    forwarded?.status === 'read'
      ? (forwarded.fields as Record<string, string> | null)
      : null;
  // A receipt for something already tracked updates that item instead,
  // unless the person chose to add it as a new one.
  const match =
    read && query.new !== '1' ? findMatchingItem(items ?? [], read) : null;
  if (forwarded && match) {
    redirect(`/app/items/${match.id}?forwarded=${forwarded.id}`);
  }

  return (
    <div className="max-w-xl">
      <h1 className="st-heading mb-8 text-[44px] sm:text-[56px]">
        Add an item
      </h1>

      <NewItemFlow
        key={forwarded?.id ?? preset?.id ?? 'blank'}
        userId={id}
        plus={plus === true}
        household={
          membership?.households ? { name: membership.households.name } : null
        }
        defaultsLabel={describeReminderDays(
          (defaults ?? []).map((r) => r.days_before),
        )}
        initial={{
          kind: preset?.kind ?? 'subscription',
          name: preset?.name ?? '',
          repeat: preset?.repeat ?? '1-month',
          currency: 'EUR',
          ...(read ?? {}),
          ...(forwarded ? { forwardedId: forwarded.id } : {}),
        }}
        forwarded={
          forwarded
            ? {
                subject: forwarded.subject,
                read: Boolean(read),
                confident: forwarded.confident,
              }
            : null
        }
        presets={
          <div>
            <h2 className="st-label mb-3">Or start from a common one</h2>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <Link
                  key={p.id}
                  href={`/app/items/new?preset=${p.id}`}
                  aria-current={p.id === preset?.id ? 'true' : undefined}
                  className="st-chip aria-[current=true]:border-(--st-yellow) aria-[current=true]:text-(--st-yellow)"
                >
                  {p.name}
                </Link>
              ))}
            </div>
          </div>
        }
      />
    </div>
  );
}
