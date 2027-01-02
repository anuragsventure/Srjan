// Records everything the site shows, as readable JSON, so a code clean up can be proved to change nothing.
//   node _work/tests/behaviour.mjs <site folder> <out.json>
//   node _work/tests/behaviour.mjs --compare <old site folder> <new site folder>
// The clock is fixed, so the work of the day and the hero wall are the same in both runs.
import fs from 'node:fs';
import path from 'node:path';
import { serve, chromium, blockWrites } from './lib.mjs';

const DAY = new Date('2026-12-28T10:00:00Z');

async function open(browser, url, viewport) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'UTC', reducedMotion: 'reduce' });
  await blockWrites(ctx);
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.clock.setFixedTime(DAY);
  await page.goto(url); return { ctx, page, errors };
}

/* runs in the page */
function collect(part) {
  const $ = s => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  /* loading state and animation classes depend on timing, so they are left out */
  const html = n => { const c = n.cloneNode(true); [c, ...c.querySelectorAll('*')].forEach(x => { x.classList.remove('in', 'ok', 'open', 'on-screen'); if (x.tagName === 'IMG') { x.removeAttribute('src'); } if (x.classList.contains('room-bg')) x.removeAttribute('style'); if (x.classList.contains('portrait')) x.innerHTML = ''; if (!x.getAttribute('class')) x.removeAttribute('class'); }); return c.innerHTML.replace(/\s+/g, ' '); };
  const tick = () => new Promise(r => setTimeout(r, 0));
  const out = {};
  const room = () => ({ head: ['rmEyebrow', 'rmTitle', 'rmYears', 'rmBlurb', 'rmNote', 'rmCount', 'rmEmptyText'].map(i => $('#' + i).hidden + '|' + $('#' + i).textContent), filters: ['rartist', 'rf1', 'rf2', 'rf3'].map(i => $('#' + i).innerHTML), labels: ['rf1', 'rf2', 'rf3'].map(i => $('#' + i + 'wrap').hidden + $('#' + i + 'label').textContent), grid: html($('#rmGrid')), hidden: ['rmEmpty', 'rmReset', 'rmApply', 'rmTour'].map(i => $('#' + i).hidden) });
  const set = (id, v, ev = 'change') => { const n = $('#' + id); n.value = v; n.dispatchEvent(new Event(ev, { bubbles: true })); };
  const titles = () => $$('#rmGrid .plaque strong').map(n => n.textContent);
  return (async () => {
    if (part === 'home') {
      out.hero = html($('#hero')); out.ex = html($('#exGrid')); out.counts = $('#nCurated').textContent + '/' + $('#nArtist').textContent;
      $('#tabArtist').click(); out.exArtist = html($('#exGrid')); $('#tabCurated').click();
      out.artists = html($('#artistsGrid')); out.featured = $('#featuredFrame').className; out.body = document.body.className;
      out.exhibitions = [];
      for (let i = 0; i < $$('#exGrid .ex-card').length; i++) { $$('#exGrid .ex-card')[i].click(); await tick(); out.exhibitions.push([location.hash, html($('#exhibition'))]); }
      out.creators = [];
      for (let i = 0; i < $$('#artistsGrid .artist').length; i++) { $$('#artistsGrid .artist')[i].click(); await tick(); out.creators.push(html($('#artistPanel'))); }
    }
    if (part === 'rooms') {
      for (const r of ['art', 'spaces', 'design']) {
        document.querySelector(`#navlinks a[data-route=${r}]`).click(); await new Promise(x => setTimeout(x, 60));
        out[r] = { page: html($('#page-wing')), rooms: [] };
        for (let i = 0; i < $$('#roomsGrid > button').length; i++) { $$('#roomsGrid > button')[i].click(); await tick(); out[r].rooms.push(room()); }
        const all = r === 'spaces' ? $$('#roomsGrid > button')[0] : $('#allWorksBtn');
        all.click(); await tick(); out[r].all = room(); out[r].filtered = {};
        for (const f of ['rartist', 'rf1', 'rf2', 'rf3']) for (const o of [...$('#' + f).options].map(x => x.value)) { set(f, o); out[r].filtered[f + '=' + o] = titles().join('; '); if (o === [...$('#' + f).options].at(-1).value) set(f, ''); }
        for (const s of [...$('#rsort').options].map(x => x.value)) { set('rsort', s); out[r].filtered['sort=' + s] = titles().join('; '); }
      }
      $('#searchBtn').click(); await tick(); out.search = {};
      for (const q of ['monet', 'temple india', 'zzz', 'Delhi', 'kandarïya']) { set('rq', q, 'input'); await new Promise(x => setTimeout(x, 190)); out.search[q] = [titles().join('; '), $('#rmEmptyText').textContent, $('#rmEmpty').hidden]; }
      $('#favBtn').click(); await tick(); out.savedEmpty = room();
    }
    if (part === 'viewer') {
      $('#searchBtn').click(); await tick(); out.works = []; const n = $$('#rmGrid .plaque').length;
      for (let i = 0; i < n; i++) { $$('#rmGrid .plaque')[i].click(); await tick(); await tick(); out.works.push([location.hash, $('#vFrame').className, html($('#vInfo')), $('#vImg').getAttribute('src'), $('#vImg').alt, $('#vWiki').href]); }
      $('#vFav').click(); out.fav = [$('#vFav').textContent, $('#favCount').textContent, localStorage.getItem('srjan.favs'), $('#toast').textContent];
      $('#vNext').click(); await tick(); out.next = $('#vTitle').textContent; $('#vPrev').click(); await tick(); out.prev = $('#vTitle').textContent;
      $('#favBtn').click(); await tick(); out.saved = titles();
    }
    return out;
  })();
}

