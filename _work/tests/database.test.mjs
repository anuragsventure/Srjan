// Runs supabase/schema.sql in a real Postgres engine (PGlite) and tries to break its rules.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { newDatabase } from './database.mjs';

let db;
const as = async (role, email, sql, params) => {
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(email ? { email } : {})]);
  await db.exec(`set role ${role}`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role'); }
};
const refused = (p, re = /permission denied|row-level security/) => assert.rejects(p, re);
const newExhibition = async (status = 'pending') => {
  const { rows: [e] } = await db.query("insert into exhibitions (title, statement, host_name, rights_version, status, portrait_path) values ('A title', 'text', 'A name', 'v6', $1, 'x/host.jpg') returning id", [status]);
  const { rows: [w] } = await db.query("insert into artworks (exhibition_id, title, image_path, thumb_path) values ($1, 'Work', 'a', 'b') returning id", [e.id]);
  await db.query("insert into exhibition_private values ($1, 'artist@example.com', null)", [e.id]);
  return { id: e.id, work: w.id };
};

before(async () => {
  db = await newDatabase();
  await db.exec("insert into admins (email, role) values ('owner@example.com', 'owner')");
});

test('visitors can read and write no table', async () => {
  await newExhibition('approved');
  for (const t of ['admins', 'exhibitions', 'exhibition_private', 'artworks', 'enquiries', 'request_log']) {
    await refused(as('anon', null, `select * from ${t}`));
    await refused(as('anon', null, `delete from ${t}`));
  }
});
test('a signed in person who is not an admin sees nothing and changes nothing', async () => {
  await newExhibition();
  for (const t of ['admins', 'exhibitions', 'exhibition_private', 'artworks', 'enquiries', 'request_log']) assert.equal((await as('authenticated', 'stranger@example.com', `select * from ${t}`)).rows.length, 0, t);
  await refused(as('authenticated', 'stranger@example.com', "insert into admins (email, role) values ('stranger@example.com', 'owner')"));
  assert.equal((await as('authenticated', 'stranger@example.com', "update exhibitions set status = 'approved'")).affectedRows, 0);
});
test('visitors and strangers can call none of the internal functions', async () => {
  const { rows } = await db.query("select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as f, r.rolname from pg_proc p join pg_namespace n on n.oid = p.pronamespace cross join pg_roles r left join pg_depend d on d.objid = p.oid and d.deptype = 'e' where n.nspname = 'public' and d.objid is null and r.rolname in ('anon', 'authenticated') and has_function_privilege(r.rolname, p.oid, 'execute') order by 1, 2");
  assert.deepEqual(rows.map(x => x.rolname + ' ' + x.f), ['authenticated is_admin()']);
});
test('an admin can review', async () => {
  const e = await newExhibition();
  assert.equal((await as('authenticated', 'Owner@Example.com', 'select * from exhibition_private where exhibition_id = $1', [e.id])).rows.length, 1);
  assert.equal((await as('authenticated', 'owner@example.com', "update exhibitions set status = 'approved' where id = $1", [e.id])).affectedRows, 1);
});
test('declining works, and removes the records of the pictures', async () => {
  const e = await newExhibition(); await db.query("insert into storage.objects (bucket_id, name) values ('artworks', $1)", [e.id + '/w0.jpg']);
  await as('authenticated', 'owner@example.com', "update exhibitions set status = 'rejected' where id = $1", [e.id]);
  assert.equal((await db.query('select * from artworks where exhibition_id = $1', [e.id])).rows.length, 0);
  assert.equal((await db.query('select portrait_path from exhibitions where id = $1', [e.id])).rows[0].portrait_path, null);
});
test('deleting works, and removes everything linked', async () => {
  const e = await newExhibition(); await db.query("insert into storage.objects (bucket_id, name) values ('artworks', $1)", [e.id + '/w0.jpg']);
  await as('authenticated', 'owner@example.com', 'delete from exhibitions where id = $1', [e.id]);
  for (const t of ['artworks', 'exhibition_private']) assert.equal((await db.query(`select * from ${t} where exhibition_id = $1`, [e.id])).rows.length, 0);
});
test('the database refuses bad values', async () => {
  const e = await newExhibition(), check = /violates check constraint/;
  await assert.rejects(db.query("insert into exhibitions (title, statement, host_name, rights_version, start_date, end_date) values ('A title', '', 'A name', 'v6', '2027-02-02', '2027-01-01')"), check);
  await assert.rejects(db.query("insert into enquiries (exhibition_id, artwork_id, name, email) values ($1, $2, 'A', 'not an email')", [e.id, e.work]), check);
  await assert.rejects(db.query("update exhibitions set status = 'live' where id = $1", [e.id]), check);
  await assert.rejects(db.query("insert into admins (email) values ('Upper@Example.com')"), check);
});
test('the bucket is private and accepts only JPEG up to 6 MB', async () => {
  const { rows: [b] } = await db.query('select * from storage.buckets'); assert.deepEqual([b.public, b.file_size_limit, b.allowed_mime_types], [false, 6291456, ['image/jpeg']]);
});
test('housekeeping removes old request records and old enquiries only', async () => {
  const e = await newExhibition(); await db.exec('delete from request_log; delete from enquiries');
  await db.exec("insert into request_log (kind, who, at) values ('a', 'old', now() - interval '3 days'), ('a', 'new', now())");
  await db.query("insert into enquiries (exhibition_id, artwork_id, name, email, created_at) values ($1, $2, 'Old', 'a@b.co', now() - interval '13 months'), ($1, $2, 'New', 'a@b.co', now())", [e.id, e.work]);
  await db.exec('select housekeeping()');
  assert.deepEqual((await db.query('select who from request_log')).rows.map(r => r.who), ['new']); assert.deepEqual((await db.query('select name from enquiries')).rows.map(r => r.name), ['New']);
});
