create table organizations (
 id uuid primary key default gen_random_uuid(), name text not null,
 created_at timestamptz not null default now()
);
create table organization_members (
 organization_id uuid references organizations, user_id uuid references auth.users,
 member_role text not null check(member_role in ('viewer','admin')),
 created_at timestamptz not null default now(), primary key(organization_id,user_id)
);
create index member_lookup on organization_members(user_id, organization_id);
create table markets(country text primary key check(length(country)=2));
create table locations(country text references markets, name text, primary key(country,name));
create table competitors(name text primary key);
create table vehicle_categories(name text primary key);

create table data_sources (
 organization_id uuid references organizations, name text,
 created_at timestamptz not null default now(), primary key(organization_id,name)
);
create table collection_runs (
 organization_id uuid, id uuid default gen_random_uuid(), source text not null,
 started_at timestamptz not null default clock_timestamp(), finished_at timestamptz,
 status text not null check(status in ('running','completed','failed')),
 inserted integer check(inserted>=0),
 primary key(organization_id,id),
 foreign key(organization_id,source) references data_sources
);
create table rental_products (
 organization_id uuid references organizations, id bigint generated always as identity,
 country text not null, location text not null, return_location text not null,
 category text not null references vehicle_categories,
 pickup timestamptz not null, dropoff timestamptz not null check(dropoff>pickup),
 duration interval generated always as (dropoff-pickup) stored,
 currency text not null check(currency ~ '^[A-Z]{3}$'),
 taxes_included boolean not null, fees_included boolean not null,
 insurance text not null, mileage text not null, cancellation text not null,
 created_at timestamptz not null default now(),
 primary key(organization_id,id),
 foreign key(country,location) references locations,
 foreign key(country,return_location) references locations,
 unique(organization_id,country,location,return_location,category,pickup,dropoff,currency,
        taxes_included,fees_included,insurance,mileage,cancellation)
);
create table price_observations (
 organization_id uuid, product_id bigint, competitor text references competitors,
 observed_at timestamptz, run_id uuid not null,
 total numeric(12,2) check(total>=0 and total<>'NaN'::numeric),
 status text not null check(status in ('available','unavailable','unknown','failed')),
 quality text generated always as (case when status in ('failed','unknown') then 'incomplete' else 'validated' end) stored,
 created_at timestamptz not null default now(),
 primary key(organization_id,product_id,competitor,observed_at),
 foreign key(organization_id,product_id) references rental_products,
 foreign key(organization_id,run_id) references collection_runs,
 check((status='available')=(total is not null))
);
create index observation_history on price_observations(organization_id,product_id,observed_at desc);
create function reject_price_change() returns trigger language plpgsql as $$
begin
 raise exception 'Price history is immutable';
end $$;
create trigger preserve_history before update or delete on price_observations
 for each row execute function reject_price_change();
create trigger preserve_terms before update or delete on rental_products
 for each row execute function reject_price_change();

-- Remove Supabase default grants before granting explicit read access.
do $$
declare t text;
begin
 foreach t in array array['organizations','organization_members','markets','locations','competitors',
 'vehicle_categories','data_sources','collection_runs','rental_products','price_observations'] loop
  execute format('alter table %I enable row level security',t);
  execute format('revoke all on %I from public, authenticated',t);
  if exists(select from pg_roles where rolname='anon') then
   execute format('revoke all on %I from anon',t);
  end if;
  execute format('grant select on %I to authenticated',t);
  if t in ('markets','locations','competitors','vehicle_categories') then
   execute format('create policy reference_read on %I for select to authenticated using (true)',t);
  elsif t not in ('organizations','organization_members') then
   execute format('create policy member_read on %I for select to authenticated using (
    organization_id in (select organization_id from organization_members where user_id=(select auth.uid())))',t);
  end if;
 end loop;
end $$;
create policy own_membership on organization_members for select to authenticated using(user_id=(select auth.uid()));
create policy member_org on organizations for select to authenticated using(
 id in (select organization_id from organization_members where user_id=(select auth.uid()))
);
