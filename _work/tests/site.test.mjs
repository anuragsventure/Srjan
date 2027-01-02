// What a visitor does: Enter, browse, search, open works, share, save, use the keyboard.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { site } from './lib.mjs';
let s; before(async () => { s = await site(); }); after(() => s.close());
const title = p => p.locator('#vTitle').textContent();
const together = { concurrency: 4 };

test('the site', together, async t => { await Promise.all([
  t.test('the Enter page comes first and keeps Tab inside', async () => {
    const p = await s.open('index.html', { enter: false }); assert.ok(await p.locator('#intro').isVisible());
    for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); assert.ok(await p.evaluate(() => !!document.activeElement.closest('#intro'))); }
  }),
  t.test('Enter still works when the scripts do not load', async () => {
    const p = await s.open('index.html', { enter: false, setup: c => c.route('**/js/**', r => r.abort()) });
    await p.click('#enter'); await p.locator('#intro.gone').waitFor({ state: 'attached' });
  }),
  t.test('each page lists rooms, and a room opens with works', async () => {
    const p = await s.open();
    for (const r of ['art', 'spaces', 'design']) { await p.click(`#navlinks a[data-route=${r}]`); await p.locator('#page-wing').waitFor(); await p.locator('#roomsGrid > button').first().click(); await p.locator('#rmGrid .card').first().waitFor(); await p.keyboard.press('Escape'); await p.locator('#room').waitFor({ state: 'hidden' }); }
  }),
  t.test('every exhibition opens with at least three works', async () => {
    const p = await s.open(); await p.locator('#exGrid .ex-card').first().waitFor();
    const n = await p.evaluate(() => [...document.querySelectorAll('#exGrid .ex-card')].map(c => { c.click(); return document.querySelectorAll('#exWorks .card').length; }));
    assert.ok(n.length >= 1); assert.ok(n.every(x => x >= 3), String(n));
  }),
  t.test('search, filters and clearing them', async () => {
    const p = await s.open(); await p.click('#searchBtn'); const cards = p.locator('#rmGrid .card'), all = await cards.count();
    await p.fill('#rq', 'monet'); await p.waitForFunction(n => document.querySelectorAll('#rmGrid .card').length < n, all); assert.ok(await cards.count() > 0);
    await p.fill('#rq', 'zzzz'); await p.locator('#rmEmpty').waitFor(); await p.click('#rmReset'); assert.equal(await cards.count(), all);
  }),
  t.test('a work opens with its picture and credit; arrows and Escape work; focus returns to the button', async () => {
    const p = await s.open(); await p.click('#navlinks a[data-route=art]'); const door = p.locator('#roomsGrid > button').first(); await door.click(); await p.locator('#rmGrid .plaque').first().waitFor(); const first = p.locator('#rmGrid .plaque').first(); await first.focus(); await p.keyboard.press('Enter');
    await p.locator('#vImg.on').waitFor(); assert.match(await p.locator('#vCredit').innerText(), /Credit: .+ Licence: .+/); const a = await title(p);
    await p.keyboard.press('ArrowRight'); const b = await title(p); assert.notEqual(a, b); await p.keyboard.press('ArrowLeft'); assert.equal(await title(p), a);
    await p.keyboard.press('Escape'); await p.locator('#viewer').waitFor({ state: 'hidden' }); assert.ok(await p.locator('#room').isVisible());
    await p.keyboard.press('Escape'); await p.locator('#room').waitFor({ state: 'hidden' }); assert.ok(await door.evaluate(n => n === document.activeElement));
  }),
  t.test('shared links open after Enter, old numbered links too, and false ones do no harm', async () => {
    for (const [h, want] of [['#painting-mona-lisa', 'Mona Lisa'], ['#painting-0', /./]]) { const p = await s.open('index.html' + h); await p.locator('#viewer').waitFor(); assert.match(await title(p), new RegExp(want)); }
    const e = await s.open('index.html#exhibition-sacred-india'); await e.locator('#exhibition').waitFor();
    const x = await s.open('index.html#painting-not-a-work'); assert.ok(await x.locator('#viewer').isHidden());
  }),
  t.test('saving a work, and a damaged saved list', async () => {
    const p = await s.open('index.html#painting-mona-lisa'); await p.locator('#viewer').waitFor(); await p.click('#vFav'); assert.equal(await p.locator('#favCount').innerText(), '1');
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('srjan.favs'))), ['Mona Lisa']);
    const q = await s.open('index.html', { setup: c => c.addInitScript(() => localStorage.setItem('srjan.favs', '{"x":1}')) }); assert.equal(await q.locator('#favCount').innerText(), '0');
  }),
  t.test('the 3D walk opens and moves', async () => {
    const p = await s.open('index.html#exhibition-sacred-india'); await p.click('#exWalk'); await p.locator('#g3.open').waitFor(); const a = await p.locator('#g3Title').innerText();
    await p.keyboard.press('ArrowRight'); await p.waitForFunction(x => document.querySelector('#g3Title').textContent !== x, a);
  }),
  t.test('a phone has no sideways scroll, and the tab bar works', async () => {
    const p = await s.open('index.html', { viewport: { width: 390, height: 844 } }); await p.click('#tabbar button[data-go=spaces]'); await p.locator('#page-wing').waitFor();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }),
  t.test('the Legal page lists a credit for every picture', async () => {
    const p = await s.open('legal.html'); await p.locator('.credit-table').first().waitFor({ state: 'attached' });
    const [rows, pictures, empty] = await p.evaluate(() => [document.querySelectorAll('.credit-table tbody tr').length, Object.keys(window.IMGS).length, [...document.querySelectorAll('.credit-table td[data-l="Credit"], .credit-table td[data-l="Licence"]')].filter(x => !x.textContent.trim()).length]);
    assert.equal(rows, pictures); assert.equal(empty, 0);
  })
]); });
test('no script errors, and nothing was asked of another host', () => assert.deepEqual(s.problems, []));
