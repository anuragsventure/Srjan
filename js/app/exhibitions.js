// Exhibitions: the cards on the home page and the page of one exhibition.
import { esc, norm, safeUrl } from './text.js?v=ddde269a17';
import { applyClosed } from './backend.js?v=ddde269a17';
import { $, $$, el } from './dom.js?v=ddde269a17';
import { FEAT, byTitle } from './collection.js?v=ddde269a17';
import { loadPicture, preview, resolvePainting, sized } from './pictures.js?v=ddde269a17';
import { lazy, reveal } from './observers.js?v=ddde269a17';
import { doClose, isOpen, openOv, setHash } from './overlays.js?v=ddde269a17';
import { makeCard } from './cards.js?v=ddde269a17';
import { startGallery } from './gallery3d.js?v=ddde269a17';

let EX = [], exFilter = 'curated', exLoadFail = false, current = null;
export const exhibitionById = id => EX.find(x => x.id === id);
export const showExhibitions = (list, failed = false) => { EX = list; exLoadFail = failed; renderEx(); };
export function curatedEx() {
  return window.EXHIBITIONS.map(e => ({ id: e.id, kind: 'curated', title: e.title, by: 'Curated by Srjan', tagline: e.tagline, text: e.text, works: e.works.map(byTitle).filter(Boolean), host: null, thread: !!e.thread })).filter(x => x.works.length >= 3);
}
/* works by living creators, in the same shape as works of the collection */
const hostAsArtist = h => ({ n: h.name, life: '', from: [h.city, h.country].filter(Boolean).join(', ') });
const customWork = (r, w, artist) => ({ custom: true, id: w.id, exId: r.id, exTitle: r.title, t: w.title, y: w.year || '', med: w.medium || '', dimensions: w.dimensions || '', s: w.description || '', credit: w.credit || '', introOk: w.introOk, img: w.img, thumb: w.thumb, artist });
export function communityEx(list) {
  return list.filter(r => r.kind !== 'showcase').map(r => {
    const artist = hostAsArtist(r.host);
    const works = r.works.map(w => customWork(r, w, artist));
    return { id: r.id, kind: 'artist', wing: r.wing || 'Art', credits: r.credits || '', title: r.title, by: r.host.name, tagline: [r.category, artist.from].filter(Boolean).join(', '), text: r.statement, works, host: r.host, featured: r.featured, category: r.category, start: r.start, end: r.end };
  });
}
export function showcaseWorks(list) {
  const out = [];
  list.filter(r => r.kind === 'showcase').forEach(r => {
    const artist = hostAsArtist(r.host);
    r.works.forEach(w => {
      const wg = r.wing || 'Art';
      const p = { ...customWork(r, w, artist), showcase: true, wing: wg, exTitle: FEAT[wg][0] };
      const m = /\d{4}/.exec(p.y); p.yr = m ? +m[0] : 0;
      p.hay = norm([p.t, artist.n, p.med, p.s, p.y].join(' '));
      out.push(p);
    });
  });
  return out;
}
const fmtDate = d => { try { return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return d; } };
/* the number of works is on the card only, not inside the exhibition */
function exMeta(ex, card) {
  const bits = card ? [`${ex.works.length} ${ex.works.length === 1 ? 'work' : 'works'}`] : [];
  if (ex.category) bits.push(ex.category);
  if (ex.start && ex.end) bits.push(`${fmtDate(ex.start)} to ${fmtDate(ex.end)}`); else if (ex.start) bits.push('From ' + fmtDate(ex.start));
  return bits.join(', ');
}
function renderEx() {
  const g = $('#exGrid'); g.innerHTML = '';
  const nA = EX.filter(e => e.kind === 'curated').length, nB = EX.filter(e => e.kind === 'artist').length;
  $('#nCurated').textContent = nA; $('#nArtist').textContent = nB;
  const list = EX.filter(e => e.kind === exFilter);
  list.forEach((ex, i) => {
    const b = el('button', 'ex-card');
    b.innerHTML = `<div class="ex-cover">${[0, 1, 2].map(() => '<div class="cell"><img alt="" decoding="async" draggable="false"></div>').join('')}</div>
      <div class="ex-info"><span class="eyebrow">${ex.thread ? 'Thread' : ex.kind === 'curated' ? 'Curated by Srjan' : 'Hosted by a Creator, ' + esc(ex.wing || 'Art')}</span><h3>${esc(ex.title)}</h3><span class="by">${esc(ex.kind === 'curated' ? ex.tagline : 'By ' + ex.by)}</span><p>${esc(ex.text)}</p><span class="meta">${esc(exMeta(ex, true))}</span></div>`;
    $$('.cell', b).forEach((cell, k) => {
      const p = ex.works[k] || ex.works[0]; if (!p) return;
      resolvePainting(p).then(r => { const soft = r && preview(r.t0); if (soft) cell.style.background = `center/cover url("${soft}")`; });
      lazy(cell, async () => { const r = await resolvePainting(p); if (!r) return; const im = $('img', cell); im.onload = () => cell.classList.add('ok'); loadPicture(sized(r.t0, 400), u => { im.src = u; }); });
    });
    b.addEventListener('click', () => openExhibition(ex)); g.appendChild(b); reveal(b, (i % 3) * 70);
  });
  if (exFilter === 'artist' && !list.length) g.appendChild(el('p', 'ex-empty', exLoadFail ? 'Exhibitions hosted by creators could not be loaded. Please check your connection and try again later.' : applyClosed() ? 'This room is for exhibitions hosted by living creators.<br><em>Applications are closed at present.</em><br><button class="btn btn-ghost" data-host>How to Host an Exhibition</button>' : 'This room is waiting for its first artist.<br><em>Artist exhibitions will open here soon.</em>'));
}
$('#exTabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; exFilter = b.dataset.k;
  $$('#exTabs button').forEach(c => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-selected', on); c.tabIndex = on ? 0 : -1; }); $('#exGrid').setAttribute('aria-labelledby', b.id); renderEx();
});
$('#exTabs').addEventListener('keydown', e => {
  const tabs = $$('#exTabs button'), i = tabs.indexOf(document.activeElement); if (i < 0) return;
  let j = -1; if (e.key === 'ArrowRight') j = (i + 1) % tabs.length; else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = tabs.length - 1;
  if (j > -1) { e.preventDefault(); tabs[j].focus(); tabs[j].click(); }
});