export async function capture(root) {
  const { server, url } = await serve(root); const browser = await chromium.launch(); const out = {};
  try {
    await Promise.all(['home', 'rooms', 'viewer'].flatMap(part => [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]].map(async ([name, vp]) => {
      const { ctx, page, errors } = await open(browser, url + '/index.html', vp);
      await page.click('#enter'); await page.waitForTimeout(300);
      out[name + ':' + part] = await page.evaluate(collect, part); out[name + ':' + part].errors = errors; await ctx.close();
    })).concat((async () => { const { ctx, page } = await open(browser, url + '/legal.html', { width: 1280, height: 900 }); out.legal = (await page.evaluate(() => { document.querySelectorAll('script').forEach(s => s.remove()); return document.body.textContent; })).replace(/\s+/g, ' '); await ctx.close(); })()));
  } finally { await browser.close(); server.close(); }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

export function diff(a, b, where = '', list = []) {
  if (a === b) return list;
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], where + '/' + k, list); return list; }
  const x = String(a), y = String(b); let i = 0; while (i < x.length && x[i] === y[i]) i++;
  list.push(`${where}\n   old: ${x.slice(Math.max(0, i - 40), i + 100)}\n   new: ${y.slice(Math.max(0, i - 40), i + 100)}`); return list;
}

const [, self, a, b, c] = process.argv;
if (path.basename(self) === 'behaviour.mjs') {
  if (a === '--compare') {
    const [o, n] = await Promise.all([capture(path.resolve(b)), capture(path.resolve(c))]);
    const d = diff(o, n), works = n['desktop:viewer'].works.length;
    if (!works || n['desktop:home'].exhibitions.length < 1) { console.error('the capture is empty, so it proves nothing'); process.exit(1); }
    console.log(d.length ? `${d.length} differences\n` + d.slice(0, 15).join('\n') : `identical: ${works} works, ${n['desktop:home'].exhibitions.length} exhibitions, ${n['desktop:home'].creators.length} creators, every room, filter, sort and the Legal page, on desktop and phone`);
    process.exit(d.length ? 1 : 0);
  } else { fs.writeFileSync(b, JSON.stringify(await capture(path.resolve(a)), null, 1)); console.log('written', b); }
}
