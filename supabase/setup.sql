-- Mazahar site: database, rules and picture storage.
-- Run the whole file once in Supabase > SQL Editor. Running it again is safe and deletes nothing.
-- Who may do what: a visitor can only read the latest published content, through get_site().
-- Drafts, older versions and all writing are for accounts listed in private.admins.
-- The private schema is not reachable through the API.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create table if not exists private.admins (user_id uuid primary key references auth.users (id) on delete cascade);

create table if not exists public.site_versions (
  id bigint generated always as identity primary key,
  content jsonb not null check (jsonb_typeof(content) = 'object' and content ? 'hero' and pg_column_size(content) < 2000000),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create table if not exists public.site_draft (
  id int primary key default 1 check (id = 1),
  content jsonb check (content is null or (jsonb_typeof(content) = 'object' and pg_column_size(content) < 2000000)),
  rev bigint not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.site_private (id int primary key default 1 check (id = 1), deploy_hook text check (char_length(deploy_hook) < 500));
insert into public.site_draft (id) values (1) on conflict do nothing;
insert into public.site_private (id) values (1) on conflict do nothing;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from private.admins a where a.user_id = (select auth.uid())) $$;

-- the only thing a visitor can call: the newest version, or null when the page already has it
create or replace function private.get_site(known bigint) returns jsonb
language sql stable security definer set search_path = '' as
$$ select case when s.id is distinct from known then jsonb_build_object('v', s.id, 'content', s.content) end
   from public.site_versions s order by s.id desc limit 1 $$;

create or replace function public.is_admin() returns boolean
language sql stable security invoker set search_path = '' as $$ select private.is_admin() $$;
create or replace function public.get_site(known bigint default 0) returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.get_site(known) $$;

alter table private.admins enable row level security;
alter table public.site_versions enable row level security;
alter table public.site_draft enable row level security;
alter table public.site_private enable row level security;

revoke all on private.admins, public.site_versions, public.site_draft, public.site_private from anon, authenticated;
grant select, insert on public.site_versions to authenticated;
grant select, update on public.site_draft, public.site_private to authenticated;
revoke all on function public.is_admin(), public.get_site(bigint), private.is_admin(), private.get_site(bigint) from public, anon, authenticated;
grant execute on function public.is_admin(), private.is_admin() to authenticated;
grant execute on function public.get_site(bigint), private.get_site(bigint) to anon, authenticated;

-- versions are never edited or deleted, so there is always a way back
drop policy if exists "admin reads versions" on public.site_versions;
create policy "admin reads versions" on public.site_versions for select to authenticated using ((select public.is_admin()));
drop policy if exists "admin publishes" on public.site_versions;
create policy "admin publishes" on public.site_versions for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "admin reads draft" on public.site_draft;
create policy "admin reads draft" on public.site_draft for select to authenticated using ((select public.is_admin()));
drop policy if exists "admin writes draft" on public.site_draft;
create policy "admin writes draft" on public.site_draft for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin reads settings" on public.site_private;
create policy "admin reads settings" on public.site_private for select to authenticated using ((select public.is_admin()));
drop policy if exists "admin writes settings" on public.site_private;
create policy "admin writes settings" on public.site_private for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create index if not exists site_versions_created_by on public.site_versions (created_by);

-- pictures, voice and video: anyone can view a file by its address, only the admin can add one
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 26214400, array['image/webp','image/png','image/jpeg','audio/mpeg','audio/wav','audio/x-wav','video/mp4','video/webm'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "admin adds site files" on storage.objects;
create policy "admin adds site files" on storage.objects for insert to authenticated with check (bucket_id = 'site' and (select public.is_admin()));
drop policy if exists "admin lists site files" on storage.objects;
create policy "admin lists site files" on storage.objects for select to authenticated using (bucket_id = 'site' and (select public.is_admin()));
