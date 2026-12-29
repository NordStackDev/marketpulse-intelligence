insert into organizations(id,name) values ('00000000-0000-4000-8000-000000000002','Local workspace') on conflict do nothing;
insert into organization_members
 select '00000000-0000-4000-8000-000000000002',id,'admin',now() from auth.users
 where id='00000000-0000-4000-8000-000000000001' on conflict do nothing;
insert into data_sources(organization_id,name) values
 ('00000000-0000-4000-8000-000000000002','csv'),
 ('00000000-0000-4000-8000-000000000002','manual');
