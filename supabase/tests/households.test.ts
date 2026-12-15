/**
 * Shared households against the LOCAL database: what members can and can't
 * see or do, how invites work, and what happens when someone leaves. Run with
 * `npm run test:db` while `npm run db:start` is up.
 */
import { execSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

function localStack(): Record<string, string> {
  const out = execSync('npx supabase status -o json', {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

const stack = localStack();
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(stack.API_URL)) {
  throw new Error('The household test only runs against a local Supabase.');
}

const admin = createClient(stack.API_URL, stack.SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Person = {
  id: string;
  email: string;
  client: SupabaseClient;
  privateItem: string;
};

const people: Person[] = [];

async function person(label: string, plus = true): Promise<Person> {
  const email = `hh-${label}-${randomUUID().slice(0, 8)}@kalends.test`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw error ?? new Error('createUser failed');
  // Sign-ups during the free launch get Plus for good; these tests set plans
  // through billing instead.
  await admin.from('plus_grants').delete().eq('user_id', data.user.id);
  const client = createClient(stack.API_URL, stack.PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError) throw signInError;
  // Households need Plus (see the plus migration).
  if (plus) await setPlan(data.user.id, 'active');
  const { data: item, error: itemError } = await client
    .from('items')
    .insert({
      kind: 'document',
      name: `${label} passport`,
      key_date: '2030-01-01',
    })
    .select('id')
    .single();
  if (itemError || !item) throw itemError;
  const p = { id: data.user.id, email, client, privateItem: item.id };
  people.push(p);
  return p;
}

/** Gives someone a Stripe subscription status, as the webhook would. */
async function setPlan(userId: string, status: string) {
  const { error } = await admin.from('billing').upsert({
    user_id: userId,
    stripe_customer_id: `cus_test_${userId}`,
    status,
  });
  if (error) throw error;
}

async function addItem(p: Person, name: string, amount = 10) {
  const { data, error } = await p.client
    .from('items')
    .insert({
      kind: 'subscription',
      name,
      key_date: '2030-01-01',
      recurrence_unit: 'month',
      recurrence_interval: 1,
      amount,
    })
    .select('id')
    .single();
  if (error || !data) throw error;
  return data.id as string;
}

/** Sends an invite as `from` and returns the token that goes in the link. */
async function invite(from: Person, householdId: string, email: string) {
  const token = randomBytes(32).toString('base64url');
  const { error } = await from.client.from('household_invites').insert({
    household_id: householdId,
    email: email.toLowerCase(),
    token_hash: createHash('sha256').update(token).digest('hex'),
    invited_by: from.id,
  });
  if (error) throw error;
  return token;
}

const visibleIds = async (p: Person) =>
  ((await p.client.from('items').select('id')).data ?? []).map((r) => r.id);

let alice: Person; // starts the household
let bob: Person; // joins it
let carol: Person; // never in it
let householdId: string;
let shared: string; // alice's item, shared with the household

beforeAll(async () => {
  [alice, bob, carol] = await Promise.all([
    person('alice'),
    person('bob'),
    person('carol'),
  ]);
  shared = await addItem(alice, 'Energy contract', 80);
});

afterAll(async () => {
  for (const p of people) {
    const { data: files } = await admin.storage.from('documents').list(p.id);
    if (files?.length) {
      await admin.storage
        .from('documents')
        .remove(files.map((f) => `${p.id}/${f.name}`));
    }
    await admin.auth.admin.deleteUser(p.id);
  }
});

describe('starting a household', () => {
  it('makes the starter its owner', async () => {
    const { data, error } = await alice.client.rpc('create_household', {
      household_name: 'Home',
    });
    expect(error).toBeNull();
    householdId = data as string;
    const { data: members } = await alice.client
      .from('household_members')
      .select('user_id, role, email');
    expect(members).toEqual([
      { user_id: alice.id, role: 'owner', email: alice.email },
    ]);
  });

  it('allows only one household per person', async () => {
    const { error } = await alice.client.rpc('create_household', {
      household_name: 'Second',
    });
    expect(error).not.toBeNull();
  });

  it('outsiders can’t see it', async () => {
    for (const p of [bob, carol]) {
      expect((await p.client.from('households').select('id')).data).toEqual([]);
      expect(
        (await p.client.from('household_members').select('user_id')).data,
      ).toEqual([]);
    }
  });

  it('an item can only be shared into your own household', async () => {
    const { error } = await carol.client
      .from('items')
      .update({ household_id: householdId })
      .eq('id', carol.privateItem)
      .select('id');
    expect(error).not.toBeNull();
    const { error: insertError } = await carol.client.from('items').insert({
      kind: 'document',
      name: 'Sneaky',
      key_date: '2030-01-01',
      household_id: householdId,
    });
    expect(insertError).not.toBeNull();
  });
});

describe('invites', () => {
  let bobToken: string;

  it('only the owner sees and sends invites', async () => {
    bobToken = await invite(alice, householdId, bob.email);
    expect(
      (await alice.client.from('household_invites').select('email')).data,
    ).toEqual([{ email: bob.email }]);
    for (const p of [bob, carol]) {
      expect(
        (await p.client.from('household_invites').select('id')).data,
      ).toEqual([]);
    }
    const { error } = await carol.client.from('household_invites').insert({
      household_id: householdId,
      email: carol.email,
      token_hash: 'a'.repeat(64),
      invited_by: carol.id,
    });
    expect(error).not.toBeNull();
  });

  it('works only for the address it was sent to', async () => {
    const { error } = await carol.client.rpc('accept_household_invite', {
      token: bobToken,
    });
    expect(error).not.toBeNull();
  });

  it('a wrong or expired link doesn’t work', async () => {
    const { error } = await bob.client.rpc('accept_household_invite', {
      token: 'not-a-real-token',
    });
    expect(error).not.toBeNull();
    const old = await invite(alice, householdId, bob.email);
    await admin
      .from('household_invites')
      .update({ expires_at: '2020-01-01T00:00:00Z' })
      .eq('token_hash', createHash('sha256').update(old).digest('hex'));
    const { error: expired } = await bob.client.rpc('accept_household_invite', {
      token: old,
    });
    expect(expired).not.toBeNull();
  });

  it('lets the invited person join, once', async () => {
    const { data, error } = await bob.client.rpc('accept_household_invite', {
      token: bobToken,
    });
    expect(error).toBeNull();
    expect(data).toBe(householdId);
    const { data: members } = await bob.client
      .from('household_members')
      .select('user_id, role')
      .order('role');
    expect(members).toEqual([
      { user_id: alice.id, role: 'owner' },
      { user_id: bob.id, role: 'member' },
    ]);
    const { error: again } = await bob.client.rpc('accept_household_invite', {
      token: bobToken,
    });
    expect(again).not.toBeNull();
  });

  it('members other than the owner can’t invite', async () => {
    await expect(invite(bob, householdId, carol.email)).rejects.toBeTruthy();
  });
});

describe('shared items', () => {
  it('stay private until shared', async () => {
    expect(await visibleIds(bob)).not.toContain(shared);
    const { error } = await alice.client
      .from('items')
      .update({ household_id: householdId })
      .eq('id', shared);
    expect(error).toBeNull();
    expect(await visibleIds(bob)).toContain(shared);
  });

  it('private items stay private', async () => {
    expect(await visibleIds(bob)).not.toContain(alice.privateItem);
    expect(await visibleIds(alice)).not.toContain(bob.privateItem);
  });

  it('outsiders never see shared items', async () => {
    expect(await visibleIds(carol)).toEqual([carol.privateItem]);
  });

  it('any member can change a shared item', async () => {
    const { data } = await bob.client
      .from('items')
      .update({ name: 'Energy contract (Engie)' })
      .eq('id', shared)
      .select('name');
    expect(data).toEqual([{ name: 'Energy contract (Engie)' }]);
  });

  it('but can’t take it over or unshare it', async () => {
    const { error: owner } = await bob.client
      .from('items')
      .update({ user_id: bob.id })
      .eq('id', shared);
    expect(owner).not.toBeNull();
    const { error: unshare } = await bob.client
      .from('items')
      .update({ household_id: null })
      .eq('id', shared);
    expect(unshare).not.toBeNull();
    const { data } = await admin
      .from('items')
      .select('user_id, household_id')
      .eq('id', shared)
      .single();
    expect(data).toEqual({ user_id: alice.id, household_id: householdId });
  });

  it('outsiders can’t change or delete shared items', async () => {
    const { data: changed } = await carol.client
      .from('items')
      .update({ name: 'hacked' })
      .eq('id', shared)
      .select('id');
    expect(changed).toEqual([]);
    const { data: deleted } = await carol.client
      .from('items')
      .delete()
      .eq('id', shared)
      .select('id');
    expect(deleted).toEqual([]);
  });

  it('an item’s own reminder days are shared, a person’s defaults are not', async () => {
    const { error } = await bob.client
      .from('reminder_rules')
      .insert({ user_id: alice.id, item_id: shared, days_before: 14 });
    expect(error).toBeNull();
    const { data: rules } = await bob.client
      .from('reminder_rules')
      .select('user_id, item_id, days_before')
      .eq('item_id', shared);
    expect(rules).toEqual([
      { user_id: alice.id, item_id: shared, days_before: 14 },
    ]);
    const { data: defaults } = await bob.client
      .from('reminder_rules')
      .select('user_id')
      .is('item_id', null);
    expect(defaults?.every((r) => r.user_id === bob.id)).toBe(true);
    const { error: outsider } = await carol.client
      .from('reminder_rules')
      .insert({ user_id: alice.id, item_id: shared, days_before: 3 });
    expect(outsider).not.toBeNull();
    const { error: privateRule } = await bob.client
      .from('reminder_rules')
      .insert({
        user_id: alice.id,
        item_id: alice.privateItem,
        days_before: 3,
      });
    expect(privateRule).not.toBeNull();
  });

  it('price history is shared with the item', async () => {
    await bob.client.from('items').update({ amount: 95 }).eq('id', shared);
    const { data } = await bob.client
      .from('price_changes')
      .select('old_amount, new_amount')
      .eq('item_id', shared);
    expect(data).toEqual([{ old_amount: 80, new_amount: 95 }]);
    expect(
      (await carol.client.from('price_changes').select('id')).data,
    ).toEqual([]);
  });

  it('members can open a shared item’s document, outsiders can’t', async () => {
    const path = `${alice.id}/contract.pdf`;
    const { error: upload } = await alice.client.storage
      .from('documents')
      .upload(path, new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
    expect(upload).toBeNull();
    await alice.client
      .from('items')
      .update({ file_path: path })
      .eq('id', shared);
    const { data: forBob } = await bob.client.storage
      .from('documents')
      .createSignedUrl(path, 60);
    expect(forBob?.signedUrl).toBeTruthy();
    const { data: forCarol } = await carol.client.storage
      .from('documents')
      .createSignedUrl(path, 60);
    expect(forCarol).toBeNull();
    const { data: removed } = await bob.client.storage
      .from('documents')
      .remove([path]);
    expect(removed ?? []).toEqual([]);
  });

  it('each member gets their own reminder', async () => {
    const row = {
      item_id: shared,
      occurrence_date: '2030-01-01',
      days_before: 7,
      channel: 'email' as const,
    };
    const { error } = await admin.from('notifications_sent').insert([
      { ...row, user_id: alice.id },
      { ...row, user_id: bob.id },
    ]);
    expect(error).toBeNull();
    const { error: twice } = await admin
      .from('notifications_sent')
      .insert({ ...row, user_id: bob.id });
    expect(twice).not.toBeNull();
    const { data } = await bob.client
      .from('notifications_sent')
      .select('user_id')
      .eq('item_id', shared);
    expect(data).toEqual([{ user_id: bob.id }]);
  });
});

describe('muting a shared item', () => {
  it('is per person and only for items you can see', async () => {
    const { error } = await bob.client
      .from('item_mutes')
      .insert({ item_id: shared });
    expect(error).toBeNull();
    expect(
      (await alice.client.from('item_mutes').select('item_id')).data,
    ).toEqual([]);
    const { error: unseen } = await bob.client
      .from('item_mutes')
      .insert({ item_id: carol.privateItem });
    expect(unseen).not.toBeNull();
  });
});

describe('leaving', () => {
  let bobShared: string;

  it('only the owner can remove someone else', async () => {
    bobShared = await addItem(bob, 'Netflix', 15);
    await bob.client
      .from('items')
      .update({ household_id: householdId })
      .eq('id', bobShared);
    const { data } = await bob.client
      .from('household_members')
      .delete()
      .eq('user_id', alice.id)
      .select('user_id');
    expect(data).toEqual([]);
    const { data: byCarol } = await carol.client
      .from('household_members')
      .delete()
      .eq('user_id', bob.id)
      .select('user_id');
    expect(byCarol).toEqual([]);
  });

  it('takes away access and takes your shared items with you', async () => {
    expect(await visibleIds(alice)).toContain(bobShared);
    const { data } = await bob.client
      .from('household_members')
      .delete()
      .eq('user_id', bob.id)
      .select('user_id');
    expect(data).toEqual([{ user_id: bob.id }]);
    expect(await visibleIds(bob)).not.toContain(shared);
    expect(await visibleIds(bob)).toContain(bobShared);
    expect(await visibleIds(alice)).not.toContain(bobShared);
    const { data: item } = await admin
      .from('items')
      .select('household_id')
      .eq('id', bobShared)
      .single();
    expect(item?.household_id).toBeNull();
    const { data: mutes } = await admin
      .from('item_mutes')
      .select('item_id')
      .eq('user_id', bob.id);
    expect(mutes).toEqual([]);
  });

  it('an owner leaving hands the household to the next member', async () => {
    const token = await invite(alice, householdId, bob.email);
    await bob.client.rpc('accept_household_invite', { token });
    await alice.client
      .from('household_members')
      .delete()
      .eq('user_id', alice.id);
    const { data } = await bob.client
      .from('household_members')
      .select('user_id, role');
    expect(data).toEqual([{ user_id: bob.id, role: 'owner' }]);
    // Alice's shared item went with her.
    expect(await visibleIds(bob)).not.toContain(shared);
  });

  it('the last person leaving removes the household', async () => {
    await bob.client.from('household_members').delete().eq('user_id', bob.id);
    const { data } = await admin
      .from('households')
      .select('id')
      .eq('id', householdId);
    expect(data).toEqual([]);
  });

  it('deleting an account leaves the household working', async () => {
    const { data: id } = await alice.client.rpc('create_household', {
      household_name: 'Flat',
    });
    const dave = await person('dave');
    const token = await invite(alice, id as string, dave.email);
    await dave.client.rpc('accept_household_invite', { token });
    const daveItem = await addItem(dave, 'Spotify');
    await dave.client
      .from('items')
      .update({ household_id: id })
      .eq('id', daveItem);
    const { error } = await admin.auth.admin.deleteUser(dave.id);
    expect(error).toBeNull();
    people.splice(people.indexOf(dave), 1);
    const { data } = await alice.client
      .from('household_members')
      .select('user_id');
    expect(data).toEqual([{ user_id: alice.id }]);
  });
});

describe('size', () => {
  it('stops at 6 members', async () => {
    const owner = await person('owner');
    const { data: id } = await owner.client.rpc('create_household', {
      household_name: 'Big',
    });
    const extra = await Promise.all(
      [1, 2, 3, 4, 5].map((n) => person(`m${n}`)),
    );
    for (const p of extra) {
      const token = await invite(owner, id as string, p.email);
      const { error } = await p.client.rpc('accept_household_invite', {
        token,
      });
      expect(error).toBeNull();
    }
    const token = await invite(owner, id as string, carol.email);
    const { error } = await carol.client.rpc('accept_household_invite', {
      token,
    });
    expect(error?.message).toMatch(/full/i);
  });
});

describe('Plus', () => {
  it('starting a household needs Plus', async () => {
    const free = await person('free', false);
    const { error } = await free.client.rpc('create_household', {
      household_name: 'No plan',
    });
    expect(error?.code).toBe('P0005');
  });

  it('members get Plus from the manager, and lose it when that ends', async () => {
    const manager = await person('manager');
    const member = await person('member', false);
    const { data: id } = await manager.client.rpc('create_household', {
      household_name: 'Covered',
    });
    const token = await invite(manager, id as string, member.email);
    expect(
      (await member.client.rpc('accept_household_invite', { token })).error,
    ).toBeNull();
    expect((await member.client.rpc('my_plus')).data).toBe(true);

    await setPlan(manager.id, 'canceled');
    expect((await member.client.rpc('my_plus')).data).toBe(false);
    expect((await manager.client.rpc('my_plus')).data).toBe(false);

    // What's shared keeps working, but nobody new can be invited or join.
    const shared = await addItem(manager, 'Internet');
    await manager.client
      .from('items')
      .update({ household_id: id as string })
      .eq('id', shared);
    const { data: seen } = await member.client
      .from('items')
      .select('id')
      .eq('id', shared);
    expect(seen).toHaveLength(1);

    const late = await person('late', false);
    const { error: inviteError } = await manager.client
      .from('household_invites')
      .insert({
        household_id: id as string,
        email: late.email,
        token_hash: createHash('sha256').update('x').digest('hex'),
        invited_by: manager.id,
      });
    expect(inviteError).not.toBeNull();

    // An invite sent while Plus was on stops working once it ends.
    await setPlan(manager.id, 'active');
    const lateToken = await invite(manager, id as string, late.email);
    await setPlan(manager.id, 'canceled');
    const { error: joinError } = await late.client.rpc(
      'accept_household_invite',
      { token: lateToken },
    );
    expect(joinError?.code).toBe('P0006');
  });
});
