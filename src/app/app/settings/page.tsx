import type { Metadata } from 'next';
import { requireUser } from '@/lib/server/auth';
import { CalendarSection } from './calendar-section';
import { DeleteAccount } from './delete-account';
import { formatLocalDate } from '@/lib/core/format';
import { ForwardingSection } from './forwarding-section';
import { HouseholdSection, type HouseholdView } from './household-section';
import { PhoneSection } from './phone-section';
import { SettingsForm } from './settings-form';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const { supabase, id, email } = await requireUser();
  const [
    { data: profile },
    { data: rules },
    { count: deviceCount },
    { data: feed },
    { data: forwarding },
    { data: members },
    { data: invites },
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
  ]);
  const me = (members ?? []).find((m) => m.user_id === id);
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

      <section aria-labelledby="reminders-heading">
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
        <HouseholdSection household={household} />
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
