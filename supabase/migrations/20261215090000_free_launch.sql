-- Free launch: Kalends can't be sold yet, so Plus is free. Everyone who has
-- an account, or signs up while the free launch is on, gets Plus for good as
-- an early member; it stays when paid plans start.
--
-- To end the free launch (once Plus can be sold), in a new migration:
--   update private.launch set free = false;
-- and set FREE_LAUNCH to false in src/lib/core/plan.ts. Early members keep
-- their Plus; people who sign up after that get the free plan.

-- The switch ------------------------------------------------------------------

create table private.launch (
  only_row boolean primary key default true check (only_row),
  free boolean not null
);

insert into private.launch (free) values (true);

create function private.free_launch()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select free from private.launch), false);
$$;

revoke execute on function private.free_launch() from public, anon, authenticated;

-- Plus without paying -----------------------------------------------------------

-- Written only by the database (sign-up) and the server, never by the person.
create table public.plus_grants (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason text not null check (reason in ('early_member')),
  granted_at timestamptz not null default now()
);

alter table public.plus_grants enable row level security;

create policy "Own grant: read" on public.plus_grants
  for select to authenticated using ((select auth.uid()) = user_id);

grant select on public.plus_grants to authenticated;
grant all on public.plus_grants to service_role;

-- Everyone who already has an account.
insert into public.plus_grants (user_id, reason)
  select id, 'early_member' from auth.users
  on conflict (user_id) do nothing;

-- Everyone who signs up while the free launch is on.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.reminder_rules (user_id, days_before)
  select new.id, d from unnest(array[30, 7, 1]) as d;
  if private.free_launch() then
    insert into public.plus_grants (user_id, reason)
      values (new.id, 'early_member');
  end if;
  return new;
end;
$$;

-- Own Plus: a subscription or a grant. Everything that needs Plus (has_plus,
-- households, forwarding) goes through this, so a grant counts everywhere a
-- subscription does, including covering a household.
create or replace function private.pays_for_plus(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.billing
    where user_id = uid and status in ('active', 'trialing', 'past_due')
  ) or exists (
    select 1 from public.plus_grants where user_id = uid
  );
$$;
