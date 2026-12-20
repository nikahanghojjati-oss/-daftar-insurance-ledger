-- Daftar ledger: Supabase schema for the existing local-first sync protocol.
-- Apply in Supabase SQL Editor only after creating the two Auth users.
-- Then insert their UUIDs into ledger_members using the Dashboard SQL Editor.
-- Never expose the service_role key to the browser.

create table if not exists public.ledger_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.ledger_meta (
  id text primary key check (id = 'main'),
  schema_version integer not null check (schema_version = 2),
  currency text not null check (currency in ('toman', 'rial')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ledger_customers (
  id text primary key check (length(id) between 1 and 200),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  operation_id text not null,
  version bigint not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.daftar_is_ledger_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ledger_members m
    where m.user_id = (select auth.uid())
  );
$$;

revoke all on function public.daftar_is_ledger_member() from public;
grant execute on function public.daftar_is_ledger_member() to authenticated;

create or replace function public.daftar_keep_currency_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id or new.schema_version <> old.schema_version
     or new.currency <> old.currency then
    raise exception 'LEDGER_META_IMMUTABLE';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists daftar_meta_immutable on public.ledger_meta;
create trigger daftar_meta_immutable
before update on public.ledger_meta
for each row execute function public.daftar_keep_currency_immutable();

create or replace function public.daftar_customer_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
    new.updated_at := now();
  else
    new.version := 1;
    new.created_at := now();
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists daftar_customer_version on public.ledger_customers;
create trigger daftar_customer_version
before insert or update on public.ledger_customers
for each row execute function public.daftar_customer_version();

alter table public.ledger_members enable row level security;
alter table public.ledger_meta enable row level security;
alter table public.ledger_customers enable row level security;

drop policy if exists daftar_member_read_self on public.ledger_members;
create policy daftar_member_read_self on public.ledger_members
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists daftar_meta_member_access on public.ledger_meta;
create policy daftar_meta_member_access on public.ledger_meta
for all to authenticated
using (public.daftar_is_ledger_member())
with check (public.daftar_is_ledger_member());

drop policy if exists daftar_customers_member_access on public.ledger_customers;
create policy daftar_customers_member_access on public.ledger_customers
for all to authenticated
using (public.daftar_is_ledger_member())
with check (public.daftar_is_ledger_member());

grant select on public.ledger_members to authenticated;
grant select, insert, update on public.ledger_meta to authenticated;
grant select, insert, update on public.ledger_customers to authenticated;
revoke delete on public.ledger_members, public.ledger_meta, public.ledger_customers from anon, authenticated;
revoke all on public.ledger_members, public.ledger_meta, public.ledger_customers from anon;

-- Membership is provisioned by the project owner in the SQL Editor, not by
-- public signup. Do not add a self-service membership INSERT policy.
