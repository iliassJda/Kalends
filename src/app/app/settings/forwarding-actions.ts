'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/server/auth';

const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';

/** 20 characters of lower-case base32: 100 random bits. */
function newToken(): string {
  return Array.from(randomBytes(20), (b) => BASE32[b & 31]).join('');
}

/** Creates the forwarding address, or replaces it so the old one stops working. */
export async function createForwardingAddress(): Promise<{ ok: boolean }> {
  const { supabase, id } = await requireUser();
  await supabase.from('forwarding_addresses').delete().eq('user_id', id);
  const { error } = await supabase
    .from('forwarding_addresses')
    .insert({ user_id: id, token: newToken() });
  revalidatePath('/app/settings');
  return { ok: !error };
}

export async function removeForwardingAddress(): Promise<{ ok: boolean }> {
  const { supabase, id } = await requireUser();
  const { error } = await supabase
    .from('forwarding_addresses')
    .delete()
    .eq('user_id', id);
  revalidatePath('/app/settings');
  return { ok: !error };
}
