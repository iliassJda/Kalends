'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/server/auth';

/** Removes a forwarded email from the list without adding anything. */
export async function dismissForwarded(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  const { supabase } = await requireUser();
  await supabase.from('forwarded_emails').delete().eq('id', id);
  revalidatePath('/app');
}
