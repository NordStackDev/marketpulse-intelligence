create table public.rental_days (
 organization_id uuid references public.organizations,
 country text not null default 'DK' check(country='DK'),
 location text not null,
 category text references public.vehicle_categories,
 service_day date not null,
 as_of date not null check(as_of <= (now() at time zone 'Europe/Copenhagen')::date),
 pickups integer not null check(pickups between 0 and 1000000),
 peak_in_use integer not null check(peak_in_use between 0 and 1000000),
 fleet integer not null check(fleet between 0 and 1000000),
 imported_at timestamptz not null default clock_timestamp(),
 imported_by uuid not null default auth.uid(),
 primary key(organization_id,location,category,service_day,as_of),
 foreign key(country,location) references public.locations
);
alter table public.rental_days enable row level security;
revoke all on public.rental_days from public,authenticated;
do $$ begin
 if exists(select from pg_roles where rolname='anon') then
 revoke all on public.rental_days from anon;
 end if;
end $$;
grant select,insert(organization_id,location,category,service_day,as_of,pickups,peak_in_use,fleet)
 on public.rental_days to authenticated;
create policy read_rentals on public.rental_days for select to authenticated using (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()))
);
create policy import_rentals on public.rental_days for insert to authenticated with check (
 organization_id::text=current_setting('app.org',true) and imported_by=(select auth.uid())
 and organization_id in (select organization_id from public.organization_members
 where user_id=(select auth.uid()) and member_role='admin')
);
