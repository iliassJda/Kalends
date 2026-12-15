'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { WITHDRAWAL_WAIVER } from '@/lib/core/legal';
import { Icon } from '../signs';
import { FREE_LAUNCH, paidSummary, PLUS, type PlanView } from '@/lib/core/plan';
import {
  openBillingPortal,
  startCheckout,
  type PlanState,
} from './plan-actions';

const FREE_FEATURES = [
  'Unlimited items and reminders',
  'Email and phone notifications',
  'Spending totals and price-rise alerts',
  'How-to-cancel guides',
  'Calendar sync',
];

function Features({ onYellow = false }: { onYellow?: boolean }) {
  return (
    <ul className="grid gap-2 text-[15px]">
      {PLUS.features.map((f) => (
        <li key={f} className="flex items-start gap-2.5">
          <Icon
            name="check"
            className={`mt-0.5 size-4 flex-none ${onYellow ? '' : 'text-(--st-yellow)'}`}
          />
          {f}
        </li>
      ))}
    </ul>
  );
}

function ManageBilling({
  label,
  onYellow = false,
}: {
  label: string;
  onYellow?: boolean;
}) {
  const [state, action, pending] = useActionState<PlanState, FormData>(
    openBillingPortal,
    {},
  );
  return (
    <form action={action} className="mt-6">
      <button
        type="submit"
        className={onYellow ? 'st-btn-ink' : 'st-btn-outline'}
        disabled={pending}
      >
        {pending ? 'Opening…' : label}
      </button>
      <p
        aria-live="polite"
        className={`mt-3 min-h-5 text-[14px] ${onYellow ? 'font-semibold' : 'text-(--st-dim)'}`}
      >
        {state.message}
      </p>
    </form>
  );
}

function Upgrade({ available }: { available: boolean }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(
    startCheckout,
    {},
  );
  if (!available) {
    return (
      <p className="mt-6 border-t border-(--st-ink)/20 pt-4 text-[15px] font-semibold">
        Upgrading isn’t switched on yet. Check back soon.
      </p>
    );
  }
  return (
    <form action={action} className="mt-6 border-t border-(--st-ink)/20 pt-5">
      <label className="mb-5 flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="startNow"
          required
          className="mt-1 size-4 flex-none accent-(--st-ink)"
        />
        <span className="text-[14px] leading-relaxed">
          {WITHDRAWAL_WAIVER} I agree to the{' '}
          <Link
            href="/legal#terms"
            className="st-focus font-semibold underline decoration-2 underline-offset-4"
          >
            terms
          </Link>
          .
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          name="interval"
          value="year"
          className="st-btn-ink"
          disabled={pending}
        >
          {PLUS.yearly} a year
        </button>
        <button
          type="submit"
          name="interval"
          value="month"
          className="st-btn-ink-outline"
          disabled={pending}
        >
          {PLUS.monthly} a month
        </button>
      </div>
      <p className="mt-4 text-[14px] leading-relaxed text-(--st-ink-soft)">
        Yearly is two months free. No VAT is charged (small-business VAT
        exemption scheme). Cancel any time; Plus stays until the end of the
        period you paid for.
      </p>
      <p aria-live="polite" className="mt-2 min-h-5 text-[14px] font-semibold">
        {pending ? 'Opening the payment page…' : state.message}
      </p>
    </form>
  );
}

export function PlanSection({
  plan,
  hasBilling,
  available,
  welcome,
}: {
  plan: PlanView;
  /** Whether there's a Stripe customer to open the billing portal for. */
  hasBilling: boolean;
  available: boolean;
  welcome: boolean;
}) {
  if (plan.kind === 'paid') {
    return (
      <div className="st-on-yellow rounded-[3px] bg-(--st-yellow) p-6 text-(--st-ink) sm:p-7">
        {welcome && (
          <p role="status" className="mb-4 text-[15px] font-semibold">
            Welcome to {PLUS.name}. Everything below is switched on.
          </p>
        )}
        <p className="st-heading text-[34px]">You’re on {PLUS.name}</p>
        <p className="mt-2 text-[16px] font-semibold">{paidSummary(plan)}</p>
        {plan.paymentFailed && (
          <p className="mt-3 border-l-2 border-(--st-ink) pl-3 text-[15px] font-semibold">
            Your last payment didn’t go through. Update your card to keep{' '}
            {PLUS.name}.
          </p>
        )}
        <div className="mt-5">
          <Features onYellow />
        </div>
        <p className="mt-4 text-[14px] leading-relaxed text-(--st-ink-soft)">
          Your household, if you start one, is covered too.
        </p>
        <ManageBilling
          onYellow
          label={plan.paymentFailed ? 'Update your card' : 'Manage billing'}
        />
      </div>
    );
  }

  if (plan.kind === 'early') {
    return (
      <div className="st-on-yellow rounded-[3px] bg-(--st-yellow) p-6 text-(--st-ink) sm:p-7">
        <p className="st-heading text-[34px]">You’re on {PLUS.name}, free</p>
        <p className="mt-2 text-[16px] font-semibold">
          You joined while Kalends is free to use, so {PLUS.name} stays free for
          you for good, also once paid plans start.
        </p>
        <div className="mt-5">
          <Features onYellow />
        </div>
        <p className="mt-4 text-[14px] leading-relaxed text-(--st-ink-soft)">
          Your household, if you start one, is covered too.
        </p>
        {hasBilling && <ManageBilling onYellow label="Past invoices" />}
      </div>
    );
  }

  if (plan.kind === 'household') {
    return (
      <div className="rounded-[3px] border border-(--st-yellow) p-6">
        <p className="text-[17px] font-semibold">
          You have {PLUS.name} through {plan.householdName}.
        </p>
        <div className="mt-4">
          <Features />
        </div>
        <p className="mt-4 text-[14px] leading-relaxed text-(--st-dim)">
          The person who manages your household pays for it. If you leave the
          household, you’re back on the free plan.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <div className="rounded-[3px] border border-(--st-rule) p-6">
        <p className="st-heading text-[28px]">Free</p>
        <p className="mt-1 text-[14px] text-(--st-dim)">What you have now</p>
        <ul className="mt-5 grid gap-2 text-[15px] text-(--st-dim)">
          {FREE_FEATURES.map((f) => (
            <li key={f} className="flex items-start gap-2.5">
              <Icon
                name="check"
                className="mt-0.5 size-4 flex-none text-(--st-white)"
              />
              {f}
            </li>
          ))}
        </ul>
        {hasBilling && <ManageBilling label="Past invoices" />}
      </div>
      <div className="st-on-yellow rounded-[3px] bg-(--st-yellow) p-6 text-(--st-ink)">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className="st-heading text-[28px]">{PLUS.name}</p>
          {!FREE_LAUNCH && (
            <p className="text-[15px] font-semibold">
              {PLUS.monthly} a month or {PLUS.yearly} a year
            </p>
          )}
        </div>
        <p className="mt-1 text-[14px] text-(--st-ink-soft)">
          Everything in Free, and Kalends reads things for you:
        </p>
        <div className="mt-5">
          <Features onYellow />
        </div>
        {welcome ? (
          <p role="status" className="mt-6 text-[15px] font-semibold">
            Thanks! Your payment is being confirmed. Reload this page in a
            moment.
          </p>
        ) : (
          <Upgrade available={available} />
        )}
      </div>
    </div>
  );
}
