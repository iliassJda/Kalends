import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  bareAddress,
  buildForwardedEmail,
  emailText,
  isAuthenticSender,
  isForwardingToken,
  isFromAccount,
  tokenFromRecipients,
  verifyWebhookSignature,
} from './forwarding';

const TOKEN = 'abcdefghijklmnop';

describe('addresses', () => {
  it('accepts lower-case base32 tokens only', () => {
    expect(isForwardingToken(TOKEN)).toBe(true);
    expect(isForwardingToken('ABCDEFGHIJKLMNOP')).toBe(false);
    expect(isForwardingToken('short')).toBe(false);
    expect(isForwardingToken('abcdefghijklmno1')).toBe(false);
  });

  it('reads the bare address from a display name', () => {
    expect(bareAddress('Sam Peeters <Sam@Example.com>')).toBe(
      'sam@example.com',
    );
    expect(bareAddress(' sam@example.com ')).toBe('sam@example.com');
  });

  it('finds the token among recipients, ignoring case and +tags', () => {
    expect(
      tokenFromRecipients(
        ['someone@else.com', `Kalends <${TOKEN.toUpperCase()}@IN.kalends.me>`],
        'in.kalends.me',
      ),
    ).toBe(TOKEN);
    expect(
      tokenFromRecipients([`${TOKEN}+netflix@in.kalends.me`], 'in.kalends.me'),
    ).toBe(TOKEN);
    expect(
      tokenFromRecipients([`${TOKEN}@other.me`], 'in.kalends.me'),
    ).toBeNull();
  });

  it('only counts mail from the account address', () => {
    expect(isFromAccount('Sam <sam@example.com>', 'Sam@example.com')).toBe(
      true,
    );
    expect(isFromAccount('sam@example.org', 'sam@example.com')).toBe(false);
  });

  it('treats Gmail addresses with or without dots and +tags as one', () => {
    expect(isFromAccount('samp@gmail.com', 'Sam.P@gmail.com')).toBe(true);
    expect(isFromAccount('s.a.m.p+x@googlemail.com', 'samp@gmail.com')).toBe(
      true,
    );
    expect(isFromAccount('samq@gmail.com', 'samp@gmail.com')).toBe(false);
    // Other providers may treat dots as different mailboxes.
    expect(isFromAccount('samp@example.com', 'sam.p@example.com')).toBe(false);
  });
});

describe('isAuthenticSender', () => {
  it('needs SPF or DKIM to pass and DMARC not to fail', () => {
    expect(isAuthenticSender({ spf: 'pass', dkim: 'fail' })).toBe(true);
    expect(isAuthenticSender({ dkim: 'pass', dmarc: 'pass' })).toBe(true);
    expect(isAuthenticSender({ spf: 'pass', dmarc: 'fail' })).toBe(false);
    expect(isAuthenticSender({ spf: 'fail', dkim: 'gray' })).toBe(false);
    expect(isAuthenticSender(null)).toBe(false);
  });
});

describe('verifyWebhookSignature', () => {
  const secret = 'whsec_plJ3nmyCDGBKInavdOK15jsl';
  const body = '{"event_type":"ping","data":{"success":true}}';
  const id = 'msg_loFOjxBNrRLzqYUf';
  const timestamp = '1731705121';
  const now = new Date(1731705121 * 1000 + 30_000);

  it('accepts the Svix test vector', () => {
    expect(
      verifyWebhookSignature({
        id,
        timestamp,
        body,
        secret,
        now,
        signature: 'v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=',
      }),
    ).toBe(true);
  });

  it('accepts any matching entry in a list', () => {
    const sig = createHmac('sha256', Buffer.from(secret.slice(6), 'base64'))
      .update(`${id}.${timestamp}.${body}`)
      .digest('base64');
    expect(
      verifyWebhookSignature({
        id,
        timestamp,
        body,
        secret,
        now,
        signature: `v1,AAAA v1,${sig}`,
      }),
    ).toBe(true);
  });

  it('rejects a changed body, an old timestamp or missing headers', () => {
    const signature = 'v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=';
    expect(
      verifyWebhookSignature({
        id,
        timestamp,
        signature,
        secret,
        now,
        body: body.replace('true', 'false'),
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        id,
        timestamp,
        signature,
        secret,
        body,
        now: new Date(1731705121 * 1000 + 10 * 60_000),
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        id: null,
        timestamp,
        signature,
        secret,
        body,
        now,
      }),
    ).toBe(false);
  });
});

describe('emailText', () => {
  it('prefers the text part', () => {
    expect(emailText('<p>html</p>', '  plain  ')).toBe('plain');
  });

  it('flattens HTML and drops styles and scripts', () => {
    const html =
      '<html><head><style>p{}</style></head><body><p>Netflix&nbsp;Premium</p><div>Total: &euro;17.99</div><script>x()</script><p>Next&#32;bill: 12 Jan</p></body></html>';
    expect(emailText(html, null)).toBe(
      'Netflix Premium\nTotal: €17.99\nNext bill: 12 Jan',
    );
  });

  it('caps the length', () => {
    expect(emailText(null, 'a'.repeat(50), 10)).toHaveLength(10);
  });
});

describe('buildForwardedEmail', () => {
  it('asks to check what was read, linking to the pre-filled form', () => {
    const email = buildForwardedEmail({
      forwardedId: 'f1',
      subject: 'Your Netflix receipt',
      appUrl: 'https://kalends.me/',
      fields: {
        kind: 'subscription',
        name: 'Netflix',
        keyDate: '2027-01-12',
        repeat: '1-month',
        amount: '17.99',
        currency: 'EUR',
      },
    });
    expect(email.subject).toBe('Check and add Netflix');
    expect(email.text).toContain('next date 12 Jan 2027');
    expect(email.text).toContain(
      'https://kalends.me/app/items/new?forwarded=f1',
    );
  });

  it('says so plainly when nothing could be read', () => {
    const email = buildForwardedEmail({
      forwardedId: 'f2',
      subject: '<b>Hi</b>',
      appUrl: 'https://kalends.me',
      fields: null,
    });
    expect(email.subject).toBe('We couldn’t read your forwarded email');
    expect(email.html).toContain('&lt;b&gt;Hi&lt;/b&gt;');
  });
});

describe('buildForwardedEmail for something already tracked', () => {
  const fields = {
    kind: 'subscription',
    name: 'Claude Pro',
    keyDate: '2027-01-17',
    repeat: '1-month',
    amount: '21.78',
    currency: 'EUR',
  };

  it('asks to update the item and names the price rise', () => {
    const email = buildForwardedEmail({
      forwardedId: 'f1',
      subject: 'Your receipt',
      fields,
      appUrl: 'https://kalends.me/',
      match: {
        name: 'Claude Pro',
        keyDate: '2027-01-17',
        price: 'up from €18.15 to €21.78',
      },
    });
    expect(email.subject).toBe('Update Claude Pro');
    expect(email.text).toContain(
      'looks like your Claude Pro, next date 17 Jan 2027',
    );
    expect(email.text).toContain('The price went up from €18.15 to €21.78.');
    expect(email.text).toContain(
      'Check and update: https://kalends.me/app/items/new?forwarded=f1',
    );
  });

  it('leaves out the price when it did not change', () => {
    const email = buildForwardedEmail({
      forwardedId: 'f1',
      subject: '',
      fields,
      appUrl: 'https://kalends.me',
      match: { name: 'Claude Pro', keyDate: '2027-01-17', price: null },
    });
    expect(email.text).not.toContain('price');
    expect(email.html).toContain('Check and update');
  });
});
