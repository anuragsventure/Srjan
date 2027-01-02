// The application form and the introduction form, in demo mode (?demo=1), where everything stays on the device.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { site } from './lib.mjs';
let s; before(async () => { s = await site(); }); after(() => s.close());

const picture = async p => ({ name: 'my_work.jpg', mimeType: 'image/jpeg', buffer: Buffer.from((await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 700; c.getContext('2d').fillRect(0, 0, 400, 400); return c.toDataURL('image/jpeg'); })).split(',')[1], 'base64') });
const openForm = async mode => { const p = await s.open('index.html?demo=1'); await p.evaluate(() => document.querySelector('#footHost').click()); await p.click(`.opt[data-mode=${mode}]`); await p.locator('#hostForm.open').waitFor(); return p; };
const error = p => p.locator('#formError').innerText();
const fillAbout = async p => { await p.selectOption('#hf [name=wing]', { index: 1 }); for (const [k, v] of Object.entries({ name: '<b>Asha</b>', email: 'asha@example.com', city: 'Pune', country: 'India', bio: 'I have painted rooms and quiet courtyards for twenty years.' })) await p.fill(`#hf [name=${k}]`, v); };
const saved = (p, store) => p.evaluate(st => new Promise(r => { const o = indexedDB.open('srjan-demo', 1); o.onsuccess = () => { const q = o.result.transaction(st).objectStore(st).getAll(); q.onsuccess = () => r(q.result.map(x => ({ ...x, works: x.works && x.works.map(w => ({ ...w, full: w.full.type, thumb: w.thumb.size > 0 })) }))); }; }), store);

