-- Browser imports require both the verified Supabase identity and the API's
-- transaction-local organization. Ordinary authenticated sessions remain read-only.
alter table public.collection_runs add column initiated_by uuid references auth.users(id) on delete set null;

grant insert (organization_id, source, status, initiated_by),
      update (status, inserted, finished_at) on public.collection_runs to authenticated;
grant insert (organization_id, country, location, return_location, category, pickup,
              dropoff, currency, taxes_included, fees_included, insurance, mileage, cancellation)
  on public.rental_products to authenticated;
grant insert (organization_id, product_id, competitor, observed_at, run_id, total, status)
  on public.price_observations to authenticated;

create policy start_csv on public.collection_runs for insert to authenticated
with check (
  organization_id::text = current_setting('app.org', true)
  and source = 'csv' and status = 'running' and initiated_by = (select auth.uid())
  and organization_id in (
    select organization_id from public.organization_members
    where user_id = (select auth.uid()) and member_role = 'admin'
  )
);

create policy finish_csv on public.collection_runs for update to authenticated
using (
  organization_id::text = current_setting('app.org', true)
  and initiated_by = (select auth.uid()) and source = 'csv' and status = 'running'
  and organization_id in (
    select organization_id from public.organization_members
    where user_id = (select auth.uid()) and member_role = 'admin'
  )
)
with check (status in ('completed','failed') and finished_at is not null and inserted is not null);

create policy import_products on public.rental_products for insert to authenticated
with check (
  organization_id::text = current_setting('app.org', true)
  and organization_id in (
    select organization_id from public.organization_members
    where user_id = (select auth.uid()) and member_role = 'admin'
  )
);
create policy import_prices on public.price_observations for insert to authenticated
with check (
  organization_id::text = current_setting('app.org', true)
  and organization_id in (
    select organization_id from public.organization_members
    where user_id = (select auth.uid()) and member_role = 'admin'
  )
  and exists (
    select 1 from public.collection_runs r
    where r.organization_id = price_observations.organization_id
      and r.id = price_observations.run_id and r.initiated_by = (select auth.uid())
      and r.source = 'csv' and r.status = 'running'
  )
);
