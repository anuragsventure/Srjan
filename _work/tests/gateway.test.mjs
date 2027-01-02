// Runs the real code of both Edge Functions against the real schema. The captcha, the files and the mail service are stand ins.
import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { newDatabase } from './database.mjs';
import { createHandler } from '../../supabase/functions/gateway/handler.ts';
import { createHandler as createNotify } from '../../supabase/functions/notify-status/handler.ts';

const ORIGIN = 'https://site.example', TOKEN = 'good-captcha-token';
let db, files, sent, env, broken, ip = 0;

/* the few parts of the Supabase client that the functions use, on top of SQL */
function table(name) {
  const where = [], args = []; let verb = 'select', rows, one = false, opts = {}, cols = '*';
  const cond = (c, op, v) => { args.push(v); where.push(`${c} ${op} $${args.length}`); return q; };
  const run = async () => {
    if (broken === verb + ' ' + name) return { data: null, count: null, error: new Error('broken on purpose') };
    const w = where.length ? ' where ' + where.join(' and ') : '';
    try {
      if (verb === 'insert') { for (const r of rows) { const k = Object.keys(r); await db.query(`insert into ${name} (${k.join(',')}) values (${k.map((_, i) => '$' + (i + 1)).join(',')})`, Object.values(r)); } return { error: null }; }
      if (verb === 'delete') { await db.query(`delete from ${name}${w}`, args); return { error: null }; }
      const embed = /,exhibitions!inner\(.*\)/.test(cols), list = cols.replace(/,exhibitions!inner\(.*\)/, '');
      const data = (await db.query(`select ${opts.head ? 'id' : list} from ${name}${w}`, args)).rows;
      if (embed) for (const d of data) d.exhibitions = (await db.query('select status, title from exhibitions where id = $1', [d.exhibition_id])).rows[0];
      return { data: one ? data[0] ?? null : data, count: data.length, error: null };
    } catch (error) { return { data: null, count: null, error }; }
  };
  const q = {
    select: (c, o = {}) => { cols = c; opts = o; return q; }, insert: r => { verb = 'insert'; rows = [r].flat(); return q; }, delete: () => { verb = 'delete'; return q; },
    eq: (c, v) => cond(c, '=', v), gte: (c, v) => cond(c, '>=', v), in: (c, v) => { args.push(v); where.push(`${c}::text = any($${args.length})`); return q; },
    order: () => q, maybeSingle: () => { one = true; return q; }, then: (a, b) => run().then(a, b)
  };
  return q;
}
const sb = { from: table, storage: { from: () => ({
  createSignedUploadUrl: async path => ({ data: { path, token: 'upload' }, error: null }),
  createSignedUrls: async paths => ({ data: paths.map(path => ({ path, signedUrl: 'https://signed.example/' + path })) }),
  list: async dir => broken === 'files' ? { data: null, error: new Error('x') } : { data: [...files].filter(f => f.startsWith(dir + '/')).map(f => ({ name: f.slice(dir.length + 1) })), error: null },
  remove: async paths => { paths.forEach(p => files.delete(p)); return { error: null }; }
}) } };
const fakeFetch = async (url, o) => { if (String(url).includes('turnstile')) return Response.json({ success: o.body.get('response') === TOKEN }); sent.push(JSON.parse(o.body)); return new Response('{}'); };

const gateway = () => createHandler({ sb, env: k => env[k], fetch: fakeFetch });
async function call(body, { from = 'visitor', origin = ORIGIN, method = 'POST', raw, headers = {} } = {}) {
  const r = await gateway()(new Request('https://x.example', { method, headers: { origin, 'cf-connecting-ip': from, ...headers }, body: method === 'POST' ? raw ?? JSON.stringify({ turnstile: TOKEN, ...body }) : undefined }));
  return { status: r.status, body: await r.json().catch(() => null), headers: r.headers };
}
const count = async t => (await db.query(`select count(*)::int as n from ${t}`)).rows[0].n;
const application = (id, more = {}) => ({ action: 'submit', p: { id, kind: 'exhibition', wing: 'Art', title: 'Quiet rooms', statement: 'Some words', host_name: 'A Painter', host_bio: 'Bio', email: 'artist@example.com', phone: '', rights_accepted: true, works: [{ title: 'One', intro_ok: true }, { title: 'Two' }], ...more } });
async function begin(from = 'v' + ++ip, works = 2) {
  const r = await call({ action: 'begin', works }, { from }); assert.equal(r.status, 200);
  Object.values(r.body.links).forEach(l => files.add(l.path)); return { id: r.body.id, from };
}
async function approved() { const a = await begin(); assert.equal((await call(application(a.id), a)).status, 200); await db.query("update exhibitions set status = 'approved' where id = $1", [a.id]); return a.id; }

