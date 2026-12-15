import 'server-only';
import Stripe from 'stripe';
import {
  FREE_LAUNCH,
  fromUnix,
  isPaying,
  type Interval,
} from '@/lib/core/plan';
import { supabaseAdmin as db } from './supabase';

let client: Stripe | null = null;

/** The Stripe client, or null until Stripe is configured. */
export function stripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

/** The Stripe price for each billing interval, set in the environment. */
export function priceFor(interval: Interval): string | null {
  return (
    (interval === 'year'
      ? process.env.STRIPE_PRICE_YEARLY
      : process.env.STRIPE_PRICE_MONTHLY) ?? null
  );
}

/**
 * Whether people can upgrade yet: sales are switched on with
 * PLUS_CHECKOUT_OPEN=true, and Stripe and both prices are set. Without the
 * switch nobody can start a new subscription, even with Stripe configured;
 * existing customers keep the billing portal and webhooks keep syncing.
 * Never during the free launch.
 */
export function billingAvailable(): boolean {
  return Boolean(
    !FREE_LAUNCH &&
    process.env.PLUS_CHECKOUT_OPEN === 'true' &&
    stripe() &&
    process.env.STRIPE_PRICE_MONTHLY &&
    process.env.STRIPE_PRICE_YEARLY,
  );
}

/** Whether someone has Plus, their own or through their household. */
export async function hasPlus(userId: string): Promise<boolean> {
  const { data, error } = await db.rpc('has_plus', { uid: userId });
  return !error && data === true;
}

/**
 * Copies a Stripe subscription onto the person's billing row. The row is
 * found by the Stripe customer, which checkout stored against the person.
 */
export async function syncSubscription(
  sub: Stripe.Subscription,
): Promise<void> {
  const customerId =
    typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const item = sub.items.data[0];
  const interval = item?.price.recurring?.interval;

  const { data: row } = await db
    .from('billing')
    .select('user_id, stripe_subscription_id, status')
    .eq('stripe_customer_id', customerId)
    .maybeSingle();
  if (!row) {
    console.error('Stripe subscription for an unknown customer');
    return;
  }
  // Another subscription only takes over the row once it's live, so an old
  // or abandoned one can't overwrite the one that counts.
  if (
    row.stripe_subscription_id &&
    row.stripe_subscription_id !== sub.id &&
    !isPaying(sub.status)
  ) {
    return;
  }

  const { error } = await db
    .from('billing')
    .update({
      stripe_subscription_id: sub.id,
      status: sub.status,
      plan_interval:
        interval === 'year' || interval === 'month' ? interval : null,
      current_period_end: fromUnix(item?.current_period_end),
      cancel_at_period_end: sub.cancel_at_period_end || sub.cancel_at !== null,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', row.user_id);
  if (error) throw new Error(`Billing update failed: ${error.message}`);
}

/**
 * Ends someone's billing at Stripe before their account is deleted:
 * deleting the customer cancels any subscription straight away.
 * Returns false if it couldn't, so nothing else is deleted either.
 */
export async function deleteBillingFor(userId: string): Promise<boolean> {
  const { data: row } = await db
    .from('billing')
    .select('stripe_customer_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (!row) return true;
  const s = stripe();
  if (!s) return false;
  try {
    await s.customers.del(row.stripe_customer_id);
    return true;
  } catch (err) {
    // Already gone at Stripe is fine.
    return (
      err instanceof Stripe.errors.StripeInvalidRequestError &&
      err.code === 'resource_missing'
    );
  }
}
