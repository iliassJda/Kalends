-- Kalends Plus: the paid tier. Everything is free except reading documents
-- and receipts with AI (scanning, forwarding) and shared households.
-- Plus comes from your own Stripe subscription, or from the person who
-- manages your household having one: one subscription covers the household.

-- Billing ---------------------------------------------------------------------

-- One row per person who ever started a checkout. Written only by the
-- server (checkout and the Stripe webhook), never by the person.
create table public.billing (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique,
  stripe_subscription_id text unique,
  -- Stripe's subscription status: active, trialing, past_due, canceled, ...
  status text,
  plan_interval text check (plan_interval in ('month', 'year')),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.billing enable row level security;

create policy "Own billing: read" on public.billing
  for select to authenticated using ((select auth.uid()) = user_id);

grant select on public.billing to authenticated;
grant all on public.billing to service_role;

-- Who has Plus ----------------------------------------------------------------

-- Paying for Plus: an active subscription. A failed payment (past_due) keeps
-- Plus while Stripe retries; Stripe cancels the subscription if it never pays.
create function private.pays_for_plus(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.billing
    where user_id = uid and status in ('active', 'trialing', 'past_due')
  );
$$;

revoke execute on function private.pays_for_plus(uuid) from public, anon, authenticated;

-- Has Plus: pays for it, or is in a household whose manager pays.
create function public.has_plus(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.pays_for_plus(uid)
    or exists (
      select 1
      from public.household_members me
      join public.household_members manager
        on manager.household_id = me.household_id and manager.role = 'owner'
      where me.user_id = uid and private.pays_for_plus(manager.user_id)
    );
$$;

-- Only the server asks about other people.
revoke execute on function public.has_plus(uuid) from public, anon, authenticated;
grant execute on function public.has_plus(uuid) to service_role;

create function public.my_plus()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_plus(auth.uid());
$$;

revoke execute on function public.my_plus() from public, anon;
grant execute on function public.my_plus() to authenticated, service_role;

-- What needs Plus -------------------------------------------------------------

-- A forwarding address. (Forwarded emails are also only read while the
-- person has Plus; see /api/inbound.)
drop policy "Own address: create" on public.forwarding_addresses;
create policy "Own address: create" on public.forwarding_addresses
  for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.my_plus()));

-- Inviting someone to a household. Only its manager invites, so this means
-- the manager pays.
drop policy "Invites: owner sends" on public.household_invites;
create policy "Invites: owner sends" on public.household_invites
  for insert to authenticated
  with check (
    household_id = (select public.my_household_id())
    and (select public.is_household_owner())
    and (select public.my_plus())
    and invited_by = (select auth.uid())
    and accepted_at is null
  );

-- Starting a household: the person who starts it manages it, so they pay.
create or replace function public.create_household(household_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if exists (select 1 from public.household_members where user_id = me) then
    raise exception 'Already in a household' using errcode = 'P0001';
  end if;
  if not private.pays_for_plus(me) then
    raise exception 'Households need Plus' using errcode = 'P0005';
  end if;
  insert into public.households (name) values (trim(household_name))
    returning id into new_id;
  insert into public.household_members (household_id, user_id, role, email)
    values (new_id, me, 'owner', lower(coalesce(auth.jwt() ->> 'email', '')));
  return new_id;
end;
$$;

-- Joining a household: its manager must still pay.
create or replace function public.accept_household_invite(token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  invite public.household_invites;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select * into invite from public.household_invites
    where token_hash = encode(extensions.digest(token, 'sha256'), 'hex')
    for update;
  if invite.id is null or invite.accepted_at is not null or invite.expires_at < now() then
    raise exception 'Invite not valid' using errcode = 'P0002';
  end if;
  if invite.email <> my_email then
    raise exception 'Invite is for another address' using errcode = 'P0003';
  end if;
  if exists (select 1 from public.household_members where user_id = me) then
    raise exception 'Already in a household' using errcode = 'P0001';
  end if;
  if (select count(*) from public.household_members where household_id = invite.household_id) >= 6 then
    raise exception 'Household is full' using errcode = 'P0004';
  end if;
  if not exists (
    select 1 from public.household_members
    where household_id = invite.household_id
      and role = 'owner'
      and private.pays_for_plus(user_id)
  ) then
    raise exception 'Household needs Plus' using errcode = 'P0006';
  end if;
  insert into public.household_members (household_id, user_id, role, email)
    values (invite.household_id, me, 'member', my_email);
  update public.household_invites set accepted_at = now() where id = invite.id;
  return invite.household_id;
end;
$$;

revoke execute on function public.create_household(text) from public, anon;
revoke execute on function public.accept_household_invite(text) from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.accept_household_invite(text) to authenticated;