before(async () => { db = await newDatabase(); });
beforeEach(async () => { await db.exec('delete from exhibitions; delete from request_log'); files = new Set(); sent = []; broken = ''; env = { SITE_ORIGIN: ORIGIN, RATE_SALT: 'salt', TURNSTILE_SECRET: 'x', ADMIN_NOTIFY_EMAIL: 'admin@example.com' }; });

test('a complete application is saved as pending, and is not public', async () => {
  const a = await begin(), r = await call(application(a.id), a);
  assert.equal(r.status, 200); assert.match(r.body.ref, /^[0-9A-F]{8}$/);
  assert.deepEqual([await count('exhibitions'), await count('artworks'), await count('exhibition_private')], [1, 2, 1]);
  assert.equal((await db.query('select status from exhibitions')).rows[0].status, 'pending');
  assert.deepEqual((await call({ action: 'list' })).body.exhibitions, []);
});
test('the public list never holds private fields or file paths', async () => {
  await approved(); await db.exec("update exhibitions set admin_note = 'secret note'");
  const r = await call({ action: 'list' }), t = JSON.stringify(r.body);
  assert.equal(r.body.exhibitions[0].artworks.length, 2); assert.match(r.body.exhibitions[0].artworks[0].image, /^https:\/\/signed/);
  for (const x of ['artist@example.com', 'secret note', 'admin_note', 'email', 'phone', 'image_path', 'thumb_path', 'portrait_path', 'rights']) assert.ok(!t.includes(x), x);
});
test('without the captcha nothing starts', async () => {
  for (const turnstile of [undefined, '', 'wrong-captcha-token', 12345678901, {}]) for (const action of ['begin', 'submit', 'enquire']) assert.equal((await call({ action, turnstile, works: 1 })).status, 403);
  env.TURNSTILE_SECRET = ''; assert.equal((await call({ action: 'begin', works: 1 })).status, 403);
});
test('only the site itself may call, and an unfinished set up refuses everyone', async () => {
  assert.equal((await call({ action: 'list' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await call({}, { method: 'GET' })).status, 405);
  for (const k of ['SITE_ORIGIN', 'RATE_SALT']) { const old = env[k]; env[k] = ''; assert.equal((await call({ action: 'list' })).status, 503); env[k] = old; }
});
test('broken or oversized requests get an answer, not a crash', async () => {
  for (const raw of ['', 'null', '[]', '"x"', '{', '12']) assert.equal((await call(null, { raw })).status, 400, raw);
  assert.equal((await call(null, { raw: JSON.stringify({ action: 'list', x: 'a'.repeat(200001) }) })).status, 413);
  assert.equal((await call({ action: 'nothing' })).status, 400);
  const a = await begin(); for (const works of [[null], ['x'], 'x', [[]]]) assert.equal((await call(application(a.id, { works }), a)).status, 400);
});
test('limits: five applications an hour, and a false forwarded address does not help', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await call({ action: 'begin', works: 1 }, { headers: { 'x-forwarded-for': '10.0.0.' + i } })).status, 200);
  assert.equal((await call({ action: 'begin', works: 1 }, { headers: { 'x-forwarded-for': '10.9.9.9' } })).status, 429);
  assert.equal((await call({ action: 'begin', works: 1 }, { from: 'someone else' })).status, 200);
});
test('when the limit cannot be checked, the request is refused', async () => {
  for (const b of ['select request_log', 'insert request_log']) { broken = b; assert.equal((await call({ action: 'begin', works: 1 })).status, 429); }
});
test('every field is checked on the server', async () => {
  const a = await begin();
  const wrong = { rights: { rights_accepted: false }, 'rights as text': { rights_accepted: 'true' }, email: { email: 'nobody' }, phone: { phone: 'call me' }, title: { title: 'A' }, name: { host_name: '' }, 'no works': { works: [] }, 'too many works': { works: Array(13).fill({ title: 'x' }) }, 'work without title': { works: [{ title: ' ' }, { title: 'b' }] }, 'dates out of order': { start_date: '2027-05-02', end_date: '2027-05-01' }, 'impossible date': { start_date: '2027-02-31' }, 'date as text': { end_date: 'soon' } };
  for (const [name, more] of Object.entries(wrong)) assert.equal((await call(application(a.id, more), a)).status, 400, name);
  assert.equal(await count('exhibitions'), 0);
});
test('works must be between 1 and 12', async () => { for (const works of [0, 13, 1.5, 'x', null]) assert.equal((await call({ action: 'begin', works }, { from: 'w' + works })).status, 400); });
test('an application cannot be finished by someone else, sent twice, or sent without its pictures', async () => {
  const a = await begin();
  assert.equal((await call(application(a.id), { from: 'another person' })).status, 400);
  assert.equal((await call(application('not-an-id'), a)).status, 400);
  files.delete(a.id + '/w1_t.jpg'); assert.equal((await call(application(a.id), a)).status, 400); files.add(a.id + '/w1_t.jpg');
  assert.equal((await call(application(a.id), a)).status, 200); assert.equal((await call(application(a.id), a)).status, 400);
});
test('a visitor cannot approve, feature or choose a file path', async () => {
  const a = await begin(); await call(application(a.id, { status: 'approved', featured: true, portrait_path: 'other/host.jpg', works: [{ title: 'One', image_path: 'other/w0.jpg' }] }), a);
  const e = (await db.query('select * from exhibitions')).rows[0]; assert.deepEqual([e.status, e.featured, e.portrait_path], ['pending', false, null]);
  assert.equal((await db.query('select image_path from artworks')).rows[0].image_path, a.id + '/w0.jpg');
});
test('a half saved application is taken back', async () => {
  for (const t of ['exhibition_private', 'artworks']) { const a = await begin(); broken = 'insert ' + t; assert.equal((await call(application(a.id), a)).status, 500); broken = ''; assert.equal(await count('exhibitions'), 0); }
});
test('an introduction needs an approved work that is open to it', async () => {
  const id = await approved(), ws = (await db.query('select id, intro_ok from artworks')).rows, open = ws.find(w => w.intro_ok).id, closed = ws.find(w => !w.intro_ok).id;
  const ask = (workId, more = {}) => call({ action: 'enquire', p: { exhibitionId: id, workId, name: 'A Visitor', email: 'v@example.com', message: 'Hello', ...more } }, { from: 'e' + ++ip });
  assert.equal((await ask(closed)).status, 400); assert.equal((await ask(open, { email: 'x' })).status, 400); assert.equal((await ask(open, { name: '' })).status, 400);
  assert.equal((await ask("' or 1=1")).status, 400); assert.equal((await ask(open)).status, 200); assert.equal(await count('enquiries'), 1);
  await db.exec("update exhibitions set status = 'pending'"); assert.equal((await ask(open)).status, 400);
});
test('no mail leaves unless it is switched on, and addresses stay out of the log', async t => {
  const log = t.mock.method(console, 'log', () => {}); const a = await begin(); await call(application(a.id), a);
  assert.equal(sent.length, 0); assert.ok(log.mock.calls.length); assert.ok(!JSON.stringify(log.mock.calls.map(c => c.arguments)).includes('@'));
  Object.assign(env, { MAIL_ENABLED: 'true', MAIL_API_URL: 'https://mail.example', MAIL_API_KEY: 'k', MAIL_FROM: 'srjan@example.com' });
  const b = await begin(); await call(application(b.id), b); assert.deepEqual(sent.map(m => m.to[0]), ['artist@example.com', 'admin@example.com']);
});