function hostCard(h) {
  const link = safeUrl(h.links);
  const wrap = $('#exHost');
  wrap.innerHTML = `<div class="top"><div class="portrait"></div><div><h3>${esc(h.name)}</h3><span class="where">${esc([h.city, h.country].filter(Boolean).join(', '))}</span></div></div>
    ${h.bio ? `<p>${esc(h.bio)}</p>` : ''}${link ? `<a href="${esc(link)}" target="_blank" rel="noopener nofollow">${esc(h.links)}</a>` : (h.links ? `<p>${esc(h.links)}</p>` : '')}`;
  const box = $('.portrait', wrap);
  if (h.portrait) { const im = new Image(); im.alt = h.name; im.onload = () => { box.innerHTML = ''; box.appendChild(im); }; im.src = h.portrait; box.innerHTML = `<span class="mono">${esc(h.name.charAt(0))}</span>`; }
  else box.innerHTML = `<span class="mono">${esc(h.name.charAt(0))}</span>`;
  wrap.hidden = false;
}
export function openExhibition(ex) {
  current = ex; $('#exWalk').hidden = !(ex.works && ex.works.length > 1);
  $('#exKind').textContent = ex.thread ? 'Thread, curated by Srjan' : ex.kind === 'curated' ? 'Exhibition' : (ex.wing || 'Art') + ' exhibition hosted by a creator';
  const cr = $('#exCredits'); cr.hidden = !ex.credits; if (ex.credits) $('#exCreditsText').textContent = ex.credits;
  $('#exTitle').textContent = ex.title; $('#exBy').textContent = ex.kind === 'curated' ? ex.by : 'By ' + ex.by;
  $('#exMeta').textContent = exMeta(ex); $('#exText').textContent = ex.text;
  if (ex.host) hostCard(ex.host); else $('#exHost').hidden = true;
  const rn = $('#exRights'); rn.hidden = ex.kind === 'curated'; if (ex.kind === 'artist') rn.textContent = `Works in this exhibition are the copyright of ${ex.by} and of any photographer, designer or maker credited. Reproduction or reuse without written permission is not allowed.`;
  const g = $('#exWorks'); g.innerHTML = '';
  ex.works.forEach((p, i) => g.appendChild(makeCard(p, i, { list: ex.works, noReveal: true })));
  doClose($('#viewer')); doClose($('#artistPanel'));
  if (!isOpen($('#exhibition'))) openOv($('#exhibition')); else $('#exhibition').scrollTop = 0;
  setHash('#exhibition-' + ex.id);
}
$('#exWalk').onclick = () => { if (current) startGallery(current); };
