'use server';

import { redirect } from 'next/navigation';
import { invoiceFooter, WITHDRAWAL_WAIVER } from '@/lib/core/legal';
import { isPaying, parseInterval } from '@/lib/core/plan';
import { requireUser } from '@/lib/server/auth';
import { billingAvailable, priceFor, stripe } from '@/lib/server/billing';
import { supabaseAdmin as db } from '@/lib/server/supabase';

export type PlanState = { message?: string };

const appUrl = () =>
  (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

const unavailable: PlanState = {
  message: 'Upgrading isn’t switched on yet. Please check back soon.',
};

/**
 * Printed on every invoice: the seller's details, why no VAT is charged and
 * the waived withdrawal right. Invoices are emailed, so this is also the
 * confirmation on a durable medium that consumer law asks for.
 */
const invoiceSettings = () => ({ footer: invoiceFooter() });

/** The person's Stripe customer, created the first time they upgrade. */
async function customerFor(
  s: NonNullable<ReturnType<typeof stripe>>,
  userId: string,
  email: string | null,
): Promise<{ id: string; status: string | null } | null> {
  const read = () =>
    db
      .from('billing')
      .select('stripe_customer_id, status')
      .eq('user_id', userId)
      .maybeSingle();
  const { data: row } = await read();
  if (row) {
    // Keep the invoice text current for customers created earlier.
    await s.customers.update(row.stripe_customer_id, {
      invoice_settings: invoiceSettings(),
    });
    return { id: row.stripe_customer_id, status: row.status };
  }

  const customer = await s.customers.create({
    email: email ?? undefined,
    metadata: { user_id: userId },
    invoice_settings: invoiceSettings(),
  });
  const { error } = await db
    .from('billing')
    .insert({ user_id: userId, stripe_customer_id: customer.id });
  if (error) {
    // Clicked twice: the other request stored its customer first.
    await s.customers.del(customer.id).catch(() => undefined);
    const { data: again } = await read();
    return again
      ? { id: again.stripe_customer_id, status: again.status }
      : null;
  }
  return { id: customer.id, status: null };
}

/** Sends the person to Stripe Checkout for Plus, monthly or yearly. */
export async function startCheckout(
  _prev: PlanState,
  formData: FormData,
): Promise<PlanState> {
  // Checked here too, so a stale page or a crafted request can't buy while closed.
  if (!billingAvailable()) return unavailable;
  const interval = parseInterval(formData.get('interval'));
  const s = stripe();
  const price = interval && priceFor(interval);
  if (!s || !price) return unavailable;
  // EU consumers have 14 days to withdraw from a contract, unless they ask
  // for the service to start straight away and accept losing that right.
  if (formData.get('startNow') !== 'on') {
    return {
      message:
        'Tick the box to start Plus straight away. Without it we can’t start it.',
    };
  }
  const waivedAt = new Date().toISOString();

  const { id, email } = await requireUser();
  let url: string | null;
  try {
    const customer = await customerFor(s, id, email);
    if (!customer) return { message: 'That didn’t work. Please try again.' };
    if (isPaying(customer.status)) {
      // Already on Plus: change or cancel it in the billing portal instead.
      const portal = await s.billingPortal.sessions.create({
        customer: customer.id,
        return_url: `${appUrl()}/app/settings#plan`,
      });
      url = portal.url;
    } else {
      // No automatic tax: the small-business VAT exemption means no VAT.
      const session = await s.checkout.sessions.create({
        mode: 'subscription',
        customer: customer.id,
        client_reference_id: id,
        line_items: [{ price, quantity: 1 }],
        allow_promotion_codes: true,
        custom_text: {
          submit: {
            message: `No VAT is charged (small-business VAT exemption scheme). ${WITHDRAWAL_WAIVER}`,
          },
        },
        // Proof of the request to start straight away, kept with the subscription.
        subscription_data: {
          metadata: { user_id: id, withdrawal_waived_at: waivedAt },
        },
        metadata: { withdrawal_waived_at: waivedAt },
        success_url: `${appUrl()}/app/settings?plus=welcome#plan`,
        cancel_url: `${appUrl()}/app/settings#plan`,
      });
      url = session.url;
    }
  } catch (err) {
    console.error(
      'Checkout failed',
      err instanceof Error ? err.message : 'unknown',
    );
    return { message: 'We couldn’t reach the payment page. Please try again.' };
  }
  if (!url) return { message: 'That didn’t work. Please try again.' };
  redirect(url);
}

/** Opens Stripe's billing portal: change plan, update card, cancel, invoices. */
export async function openBillingPortal(): Promise<PlanState> {
  const s = stripe();
  if (!s) return unavailable;
  const { id } = await requireUser();
  const { data: row } = await db
    .from('billing')
    .select('stripe_customer_id')
    .eq('user_id', id)
    .maybeSingle();
  if (!row) return { message: 'There’s no billing to manage yet.' };

  let url: string;
  try {
    const portal = await s.billingPortal.sessions.create({
      customer: row.stripe_customer_id,
      return_url: `${appUrl()}/app/settings#plan`,
    });
    url = portal.url;
  } catch {
    return { message: 'We couldn’t open billing. Please try again.' };
  }
  redirect(url);
}
