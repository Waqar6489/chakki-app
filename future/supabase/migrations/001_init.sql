-- Mian Chakki online database: run once in the Supabase SQL editor.
create table businesses (id uuid primary key default gen_random_uuid(), name text not null, status text not null default 'active' check (status in ('active','grace','readonly')));
create table memberships (business_id uuid not null references businesses(id), user_id uuid not null references auth.users(id), role text not null check (role in ('owner','manager','operator','accountant','viewer')), blocked boolean not null default false, primary key (business_id, user_id));
-- One row per synced record from the phone.
create table records (
  business_id uuid not null references businesses(id),
  kind text not null check (kind in ('customers','orders','money','flour','settings','rateHistory','expenses','closings')),
  id text not null, data jsonb not null,
  created_by uuid not null default auth.uid(), updated_at timestamptz not null default now(),
  primary key (business_id, kind, id),
  constraint money_ok check (kind <> 'money' or coalesce(data->>'type' in ('charge','payment','refund','adjustment') and jsonb_typeof(data->'paisa') = 'number', false)),
  constraint flour_ok check (kind <> 'flour' or coalesce(data->>'type' in ('produced','fee','given','returned','adjustment') and jsonb_typeof(data->'grams') = 'number', false))
);
create unique index one_token_per_mill on records (business_id, (data->>'token')) where kind = 'customers';
create index records_changes on records (business_id, updated_at);

create function my_role(b uuid) returns text language sql stable security definer set search_path = public as
$$ select role from memberships where business_id = b and user_id = auth.uid() and not blocked $$;

create function can_write(b uuid, k text, d jsonb) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select status <> 'readonly' from businesses where id = b), false) and coalesce(case
    when k = 'customers' then my_role(b) in ('owner','manager','operator')
    when k = 'orders' then my_role(b) in ('owner','manager') or (my_role(b) = 'operator' and d->>'cancelled' is null)
    when k = 'money' then my_role(b) in ('owner','manager','accountant') or (my_role(b) = 'operator' and d->>'type' <> 'refund')
    when k = 'flour' then my_role(b) in ('owner','manager') or (my_role(b) = 'operator' and d->>'type' <> 'returned')
    when k in ('expenses','closings') then my_role(b) in ('owner','manager','accountant')
    else my_role(b) = 'owner'
  end, false) $$;

create function keep_identity() returns trigger language plpgsql as $$ begin
  if (new.business_id, new.kind, new.id) is distinct from (old.business_id, old.kind, old.id) then raise exception 'record identity cannot change'; end if;
  new.created_by := old.created_by; new.updated_at := now(); return new;
end $$;
create trigger records_identity before update on records for each row execute function keep_identity();

alter table businesses enable row level security;
alter table memberships enable row level security;
alter table records enable row level security;
revoke all on businesses, memberships, records from anon, authenticated;
grant select on businesses to authenticated;
grant select, insert, update on memberships, records to authenticated; -- nobody can delete

create policy see_mill on businesses for select to authenticated using (my_role(id) is not null);
create policy see_members on memberships for select to authenticated using (user_id = auth.uid() or my_role(business_id) = 'owner');
create policy add_staff on memberships for insert to authenticated with check (my_role(business_id) = 'owner' and role <> 'owner');
create policy change_staff on memberships for update to authenticated using (my_role(business_id) = 'owner' and role <> 'owner') with check (my_role(business_id) = 'owner' and role <> 'owner');
create policy read_records on records for select to authenticated using (my_role(business_id) is not null);
create policy add_records on records for insert to authenticated with check (created_by = auth.uid() and can_write(business_id, kind, data));
-- money, flour, rate history and closings are never updated
create policy change_records on records for update to authenticated
  using (kind in ('customers','orders','settings','expenses') and can_write(business_id, kind, data))
  with check (kind in ('customers','orders','settings','expenses') and can_write(business_id, kind, data));
