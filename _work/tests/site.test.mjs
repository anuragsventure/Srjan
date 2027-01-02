// What a visitor does: Enter, browse, search, open works, share, save, use the keyboard.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { site } from './lib.mjs';
let s; before(async () => { s = await site(); }); after(() => s.close());
const title = p => p.locator('#vTitle').textContent();
/* opens Art, Spaces or Design and waits until its rooms are on the page */
const wing = async (p, r) => { await p.click(`#navlinks a[data-route=${r}]`); await p.locator(`#navlinks a[data-route=${r}].on`).waitFor(); };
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
    for (const r of ['art', 'spaces', 'design']) { await wing(p, r); await p.locator('#roomsGrid > button').first().click(); await p.locator('#rmGrid .card').first().waitFor(); await p.keyboard.press('Escape'); await p.locator('#room').waitFor({ state: 'hidden' }); }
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
  t.test('a work opens with its picture and credit; arrows and Escape work; the visitor returns to the same place', async () => {
    const p = await s.open(); await wing(p, 'art'); const door = p.locator('#roomsGrid > button').first(); await door.click(); await p.locator('#rmGrid .plaque').first().waitFor(); const first = p.locator('#rmGrid .plaque').first(); await first.focus(); await p.keyboard.press('Enter');
    await p.locator('#vImg.on').waitFor(); await p.waitForFunction(() => document.activeElement.closest('#viewer')); assert.match(await p.locator('#vCredit').innerText(), /Credit: .+ Licence: .+/); const a = await title(p);
    await p.keyboard.press('ArrowRight'); const b = await title(p); assert.notEqual(a, b); await p.keyboard.press('ArrowLeft'); assert.equal(await title(p), a);
    await p.keyboard.press('Escape'); await p.locator('#viewer').waitFor({ state: 'hidden' }); assert.ok(await p.locator('#room').isVisible());
    await p.keyboard.press('Escape'); await p.locator('#room').waitFor({ state: 'hidden' }); assert.ok(await door.evaluate(n => n === document.activeElement));
  }),
  t.test('closing a work does not move the page under it', async () => {
    const p = await s.open('index.html', { viewport: { width: 1280, height: 500 } }); await wing(p, 'art'); const door = p.locator('#roomsGrid > button').nth(6); await door.click(); await p.locator('#rmGrid .plaque').first().click(); await p.locator('#vImg.on').waitFor();
    const y = await p.evaluate(() => scrollY); assert.ok(y > 100); for (const o of ['#viewer', '#room']) { await p.keyboard.press('Escape'); await p.locator(o).waitFor({ state: 'hidden' }); assert.equal(await p.evaluate(() => scrollY), y); }
  }),
  t.test('a room opened again just after it was closed stays open, also when the browser is slow to go back', async () => {
    const p = await s.open(); await wing(p, 'art');
    for (const slowBack of [0, 450]) for (const wait of [0, 200, 400, 500, 515]) {
      const r = await p.evaluate(async ([slow, ms]) => {
        const room = document.querySelector('#room'), pause = t => new Promise(f => setTimeout(f, t)), until = async f => { for (let i = 0; i < 200 && !f(); i++) await pause(5); return f(); };
        const door = document.querySelector('#roomsGrid > button'), open = () => room.classList.contains('open') && !room.hidden, esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        delete history.back; if (slow) history.back = () => setTimeout(() => History.prototype.back.call(history), slow);
        door.click(); if (!await until(open)) return 'did not open'; esc(); if (!await until(() => !room.classList.contains('open'))) return 'did not close';
        await pause(ms); door.click(); await pause(700); if (!open()) return 'closed by itself';
        esc(); if (!await until(() => room.hidden) || document.body.classList.contains('locked')) return 'did not close again'; await pause(slow); return 'ok';
      }, [slowBack, wait]); assert.equal(r, 'ok', `back after ${slowBack} ms, opened again after ${wait} ms`);
    }
  }),
  t.test('the main painting loads before the pictures below it', async () => {
    const asked = []; let free; const wait = new Promise(r => free = r);
    const p = await s.open('index.html', { enter: false, setup: c => c.route('**/img/w/**', async r => { asked.push(r.request().url()); if (asked.length === 1) await wait; await r.continue(); }), waitUntil: 'commit' });
    await p.waitForFunction(() => window.__srjanReady); await p.waitForTimeout(600); assert.equal(asked.length, 1); free(); await p.waitForRequest('**/img/w/**');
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
  t.test('Enter is asked on a new visit only; a reload and a shared link in the same tab open at once', async () => {
    const p = await s.open(); await p.reload(); await p.locator('#intro.gone').waitFor({ state: 'attached' }); await p.goto('about:blank'); await p.goto(s.url + '/index.html#painting-mona-lisa'); await p.locator('#viewer.open').waitFor();
    const q = await s.open('index.html#painting-mona-lisa', { enter: false }); await q.waitForFunction(() => window.__srjanReady); assert.ok(await q.locator('#intro').isVisible()); assert.ok(await q.locator('#viewer').isHidden());
  }),
  t.test('the 3D walk of all works keeps only the near pictures', async () => {
    const p = await s.open('index.html', { viewport: { width: 390, height: 844 } }); await p.evaluate(() => document.querySelector('#searchBtn').click()); await p.locator('#rmTour').click(); await p.locator('#g3.open').waitFor();
    const held = () => p.evaluate(() => document.querySelectorAll('#g3Wall img[src^="img/"]').length), here = () => p.waitForFunction(() => { const i = document.querySelector('#g3Wall .on img'); return i && i.naturalWidth > 100 && document.querySelector('#g3Title').textContent === i.alt; });
    await here(); for (let i = 0; i < 12; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(60); } await p.waitForTimeout(900); await here(); assert.ok(await held() <= 10, String(await held()));
    await p.keyboard.press('Escape'); await p.locator('#g3').waitFor({ state: 'hidden' }); assert.equal(await held(), 0);
  }),
  t.test('the rooms for living creators are in view, lead to Instagram while closed, and the numbers of creators agree', async () => {
    const p = await s.open(); assert.ok(await p.locator('#exGrid .ex-card').count() > 0); assert.equal(await p.locator('a[href*="admin"]').count(), 0);
    await p.click('#tabArtist'); await p.click('#exGrid [data-host]'); await p.locator('#artistHub.open').waitFor(); await p.keyboard.press('Escape');
    for (const [r, name] of [['art', 'Featured Artists'], ['spaces', 'Living Spaces'], ['design', 'Featured Designers']]) {
      await p.evaluate(() => scrollTo(0, 0)); await wing(p, r); assert.doesNotMatch(await p.locator('#roomsGrid').innerText(), /how to appear|our curators|only with permission/i); await p.locator('#roomsGrid > button', { hasText: name }).click(); await p.waitForFunction(() => /Applications are closed at present/i.test(document.querySelector('#rmEmptyText').innerText));
      await p.click('#rmApply'); await p.locator('#hubClosed').waitFor(); await p.keyboard.press('Escape'); await p.locator('#artistHub').waitFor({ state: 'hidden' }); await p.keyboard.press('Escape'); await p.locator('#room').waitFor({ state: 'hidden' }); await p.waitForTimeout(600);
    }
    await p.click('#searchBtn'); assert.equal(await p.locator('#rartist option').count() - 1, await p.locator('#artistsGrid > button').count());
  }),
  t.test('on a slow or broken connection a soft picture stands in every cover and every 3D frame, and a failed picture is asked for again', async () => {
    let cut = true; const p = await s.open('index.html#art', { viewport: { width: 390, height: 664 }, setup: c => c.route('**/img/w/**', r => (cut ? r.abort() : r.continue()).catch(() => {})) });
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('#roomsGrid > button:not(.opencall) .room-bg')].filter(b => !b.style.backgroundImage.includes('data:image')).length), 0);
    await p.locator('#roomsGrid > button').nth(1).click(); await p.locator('#rmTour').click(); await p.locator('#g3.open').waitFor();
    const r = await p.evaluate(() => { const i = document.querySelector('#g3Wall .on img'), b = i.getBoundingClientRect(), c = document.querySelector('#g3 .close').getBoundingClientRect(); return { soft: i.src.startsWith('data:') && i.naturalWidth > 0, w: b.width, clear: b.top - c.bottom, foot: document.querySelector('.g3-foot').getBoundingClientRect().bottom - innerHeight }; });
    assert.ok(r.soft && r.w > 120 && r.clear >= 0 && r.foot <= 1, JSON.stringify(r));
    cut = false; await p.waitForFunction(() => document.querySelector('#g3Wall .on img').naturalWidth > 100, null, { timeout: 15000 }); s.problems.splice(0, 1e3, ...s.problems.filter(x => !/ERR_FAILED|img\/w/.test(x)));
  }),
  t.test('every work has its soft picture', async () => { const p = await s.open(); assert.deepEqual(await p.evaluate(async () => { const { PREVIEWS } = await import('./js/app/previews.js'); return Object.entries(window.IMGS).filter(([k, e]) => k[0] === 'p' && !PREVIEWS[e.s.replace('img/w/', '')]).map(([k]) => k); }), []); }),
  t.test('labels, menus and buttons are in sentence case', async () => {
    const caps = () => [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).textTransform === 'uppercase' || [...e.childNodes].some(n => n.nodeType === 3 && e.tagName !== 'SCRIPT' && /^[A-Z ,]{6,}$/.test(n.data.trim()))).map(e => e.textContent.trim().slice(0, 40));
    for (const f of ['index.html', 'legal.html']) { const p = await s.open(f); assert.deepEqual(await p.evaluate(caps), [], f); }
  }),
  t.test('every work of the day has a frame of its own shape, on a phone and on a desktop', async () => {
    await Promise.all([[390, 844], [1280, 900]].map(async ([width, height]) => {
      const p = await s.open('index.html', { viewport: { width, height } }), seen = new Set();
      for (let d = 0; d < 19; d++) {
        await p.clock.setFixedTime(new Date(Date.UTC(2027, 0, 2 + d, 12))); await p.reload(); await p.waitForFunction(() => { const i = document.querySelector('#featuredImg img'); const a = document.querySelector('#featuredImg').getBoundingClientRect(); return i && i.naturalWidth && Math.abs(a.width / a.height / (i.naturalWidth / i.naturalHeight) - 1) < .01; });
        const r = await p.evaluate(() => { const i = document.querySelector('#featuredImg img'), a = document.querySelector('#featuredImg').getBoundingClientRect(), f = document.querySelector('#featuredFrame').getBoundingClientRect(), c = document.querySelector('.hero-feature figcaption').getBoundingClientRect(), row = document.querySelector('#reelB').getBoundingClientRect(); return { t: i.alt, off: Math.abs(a.width / a.height / (i.naturalWidth / i.naturalHeight) - 1), sides: f.width - a.width - (f.height - a.height), w: f.width, h: f.height, over: f.right > innerWidth || f.left < 0, words: c.top - row.bottom, y: scrollY, wide: document.documentElement.scrollWidth > innerWidth }; });
        seen.add(r.t); assert.ok(r.off < .01 && Math.abs(r.sides) < 1 && !r.over && !r.wide && r.y === 0 && r.w > 120 && r.h < height * .7, JSON.stringify(r)); if (width < 640) assert.ok(r.words > -1, JSON.stringify(r));
      }
      assert.ok(seen.size > 10, [...seen].join());
    }));
  }),
  t.test('the Legal page lists a credit for every picture', async () => {
    const p = await s.open('legal.html'); await p.locator('.credit-table').first().waitFor({ state: 'attached' });
    const [rows, pictures, empty] = await p.evaluate(() => [document.querySelectorAll('.credit-table tbody tr').length, Object.keys(window.IMGS).length, [...document.querySelectorAll('.credit-table td[data-l="Credit"], .credit-table td[data-l="Licence"]')].filter(x => !x.textContent.trim()).length]);
    assert.equal(rows, pictures); assert.equal(empty, 0);
    assert.equal(await p.locator('.todo').count(), 0, 'an unfinished placeholder'); assert.ok(await p.locator('#notices ~ p a[href="https://www.instagram.com/srjan.space"]').count());
  })
]); });
test('no script errors, and nothing was asked of another host', () => assert.deepEqual(s.problems, []));
