-- Shared households: people can join one household (up to 6 members) and
-- share chosen items with it. Items stay private unless shared. Every member
-- can see, change and delete shared items; only the person who added an item
-- can share or unshare it. Joining is by an emailed invite that only works
-- for the invited address.

-- Households, members and invites ---------------------------------------------

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create type public.household_role as enum ('owner', 'member');

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  -- One household per person.
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.household_role not null default 'member',
  -- Shown to the other members, who can't read accounts themselves.
  email text not null check (char_length(email) <= 320),
  joined_at timestamptz not null default now()
);

create index household_members_household_idx on public.household_members (household_id);

create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) <= 320),
  -- SHA-256 of the token in the invite link; the token itself is never stored.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz
);

create index household_invites_household_idx on public.household_invites (household_id);

-- The caller's household, or null. Used by the privacy rules below; it reads
-- past them itself so the rules don't loop.
create function public.my_household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id from public.household_members where user_id = auth.uid();
$$;

revoke execute on function public.my_household_id() from public, anon;
grant execute on function public.my_household_id() to authenticated, service_role;

create function public.is_household_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members
    where user_id = auth.uid() and role = 'owner'
  );
$$;

revoke execute on function public.is_household_owner() from public, anon;
grant execute on function public.is_household_owner() to authenticated, service_role;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;

create policy "My household: read" on public.households
  for select to authenticated using (id = (select public.my_household_id()));
create policy "My household: rename" on public.households
  for update to authenticated
  using (id = (select public.my_household_id()) and (select public.is_household_owner()))
  with check (id = (select public.my_household_id()));

create policy "My household's members: read" on public.household_members
  for select to authenticated using (household_id = (select public.my_household_id()));
-- Anyone can leave; the owner can also remove others.
create policy "Leave, or remove a member" on public.household_members
  for delete to authenticated using (
    user_id = (select auth.uid())
    or (household_id = (select public.my_household_id()) and (select public.is_household_owner()))
  );

create policy "Invites: owner reads" on public.household_invites
  for select to authenticated
  using (household_id = (select public.my_household_id()) and (select public.is_household_owner()));
create policy "Invites: owner sends" on public.household_invites
  for insert to authenticated
  with check (
    household_id = (select public.my_household_id())
    and (select public.is_household_owner())
    and invited_by = (select auth.uid())
    and accepted_at is null
  );
create policy "Invites: owner withdraws" on public.household_invites
  for delete to authenticated
  using (household_id = (select public.my_household_id()) and (select public.is_household_owner()));

grant usage on type public.household_role to authenticated, service_role;
grant select, update (name) on public.households to authenticated;
grant select, delete on public.household_members to authenticated;
grant select, insert, delete on public.household_invites to authenticated;
grant all on public.households, public.household_members, public.household_invites to service_role;

-- Starting and joining go through these functions, so the checks can't be
-- skipped: one household per person, at most 6 members, and an invite only
-- works once, before it expires, for the address it was sent to.

create function public.create_household(household_name text)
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
  insert into public.households (name) values (trim(household_name))
    returning id into new_id;
  insert into public.household_members (household_id, user_id, role, email)
    values (new_id, me, 'owner', lower(coalesce(auth.jwt() ->> 'email', '')));
  return new_id;
end;
$$;

create function public.accept_household_invite(token text)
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

-- Sharing items ---------------------------------------------------------------

alter table public.items
  add column household_id uuid references public.households (id) on delete set null;

create index items_household_idx on public.items (household_id) where household_id is not null;

drop policy "Own items: read" on public.items;
drop policy "Own items: create" on public.items;
drop policy "Own items: update" on public.items;
drop policy "Own items: delete" on public.items;

create policy "Own and shared items: read" on public.items
  for select to authenticated using (
    (select auth.uid()) = user_id
    or (household_id is not null and household_id = (select public.my_household_id()))
  );
create policy "Own items: create" on public.items
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (household_id is null or household_id = (select public.my_household_id()))
  );
