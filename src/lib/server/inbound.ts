import 'server-only';
import { todayIn } from '@/lib/core/dates';
import {
  buildForwardedEmail,
  emailText,
  isAuthenticSender,
  type MailAuthentication,
} from '@/lib/core/forwarding';
import {
  MAX_SCAN_BYTES,
  SCAN_MIME_TYPES,
  type ScanFields,
} from '@/lib/core/scan';
import { describePriceChange, matchForwarded } from '@/lib/core/matching';
import { sendEmail } from './email';
import { readEmail } from './gemini';
import { sendPushToUser } from './push';
import { visibleItemsFilter } from './household';
import { supabaseAdmin as db } from './supabase';

/** At most this many attached files are read per email. */
const MAX_FILES = 3;

type ReceivedEmail = {
  subject: string | null;
  html: string | null;
  text: string | null;
  authentication: MailAuthentication;
  attachments?: { id: string; content_type: string; size: number }[];
};

type Attachment = {
  content_type: string;
  size: number;
  download_url: string;
};

async function resend<T>(path: string): Promise<T> {
  const base = process.env.RESEND_API_URL ?? 'https://api.resend.com';
  const res = await fetch(`${base}${path}`, {
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}`);
  return (await res.json()) as T;
}

const readable = (type: string, size: number) =>
  (SCAN_MIME_TYPES as readonly string[]).includes(type) &&
  size > 0 &&
  size <= MAX_SCAN_BYTES;

async function attachedFiles(providerId: string, email: ReceivedEmail) {
  if (!email.attachments?.some((a) => readable(a.content_type, a.size))) {
    return [];
  }
  const { data } = await resend<{ data: Attachment[] }>(
    `/emails/receiving/${encodeURIComponent(providerId)}/attachments?limit=20`,
  );
  const wanted = data
    .filter((a) => readable(a.content_type, a.size))
    .filter((a) => a.download_url.startsWith('https://'))
    .slice(0, MAX_FILES);
  return Promise.all(
    wanted.map(async (a) => {
      const res = await fetch(a.download_url, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Attachment ${res.status}`);
      const bytes = await res.arrayBuffer();
      if (bytes.byteLength > MAX_SCAN_BYTES) throw new Error('Too large');
      return { bytes, mimeType: a.content_type };
    }),
  );
}

async function tellPerson(
  userId: string,
  forwardedId: string,
  subject: string,
  fields: ScanFields | null,
) {
  const [{ data }, { data: items }] = await Promise.all([
    db.auth.admin.getUserById(userId),
    fields
      ? db
          .from('items')
          .select('id, kind, name, key_date, amount, currency')
          .or(await visibleItemsFilter(userId))
      : Promise.resolve({ data: null }),
  ]);
  const to = data.user?.email;
  const found = matchForwarded(items ?? [], fields);
  const content = buildForwardedEmail({
    forwardedId,
    subject,
    fields,
    appUrl: process.env.APP_URL ?? 'http://localhost:3000',
    match: found && {
      name: found.item.name,
      keyDate: found.update.keyDate,
      price: found.update.price && describePriceChange(found.update.price),
    },
  });
  await Promise.allSettled([
    to ? sendEmail({ ...content, to }) : Promise.resolve(),
    sendPushToUser(userId, {
      title: content.subject,
      body: found?.update.price
        ? `Price ${describePriceChange(found.update.price)}`
        : subject || 'Your forwarded email',
      url: `/app/items/new?forwarded=${forwardedId}`,
      tag: `forwarded-${forwardedId}`,
    }),
  ]);
}

/**
 * Reads one forwarded email in the background: fetches it from Resend,
 * checks the sender really is who they say, asks Gemini, stores what was
 * read (never the body or files), and lets the person know.
 */
export async function processForwardedEmail(row: {
  id: string;
  userId: string;
  providerId: string;
  subject: string;
}): Promise<void> {
  try {
    const email = await resend<ReceivedEmail>(
      `/emails/receiving/${encodeURIComponent(row.providerId)}`,
    );
    if (!isAuthenticSender(email.authentication)) {
      // Someone faked the person's address. Drop it without replying.
      await db.from('forwarded_emails').delete().eq('id', row.id);
      return;
    }

    const [files, { data: profile }] = await Promise.all([
      attachedFiles(row.providerId, email),
      db
        .from('profiles')
        .select('time_zone')
        .eq('id', row.userId)
        .maybeSingle(),
    ]);
    const outcome = await readEmail(
      {
        subject: row.subject,
        text: emailText(email.html, email.text),
        files,
      },
      todayIn(profile?.time_zone ?? 'Europe/Brussels'),
    );

    const fields = outcome.ok ? outcome.fields : null;
    await db
      .from('forwarded_emails')
      .update({
        status: outcome.ok
          ? 'read'
          : outcome.reason === 'failed'
            ? 'failed'
            : 'unreadable',
        fields,
        confident: outcome.ok && outcome.confident,
      })
      .eq('id', row.id);
    await tellPerson(row.userId, row.id, row.subject, fields);
  } catch (err) {
    console.error(
      'Forwarded email failed',
      err instanceof Error ? err.message : 'unknown',
    );
    await db
      .from('forwarded_emails')
      .update({ status: 'failed' })
      .eq('id', row.id);
  }
}
