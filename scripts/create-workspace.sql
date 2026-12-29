-- Run once in Supabase SQL Editor after creating the first Auth user.
-- Replace BOTH placeholders. The statement returns the new ORGANIZATION_ID.
with workspace as (
 insert into public.organizations(name)
 values ('YOUR_ORGANIZATION_NAME')
 returning id
), membership as (
 insert into public.organization_members(organization_id,user_id,member_role)
 select id,'YOUR_AUTH_USER_UUID'::uuid,'admin' from workspace
 returning organization_id
)
insert into public.data_sources(organization_id,name)
select organization_id,source from membership cross join (values ('csv'), ('manual')) sources(source)
returning organization_id;
