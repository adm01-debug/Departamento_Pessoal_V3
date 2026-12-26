create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(coalesce(current_setting('request.jwt.claim.sub',true), nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub'),'')::uuid $$;
create or replace function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create or replace function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role', current_user::text) $$;
create table if not exists storage.buckets(id text primary key, name text, public boolean default false, created_at timestamptz default now(), file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid, metadata jsonb, created_at timestamptz default now());
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
alter table storage.objects enable row level security;
grant usage on schema storage, auth, extensions, cron to authenticated, anon, service_role;
grant all on storage.objects, storage.buckets to authenticated, service_role;
do $$ begin
 if not exists(select 1 from pg_roles where rolname='dp_reader') then create role dp_reader; end if;
 if not exists(select 1 from pg_roles where rolname='ci_auditor') then create role ci_auditor; end if;
end $$;
drop schema if exists public cascade;
drop schema if exists supabase_migrations cascade;
do $$ declare r text; begin foreach r in array array['dp_mcp_role','dp_ci_auditor'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r; end if; end loop; end $$;
