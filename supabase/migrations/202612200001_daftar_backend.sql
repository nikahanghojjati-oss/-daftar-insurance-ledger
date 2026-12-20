-- Daftar Supabase backend — apply once in Supabase SQL Editor.
-- Public publishable keys are safe in the browser; never use a service-role key here.
-- Access is granted only to auth.users explicitly inserted into ledger_members.

create table if not exists public.ledger_meta (
  ledger_id text primary key,
  schema_version integer not null check (schema_version = 2),
  currency text not null check (currency in ('toman','rial')),
  created_at timestamptz not null default now()
);

create table if not exists public.ledger_members (
  ledger_id text not null references public.ledger_meta(ledger_id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  added_at timestamptz not null default now(),
  primary key (ledger_id, user_id)
);

create table if not exists public.ledger_customers (
  ledger_id text not null references public.ledger_meta(ledger_id) on delete restrict,
  customer_id text not null,
  payload jsonb not null,
  operation text not null,
  updated_at timestamptz not null default now(),
  primary key (ledger_id, customer_id),
  check (length(customer_id) between 1 and 160),
  check (length(operation) between 1 and 160),
  check (jsonb_typeof(payload) = 'object' and coalesce(payload->>'id','') = customer_id),
  check (octet_length(payload::text) <= 700000)
);

create index if not exists ledger_customers_ledger_idx
  on public.ledger_customers (ledger_id, customer_id);

alter table public.ledger_meta enable row level security;
alter table public.ledger_members enable row level security;
alter table public.ledger_customers enable row level security;

drop policy if exists ledger_meta_member_read on public.ledger_meta;
create policy ledger_meta_member_read on public.ledger_meta
  for select to authenticated
  using (exists (
    select 1 from public.ledger_members m
    where m.ledger_id = ledger_meta.ledger_id and m.user_id = auth.uid()
  ));

drop policy if exists ledger_members_self_read on public.ledger_members;
create policy ledger_members_self_read on public.ledger_members
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists ledger_customers_member_read on public.ledger_customers;
create policy ledger_customers_member_read on public.ledger_customers
  for select to authenticated
  using (exists (
    select 1 from public.ledger_members m
    where m.ledger_id = ledger_customers.ledger_id and m.user_id = auth.uid()
  ));

drop policy if exists ledger_customers_member_insert on public.ledger_customers;
create policy ledger_customers_member_insert on public.ledger_customers
  for insert to authenticated
  with check (exists (
    select 1 from public.ledger_members m
    where m.ledger_id = ledger_customers.ledger_id and m.user_id = auth.uid()
  ));

drop policy if exists ledger_customers_member_update on public.ledger_customers;
create policy ledger_customers_member_update on public.ledger_customers
  for update to authenticated
  using (exists (
    select 1 from public.ledger_members m
    where m.ledger_id = ledger_customers.ledger_id and m.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.ledger_members m
    where m.ledger_id = ledger_customers.ledger_id and m.user_id = auth.uid()
  ));

-- No DELETE policy: customer records are never hard-deleted by the client.
revoke all on public.ledger_meta, public.ledger_members, public.ledger_customers from anon;
grant select on public.ledger_meta, public.ledger_members, public.ledger_customers to authenticated;
grant insert, update on public.ledger_customers to authenticated;

create or replace function public.daftar_save_customer(
  p_ledger_id text,
  p_customer_id text,
  p_payload jsonb,
  p_operation text,
  p_expected_updated_at timestamptz default null
)
returns table(customer_id text, payload jsonb, operation text, updated_at timestamptz)
language plpgsql
security invoker
set search_path = public
as $$
declare
  changed_count integer;
begin
  if not exists (
    select 1 from public.ledger_members m
    where m.ledger_id = p_ledger_id and m.user_id = auth.uid()
  ) then
    raise insufficient_privilege using message = 'DAFTAR_NOT_A_MEMBER';
  end if;
  if p_customer_id is null or length(p_customer_id) not between 1 and 160
     or p_operation is null or length(p_operation) not between 1 and 160
     or p_payload is null or jsonb_typeof(p_payload) <> 'object'
     or coalesce(p_payload->>'id','') <> p_customer_id
     or octet_length(p_payload::text) > 700000 then
    raise check_violation using message = 'DAFTAR_INVALID_CUSTOMER';
  end if;

  if p_expected_updated_at is null then
    insert into public.ledger_customers as c (ledger_id, customer_id, payload, operation)
    values (p_ledger_id, p_customer_id, p_payload, p_operation)
    returning c.customer_id, c.payload, c.operation, c.updated_at
      into customer_id, payload, operation, updated_at;
    return next;
    return;
  end if;

  update public.ledger_customers as c
     set payload = p_payload, operation = p_operation, updated_at = greatest(clock_timestamp(), c.updated_at + interval '1 microsecond')
   where c.ledger_id = p_ledger_id
     and c.customer_id = p_customer_id
     and c.updated_at = p_expected_updated_at
  returning c.customer_id, c.payload, c.operation, c.updated_at
    into customer_id, payload, operation, updated_at;
  get diagnostics changed_count = row_count;
  if changed_count = 0 then
    raise serialization_failure using message = 'DAFTAR_STALE_VERSION';
  end if;
  return next;
end;
$$;

revoke all on function public.daftar_save_customer(text,text,jsonb,text,timestamptz) from public, anon;
grant execute on function public.daftar_save_customer(text,text,jsonb,text,timestamptz) to authenticated;

-- Bootstrap instructions:
-- 1) Create the two users with Supabase Auth (email/password).
-- 2) Create the single metadata row with the selected currency:
--    insert into public.ledger_meta (ledger_id, schema_version, currency)
--    values ('daftar-main-ledger', 2, 'toman');
-- 3) Add ONLY the two intended Auth user UUIDs:
--    insert into public.ledger_members (ledger_id, user_id)
--    values ('daftar-main-ledger', '<OWNER_AUTH_USER_UUID>'),
--           ('daftar-main-ledger', '<FATHER_AUTH_USER_UUID>');
-- Never insert email addresses or passwords into this repository.
