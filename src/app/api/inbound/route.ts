import { after, type NextRequest } from 'next/server';
import {
  isFromAccount,
  tokenFromRecipients,
  verifyWebhookSignature,
} from '@/lib/core/forwarding';
import { hasPlus } from '@/lib/server/billing';
import { processForwardedEmail } from '@/lib/server/inbound';
import { supabaseAdmin as db } from '@/lib/server/supabase';

// Reading an email with Gemini runs after the reply, within this limit.
export const maxDuration = 60;

/** Forwarded emails a person can send per day. */
const DAILY_LIMIT = 20;

type ReceivedEvent = {
  type?: string;
  data?: {
    email_id?: string;
    from?: string;
    to?: string[];
    cc?: string[];
    received_for?: string[];
    subject?: string;
  };
};

// Anything that is not for us gets a 200, so Resend doesn't keep retrying.
const done = () => new Response(null, { status: 204 });

/**
 * Resend calls this when an email reaches the forwarding domain. Only the
 * signed webhook is trusted; the email itself is fetched and read afterwards.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  const domain = process.env.FORWARDING_DOMAIN;
  if (!secret || !domain) return new Response(null, { status: 503 });

  const body = await request.text();
  const signed = verifyWebhookSignature({
    id: request.headers.get('svix-id'),
    timestamp: request.headers.get('svix-timestamp'),
    signature: request.headers.get('svix-signature'),
    body,
    secret,
  });
  if (!signed) return new Response(null, { status: 401 });

  let event: ReceivedEvent;
  try {
    event = JSON.parse(body);
  } catch {
    return new Response(null, { status: 400 });
  }
  const data = event.data;
  if (event.type !== 'email.received' || !data?.email_id || !data.from) {
    return done();
  }

  const token = tokenFromRecipients(
    [...(data.to ?? []), ...(data.cc ?? []), ...(data.received_for ?? [])],
    domain,
  );
  if (!token) return done();
  const { data: address } = await db
    .from('forwarding_addresses')
    .select('user_id')
    .eq('token', token)
    .maybeSingle();
  if (!address) return done();

  const { data: account } = await db.auth.admin.getUserById(address.user_id);
  const accountEmail = account.user?.email;
  if (!accountEmail || !isFromAccount(data.from, accountEmail)) return done();
  // Reading forwarded emails is part of Plus; without it they're ignored.
  if (!(await hasPlus(address.user_id))) return done();

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await db
    .from('forwarded_emails')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', address.user_id)
    .gte('received_at', since);
  if ((count ?? 0) >= DAILY_LIMIT) return done();

  const subject = (data.subject ?? '').trim().slice(0, 300);
  const { data: row, error } = await db
    .from('forwarded_emails')
    .insert({
      user_id: address.user_id,
      provider_id: data.email_id,
      subject,
    })
    .select('id')
    .single();
  // A unique-key clash means Resend retried an email already taken in.
  if (error || !row)
    return error?.code === '23505'
      ? done()
      : new Response(null, { status: 500 });

  after(() =>
    processForwardedEmail({
      id: row.id,
      userId: address.user_id,
      providerId: data.email_id!,
      subject,
    }),
  );
  return new Response(null, { status: 202 });
}
