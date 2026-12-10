-- Forward a receipt: each person can turn on a private address to forward
-- confirmation emails to. What is read from an email waits here until the
-- person checks it and adds it as an item, or dismisses it.

create table public.forwarding_addresses (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- The part before the @. Lower case only, as mail systems may change case.
  token text not null unique check (token ~ '^[a-z2-7]{16,32}$'),
  created_at timestamptz not null default now()
);

alter table public.forwarding_addresses enable row level security;

create policy "Own address: read" on public.forwarding_addresses
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own address: create" on public.forwarding_addresses
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own address: remove" on public.forwarding_addresses
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, delete on public.forwarding_addresses to authenticated;
grant all on public.forwarding_addresses to service_role;

create type public.forwarded_status as enum ('reading', 'read', 'unreadable', 'failed');

-- Only the subject and what was read are kept: never the body or attachments.
create table public.forwarded_emails (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Resend's id for the email, so a retried webhook is handled once.
  provider_id text not null unique,
  subject text not null default '' check (char_length(subject) <= 300),
  status public.forwarded_status not null default 'reading',
  -- Item form values (kind, name, keyDate, repeat, amount, currency).
  fields jsonb,
  confident boolean not null default false,
  received_at timestamptz not null default now()
);

create index forwarded_emails_user_idx on public.forwarded_emails (user_id, received_at desc);

alter table public.forwarded_emails enable row level security;

create policy "Own forwarded: read" on public.forwarded_emails
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own forwarded: dismiss" on public.forwarded_emails
  for delete to authenticated using ((select auth.uid()) = user_id);

grant usage on type public.forwarded_status to authenticated, service_role;
grant select, delete on public.forwarded_emails to authenticated;
-- Written only by the webhook, with the service role.
grant all on public.forwarded_emails to service_role;
