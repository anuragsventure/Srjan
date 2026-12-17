// Srjan site checks. Run: node _work/tools/check-site.mjs        (fails with a list of problems)
//                      node _work/tools/check-site.mjs --fix   (also rewrites the static counts in the page files)
// The same script runs in GitHub Actions before every deploy (.github/workflows/check.yml and pages.yml).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const FIX = process.argv.includes('--fix');
const read = f => fs.readFileSync(f, 'utf8');
const problems = [];
const bad = m => problems.push(m);

// ---- load the data files the way the browser does
const win = {};
const ctx = vm.createContext({ window: win, Date });
for (const f of ['js/data.js', 'js/data-wings.js', 'js/data-more.js', 'js/images.js']) vm.runInContext(read(f), ctx, { filename: f });
const M = win.IMGS || {};
const NOW = Date.now();
const live = win.PAINTINGS.filter(p => M['p:' + p.t] && !(p.after && NOW < Date.parse(p.after)));
const creators = new Set(live.map(p => p.a)).size;
const portraits = Object.keys(M).filter(k => k.startsWith('a:')).length;
const rooms = new Set(live.map(p => p.mv)).size;
const exhibitions = win.EXHIBITIONS.length;
console.log(`works ${live.length}, creators ${creators}, portraits ${portraits}, rooms ${rooms}, exhibitions ${exhibitions}`);

// ---- 1. static counts in pages and docs must match the live collection
const countFiles = ['index.html', 'README.md', 'GO-LIVE.md', 'legal.html'];
for (const f of countFiles) {
  if (!fs.existsSync(f)) continue;
  let t = read(f), changed = false;
  t = t.replace(/(<b id="statWorks">|\b)(\d{2,3})(<\/b>)?( works by )(<b id="statArtists">)?(\d{2,3})(<\/b>)?( creators)/g, (m, a, w, b, c, d, cr, e, g) => {
    if (+w !== live.length || +cr !== creators) { bad(`${f}: says "${w} works by ${cr} creators", the collection has ${live.length} by ${creators}`); changed = true; return `${a || ''}${live.length}${b || ''}${c}${d || ''}${creators}${e || ''}${g}`; }
    return m;
  });
  if (changed && FIX) { fs.writeFileSync(f, t); console.log('fixed counts in', f); }
}
if (FIX) problems.length = 0;

// ---- 2. exhibitions: every work named must exist, appear once, and each exhibition must have at least 3 live works
const seen = {};
for (const e of win.EXHIBITIONS) {
  const liveIn = e.works.filter(t => live.find(p => p.t === t));
  if (liveIn.length < 3) bad(`exhibition ${e.id} has only ${liveIn.length} live works`);
  for (const t of e.works) { if (!win.PAINTINGS.find(p => p.t === t)) bad(`exhibition ${e.id} names unknown work "${t}"`); (seen[t] = seen[t] || []).push(e.id); }
}
for (const [t, ids] of Object.entries(seen)) if (ids.length > 1) bad(`"${t}" is in more than one exhibition: ${ids.join(', ')}`);
for (const p of live) if (!seen[p.t]) bad(`"${p.t}" is in no exhibition`);

// ---- 3. stable ids: titles must give unique slugs
const slug = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const slugs = {};
for (const p of live) { const s = slug(p.t); if (slugs[s]) bad(`"${p.t}" and "${slugs[s]}" give the same link name "${s}"`); slugs[s] = p.t; }