test('forms', { concurrency: 4 }, async t => { await Promise.all([
  t.test('For creators is always in view; while applications are closed it says so and gives the Instagram page', async () => {
    for (const [width, height, btn] of [[1280, 900, '#navHub'], [390, 844, '#navHub'], [390, 844, '#navHubM'], [320, 640, '#navHub']]) {
      const p = await s.open('index.html', { viewport: { width, height } }); if (btn === '#navHubM') await p.click('#menuBtn'); await p.click(btn); await p.locator('#hubClosed').waitFor();
      assert.match(await p.locator('#hubClosed').innerText(), /Applications are closed at present/i); assert.equal(await p.locator('#hubClosed a').getAttribute('href'), 'https://www.instagram.com/srjan.space'); assert.ok(await p.locator('.opt').first().isHidden()); assert.ok(await p.locator('#hostForm').isHidden());
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ' wide');
    }
  }),
  t.test('a whole exhibition application: mistakes are explained, then it is saved as pending', async () => {
    const p = await openForm('exhibition'), next = () => p.click('#hfNext');
    await next(); assert.match(await error(p), /required fields/); assert.ok(await p.locator('#hf [aria-invalid=true]').count() > 0);
    await fillAbout(p); await p.fill('#hf [name=email]', 'asha'); await next(); assert.match(await error(p), /valid email/);
    await p.fill('#hf [name=email]', 'asha@example.com'); await next();
    await p.fill('#hf [name=title]', 'Courtyards'); await p.selectOption('#hf [name=category]', { index: 1 }); await p.fill('#hf [name=statement]', 'Paintings of the courtyards of old houses, and the light that falls in them.');
    await p.fill('#hf [name=start]', '2027-05-02'); await p.fill('#hf [name=end]', '2027-05-01'); await next(); assert.match(await error(p), /closing date/);
    await p.fill('#hf [name=end]', '2027-06-01'); await next(); await next(); assert.match(await error(p), /at least one artwork/);
    await p.setInputFiles('#hfFiles', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); await p.locator('#formError').waitFor(); assert.match(await error(p), /not a JPG/);
    await p.setInputFiles('#hfFiles', await picture(p)); await p.locator('.work-item').waitFor(); assert.equal(await p.inputValue('.work-item [data-f=title]'), 'my work'); await next();
    assert.match(await p.locator('#review').innerText(), /<b>Asha<\/b>/); await p.click('#hfSubmit'); assert.match(await error(p), /confirm each statement/); assert.equal((await saved(p, 'subs')).length, 0);
    for (const c of ['c1', 'c2', 'c3', 'c4']) await p.check(`#hf [name=${c}]`); await p.click('#hfSubmit'); await p.locator('#hfDone').waitFor();
    const [x] = await saved(p, 'subs'); assert.deepEqual([x.status, x.kind, x.title, x.email, x.works[0].full, x.works[0].thumb, x.works[0].introOk], ['pending', 'exhibition', 'Courtyards', 'asha@example.com', 'image/jpeg', true, false]);
    assert.match(await p.locator('#refCode').innerText(), /^[0-9A-F]{8}$/); await p.reload(); assert.ok(!(await p.locator('#exGrid').innerText()).includes('Courtyards'), 'a pending exhibition must not be shown');
  }),
  t.test('featuring work has three steps, and the trap field stops robots', async () => {
    const p = await openForm('showcase'); assert.equal(await p.locator('#stepper li:not([hidden])').count(), 3); await fillAbout(p); await p.click('#hfNext'); await p.setInputFiles('#hfFiles', await picture(p)); await p.locator('.work-item').waitFor(); await p.click('#hfNext');
    for (const c of ['c1', 'c2', 'c3', 'c4']) await p.check(`#hf [name=${c}]`); await p.evaluate(() => { document.querySelector('#hf [name=website_url]').value = 'x'; }); await p.click('#hfSubmit'); await p.locator('#hfDone').waitFor();
    assert.equal(await p.evaluate(() => indexedDB.databases().then(d => d.length)) && (await saved(p, 'subs')).length, 0);
  }),
  t.test('an approved exhibition is shown, harmful text stays text, and an introduction can be asked for', async () => {
    const p = await s.open('index.html?demo=1'); const bad = '<img src=x onerror="window.__hit=1">';
    await p.evaluate(async b => { const blob = await new Promise(r => { const c = document.createElement('canvas'); c.width = c.height = 50; c.toBlob(r, 'image/jpeg'); }); await new Promise(r => { const o = indexedDB.open('srjan-demo', 1); o.onsuccess = () => { const t = o.result.transaction('subs', 'readwrite'); t.objectStore('subs').put({ id: 'aaaaaaaa-1', kind: 'exhibition', wing: 'Art', status: 'approved', createdAt: 1, title: b, statement: b, category: b, credits: b, host: { name: b, city: b, country: b, bio: b, links: 'javascript:alert(1)' }, works: [{ title: b, year: b, medium: b, description: b, credit: b, introOk: true, full: blob, thumb: blob }] }); t.oncomplete = r; }; }); }, bad);
    await p.reload(); await p.waitForFunction(() => window.__srjanReady && document.querySelector('#nArtist').textContent === '1'); await p.locator('#intro.gone').waitFor({ state: 'attached' }); await p.click('#tabArtist'); await p.locator('#exGrid .ex-card').click(); await p.locator('#exhibition.open').waitFor();
    assert.equal(await p.locator('#exhibition a[href^="javascript"]').count(), 0); await p.locator('#exWorks .plaque').click(); await p.click('#vEnquire'); await p.locator('#enquiry.open').waitFor();
    await p.fill('#enqForm [name=name]', 'A Visitor'); await p.fill('#enqForm [name=email]', 'wrong'); await p.click('#enqForm button[type=submit]'); assert.match(await p.locator('#enqError').innerText(), /valid email/);
    await p.fill('#enqForm [name=email]', 'v@example.com'); await p.click('#enqForm button[type=submit]'); await p.locator('#enquiry').waitFor({ state: 'hidden' });
    assert.deepEqual((await saved(p, 'enq')).map(e => [e.email, e.exhibitionId]), [['v@example.com', 'aaaaaaaa-1']]); assert.equal(await p.evaluate(() => window.__hit), undefined);
  })
]); });
test('no script errors, and nothing was asked of another host', () => assert.deepEqual(s.problems, []));
