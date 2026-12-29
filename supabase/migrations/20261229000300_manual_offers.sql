-- Manual entries use the same tenant and initiator checks as CSV runs.
insert into public.data_sources(organization_id,name)
select id,'manual' from public.organizations on conflict do nothing;

alter policy start_csv on public.collection_runs with check (
  organization_id::text = current_setting('app.org', true)
  and source in ('csv','manual') and status = 'running' and initiated_by = (select auth.uid())
  and organization_id in (
    select organization_id from public.organization_members
    where user_id = (select auth.uid()) and member_role = 'admin'
  )
);
alter policy finish_csv on public.collection_runs using (
  organization_id::text = current_setting('app.org', true)
  and initiated_by = (select auth.uid()) and source in ('csv','manual') and status = 'running'
  and organization_id in (
    select organization_id from public.organization_members
    where user_id = (select auth.uid()) and member_role = 'admin'
  )
);
alter policy import_prices on public.price_observations with check (
  organization_id::text = current_setting('app.org', true)
  and organization_id in (
    select organization_id from public.organization_members
    where user_id = (select auth.uid()) and member_role = 'admin'
  )
  and exists (
    select 1 from public.collection_runs r
    where r.organization_id = price_observations.organization_id
      and r.id = price_observations.run_id and r.initiated_by = (select auth.uid())
      and r.source in ('csv','manual') and r.status = 'running'
  )
);
alter policy start_csv on public.collection_runs rename to start_price_run;
alter policy finish_csv on public.collection_runs rename to finish_price_run;
