import { describe, expect, it } from 'vitest';
import {
  buildInviteEmail,
  householdError,
  isInviteToken,
  parseHouseholdName,
  remindersFor,
} from './household';

describe('isInviteToken', () => {
  it('accepts 32 random bytes in base64url', () => {
    expect(isInviteToken('a'.repeat(42) + '_')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isInviteToken('short')).toBe(false);
    expect(isInviteToken('a'.repeat(42) + '/')).toBe(false);
    expect(isInviteToken('a'.repeat(44))).toBe(false);
  });
});

describe('parseHouseholdName', () => {
  it('trims and tidies spaces', () => {
    expect(parseHouseholdName('  Our   flat ')).toBe('Our flat');
  });

  it('refuses empty or overlong names', () => {
    expect(parseHouseholdName('   ')).toBeNull();
    expect(parseHouseholdName(null)).toBeNull();
    expect(parseHouseholdName('x'.repeat(61))).toBeNull();
  });
});

describe('householdError', () => {
  it('explains each refusal', () => {
    expect(householdError('P0003')).toMatch(/another email address/);
    expect(householdError('P0004')).toMatch(/full/);
    expect(householdError(undefined)).toMatch(/try again/);
  });
});

describe('buildInviteEmail', () => {
  const email = buildInviteEmail({
    householdName: 'Rue <Haute>',
    inviterEmail: 'sam@example.com',
    url: 'https://kalends.me/invite/abc',
  });

  it('says who invited them and links to the invite', () => {
    expect(email.subject).toBe('Join Rue <Haute> on Kalends');
    expect(email.text).toContain('sam@example.com invited you');
    expect(email.text).toContain(
      'Join the household: https://kalends.me/invite/abc',
    );
    expect(email.text).toContain('stay private');
  });

  it('escapes the household name in HTML', () => {
    expect(email.html).toContain('Rue &lt;Haute&gt;');
    expect(email.html).not.toContain('<Haute>');
  });
});

describe('remindersFor', () => {
  const items = [
    { id: 'a-private', user_id: 'a', household_id: null },
    { id: 'a-shared', user_id: 'a', household_id: 'h' },
    { id: 'b-private', user_id: 'b', household_id: null },
    { id: 'c-other-home', user_id: 'c', household_id: 'g' },
  ];
  const rules = [
    { user_id: 'a', item_id: null },
    { user_id: 'b', item_id: null },
    { user_id: 'a', item_id: 'a-shared' },
    { user_id: 'b', item_id: 'b-private' },
  ];

  it('gives a member their own items and the household’s shared ones', () => {
    const r = remindersFor(
      { id: 'b', householdId: 'h', muted: new Set() },
      items,
      rules,
    );
    expect(r.items.map((i) => i.id)).toEqual(['a-shared', 'b-private']);
    // Their own defaults, plus the shared item's own days set by its owner.
    expect(r.rules).toEqual([
      { user_id: 'b', item_id: null },
      { user_id: 'a', item_id: 'a-shared' },
      { user_id: 'b', item_id: 'b-private' },
    ]);
  });

  it('leaves out muted items, but only for the person who muted', () => {
    const muted = remindersFor(
      { id: 'b', householdId: 'h', muted: new Set(['a-shared']) },
      items,
      rules,
    );
    expect(muted.items.map((i) => i.id)).toEqual(['b-private']);
    const owner = remindersFor(
      { id: 'a', householdId: 'h', muted: new Set() },
      items,
      rules,
    );
    expect(owner.items.map((i) => i.id)).toEqual(['a-private', 'a-shared']);
  });

  it('shows nothing shared to someone outside the household', () => {
    const r = remindersFor(
      { id: 'b', householdId: null, muted: new Set() },
      items,
      rules,
    );
    expect(r.items.map((i) => i.id)).toEqual(['b-private']);
  });
});