// ---- 4. manifest must match the files on disk and the licence allowlist
const ALLOWED = /^(Public domain|CC0|CC BY( \d\.\d)?|CC BY-SA \d\.\d)$/;
for (const [k, v] of Object.entries(M)) {
  if (!ALLOWED.test(v.lic || '')) bad(`${k}: licence "${v.lic}" is not on the allowlist`);
  if (/GFD|Free Art|FAL/i.test(v.lic || '')) bad(`${k}: forbidden licence ${v.lic}`);
  if (v.lic !== 'Public domain' && !v.licUrl) bad(`${k}: licence ${v.lic} has no licence link`);
  const sizes = k.startsWith('a:') ? [320] : [480, 720, 1080, 1600];
  const have = sizes.filter(s => fs.existsSync(`${v.s}-${s}.webp`));
  if (!have.length) bad(`${k}: no picture files on disk for ${v.s}`);
}
const used = new Set(Object.values(M).map(v => path.basename(v.s)));
for (const f of fs.readdirSync('img/w')) { const b = f.replace(/-(320|480|720|1080|1600)\.webp$/, ''); if (!used.has(b)) bad(`img/w/${f} is on disk but not in the manifest`); }
for (const k of Object.keys(M)) if (k.startsWith('p:') && !win.PAINTINGS.find(p => 'p:' + p.t === k)) bad(`${k} is in the manifest but not in the data`);

// ---- 5. image report must agree with the manifest
const rep = JSON.parse(read('_work/tools/image-report.json'));
const okKeys = new Set(rep.results.filter(r => r.status === 'ok').map(r => r.key));
for (const k of Object.keys(M)) if (!okKeys.has(k)) bad(`${k} is shown but the image report does not list it as ok`);
for (const r of rep.results) if (r.status === 'ok' && !M[r.key]) bad(`${r.key} is "ok" in the image report but missing from the manifest`);
const tot = { ok: 0, failed: 0, skipped: 0, pending: 0 }; for (const r of rep.results) tot[r.status] = (tot[r.status] || 0) + 1;
for (const k of Object.keys(tot)) if (rep.total[k] !== tot[k]) bad(`image report total for ${k} says ${rep.total[k]}, the list has ${tot[k]}`);

// ---- 6. pages: noindex until go live, deploy list covers the files the pages load, no external hosts
const html = ['index.html', 'legal.html', 'admin.html'];
for (const f of html) { if (!/noindex/.test(read(f))) bad(`${f}: noindex is missing (go live is a separate decision)`); }
const deploy = read('.github/workflows/pages.yml');
for (const need of ['sw.js', 'NOTICE.md', 'fonts', 'img', 'css', 'js']) if (!deploy.includes(need)) bad(`pages.yml does not copy ${need}`);
if (/_work|supabase\//.test((deploy.match(/cp -r [^\n]*/) || [''])[0])) bad('pages.yml would publish _work or supabase');
for (const f of [...html, ...fs.readdirSync('js').filter(x => x.endsWith('.js') && x !== 'images.js').map(x => 'js/' + x), 'css/style.css', 'css/fonts.css']) {
  const t = read(f);
  for (const m of t.matchAll(/(?:src|href)=["'](https?:\/\/[^"']+)["']/g)) { const u = m[1]; if (!/instagram\.com|commons\.wikimedia\.org|creativecommons\.org|wikipedia\.org|anuragsventure\.github\.io|github\.com/.test(u)) bad(`${f}: unexpected outside link ${u}`); }
  if (/document\.write/.test(t)) bad(`${f}: uses document.write`);
}
// ---- 7. local links and scripts exist
for (const f of html) {
  const t = read(f);
  for (const m of t.matchAll(/(?:src|href)="((?:js|css|img|fonts)\/[^"?#]+)/g)) if (!fs.existsSync(m[1])) bad(`${f}: refers to missing file ${m[1]}`);
  for (const m of t.matchAll(/href="((?:legal|admin|index)\.html)/g)) if (!fs.existsSync(m[1])) bad(`${f}: refers to missing page ${m[1]}`);
}
if (!fs.existsSync('img/og-share.jpg')) bad('img/og-share.jpg is missing (share preview)');

if (problems.length) { console.error('\nProblems:\n - ' + problems.join('\n - ')); process.exit(1); }
console.log('All checks passed.');
