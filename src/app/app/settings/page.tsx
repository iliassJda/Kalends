import type { Metadata } from 'next';
import { requireUser } from '@/lib/server/auth';
import { CalendarSection } from './calendar-section';
import { DeleteAccount } from './delete-account';
import { todayIn } from '@/lib/core/dates';
import { formatLocalDate } from '@/lib/core/format';
import { describeReminderDays } from '@/lib/core/settings';
import { buildUpcoming } from '@/lib/core/upcoming';
import { SettingsSection, StatusTag, type Status } from '../signs';
import { describePlan, FREE_LAUNCH, isPaying, PLUS } from '@/lib/core/plan';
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
    { data: grant },
    { data: items },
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
    supabase.from('plus_grants').select('reason').maybeSingle(),
    supabase
      .from('items')
      .select('name, key_date, recurrence_unit, recurrence_interval'),
  ]);
  const me = (members ?? []).find((m) => m.user_id === id);
  const hasPlus = plus === true;
  const plan = describePlan(
    billing,
    me
      ? { name: me.households?.name ?? 'your household', managerPays: hasPlus }
      : null,
    grant !== null,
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
  const reminderTime = (profile?.reminder_time ?? '09:00').slice(0, 5);
  const emailReminders = profile?.email_reminders ?? true;
  const defaultDays = (rules ?? []).map((r) => r.days_before);
  const devices = deviceCount ?? 0;

  // Upcoming dates to show the reminder preview on: the person's own items.
  const today = todayIn(timeZone);
  const upcoming = buildUpcoming(items ?? [], today);
  const examples = [...upcoming.week, ...upcoming.month, ...upcoming.later]
    .slice(0, 40)
    .map((e) => ({ name: e.item.name, date: e.date }));

  const statuses: Record<string, Status> = {
    plan:
      plan.kind === 'free'
        ? {
            label: 'Free',
            on: false,
            detail: FREE_LAUNCH
              ? undefined
              : `${PLUS.name} from ${PLUS.monthly} a month`,
          }
        : {
            label: PLUS.name,
            on: true,
            detail:
              plan.kind === 'household'
                ? `Through ${plan.householdName}`
                : plan.kind === 'early'
                  ? 'Free for good'
                  : plan.until
                    ? `${plan.ending ? 'Ends' : 'Renews'} ${plan.until}`
                    : undefined,
          },
    reminders: {
      label: emailReminders || devices > 0 ? 'On' : 'Off',
      on: emailReminders || devices > 0,
      detail: `${reminderTime} · ${describeReminderDays(defaultDays)}`,
    },
    phone: {
      label: devices > 0 ? 'On' : 'Off',
      on: devices > 0,
      detail:
        devices > 0
          ? `Notifications on ${devices} ${devices === 1 ? 'device' : 'devices'}`
          : 'Not set up',
    },
    calendar: {
      label: feedUrl ? 'Linked' : 'Off',
      on: Boolean(feedUrl),
      detail: feedUrl ? 'Your items show in your calendar' : 'Not linked',
    },
    forwarding: !forwardingDomain
      ? { label: 'Soon', on: false, detail: 'Not switched on yet' }
      : !hasPlus
        ? { label: PLUS.name, on: false, plus: true, detail: 'Part of Plus' }
        : {
            label: forwardingAddress ? 'On' : 'Off',
            on: Boolean(forwardingAddress),
            detail: forwardingAddress
              ? 'Your address is ready'
              : 'No address yet',
          },
    household: household
      ? {
          label: `${household.members.length} ${household.members.length === 1 ? 'person' : 'people'}`,
          on: true,
          detail: household.name,
        }
      : !hasPlus
        ? { label: PLUS.name, on: false, plus: true, detail: 'Part of Plus' }
        : { label: 'Off', on: false, detail: 'Not started' },
  };

  const index = [
    { id: 'plan', title: 'Your plan' },
    { id: 'reminders', title: 'Reminders' },
    { id: 'phone', title: 'On your phone' },
    { id: 'calendar', title: 'In your calendar' },
    { id: 'forwarding', title: 'Forward a receipt' },
    { id: 'household', title: 'Your household' },
  ];

  return (
    <div>
      <h1 className="st-heading text-[44px] sm:text-[56px]">Settings</h1>
      <p className="mt-3 max-w-[56ch] text-[16px] leading-relaxed text-(--st-dim)">
        How and when Kalends tells you about your dates, and where else they
        show up.
      </p>

      <div className="mt-10 grid gap-12 lg:mt-14 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-8 border-t border-(--st-rule)">
            {index.map((s) => (
              <li key={s.id} className="border-b border-(--st-rule)">
                <a
                  href={`#${s.id}`}
                  className="st-focus group block py-3.5 pr-1"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="text-[15px] font-semibold group-hover:text-(--st-yellow)">
                      {s.title}
                    </span>
                    <StatusTag status={statuses[s.id]} />
                  </span>
                  {statuses[s.id].detail && (
                    <span className="mt-1 block truncate text-[13px] text-(--st-dim)">
                      {statuses[s.id].detail}
                    </span>
                  )}
                </a>
              </li>
            ))}
            <li className="border-b border-(--st-rule)">
              <a href="#account" className="st-focus group block py-3.5">
                <span className="text-[15px] font-semibold group-hover:text-(--st-yellow)">
                  Account
                </span>
                <span className="mt-1 block truncate text-[13px] text-(--st-dim)">
                  {email}
                </span>
              </a>
            </li>
          </ul>
        </nav>

        <div className="max-w-[680px] min-w-0">
          <SettingsSection
            id="plan"
            icon="ticket"
            title="Your plan"
            status={statuses.plan}
          >
            <PlanSection
              plan={plan}
              hasBilling={billing !== null}
              available={billingAvailable()}
              welcome={welcome}
            />
          </SettingsSection>

          <SettingsSection
            id="reminders"
            icon="bell"
            title="Reminders"
            status={statuses.reminders}
            lead="Choose when you hear about a date. Every item follows these unless you give it its own."
          >
            <SettingsForm
              timeZones={timeZones}
              today={today}
              examples={examples}
              pushOn={devices > 0}
              initial={{
                timeZone,
                reminderTime,
                emailReminders,
                defaultDays,
              }}
            />
          </SettingsSection>

          <SettingsSection
            id="phone"
            icon="phone"
            title="On your phone"
            status={statuses.phone}
            lead="Install Kalends and your reminders arrive as notifications too, at the same time as the emails."
          >
            <PhoneSection deviceCount={devices} />
          </SettingsSection>

          <SettingsSection
            id="calendar"
            icon="calendar"
            title="In your calendar"
            status={statuses.calendar}
            lead="See renewals and expiry dates alongside everything else in Google, Apple or Outlook Calendar. It keeps itself up to date as you add and change items."
          >
            <CalendarSection feedUrl={feedUrl} />
          </SettingsSection>

          <SettingsSection
            id="forwarding"
            icon="forward"
            title="Forward a receipt"
            status={statuses.forwarding}
            lead="Forward an order confirmation, receipt or renewal notice to your own Kalends address. We read the dates and amounts, and you check them before anything is added."
          >
            <ForwardingSection
              address={forwardingAddress}
              accountEmail={email}
              available={Boolean(forwardingDomain)}
              plus={hasPlus}
            />
          </SettingsSection>

          <SettingsSection
            id="household"
            icon="household"
            title="Your household"
            status={statuses.household}
            lead={
              household
                ? undefined
                : 'Share chosen items, like the energy contract or the internet, with a partner or housemates. Everyone in the household gets the reminders for shared items. Everything else stays private to you.'
            }
          >
            <HouseholdSection household={household} plus={hasPlus} />
          </SettingsSection>

          <SettingsSection id="account" icon="person" title="Account">
            <p className="mb-6 text-[16px] text-(--st-dim)">
              Signed in as{' '}
              <span className="font-semibold text-(--st-white)">{email}</span>.
            </p>
            {email && <DeleteAccount email={email} />}
          </SettingsSection>
        </div>
      </div>
    </div>
  );
}
