-- =====================================================================================
-- AuraFinance: Supabase schema
-- Run once in the Supabase SQL editor (Dashboard > SQL Editor > New query).
-- Before running: Dashboard > Database > Extensions > enable "pg_cron".
--
-- Model
--   vaults        one row per user: an end-to-end ENCRYPTED snapshot (AES-256-GCM, key derived from the
--                 user's backup passphrase on the phone). The server only ever stores ciphertext.
--   entitlements  who is Pro. Written ONLY by the billing webhook (service role), never by the app.
--
-- Rules
--   * Only Pro users can create / update a cloud backup.
--   * Anyone can read or delete their own backup.
--   * A backup is wiped after 2 months of inactivity unless the owner is Pro.
-- =====================================================================================

create table if not exists public.entitlements (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  plan              text not null default 'free' check (plan in ('free', 'pro')),
  pro_until         timestamptz,
  provider          text,
  provider_customer text,
  updated_at        timestamptz not null default now()
);

create table if not exists public.vaults (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  blob           text not null,
  salt           text not null,
  schema_version int  not null default 1,
  updated_at     timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);

create index if not exists vaults_last_active_idx on public.vaults (last_active_at);
create index if not exists entitlements_customer_idx on public.entitlements (provider_customer);

alter table public.entitlements enable row level security;
alter table public.vaults       enable row level security;

create or replace function public.is_pro(uid uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.entitlements e
    where e.user_id = uid and e.plan = 'pro' and e.pro_until is not null and e.pro_until > now()
  );
$$;

-- entitlements: read your own row. No insert/update/delete policy = clients can never grant themselves Pro.
drop policy if exists "read own entitlement" on public.entitlements;
create policy "read own entitlement" on public.entitlements
  for select to authenticated using (user_id = auth.uid());

-- vaults
drop policy if exists "read own vault"   on public.vaults;
drop policy if exists "insert own vault" on public.vaults;
drop policy if exists "update own vault" on public.vaults;
drop policy if exists "delete own vault" on public.vaults;

create policy "read own vault" on public.vaults
  for select to authenticated using (user_id = auth.uid());
create policy "insert own vault" on public.vaults
  for insert to authenticated with check (user_id = auth.uid() and public.is_pro(auth.uid()));
create policy "update own vault" on public.vaults
  for update to authenticated
  using (user_id = auth.uid() and public.is_pro(auth.uid()))
  with check (user_id = auth.uid() and public.is_pro(auth.uid()));
create policy "delete own vault" on public.vaults
  for delete to authenticated using (user_id = auth.uid());

-- Called by the app on launch / foreground: resets the 2-month inactivity clock.
create or replace function public.touch_activity()
returns void
language sql security definer
set search_path = public
as $$
  update public.vaults set last_active_at = now() where user_id = auth.uid();
$$;

-- Danger zone: permanently delete the caller's account and everything attached to it.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid(); -- cascades to vaults + entitlements
end;
$$;

-- Inactivity wipe: backups untouched for 2 months are deleted unless the owner is Pro.
create or replace function public.wipe_inactive_vaults()
returns integer
language plpgsql security definer
set search_path = public
as $$
declare n integer;
begin
  delete from public.vaults v
  where v.last_active_at < now() - interval '2 months'
    and not public.is_pro(v.user_id);
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.touch_activity()       from public, anon;
revoke all on function public.delete_my_account()    from public, anon;
revoke all on function public.wipe_inactive_vaults() from public, anon, authenticated;
grant execute on function public.touch_activity()    to authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- Runs every day at 03:15 UTC (re-running this file simply updates the schedule).
select cron.schedule('aura-wipe-inactive-vaults', '15 3 * * *', $$select public.wipe_inactive_vaults();$$);
