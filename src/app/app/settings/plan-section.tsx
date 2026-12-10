'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { WITHDRAWAL_WAIVER } from '@/lib/core/legal';
import { paidSummary, PLUS, type PlanView } from '@/lib/core/plan';
import {
  openBillingPortal,
  startCheckout,
  type PlanState,
} from './plan-actions';

function Features() {
  return (
    <ul className="mt-4 grid gap-1.5 text-[15px]">
      {PLUS.features.map((f) => (
        <li key={f} className="flex gap-2.5">
          <span aria-hidden="true" className="text-(--st-yellow)">
            ■
          </span>
          {f}
        </li>
      ))}
    </ul>
  );
}

function ManageBilling({ label }: { label: string }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(
    openBillingPortal,
    {},
  );
  return (
    <form action={action} className="mt-5">
      <button type="submit" className="st-btn-outline" disabled={pending}>
        {pending ? 'Opening…' : label}
      </button>
      <p
        aria-live="polite"
        className="mt-3 min-h-5 text-[14px] text-(--st-amber)"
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
      <p className="mt-5 text-[15px]">
        Upgrading isn’t switched on yet. Check back soon.
      </p>
    );
  }
  return (
    <form action={action} className="mt-5">
      <label className="mb-4 flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="startNow"
          required
          className="mt-1 size-4 flex-none accent-(--st-yellow)"
        />
        <span className="text-[14px] leading-relaxed">
          {WITHDRAWAL_WAIVER} I agree to the{' '}
          <Link
            href="/legal#terms"
            className="st-focus font-semibold underline decoration-(--st-yellow) underline-offset-4"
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
          className="st-btn"
          disabled={pending}
        >
          {PLUS.yearly} a year
        </button>
        <button
          type="submit"
          name="interval"
          value="month"
          className="st-btn-outline"
          disabled={pending}
        >
          {PLUS.monthly} a month
        </button>
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-(--st-dim)">
        Yearly is two months free. No VAT is charged (small-business VAT
        exemption scheme). Cancel any time; Plus stays until the end of the
        period you paid for.
      </p>
      <p
        aria-live="polite"
        className="mt-2 min-h-5 text-[14px] text-(--st-amber)"
      >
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
      <div className="rounded-[3px] border border-(--st-yellow) p-5">
        {welcome && (
          <p role="status" className="mb-4 text-[15px] font-semibold">
            Welcome to {PLUS.name}. Everything below is switched on.
          </p>
        )}
        <p className="text-[17px] font-semibold">{paidSummary(plan)}</p>
        {plan.paymentFailed && (
          <p className="mt-2 text-[15px] text-(--st-amber)">
            Your last payment didn’t go through. Update your card to keep{' '}
            {PLUS.name}.
          </p>
        )}
        <Features />
        <p className="mt-4 text-[14px] leading-relaxed text-(--st-dim)">
          Your household, if you start one, is covered too.
        </p>
        <ManageBilling
          label={plan.paymentFailed ? 'Update your card' : 'Manage billing'}
        />
      </div>
    );
  }

  return (
    <div className="rounded-[3px] border border-(--st-rule) p-5">
      {plan.kind === 'household' ? (
        <p className="text-[17px] font-semibold">
          You have {PLUS.name} through {plan.householdName}.
        </p>
      ) : (
        <>
          <p className="text-[17px] font-semibold">You’re on the free plan.</p>
          <p className="mt-1 text-[15px] leading-relaxed text-(--st-dim)">
            Tracking, reminders, spending, cancel guides, calendar sync and
            price-rise alerts are free, with no limit on items. {PLUS.name}{' '}
            adds:
          </p>
        </>
      )}
      <Features />
      {plan.kind === 'household' ? (
        <p className="mt-4 text-[14px] leading-relaxed text-(--st-dim)">
          The person who manages your household pays for it. If you leave the
          household, you’re back on the free plan.
        </p>
      ) : welcome ? (
        <p role="status" className="mt-5 text-[15px] text-(--st-amber)">
          Thanks! Your payment is being confirmed. Reload this page in a moment.
        </p>
      ) : (
        <Upgrade available={available} />
      )}
      {hasBilling && plan.kind === 'free' && (
        <ManageBilling label="Past invoices" />
      )}
    </div>
  );
}
