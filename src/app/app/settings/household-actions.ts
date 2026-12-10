'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { isValidEmail, normalizeEmail } from '@/lib/core/email';
import {
  buildInviteEmail,
  householdError,
  MAX_MEMBERS,
  parseHouseholdName,
} from '@/lib/core/household';
import { requireUser } from '@/lib/server/auth';
import { sendEmail } from '@/lib/server/email';

export type HouseholdState = { ok?: boolean; message?: string };

const appUrl = () =>
  (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

export async function createHousehold(
  _prev: HouseholdState,
  formData: FormData,
): Promise<HouseholdState> {
  const name = parseHouseholdName(formData.get('name'));
  if (!name) return { message: 'Give your household a name.' };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('create_household', {
    household_name: name,
  });
  if (error) return { message: householdError(error.code) };
  revalidatePath('/app/settings');
  return { ok: true };
}

export async function inviteToHousehold(
  _prev: HouseholdState,
  formData: FormData,
): Promise<HouseholdState> {
  const email = normalizeEmail(formData.get('email'));
  if (!isValidEmail(email)) return { message: 'Enter an email address.' };

  const { supabase, id, email: myEmail } = await requireUser();
  const { data: me } = await supabase
    .from('household_members')
    .select('household_id, role, households(name)')
    .eq('user_id', id)
    .maybeSingle();
  if (!me || me.role !== 'owner') {
    return { message: 'Only the person who manages the household can invite.' };
  }
  const { data: members } = await supabase
    .from('household_members')
    .select('email');
  if ((members ?? []).some((m) => m.email === email)) {
    return { message: `${email} is already in your household.` };
  }
  if ((members ?? []).length >= MAX_MEMBERS) {
    return { message: householdError('P0004') };
  }

  // A new invite replaces an earlier one to the same address.
  await supabase
    .from('household_invites')
    .delete()
    .eq('email', email)
    .is('accepted_at', null);
  const token = randomBytes(32).toString('base64url');
  const { error } = await supabase.from('household_invites').insert({
    household_id: me.household_id,
    email,
    token_hash: createHash('sha256').update(token).digest('hex'),
    invited_by: id,
  });
  if (error) return { message: householdError(undefined) };

  try {
    await sendEmail({
      ...buildInviteEmail({
        householdName: me.households?.name ?? 'your household',
        inviterEmail: myEmail ?? 'Someone',
        url: `${appUrl()}/invite/${token}`,
      }),
      to: email,
    });
  } catch {
    await supabase
      .from('household_invites')
      .delete()
      .eq('email', email)
      .is('accepted_at', null);
    return { message: 'We couldn’t send the invite. Please try again.' };
  }
  revalidatePath('/app/settings');
  return { ok: true, message: `Invite sent to ${email}.` };
}

export async function withdrawInvite(id: string): Promise<{ ok: boolean }> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from('household_invites')
    .delete()
    .eq('id', id);
  revalidatePath('/app/settings');
  return { ok: !error };
}

/** Removes someone else (owner only), or yourself to leave. */
export async function removeFromHousehold(
  userId: string,
): Promise<{ ok: boolean }> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from('household_members')
    .delete()
    .eq('user_id', userId)
    .select('user_id');
  revalidatePath('/app', 'layout');
  return { ok: !error && (data ?? []).length === 1 };
}

export async function acceptInvite(
  token: string,
): Promise<{ ok: boolean; message?: string }> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('accept_household_invite', { token });
  if (error) return { ok: false, message: householdError(error.code) };
  revalidatePath('/app', 'layout');
  return { ok: true };
}
