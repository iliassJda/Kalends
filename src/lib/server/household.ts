import 'server-only';
import { supabaseAdmin as db } from './supabase';

/**
 * A PostgREST filter for the items a person sees: their own, plus those
 * shared with their household. For service-role queries, which skip the
 * database's own sharing rules.
 */
export async function visibleItemsFilter(userId: string): Promise<string> {
  const { data } = await db
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .maybeSingle();
  return data
    ? `user_id.eq.${userId},household_id.eq.${data.household_id}`
    : `user_id.eq.${userId}`;
}
