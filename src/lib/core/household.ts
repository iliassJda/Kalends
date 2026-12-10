import { escapeHtml } from './forwarding';
import type { EmailContent } from './reminder-email';
import { site } from './site';

export const MAX_MEMBERS = 6;

/** The secret in an invite link: 32 random bytes, base64url. */
export function isInviteToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}

/** A trimmed household name, or null when it's empty or too long. */
export function parseHouseholdName(value: unknown): string | null {
  const name = String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  return name.length >= 1 && name.length <= 60 ? name : null;
}

/** What the database's household functions mean when they refuse. */
const JOIN_ERRORS: Record<string, string> = {
  P0001: 'You’re already in a household. Leave it in Settings first.',
  P0002: 'This invite has expired or was already used. Ask for a new one.',
  P0003: 'This invite was sent to another email address.',
  P0004: `This household is full: it already has ${MAX_MEMBERS} members.`,
  P0005: `Shared households are part of ${site.name} Plus. Upgrade in Settings to start one.`,
  P0006: `This household’s ${site.name} Plus has ended, so nobody new can join. Ask the person who manages it.`,
};

export function householdError(code: string | undefined): string {
  return (code && JOIN_ERRORS[code]) ?? 'That didn’t work. Please try again.';
}

/** The email someone gets when they're invited to a household. */
export function buildInviteEmail(input: {
  householdName: string;
  inviterEmail: string;
  url: string;
}): EmailContent {
  const subject = `Join ${input.householdName} on ${site.name}`;
  const detail = `${input.inviterEmail} invited you to share renewals, bills and other dates in “${input.householdName}” on ${site.name}. Your own items stay private unless you choose to share them.`;
  const note = `The link works for 7 days. If you weren’t expecting this, you can ignore it.`;

  const text = [
    detail,
    '',
    `Join the household: ${input.url}`,
    '',
    note,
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
        <tr><td style="padding:0 28px 20px;">
          <a href="${escapeHtml(input.url)}" style="display:inline-block;background:#ffc20e;color:#0a0b0c;font:700 15px Arial,Helvetica,sans-serif;text-decoration:none;padding:13px 20px;border-radius:3px;">Join the household</a>
        </td></tr>
        <tr><td style="padding:0 28px 28px;font:13px/1.6 Arial,Helvetica,sans-serif;color:#6b6f75;">
          ${escapeHtml(note)}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

/**
 * What one person gets reminded about: their own items, plus items shared
 * with their household, minus any they muted. Item rules belong to the item
 * whoever stored them; the person's own defaults fill in for the rest.
 */
export function remindersFor<
  I extends { id: string; user_id: string; household_id: string | null },
  R extends { user_id: string; item_id: string | null },
>(
  person: { id: string; householdId: string | null; muted: Set<string> },
  items: I[],
  rules: R[],
): { items: I[]; rules: R[] } {
  const mine = items.filter(
    (i) =>
      !person.muted.has(i.id) &&
      (i.user_id === person.id ||
        (person.householdId !== null && i.household_id === person.householdId)),
  );
  const ids = new Set(mine.map((i) => i.id));
  return {
    items: mine,
    rules: rules.filter((r) =>
      r.item_id === null ? r.user_id === person.id : ids.has(r.item_id),
    ),
  };
}
