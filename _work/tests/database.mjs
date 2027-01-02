// A real Postgres engine with supabase/schema.sql loaded.
// The stubs copy how a Supabase project starts: the roles, the signed in user, the storage tables, and the default rights
// that let anon and authenticated call every new function.
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const schema = fs.readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8');

export async function newDatabase() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    grant usage on schema public, auth, storage to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id serial primary key, bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
    -- Supabase refuses SQL deletes here, because they would leave the real file behind
    create function storage.protect_delete() returns trigger language plpgsql as $$ begin raise exception 'Direct deletion from storage tables is not allowed. Use the Storage API instead.'; end $$;
    create trigger protect_objects_delete before delete on storage.objects for each row execute function storage.protect_delete();
  `);
  await db.exec(schema);
  return db;
}
