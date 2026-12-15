import { describe, expect, it } from 'vitest';
import {
  describePlan,
  fromUnix,
  isPaying,
  paidSummary,
  parseInterval,
  type Billing,
} from './plan';

const billing = (over: Partial<Billing> = {}): Billing => ({
  status: 'active',
  plan_interval: 'month',
  current_period_end: '2027-01-10T08:00:00.000Z',
  cancel_at_period_end: false,
  ...over,
});

describe('isPaying', () => {
  it('counts active, trialing and past-due subscriptions', () => {
    expect(isPaying('active')).toBe(true);
    expect(isPaying('trialing')).toBe(true);
    expect(isPaying('past_due')).toBe(true);
  });

  it('does not count ended or unfinished ones', () => {
    for (const s of [
      'canceled',
      'unpaid',
      'incomplete',
      'incomplete_expired',
      'paused',
    ]) {
      expect(isPaying(s)).toBe(false);
    }
    expect(isPaying(null)).toBe(false);
  });
});

describe('parseInterval', () => {
  it('accepts month and year only', () => {
    expect(parseInterval('month')).toBe('month');
    expect(parseInterval('year')).toBe('year');
    expect(parseInterval('week')).toBeNull();
    expect(parseInterval(null)).toBeNull();
  });
});

describe('describePlan', () => {
  it('is free without billing or a paying household', () => {
    expect(describePlan(null, null)).toEqual({ kind: 'free' });
    expect(
      describePlan(billing({ status: 'canceled' }), {
        name: 'Flat',
        managerPays: false,
      }),
    ).toEqual({ kind: 'free' });
  });

  it('is paid with an active subscription', () => {
    expect(describePlan(billing(), null)).toEqual({
      kind: 'paid',
      interval: 'month',
      until: '10 Jan 2027',
      ending: false,
      paymentFailed: false,
    });
  });

  it('flags a failed payment and a cancelled renewal', () => {
    const plan = describePlan(
      billing({ status: 'past_due', cancel_at_period_end: true }),
      null,
    );
    expect(plan).toMatchObject({ paymentFailed: true, ending: true });
  });

  it('comes from the household when its manager pays', () => {
    expect(describePlan(null, { name: 'Our flat', managerPays: true })).toEqual(
      {
        kind: 'household',
        householdName: 'Our flat',
      },
    );
  });

  it('prefers the person’s own subscription', () => {
    expect(
      describePlan(billing(), { name: 'Our flat', managerPays: true }).kind,
    ).toBe('paid');
  });

  it('is early for people who signed up during the free launch', () => {
    expect(describePlan(null, null, true)).toEqual({ kind: 'early' });
    expect(
      describePlan(
        billing({ status: 'canceled' }),
        { name: 'Our flat', managerPays: true },
        true,
      ),
    ).toEqual({ kind: 'early' });
  });

  it('still shows a subscription an early member pays for', () => {
    expect(describePlan(billing(), null, true).kind).toBe('paid');
  });
});

describe('paidSummary', () => {
  it('names the price and the renewal date', () => {
    const plan = describePlan(billing({ plan_interval: 'year' }), null);
    if (plan.kind !== 'paid') throw new Error('expected paid');
    expect(paidSummary(plan)).toBe('Plus, €30 a year. Renews on 10 Jan 2027.');
  });

  it('says when it ends instead of renewing', () => {
    const plan = describePlan(billing({ cancel_at_period_end: true }), null);
    if (plan.kind !== 'paid') throw new Error('expected paid');
    expect(paidSummary(plan)).toBe(
      'Plus, €3 a month. Ends on 10 Jan 2027; it won’t renew.',
    );
  });
});

describe('fromUnix', () => {
  it('turns Stripe seconds into an ISO timestamp', () => {
    expect(fromUnix(1_800_000_000)).toBe('2027-01-15T08:00:00.000Z');
    expect(fromUnix(null)).toBeNull();
    expect(fromUnix(0)).toBeNull();
  });
});
