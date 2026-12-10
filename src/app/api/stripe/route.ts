import type { NextRequest } from 'next/server';
import type Stripe from 'stripe';
import { stripe, syncSubscription } from '@/lib/server/billing';

/**
 * Stripe calls this when a subscription starts, changes or ends. Only signed
 * events are trusted, and the subscription is always fetched fresh so events
 * that arrive out of order still leave the latest state.
 */
export async function POST(request: NextRequest) {
  const s = stripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || !secret) return new Response(null, { status: 503 });

  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = await s.webhooks.constructEventAsync(
      body,
      request.headers.get('stripe-signature') ?? '',
      secret,
    );
  } catch {
    return new Response(null, { status: 400 });
  }

  let subscriptionId: string | null = null;
  switch (event.type) {
    case 'checkout.session.completed': {
      const sub = event.data.object.subscription;
      subscriptionId = typeof sub === 'string' ? sub : (sub?.id ?? null);
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed':
      subscriptionId = event.data.object.id;
      break;
  }
  if (!subscriptionId) return new Response(null, { status: 204 });

  try {
    await syncSubscription(await s.subscriptions.retrieve(subscriptionId));
  } catch (err) {
    console.error(
      'Stripe webhook failed',
      err instanceof Error ? err.message : 'unknown',
    );
    // Stripe retries on an error.
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 200 });
}
