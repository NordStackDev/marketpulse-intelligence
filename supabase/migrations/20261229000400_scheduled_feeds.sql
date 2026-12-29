-- Only the operator can register endpoints. Members see a name and a UTC schedule.
alter table public.data_sources
  add column hour_utc smallint check (hour_utc between 0 and 23),
  add column enabled boolean not null default false,
  add constraint schedule_required check (not enabled or hour_utc is not null);

grant update (enabled, hour_utc) on public.data_sources to authenticated;
create policy manage_schedules on public.data_sources for update to authenticated
using (hour_utc is not null and exists (
  select 1 from public.organization_members m
  where m.organization_id=data_sources.organization_id
  and m.user_id=(select auth.uid()) and m.member_role='admin'
))
with check (hour_utc is not null and exists (
  select 1 from public.organization_members m
  where m.organization_id=data_sources.organization_id
  and m.user_id=(select auth.uid()) and m.member_role='admin'
));

alter table public.collection_runs
  add column scheduled_for date,
  add column duplicates integer check (duplicates >= 0),
  add column issue text;
create unique index daily_feed_run on public.collection_runs
  (organization_id,source,scheduled_for) where scheduled_for is not null;
