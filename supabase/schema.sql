-- Srjan database, version 2. NOT CONNECTED YET. Nothing in the website uses it until js/config.js is filled in (see supabase/README.md).
-- Run once in Supabase: SQL Editor, New query, paste, Run. Then add the admin addresses at the bottom of this file.
--
-- Design:
--  * No visitor can read or write any table, and the storage bucket is private. Visitors talk only to the Edge Function
--    "gateway", which checks a captcha, applies rate limits, validates every field, chooses every file path itself, and writes
--    with the service role. A visitor therefore cannot supply an id, a file path or someone else's data.
--  * The admin signs in by email link. Only addresses listed in the table "admins" may read or change anything.
--  * Public pages never see admin_note, email, phone or rights records. The gateway returns approved items only.
--  * Declining or deleting an exhibition deletes its files (trigger plus the gateway).

create extension if not exists pgcrypto;

-- ---------- admins (role based, not one hard coded address) ----------
create table if not exists admins (
  email text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text not null default 'reviewer' check (role in ('owner','reviewer')),
  created_at timestamptz not null default now()
);
alter table admins enable row level security;
create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins a where a.email = lower(coalesce(auth.jwt() ->> 'email', '')))
$$;
revoke all on function is_admin() from public; grant execute on function is_admin() to authenticated;
create policy "admins read admins" on admins for select using (is_admin());

-- ---------- exhibitions ----------
create table if not exists exhibitions (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  featured boolean not null default false,
  kind text not null default 'exhibition' check (kind in ('exhibition','showcase')),
  wing text not null default 'Art' check (wing in ('Art','Spaces','Design')),
  credits text check (char_length(credits) <= 800),
  title text not null check (char_length(title) between 3 and 120),
  statement text not null check (char_length(statement) <= 3000),
  category text check (char_length(category) <= 60),
  start_date date, end_date date,
  host_name text not null check (char_length(host_name) between 2 and 120),
  host_city text check (char_length(host_city) <= 80), host_country text check (char_length(host_country) <= 80),
  host_bio text check (char_length(host_bio) <= 1500),
  host_links text check (char_length(host_links) <= 200),
  portrait_path text,
  promo_ok boolean not null default false,
  rights_version text not null,
  rights_accepted_at timestamptz not null default now(),
  admin_note text check (char_length(admin_note) <= 2000),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  constraint dates_in_order check (start_date is null or end_date is null or end_date >= start_date)
);

create table if not exists exhibition_private (
  exhibition_id uuid primary key references exhibitions(id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 160),
  phone text check (phone is null or phone ~ '^[0-9+()\-. ]{6,30}$')
);

create table if not exists artworks (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references exhibitions(id) on delete cascade,
  sort int not null default 0 check (sort between 0 and 11),
  title text not null check (char_length(title) between 1 and 160),
  year text check (char_length(year) <= 20), medium text check (char_length(medium) <= 120), dimensions text check (char_length(dimensions) <= 60),
  description text check (char_length(description) <= 1500),
  credit text check (char_length(credit) <= 120),
  intro_ok boolean not null default false,
  image_path text not null, thumb_path text not null
);

-- enquiries are tied to a real exhibition and a real work
create table if not exists enquiries (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null references exhibitions(id) on delete cascade,
  artwork_id uuid not null references artworks(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 160),
  message text check (char_length(message) <= 1500),
  created_at timestamptz not null default now()
);

-- one row per accepted request, used for rate limits. Only a salted hash of the address is kept, and rows are deleted after 2 days.
create table if not exists request_log (
  id bigserial primary key, kind text not null, who text not null, at timestamptz not null default now()
);
create index if not exists request_log_idx on request_log (kind, who, at);

alter table exhibitions enable row level security;
alter table exhibition_private enable row level security;
alter table artworks enable row level security;
alter table enquiries enable row level security;
alter table request_log enable row level security;
-- no policy for anon: visitors can read and write nothing directly
create policy "admin all exhibitions" on exhibitions for all using (is_admin()) with check (is_admin());
create policy "admin all private" on exhibition_private for all using (is_admin()) with check (is_admin());
create policy "admin all artworks" on artworks for all using (is_admin()) with check (is_admin());
create policy "admin reads enquiries" on enquiries for select using (is_admin());
create policy "admin deletes enquiries" on enquiries for delete using (is_admin());
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;

-- ---------- private storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('artworks','artworks',false,6291456,array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 6291456, allowed_mime_types = array['image/jpeg'];
-- no anonymous policy at all. Uploads use one time signed upload links that the gateway creates for paths it chose.
create policy "admin reads artworks bucket" on storage.objects for select using (bucket_id = 'artworks' and is_admin());
create policy "admin deletes artworks bucket" on storage.objects for delete using (bucket_id = 'artworks' and is_admin());

-- ---------- delete the artist's files when an exhibition is declined or deleted ----------
create or replace function purge_files(eid uuid) returns void language plpgsql security definer set search_path = public, storage as $$
begin
  delete from storage.objects where bucket_id = 'artworks' and (storage.foldername(name))[1] = eid::text;
end $$;
revoke all on function purge_files(uuid) from public;

create or replace function on_exhibition_gone() returns trigger language plpgsql security definer set search_path = public, storage as $$
begin
  if tg_op = 'DELETE' then perform purge_files(old.id); return old; end if;
  if tg_op = 'UPDATE' and new.status = 'rejected' and old.status <> 'rejected' then
    perform purge_files(new.id);
    delete from artworks where exhibition_id = new.id;      -- the records of the files go too
    update exhibitions set portrait_path = null where id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists exhibitions_purge_del on exhibitions;
create trigger exhibitions_purge_del after delete on exhibitions for each row execute function on_exhibition_gone();
drop trigger if exists exhibitions_purge_rej on exhibitions;
create trigger exhibitions_purge_rej after update of status on exhibitions for each row execute function on_exhibition_gone();

-- ---------- housekeeping: run daily (Supabase Dashboard, Database, Cron) ----------
create or replace function housekeeping() returns void language sql security definer set search_path = public as $$
  delete from request_log where at < now() - interval '2 days';
  delete from enquiries where created_at < now() - interval '12 months';
$$;
revoke all on function housekeeping() from public;

-- ---------- after running this file, add the admin addresses (lower case), for example: ----------
-- insert into admins (email, role) values ('owner@example.com', 'owner');
