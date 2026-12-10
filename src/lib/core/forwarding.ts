import { createHmac, timingSafeEqual } from 'node:crypto';
import { formatLocalDate } from './format';
import type { ScanFields } from './scan';
import { site } from './site';

/** The part before the @: lower-case base32, so mail systems can't garble it. */
export function isForwardingToken(value: string): boolean {
  return /^[a-z2-7]{16,32}$/.test(value);
}

export function forwardingAddress(token: string, domain: string): string {
  return `${token}@${domain}`;
}

/** Pulls the bare address out of `Name <a@b.c>` and lower-cases it. */
export function bareAddress(value: string): string {
  const match = /<([^<>\s]+@[^<>\s]+)>/.exec(value);
  return (match ? match[1] : value).trim().toLowerCase();
}

/**
 * Finds the person's token among the recipients: the first address at the
 * forwarding domain whose local part (ignoring any +tag) is a valid token.
 */
export function tokenFromRecipients(
  recipients: string[],
  domain: string,
): string | null {
  const wanted = domain.toLowerCase();
  for (const recipient of recipients) {
    const address = bareAddress(recipient);
    const at = address.lastIndexOf('@');
    if (at < 0 || address.slice(at + 1) !== wanted) continue;
    const local = address.slice(0, at).split('+')[0];
    if (isForwardingToken(local)) return local;
  }
  return null;
}

const GMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com']);

/**
 * One form per mailbox: lower case, and for Gmail without dots or a +tag,
 * since Gmail delivers a.b+x@gmail.com and ab@gmail.com to the same inbox.
 */
function canonicalAddress(address: string): string {
  const bare = bareAddress(address);
  const at = bare.lastIndexOf('@');
  if (at < 0) return bare;
  const domain = bare.slice(at + 1);
  if (!GMAIL_DOMAINS.has(domain)) return bare;
  const local = bare.slice(0, at).split('+')[0].replace(/\./g, '');
  return `${local}@gmail.com`;
}

/** Only forwards sent from the person's own account address count. */
export function isFromAccount(from: string, accountEmail: string): boolean {
  return canonicalAddress(from) === canonicalAddress(accountEmail);
}

type AuthResult = 'pass' | 'fail' | 'gray' | 'processing_failed' | 'unknown';
export type MailAuthentication = {
  spf?: AuthResult;
  dkim?: AuthResult;
  dmarc?: AuthResult;
} | null;

/**
 * A From address is easy to fake, so the sending server must prove it:
 * DMARC must not fail, and SPF or DKIM must pass.
 */
export function isAuthenticSender(auth: MailAuthentication): boolean {
  if (!auth) return false;
  if (auth.dmarc === 'fail') return false;
  return auth.spf === 'pass' || auth.dkim === 'pass';
}

/**
 * Verifies a Resend (Svix) webhook signature: HMAC-SHA256 over
 * `id.timestamp.body` with the base64 key after `whsec_`, accepted within
 * five minutes of the given time.
 */
export function verifyWebhookSignature(input: {
  id: string | null;
  timestamp: string | null;
  signature: string | null;
  body: string;
  secret: string;
  now?: Date;
}): boolean {
  const { id, timestamp, signature, body, secret } = input;
  if (!id || !timestamp || !signature || !secret.startsWith('whsec_')) {
    return false;
  }
  const seconds = Number(timestamp);
  const now = (input.now ?? new Date()).getTime() / 1000;
  if (!Number.isFinite(seconds) || Math.abs(now - seconds) > 5 * 60) {
    return false;
  }

  const key = Buffer.from(secret.slice('whsec_'.length), 'base64');
  const expected = createHmac('sha256', key)
    .update(`${id}.${timestamp}.${body}`)
    .digest();
  return signature.split(' ').some((entry) => {
    const [version, value] = entry.split(',');
    if (version !== 'v1' || !value) return false;
    const given = Buffer.from(value, 'base64');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  euro: '€',
  pound: '£',
};

/** Plain text of an email for the model: the text part, or the HTML flattened. */
export function emailText(
  html: string | null,
  text: string | null,
  max = 20_000,
): string {
  let out = text?.trim() ?? '';
  if (!out && html) {
    out = html
      .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (whole, code: string) => {
        if (code[0] === '#') {
          const n =
            code[1].toLowerCase() === 'x'
              ? parseInt(code.slice(2), 16)
              : parseInt(code.slice(1), 10);
          return Number.isFinite(n) && n > 0 && n < 0x110000
            ? String.fromCodePoint(n)
            : ' ';
        }
        return ENTITIES[code.toLowerCase()] ?? whole;
      });
  }
  return out
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** The short note sent once a forwarded email has been read. */
export function buildForwardedEmail(input: {
  forwardedId: string;
  subject: string;
  fields: ScanFields | null;
  appUrl: string;
  /** An item the person already tracks that this receipt belongs to. */
  match?: { name: string; keyDate: string; price: string | null } | null;
}): { subject: string; text: string; html: string } {
  const base = input.appUrl.replace(/\/+$/, '');
  // The page sends a matched receipt on to that item's update form.
  const url = `${base}/app/items/new?forwarded=${input.forwardedId}`;
  const fields = input.fields;
  const match = fields?.name ? input.match : null;
  const forwarded = input.subject ? `“${input.subject}”` : 'your email';

  const subject = match
    ? `Update ${match.name}`
    : fields?.name
      ? `Check and add ${fields.name}`
      : 'We couldn’t read your forwarded email';
  const detail = match
    ? [
        `${forwarded} looks like your ${match.name}, next date ${formatLocalDate(match.keyDate)}.`,
        match.price ? `The price went ${match.price}.` : '',
        'Check the details and update it.',
      ]
        .filter(Boolean)
        .join(' ')
    : fields?.name
      ? fields.keyDate
        ? `We read ${forwarded}: ${fields.name}, next date ${formatLocalDate(fields.keyDate)}. Check the details and add it.`
        : `We read ${forwarded}: ${fields.name}, but found no date. Add the date and save it.`
      : `We couldn’t find a name or date in ${forwarded}. You can add it yourself.`;
  const button = match
    ? 'Check and update'
    : fields?.name
      ? 'Check and add'
      : 'Add it yourself';

  const text = [
    detail,
    '',
    `${button}: ${url}`,
    '',
    '—',
    `${site.name}. ${site.tagline}`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f4f4f2;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f2;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:6px;">
        <tr><td style="background:#0a0b0c;padding:18px 28px;border-radius:6px 6px 0 0;font:700 20px Arial,Helvetica,sans-serif;color:#f2efe7;">
          ${escapeHtml(site.name)}<span style="color:#ffc20e;">.</span>
        </td></tr>
        <tr><td style="padding:28px 28px 8px;font:700 22px/1.3 Arial,Helvetica,sans-serif;color:#0a0b0c;">
          ${escapeHtml(subject)}
        </td></tr>
        <tr><td style="padding:0 28px;font:16px/1.6 Arial,Helvetica,sans-serif;color:#3b3e42;">
          <p style="margin:0 0 24px;">${escapeHtml(detail)}</p>
        </td></tr>
        <tr><td style="padding:0 28px 32px;">
          <a href="${escapeHtml(url)}" style="display:inline-block;background:#ffc20e;color:#0a0b0c;font:700 15px Arial,Helvetica,sans-serif;text-decoration:none;padding:13px 20px;border-radius:3px;">${escapeHtml(button)}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}
