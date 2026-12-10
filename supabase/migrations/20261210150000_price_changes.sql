-- Price history: every time an item's amount changes, the old and new
-- price are kept, so a rise can be pointed out. Rows are written only by
-- the trigger below, never by people directly, so the history can't be
-- made up; people can read and clear their own.

create table public.price_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null,
  old_amount numeric(12, 2) not null,
  new_amount numeric(12, 2) not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  changed_at timestamptz not null default now(),
  -- The item and its history always belong to the same person.
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);

create index price_changes_item_idx on public.price_changes (item_id, changed_at desc);
create index price_changes_user_idx on public.price_changes (user_id, changed_at desc);

alter table public.price_changes enable row level security;

create policy "Own price history: read" on public.price_changes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own price history: clear" on public.price_changes
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, delete on public.price_changes to authenticated;
grant all on public.price_changes to service_role;

-- Only a change between two known amounts in the same currency is a price
-- change; adding a first amount or switching currency is not.
create function public.record_price_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.amount is not null
    and new.amount is not null
    and old.currency = new.currency
    and old.amount <> new.amount then
    insert into public.price_changes (user_id, item_id, old_amount, new_amount, currency)
    values (new.user_id, new.id, old.amount, new.amount, new.currency);
  end if;
  return new;
end;
$$;

revoke execute on function public.record_price_change() from public, anon, authenticated;

create trigger items_record_price_change
  after update of amount, currency on public.items
  for each row execute function public.record_price_change();
