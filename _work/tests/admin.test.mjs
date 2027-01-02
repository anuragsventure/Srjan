// The admin page: closed without a database, and sign in, review and delete with a stand in for Supabase.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { site } from './lib.mjs';
let s; before(async () => { s = await site(); }); after(() => s.close());

/* runs in the page instead of js/vendor/supabase.js */
function standIn(email) {
  const bad = '<img src=x onerror="window.__hit=1">', calls = window.__calls = [];
  const row = { id: 'aaaaaaaa-bbbb', status: 'pending', kind: 'exhibition', wing: 'Art', title: bad, statement: bad, host_name: bad, host_bio: bad, host_links: bad, credits: bad, admin_note: bad, artworks: [{ id: 'w', sort: 0, title: bad, credit: bad, image_path: 'x/w0.jpg', thumb_path: 'x/w0_t.jpg' }], exhibition_private: { email: bad, phone: bad } };
  const from = table => { let status; const q = { select: () => q, order: () => q, update: v => { calls.push(['update', v]); Object.assign(row, v); return q; }, delete: () => { calls.push(['delete', table]); return q; }, eq: (c, v) => { if (c === 'status') status = v; return q; }, then: (a, b) => Promise.resolve({ data: table === 'enquiries' ? [{ id: 1, name: bad, email: bad, message: bad, created_at: '2027-01-01' }] : status === row.status ? [row] : [], error: null }).then(a, b) }; return q; };
  window.supabase = { createClient: () => ({ from, auth: { getSession: async () => ({ data: { session: email ? { user: { email } } : null } }), signInWithOtp: async o => { calls.push(['signIn', o]); return {}; }, signOut: async () => { calls.push(['signOut']); } },
    storage: { from: () => ({ createSignedUrls: async p => ({ data: p.map(path => ({ path, signedUrl: '/img/icon-192.png' })) }), list: async () => ({ data: [{ name: 'w0.jpg' }] }), remove: async p => { calls.push(['files', p]); return {}; } }) } }) };
}
const connected = email => s.open('admin.html', { setup: async c => { await c.route('**/js/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'window.SRJAN_CONFIG={supabaseUrl:"https://db.example",supabaseKey:"public",adminEmails:["Owner@example.com"]}' })); await c.route('**/js/vendor/supabase.js*', r => r.fulfill({ contentType: 'text/javascript', body: `(${standIn})(${JSON.stringify(email)})` })); } });
const calls = p => p.evaluate(() => window.__calls);

test('admin', { concurrency: 4 }, async t => { await Promise.all([
  t.test('without a database: nothing to sign in to, and nothing to review', async () => { const p = await s.open('admin.html'); await p.locator('#notConnected').waitFor(); for (const x of ['#login', '#dash', '#denied']) assert.ok(await p.locator(x).isHidden()); }),
  t.test('signed out: only the sign in form, and the link returns to this page', async () => {
    const p = await connected(null); await p.locator('#login').waitFor(); assert.ok(await p.locator('#dash').isHidden()); await p.fill('#loginEmail', 'owner@example.com'); await p.locator('#login button[type=submit], #login button').first().click(); await p.locator('#loginSent').waitFor();
    const [[, o]] = await calls(p); assert.equal(o.email, 'owner@example.com'); assert.equal(o.options.emailRedirectTo, s.url + '/admin.html');
  }),
  t.test('a person who is not on the list is refused', async () => { const p = await connected('stranger@example.com'); await p.locator('#denied').waitFor(); assert.ok(await p.locator('#dash').isHidden()); assert.equal(await p.locator('.sub').count(), 0); }),
  t.test('approve, and harmful text stays text', async () => {
    const p = await connected('owner@example.com'); await p.locator('.sub').waitFor(); await p.locator('.sub figure').click(); await p.keyboard.press('Escape'); await p.locator('.lightbox').waitFor({ state: 'detached' });
    await p.click('#tabs [data-t=enquiries]'); await p.locator('.enq').waitFor(); await p.click('#tabs [data-t=pending]');
    await p.getByRole('button', { name: 'Approve', exact: true }).click(); await p.waitForFunction(() => window.__calls.length); const c = await calls(p); assert.equal(c[0][1].status, 'approved'); assert.ok(c[0][1].approved_at); assert.ok(!c.some(x => x[0] === 'files')); assert.equal(await p.evaluate(() => window.__hit), undefined);
  }),
  t.test('declining also deletes the picture files', async () => { const p = await connected('owner@example.com'); await p.getByRole('button', { name: 'Decline', exact: true }).click(); await p.waitForFunction(() => window.__calls.length === 2); assert.deepEqual((await calls(p)).map(c => c[0]), ['update', 'files']); }),
  t.test('deleting asks twice', async () => {
    const p = await connected('owner@example.com'); await p.getByRole('button', { name: 'Delete' }).click(); const again = p.getByRole('button', { name: 'Click again to confirm' }); await again.waitFor(); assert.equal((await calls(p)).length, 0);
    await again.click(); await p.waitForFunction(() => window.__calls.length === 2); assert.deepEqual((await calls(p)).map(c => c[0]), ['files', 'delete']);
  })
]); });
test('no script errors, and nothing was asked of another host', () => assert.deepEqual(s.problems, []));
