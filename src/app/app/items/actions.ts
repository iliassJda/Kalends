'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isOwnDocumentPath } from '@/lib/core/documents';
import {
  parseItemForm,
  type ItemErrors,
  type ItemInput,
} from '@/lib/core/items';
import { parseReminderDays } from '@/lib/core/settings';
import { requireUser } from '@/lib/server/auth';

export type ItemFormState = {
  errors: ItemErrors;
  message?: string;
  values?: Record<string, string>;
};

const FIELDS = [
  'kind',
  'name',
  'keyDate',
  'repeat',
  'amount',
  'currency',
  'notes',
] as const;

function fieldsFrom(formData: FormData): Record<string, string> {
  return {
    ...Object.fromEntries(
      FIELDS.map((key) => [key, String(formData.get(key) ?? '')]),
    ),
    reminderMode:
      formData.get('reminderMode') === 'custom' ? 'custom' : 'default',
    reminderDays: formData.getAll('reminderDays').map(String).join(','),
    filePath: String(formData.get('filePath') ?? ''),
    unused: formData.get('unused') === 'on' ? 'on' : '',
    unusedSince: String(formData.get('unusedSince') ?? ''),
    keepFile: formData.get('keepFile') === 'on' ? 'on' : '',
    forwardedId: String(formData.get('forwardedId') ?? ''),
    shared: formData.get('shared') === 'on' ? 'on' : '',
  };
}

type Reminders = { custom: false } | { custom: true; days: number[] };

function parseReminders(
  values: Record<string, string>,
): Reminders | { error: string } {
  if (values.reminderMode !== 'custom') return { custom: false };
  const days = parseReminderDays(
    values.reminderDays ? values.reminderDays.split(',') : [],
  );
  if (!days) return { error: 'Choose from the listed reminder days.' };
  if (days.length === 0) return { error: 'Pick at least one reminder day.' };
  return { custom: true, days };
}

type UserClient = Awaited<ReturnType<typeof requireUser>>['supabase'];

/** The household to share into when "Share" is ticked, if the person has one. */
async function householdFor(supabase: UserClient, shared: string) {
  if (shared !== 'on') return null;
  const { data } = await supabase.rpc('my_household_id');
  return (data as string | null) ?? null;
}

// An item's own rules replace the defaults; no own rules means defaults apply.
// They belong to the item, stored under the person who added it, so they
// apply to everyone it's shared with.
async function saveReminders(
  supabase: UserClient,
  ownerId: string,
  itemId: string,
  reminders: Reminders,
): Promise<boolean> {
  const { error: deleteError } = await supabase
    .from('reminder_rules')
    .delete()
    .eq('item_id', itemId);
  if (deleteError) return false;
  if (!reminders.custom) return true;
  const { error } = await supabase.from('reminder_rules').insert(
    reminders.days.map((d) => ({
      user_id: ownerId,
      item_id: itemId,
      days_before: d,
    })),
  );
  return !error;
}

function validate(values: Record<string, string>) {
  const parsed = parseItemForm(values);
  const reminders = parseReminders(values);
  const errors: ItemErrors = parsed.ok ? {} : { ...parsed.errors };
  if ('error' in reminders) errors.reminders = reminders.error;
  if (!parsed.ok || 'error' in reminders) {
    return { ok: false as const, errors };
  }
  return { ok: true as const, value: parsed.value, reminders };
}

// Keeps the original "marked unused" time when an unused item is saved again.
function unusedSince(value: ItemInput, values: Record<string, string>) {
  if (value.kind === 'document' || values.unused !== 'on') return null;
  const since = Date.parse(values.unusedSince);
  return Number.isNaN(since)
    ? new Date().toISOString()
    : new Date(since).toISOString();
}

function toRow(value: ItemInput) {
  return {
    kind: value.kind,
    name: value.name,
    key_date: value.keyDate,
    recurrence_unit: value.recurrence?.unit ?? null,
    recurrence_interval: value.recurrence?.interval ?? null,
    amount: value.amount,
    currency: value.currency,
    notes: value.notes,
  };
}

