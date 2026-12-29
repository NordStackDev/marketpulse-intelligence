-- Disposable standalone PostgreSQL only. Supabase already owns these objects.
do $$ begin
 if not exists(select from pg_roles where rolname='authenticated') then
  create role authenticated nologin;
 end if;
end $$;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid
$$;
grant usage on schema auth to authenticated;
insert into auth.users values ('00000000-0000-4000-8000-000000000001');