create policy "Own and shared items: update" on public.items
  for update to authenticated
  using (
    (select auth.uid()) = user_id
    or (household_id is not null and household_id = (select public.my_household_id()))
  )
  with check (
    household_id is null and (select auth.uid()) = user_id
    or household_id = (select public.my_household_id())
  );
create policy "Own and shared items: delete" on public.items
  for delete to authenticated using (
    (select auth.uid()) = user_id
    or (household_id is not null and household_id = (select public.my_household_id()))
  );

-- People can't take over an item, and only the person who added it can share
-- or unshare it. (The household functions and the service role may.)
create function private.guard_item_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if new.user_id <> old.user_id then
      raise exception 'An item can''t change owner' using errcode = '42501';
    end if;
    if new.household_id is distinct from old.household_id and old.user_id <> auth.uid() then
      raise exception 'Only the person who added it can share it' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger items_guard_owner before update on public.items
  for each row execute function private.guard_item_owner();

-- When someone leaves or is removed, the items they shared go back to being
-- private to them, their mutes on others' items go, and the household gets a
-- new owner or, once empty, is deleted.
create function private.handle_member_left()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.items set household_id = null
    where user_id = old.user_id and household_id = old.household_id;
  delete from public.item_mutes m
    using public.items i
    where m.user_id = old.user_id and m.item_id = i.id and i.household_id = old.household_id;
  if not exists (select 1 from public.household_members where household_id = old.household_id) then
    delete from public.households where id = old.household_id;
  elsif old.role = 'owner'
    and not exists (
      select 1 from public.household_members
      where household_id = old.household_id and role = 'owner'
    ) then
    update public.household_members set role = 'owner'
      where user_id = (
        select user_id from public.household_members
        where household_id = old.household_id
        order by joined_at, user_id
        limit 1
      );
  end if;
  return old;
end;
$$;

revoke execute on function private.handle_member_left() from public, anon, authenticated;

-- Muting a shared item: no reminders for it, for that one person.
create table public.item_mutes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create index item_mutes_item_idx on public.item_mutes (item_id);

alter table public.item_mutes enable row level security;

create policy "Own mutes: read" on public.item_mutes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own mutes: add" on public.item_mutes
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.items i where i.id = item_id)
  );
create policy "Own mutes: remove" on public.item_mutes
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, delete on public.item_mutes to authenticated;
grant all on public.item_mutes to service_role;

create trigger household_member_left after delete on public.household_members
  for each row execute function private.handle_member_left();

-- What belongs to a shared item follows it ------------------------------------

-- An item's own reminder days belong to the item (stored under the person who
-- added it), so every member sees and can change them.
create policy "Shared items' rules: read" on public.reminder_rules
  for select to authenticated using (
    item_id is not null and exists (select 1 from public.items i where i.id = item_id)
  );
create policy "Shared items' rules: set" on public.reminder_rules
  for insert to authenticated with check (
    item_id is not null
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = reminder_rules.user_id)
  );
create policy "Shared items' rules: clear" on public.reminder_rules
  for delete to authenticated using (
    item_id is not null and exists (select 1 from public.items i where i.id = item_id)
  );

create policy "Shared items' price history: read" on public.price_changes
  for select to authenticated using (
    exists (select 1 from public.items i where i.id = item_id)
  );

-- Members can open a shared item's document; only its owner can change it.
create policy "Shared documents: read" on storage.objects
  for select to authenticated using (
    bucket_id = 'documents'
    and exists (
      select 1 from public.items i
      where i.file_path = objects.name
        and i.household_id is not null
        and i.household_id = (select public.my_household_id())
    )
  );

-- Reminders go to each member, so "sent once" is per person.
alter table public.notifications_sent
  drop constraint notifications_item_fk,
  drop constraint notifications_once,
  add constraint notifications_item_fk
    foreign key (item_id) references public.items (id) on delete cascade,
  add constraint notifications_once
    unique (item_id, user_id, occurrence_date, days_before, channel);