// Saved from a forwarded email: it leaves the "Forwarded to you" list.
async function clearForwarded(supabase: UserClient, forwardedId: string) {
  if (!forwardedId) return;
  await supabase.from('forwarded_emails').delete().eq('id', forwardedId);
}

const SAVE_FAILED = 'We couldn’t save this. Please try again.';

export async function createItem(
  _prev: ItemFormState,
  formData: FormData,
): Promise<ItemFormState> {
  const values = fieldsFrom(formData);
  const parsed = validate(values);
  if (!parsed.ok) return { errors: parsed.errors, values };

  const { supabase, id: userId } = await requireUser();
  // A scanned file stays only when the person chose to keep it.
  const filePath = isOwnDocumentPath(values.filePath, userId)
    ? values.filePath
    : null;
  const keep = Boolean(filePath) && values.keepFile === 'on';
  const { data, error } = await supabase
    .from('items')
    .insert({
      ...toRow(parsed.value),
      unused_since: unusedSince(parsed.value, values),
      file_path: keep ? filePath : null,
      household_id: await householdFor(supabase, values.shared),
    })
    .select('id')
    .single();
  if (error || !data) return { errors: {}, message: SAVE_FAILED, values };
  if (!(await saveReminders(supabase, userId, data.id, parsed.reminders))) {
    return { errors: {}, message: SAVE_FAILED, values };
  }
  if (filePath && !keep) {
    await supabase.storage.from('documents').remove([filePath]);
  }
  await clearForwarded(supabase, values.forwardedId);
  redirect('/app');
}

export async function updateItem(
  id: string,
  _prev: ItemFormState,
  formData: FormData,
): Promise<ItemFormState> {
  const values = fieldsFrom(formData);
  const parsed = validate(values);
  if (!parsed.ok) return { errors: parsed.errors, values };

  const { supabase, id: userId } = await requireUser();
  const { data: current } = await supabase
    .from('items')
    .select('user_id')
    .eq('id', id)
    .maybeSingle();
  if (!current) return { errors: {}, message: SAVE_FAILED, values };
  // Only the person who added it decides whether it's shared.
  const sharing =
    current.user_id === userId
      ? { household_id: await householdFor(supabase, values.shared) }
      : {};
  const { data, error } = await supabase
    .from('items')
    .update({
      ...toRow(parsed.value),
      unused_since: unusedSince(parsed.value, values),
      ...sharing,
    })
    .eq('id', id)
    .select('id');
  if (error || data.length === 0) {
    return { errors: {}, message: SAVE_FAILED, values };
  }
  if (!(await saveReminders(supabase, current.user_id, id, parsed.reminders))) {
    return { errors: {}, message: SAVE_FAILED, values };
  }
  await clearForwarded(supabase, values.forwardedId);
  redirect('/app');
}

export async function deleteItem(id: string) {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from('items')
    .delete()
    .eq('id', id)
    .select('file_path');
  const paths = (data ?? []).map((r) => r.file_path).filter(Boolean);
  if (paths.length > 0) {
    await supabase.storage.from('documents').remove(paths as string[]);
  }
  redirect('/app');
}

/** Deletes the stored document but keeps the item. */
export async function removeDocument(id: string) {
  const { supabase } = await requireUser();
  const { data: item } = await supabase
    .from('items')
    .select('file_path')
    .eq('id', id)
    .maybeSingle();
  if (item?.file_path) {
    const { error } = await supabase.storage
      .from('documents')
      .remove([item.file_path]);
    if (!error) {
      await supabase.from('items').update({ file_path: null }).eq('id', id);
    }
  }
  redirect(`/app/items/${id}`);
}

/** Turns reminders for a shared item off or on again, for this person only. */
export async function setMuted(
  itemId: string,
  muted: boolean,
): Promise<{ ok: boolean }> {
  const { supabase, id: userId } = await requireUser();
  const { error } = muted
    ? await supabase
        .from('item_mutes')
        .upsert(
          { user_id: userId, item_id: itemId },
          { ignoreDuplicates: true },
        )
    : await supabase
        .from('item_mutes')
        .delete()
        .eq('user_id', userId)
        .eq('item_id', itemId);
  revalidatePath(`/app/items/${itemId}`);
  return { ok: !error };
}
