'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/server/auth';

export type CalendarResult = { ok: boolean };

/**
 * Creates the person's calendar link, or replaces it with a new one so the
 * old link stops working (for when it was shared by mistake).
 */
export async function createCalendarLink(): Promise<CalendarResult> {
  const { supabase, id } = await requireUser();
  await supabase.from('calendar_feeds').delete().eq('user_id', id);
  const { error } = await supabase.from('calendar_feeds').insert({
    user_id: id,
    token: randomBytes(32).toString('base64url'),
  });
  revalidatePath('/app/settings');
  return { ok: !error };
}

export async function removeCalendarLink(): Promise<CalendarResult> {
  const { supabase, id } = await requireUser();
  const { error } = await supabase
    .from('calendar_feeds')
    .delete()
    .eq('user_id', id);
  revalidatePath('/app/settings');
  return { ok: !error };
}
