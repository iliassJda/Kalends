import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { seller, VAT_EXEMPTION_NOTICE } from '@/lib/core/legal';
import { FREE_LAUNCH, PLUS } from '@/lib/core/plan';
import { site } from '@/lib/core/site';
import { Wordmark } from '../wordmark';

export const metadata: Metadata = {
  title: 'Legal notice, terms and privacy',
  alternates: { canonical: '/legal' },
  description: `Who runs ${site.name}, the terms for using it and how your data is handled.`,
};

/** When these texts last changed. Update it with every change. */
const UPDATED = '23 December 2026';

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-6 border-t border-(--st-rule) pt-10"
    >
      <h2 id={`${id}-heading`} className="st-heading mb-6 text-[34px]">
        {title}
      </h2>
      <div className="legal grid gap-4 text-[16px] leading-relaxed text-(--st-dim) [&_h3]:mt-4 [&_h3]:text-[18px] [&_h3]:font-semibold [&_h3]:text-(--st-white) [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-(--st-white)">
        {children}
      </div>
    </section>
  );
}

const mail = (
  <a
    href={`mailto:${seller.email}`}
    className="font-semibold text-(--st-white) underline decoration-(--st-yellow) underline-offset-4"
  >
    {seller.email}
  </a>
);

export default function LegalPage() {
  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-24 sm:px-8">
      <header className="flex items-center justify-between py-5">
        <Link href="/" className="text-[28px] leading-none">
          <Wordmark />
          <span className="sr-only"> home</span>
        </Link>
      </header>

      <h1 className="st-heading mt-8 text-[44px] sm:text-[56px]">
        Legal notice, terms and privacy
      </h1>
      <p className="mt-3 text-[15px] text-(--st-dim)">
        Last updated {UPDATED}.
      </p>
      <nav aria-label="On this page" className="mt-6 mb-12">
        <ul className="flex flex-wrap gap-2">
          {[
            ['#notice', 'Legal notice'],
            ['#terms', 'Terms'],
            ['#privacy', 'Privacy'],
          ].map(([href, label]) => (
            <li key={href}>
              <a href={href} className="st-chip">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid gap-16">
        <Section id="notice" title="Legal notice">
          <p>
            {site.name} is run by <strong>{seller.name}</strong>, a sole
            proprietorship registered in Belgium.
          </p>
          <ul>
            <li>Address: {seller.address}</li>
            <li>Enterprise number (KBO): {seller.enterpriseNumber}</li>
            <li>Email: {mail}</li>
            <li>{VAT_EXEMPTION_NOTICE}</li>
          </ul>
        </Section>

        <Section id="terms" title="Terms">
          <h3>What {site.name} is</h3>
          <p>
            {site.name} keeps track of subscriptions, documents and contracts
            and reminds you before something charges you, expires or renews.
            These terms apply between you and {seller.name} when you create an
            account. You need to be at least 16.
          </p>

          <h3>Reminders are a help, not a guarantee</h3>
          <p>
            We work hard to send every reminder on time, but email and
            notifications can be delayed or blocked by things outside our
            control, and the dates come from what you enter (or what you confirm
            after a scan or a forwarded email). You stay responsible for your
            own deadlines, contracts and payments.
          </p>

          <h3>Free and Plus</h3>
          {FREE_LAUNCH ? (
            <p>
              {site.name} is free to use while {PLUS.name} isn’t on sale yet,
              and that includes {PLUS.name}:{' '}
              {PLUS.features.map((f) => f.toLowerCase()).join(', ')}. If you
              create your account before paid plans start, {PLUS.name} stays
              free for you for as long as you keep that account, and we won’t
              ask you to pay for it. When paid plans start, the terms below
              apply to people who join after that.
            </p>
          ) : (
            <p>
              Your account stays on {PLUS.name} at no cost if you created it
              before paid plans started.
            </p>
          )}
          <p>
            Tracking and reminders are free, with no limit on items. {site.name}{' '}
            {PLUS.name} costs {PLUS.monthly} a month or {PLUS.yearly} a year and
            adds: {PLUS.features.map((f) => f.toLowerCase()).join(', ')}. No VAT
            is charged: the business uses the Belgian small-business VAT
            exemption scheme. Payments are handled by Stripe.
          </p>
          <p>
            {PLUS.name} renews automatically at the end of each month or year
            until you cancel. You can cancel any time in Settings, and{' '}
            {PLUS.name} then stays on until the end of the period you already
            paid for. If we ever change the price, we tell you by email at least
            30 days before it applies to you, and you can cancel before then.
          </p>
          <p>
            In a shared household, the person who manages it pays for{' '}
            {PLUS.name} and it covers every member. If their {PLUS.name} ends,
            what is already shared keeps working, but nobody new can join.
          </p>

          <h3>Your right of withdrawal</h3>
          <p>
            As a consumer in the EU you normally have 14 days to withdraw from
            an online contract. Because {PLUS.name} starts as soon as you pay,
            we only start it when you ask for that and confirm that you then
            lose the right of withdrawal. That confirmation is repeated on your
            invoice. If you have a problem in your first days, email {mail}{' '}
            anyway; we would rather sort it out.
          </p>

          <h3>Fair use</h3>
          <p>
            Don’t use {site.name} to store anything unlawful, to try to reach
            other people’s data, or to overload the service. Forwarding is
            limited to 20 emails a day. We may suspend an account that breaks
            these rules, after warning you where we can.
          </p>

          <h3>Ending your account</h3>
          <p>
            You can delete your account and all its data in Settings, in one
            step. Doing so cancels {PLUS.name} straight away, without a refund
            for the rest of the period.
          </p>

          <h3>Liability</h3>
          <p>
            We are liable for damage caused by our own intent or gross
            negligence, and for anything else Belgian consumer law makes us
            liable for. Otherwise our liability is limited to what you paid us
            in the 12 months before the damage. Nothing in these terms limits
            your rights as a consumer.
          </p>

          <h3>Changes and disputes</h3>
          <p>
            If these terms change in a way that matters, we email you before the
            change applies. Belgian law applies. If something goes wrong, email{' '}
            {mail} first; if we can’t solve it together, you can go to the
            courts of your place of residence.
          </p>
        </Section>

        <Section id="privacy" title="Privacy">
          <p>
            {seller.name} ({site.name}, {seller.address}) is responsible for
            your personal data. Questions or requests go to {mail}.
          </p>

          <h3>What we keep, and why</h3>
          <ul>
            <li>
              <strong>Your account:</strong> email address and password (stored
              only as a secure hash), or your Google sign-in. To give you an
              account.
            </li>
            <li>
              <strong>Your items and settings:</strong> names, dates,
              recurrence, amounts and their price history, notes, reminder
              choices and time zone. To send you reminders and show your totals.
            </li>
            <li>
              <strong>Documents, if you add any:</strong> kept in private
              storage and only opened through short-lived links. Adding them is
              always optional.
            </li>
            <li>
              <strong>Forwarded emails ({PLUS.name}):</strong> only the subject
              and the details read from it. Never the email itself or its
              attachments.
            </li>
            <li>
              <strong>Phone and browser notifications:</strong> the address your
              browser gives us to deliver them, only if you turn them on.
            </li>
            <li>
              <strong>Billing ({PLUS.name}):</strong> your plan and its status.
              Card details are handled by Stripe and never reach us.
            </li>
            <li>
              <strong>Visitor statistics:</strong> which page was opened, the
              site you came from, your country and region, and your type of
              browser and device. To see which pages are useful. Private links
              and item details are left out of the page addresses.
            </li>
          </ul>
          <p>
            We use all of this only to provide {site.name} to you (the contract
            between us), and billing records also because accounting law
            requires them. The visitor statistics are the exception: we keep
            them because we have a legitimate interest in improving the site.
            They are counted without cookies and are not linked to your account
            or your name. To count visits, Vercel turns each request into a code
            that it discards after 24 hours. We don’t advertise, don’t sell or
            share your data with data brokers, and use no tracking or analytics
            cookies; the only cookies keep you signed in.
          </p>

          <h3>Who helps us run it</h3>
          <ul>
            <li>Supabase: database, sign-in and file storage, in Ireland.</li>
            <li>
              Vercel: hosting, with the app running in Dublin, and visitor
              statistics.
            </li>
            <li>
              Resend: sending reminder emails and receiving forwarded ones.
            </li>
            <li>
              Google (Gemini): reading a document you scan or an email you
              forward, and Google sign-in if you choose it.
            </li>
            <li>Stripe: payments for {PLUS.name}.</li>
            <li>
              Your browser’s push service (for example Google, Apple or
              Mozilla): delivering notifications, if you turn them on.
            </li>
          </ul>
          <p>
            Some of these companies are based in the United States. Where data
            leaves the EU, it is protected by the EU–US Data Privacy Framework
            or the EU’s standard contractual clauses.
          </p>

          <h3>How long we keep it</h3>
          <p>
            As long as you have an account. Scanned files you don’t keep are
            deleted within two days. When you delete your account, everything is
            deleted straight away, except invoices, which accounting law
            requires us to keep for 10 years.
          </p>

          <h3>Your rights</h3>
          <p>
            You can see, correct or delete your data, get a copy of it, object
            to how we use it, or ask us to limit it. Seeing, changing and
            deleting you can do yourself in the app; for a copy or anything
            else, email {mail}. You can also complain to the Belgian Data
            Protection Authority (gegevensbeschermingsautoriteit.be).
          </p>
        </Section>
      </div>
    </div>
  );
}
