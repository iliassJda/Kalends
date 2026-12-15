import { formatLocalDate } from './format';

/**
 * Free launch: Kalends can't be sold yet, so prices and checkout are hidden
 * and everyone who signs up gets Plus for good as an early member. Matches
 * private.launch in the database (see the free_launch migration); switch
 * both off together when Plus goes on sale.
 */
export const FREE_LAUNCH = true;

/** Kalends Plus: the paid tier. No VAT: the small-business exemption applies. */
export const PLUS = {
  name: 'Plus',
  monthly: '€3',
  yearly: '€30',
  /** What only Plus includes. Everything else is free. */
  features: [
    'Scan a document or receipt',
    'Forward receipts by email',
    'A shared household of up to 6 people',
  ],
} as const;

export type Interval = 'month' | 'year';

export function parseInterval(value: unknown): Interval | null {
  return value === 'month' || value === 'year' ? value : null;
}

/** Stripe subscription statuses that give Plus. Matches private.pays_for_plus. */
const PAYING = new Set(['active', 'trialing', 'past_due']);

export function isPaying(status: string | null | undefined): boolean {
  return Boolean(status && PAYING.has(status));
}

export type Billing = {
  status: string | null;
  plan_interval: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

export type PlanView =
  | { kind: 'free' }
  /** Plus for good, from signing up during the free launch. */
  | { kind: 'early' }
  | { kind: 'household'; householdName: string }
  | {
      kind: 'paid';
      interval: Interval | null;
      /** Renews on this date, or ends on it when cancelled. */
      until: string | null;
      ending: boolean;
      paymentFailed: boolean;
    };

/** What the person's plan looks like, for the Plan section in Settings. */
export function describePlan(
  billing: Billing | null,
  household: { name: string; managerPays: boolean } | null,
  earlyMember = false,
): PlanView {
  if (billing && isPaying(billing.status)) {
    return {
      kind: 'paid',
      interval: parseInterval(billing.plan_interval),
      until: billing.current_period_end
        ? formatLocalDate(billing.current_period_end.slice(0, 10))
        : null,
      ending: billing.cancel_at_period_end,
      paymentFailed: billing.status === 'past_due',
    };
  }
  if (earlyMember) return { kind: 'early' };
  if (household?.managerPays) {
    return { kind: 'household', householdName: household.name };
  }
  return { kind: 'free' };
}

/** A one-line summary of a paid plan. */
export function paidSummary(plan: Extract<PlanView, { kind: 'paid' }>): string {
  const price =
    plan.interval === 'year'
      ? `${PLUS.yearly} a year`
      : plan.interval === 'month'
        ? `${PLUS.monthly} a month`
        : null;
  const when = plan.until
    ? plan.ending
      ? `Ends on ${plan.until}; it won’t renew.`
      : `Renews on ${plan.until}.`
    : '';
  return [price && `${PLUS.name}, ${price}.`, when].filter(Boolean).join(' ');
}

/** Seconds since 1970, as Stripe sends them, to an ISO timestamp. */
export function fromUnix(seconds: number | null | undefined): string | null {
  return typeof seconds === 'number' && seconds > 0
    ? new Date(seconds * 1000).toISOString()
    : null;
}
