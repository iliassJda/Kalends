import type { Metadata } from 'next';
import { requireUser } from '@/lib/server/auth';
import { CalendarSection } from './calendar-section';
import { DeleteAccount } from './delete-account';
import { formatLocalDate } from '@/lib/core/format';
import { describePlan, isPaying } from '@/lib/core/plan';
import {
  billingAvailable,
  stripe,
  syncSubscription,
} from '@/lib/server/billing';
import { supabaseAdmin } from '@/lib/server/supabase';
import { ForwardingSection } from './forwarding-section';
import { HouseholdSection, type HouseholdView } from './household-section';
import { PhoneSection } from './phone-section';
import { PlanSection } from './plan-section';
import { SettingsForm } from './settings-form';

export const metadata: Metadata = { title: 'Settings' };

/**
 * Straight back from Stripe Checkout, the webhook may not have arrived yet:
 * fetch the subscription directly so the page shows Plus at once.
 */
async function syncAfterCheckout(userId: string) {
  const s = stripe();
  const { data: row } = await supabaseAdmin
    .from('billing')
    .select('stripe_customer_id, status')
    .eq('user_id', userId)
    .maybeSingle();
  if (!s || !row || isPaying(row.status)) return;
  try {
    const { data } = await s.subscriptions.list({
      customer: row.stripe_customer_id,
      status: 'all',
      limit: 1,
    });
    if (data[0]) await syncSubscription(data[0]);
  } catch {
    // The webhook will catch up.
  }
}

export default async function SettingsPage(props: PageProps<'/app/settings'>) {
  const query = await props.searchParams;
  const welcome = query.plus === 'welcome';
  const { supabase, id, email } = await requireUser();
  if (welcome) await syncAfterCheckout(id);
  const [
    { data: profile },
    { data: rules },
    { count: deviceCount },
    { data: feed },
    { data: forwarding },
    { data: members },
    { data: invites },
    { data: billing },
    { data: plus },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('time_zone, reminder_time, email_reminders')
      .eq('id', id)
      .maybeSingle(),
    supabase.from('reminder_rules').select('days_before').is('item_id', null),
    supabase
      .from('push_subscriptions')
      .select('id', { count: 'exact', head: true }),
    supabase.from('calendar_feeds').select('token').maybeSingle(),
    supabase.from('forwarding_addresses').select('token').maybeSingle(),
    supabase
      .from('household_members')
      .select('user_id, email, role, households(name)')
      .order('joined_at'),
    supabase
      .from('household_invites')
      .select('id, email, expires_at')
      .is('accepted_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at'),
    supabase
      .from('billing')
      .select('status, plan_interval, current_period_end, cancel_at_period_end')
      .maybeSingle(),
    supabase.rpc('my_plus'),
  ]);
  const me = (members ?? []).find((m) => m.user_id === id);
  const hasPlus = plus === true;
  const plan = describePlan(
    billing,
    me
      ? { name: me.households?.name ?? 'your household', managerPays: hasPlus }
      : null,
  );
  const household: HouseholdView | null = me
    ? {
        name: me.households?.name ?? 'Your household',
        isOwner: me.role === 'owner',
        myId: id,
        members: (members ?? []).map((m) => ({
          userId: m.user_id,
          email: m.email,
          role: m.role,
        })),
        invites: (invites ?? []).map((i) => ({
          id: i.id,
          email: i.email,
          expiresOn: formatLocalDate(i.expires_at.slice(0, 10)),
        })),
      }
    : null;
  const forwardingDomain = process.env.FORWARDING_DOMAIN ?? null;
  const forwardingAddress =
    forwarding && forwardingDomain
      ? `${forwarding.token}@${forwardingDomain}`
      : null;
  const appUrl = (process.env.APP_URL ?? 'http://localhost:3000').replace(
    /\/+$/,
    '',
  );
  const feedUrl = feed ? `${appUrl}/calendar/${feed.token}.ics` : null;

  const timeZone = profile?.time_zone ?? 'Europe/Brussels';
  const zones = Intl.supportedValuesOf('timeZone');
  const timeZones = zones.includes(timeZone) ? zones : [timeZone, ...zones];

  return (
    <div className="max-w-xl">
      <h1 className="st-heading mb-10 text-[44px] sm:text-[56px]">Settings</h1>

      <section id="plan" aria-labelledby="plan-heading" className="scroll-mt-6">
        <h2 id="plan-heading" className="st-heading mb-6 text-[30px]">
          Your plan
        </h2>
        <PlanSection
          plan={plan}
          hasBilling={billing !== null}
          available={billingAvailable()}
          welcome={welcome}
        />
      </section>

      <section
        aria-labelledby="reminders-heading"
        className="mt-16 border-t border-(--st-rule) pt-8"
      >
        <h2 id="reminders-heading" className="st-heading mb-6 text-[30px]">
          Reminders
        </h2>
        <SettingsForm
          timeZones={timeZones}
          initial={{
            timeZone,
            reminderTime: (profile?.reminder_time ?? '09:00').slice(0, 5),
            emailReminders: profile?.email_reminders ?? true,
            defaultDays: (rules ?? []).map((r) => r.days_before),
          }}
        />
      </section>

      <section
        aria-labelledby="phone-heading"
        className="mt-16 border-t border-(--st-rule) pt-8"
      >
        <h2 id="phone-heading" className="st-heading mb-6 text-[30px]">
          On your phone
        </h2>
        <PhoneSection deviceCount={deviceCount ?? 0} />
      </section>

      <section
        aria-labelledby="calendar-heading"
        className="mt-16 border-t border-(--st-rule) pt-8"
      >
        <h2 id="calendar-heading" className="st-heading mb-6 text-[30px]">
          In your calendar
        </h2>
        <CalendarSection feedUrl={feedUrl} />
      </section>

      <section
        aria-labelledby="forwarding-heading"
        className="mt-16 border-t border-(--st-rule) pt-8"
      >
        <h2 id="forwarding-heading" className="st-heading mb-6 text-[30px]">
          Forward a receipt
        </h2>
        <ForwardingSection
          address={forwardingAddress}
          accountEmail={email}
          available={Boolean(forwardingDomain)}
          plus={hasPlus}
        />
      </section>

      <section
        id="household"
        aria-labelledby="household-heading"
        className="mt-16 border-t border-(--st-rule) pt-8"
      >
        <h2 id="household-heading" className="st-heading mb-6 text-[30px]">
          Your household
        </h2>
        <HouseholdSection household={household} plus={hasPlus} />
      </section>

      <section
        aria-labelledby="account-heading"
        className="mt-16 border-t border-(--st-rule) pt-8"
      >
        <h2 id="account-heading" className="st-heading mb-3 text-[30px]">
          Account
        </h2>
        <p className="mb-6 text-[16px] text-(--st-dim)">
          Signed in as{' '}
          <span className="font-semibold text-(--st-white)">{email}</span>.
        </p>
        {email && <DeleteAccount email={email} />}
      </section>
    </div>
  );
}