const notify = (body, secret = 'hook') => createNotify({ sb, env: k => env[k], fetch: fakeFetch })(new Request('https://x.example', { method: 'POST', headers: { 'x-webhook-secret': secret }, body: JSON.stringify(body) }));
const mailOn = () => Object.assign(env, { WEBHOOK_SECRET: 'hook', MAIL_ENABLED: 'true', MAIL_API_URL: 'https://mail.example', MAIL_API_KEY: 'k', MAIL_FROM: 'srjan@example.com' });
test('notify-status refuses a wrong or missing secret', async () => { assert.equal((await notify({})).status, 403); mailOn(); assert.equal((await notify({}, 'wrong')).status, 403); });
test('declining deletes the files and then sends the email; approving keeps them', async () => {
  const id = await approved(); mailOn(); const rec = s => ({ id, status: s, host_name: 'A', title: 'T' });
  await notify({ record: rec('approved'), old_record: rec('pending') }); assert.equal(files.size, 4); assert.match(sent[0].subject, /approved/);
  broken = 'files'; assert.equal((await notify({ record: rec('rejected'), old_record: rec('approved') })).status, 500); assert.equal(sent.length, 1); broken = '';
  await notify({ record: rec('rejected'), old_record: rec('approved') }); assert.equal(files.size, 0); assert.equal(sent.length, 2);
});
test('deleting an exhibition deletes only its own files', async () => {
  const a = await approved(), b = await approved(); mailOn(); await notify({ type: 'DELETE', record: null, old_record: { id: a } });
  assert.ok([...files].every(f => f.startsWith(b))); assert.equal(files.size, 4); assert.equal(sent.length, 0);
});
