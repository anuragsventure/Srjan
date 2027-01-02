// The page of one work.
import { esc } from './text.js?v=98d8ee8348';
import { $, el, toast } from './dom.js?v=98d8ee8348';
import { LINKMAP, byTitle, roomById } from './collection.js?v=98d8ee8348';
import { creditOf, fallbackHtml, frameFor, resolvePainting, sized } from './pictures.js?v=98d8ee8348';
import { clearHash, isOpen, openOv, setHash } from './overlays.js?v=98d8ee8348';
import { isZoomed, resetZoom, vImg, vWrap, zoomBy } from './zoom.js?v=98d8ee8348';
import { favs, toggleFav } from './favourites.js?v=98d8ee8348';
import { openArtist } from './artists.js?v=98d8ee8348';
import { exhibitionById, openExhibition } from './exhibitions.js?v=98d8ee8348';
import { openEnquiry } from './enquiry.js?v=98d8ee8348';

const V = { p: null, list: [], canOpenEx: true };
export function openViewer(p, list) {
  /* a viewer opened from an exhibition should not reopen it when the host name is tapped */
  V.canOpenEx = $('#exhibition').hidden;
  V.list = list && list.includes(p) ? list : [p];
  if (!isOpen($('#viewer'))) openOv($('#viewer'));
  loadViewer(p);
}
function loadViewer(p) {
  V.p = p; resetZoom();
  const cu = !!p.custom;
  $('#vFrame').className = 'frame frame-view ' + frameFor(p);
  if (cu && !p.showcase) setHash('#exhibition-' + p.exId); else if (!cu) setHash('#painting-' + p.slug); else clearHash();
  const room = roomById(p.mv);
  $('#vRoom').textContent = cu ? p.exTitle : (room ? room.name : p.mv);
  $('#vTitle').textContent = p.t;
  const ab = $('#vArtist'); ab.textContent = p.artist.n; ab.classList.toggle('plain', cu && (!V.canOpenEx || !!p.showcase));
  $('#vYears').textContent = cu ? p.artist.from : `${p.artist.life}, ${p.artist.from}`;
  $('#vDateRow').hidden = !p.y; $('#vDate').textContent = p.y || ''; $('#vMedRow').hidden = !p.med; $('#vMed').textContent = p.med || '';
  $('#vDimRow').hidden = !(cu && p.dimensions); $('#vDim').textContent = p.dimensions || '';
  $('#vLoc').textContent = cu ? 'Exhibited on Srjan' : p.loc;
  $('#vStoryHead').textContent = cu ? 'About the Work' : 'The Story'; $('#vStory').textContent = p.s; $('#vStory').hidden = !p.s; $('#vStoryHead').hidden = !p.s;
  $('#vLookBox').hidden = !p.lc; if (p.lc) $('#vLook').textContent = p.lc;
  const lk = cu ? [] : (LINKMAP[p.t] || []).map(x => ({ p: byTitle(x.t), why: x.why })).filter(x => x.p);
  const ll = $('#vLinkList'); ll.innerHTML = ''; $('#vLinks').hidden = !lk.length;
  lk.forEach(x => {
    const b = el('button', 'link-item'); b.innerHTML = `<span class="li-img"><img alt=""></span><span><strong>${esc(x.p.t)}</strong><small>${esc(x.p.artist.n)}</small><em>${esc(x.why)}</em></span>`;
    resolvePainting(x.p).then(r => { if (r) $('img', b).src = sized(r.t0, 250); });
    b.onclick = () => { V.list = [x.p, ...lk.map(y => y.p).filter(q => q !== x.p), p]; loadViewer(x.p); };
    ll.appendChild(b);
  });
  $('#vSale').hidden = !(cu && p.introOk);
  const rn = $('#vRights'); rn.hidden = !cu; if (cu) rn.textContent = `Copyright ${p.artist.n}.${p.credit ? ' Photography: ' + p.credit + '.' : ''} All rights reserved. This image may not be copied or reused without written permission.`;
  $('#vFav').hidden = cu; $('#vWiki').hidden = cu; $('#vOrig').hidden = cu;
  const i = V.list.indexOf(p); $('#vCount').textContent = V.list.length > 1 ? `${i + 1} of ${V.list.length}` : '';
  $('#vPrev').hidden = $('#vNext').hidden = V.list.length < 2;
  $('#viewer').scrollTop = 0; syncViewerFav();
  $('#vWiki').href = 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(p.t + ' ' + p.artist.n); $('#vOrig').removeAttribute('href');
  $('#vCredit').hidden = true; vImg.classList.remove('on'); vImg.removeAttribute('src'); vImg.alt = `${p.t} by ${p.artist.n}`;
  $('#vFallback').hidden = true; $('#vSpin').classList.remove('off');
  resolvePainting(p).then(r => {
    if (V.p !== p) return;
    if (!r) return vFail(p);
    if (r.page) $('#vWiki').href = r.page; if (r.o) $('#vOrig').href = r.o; else $('#vOrig').hidden = true;
    const cr = $('#vCredit'), c = creditOf(p);
    if (c) { cr.innerHTML = `Credit: ${esc(c.by)}. Licence: ${c.licUrl ? `<a href="${esc(c.licUrl)}" target="_blank" rel="noopener">${esc(c.lic)}</a>` : esc(c.lic)}. Source: <a href="${esc(c.page)}" target="_blank" rel="noopener">Wikimedia Commons</a>. Resized for display and, in some views, cropped to fit.`; cr.hidden = false; } else cr.hidden = true;
    vImg.onload = () => { if (V.p === p) { vImg.classList.add('on'); $('#vSpin').classList.add('off'); } };
    vImg.onerror = () => { if (vImg.getAttribute('src') !== r.t0) vImg.src = r.t0; else vFail(p); };
    vImg.src = cu ? (p.img || r.t0) : sized(r.t0, innerWidth > 900 ? 1600 : 1080);
  });
  [-1, 1].forEach(d => { const n = V.list[(i + d + V.list.length) % V.list.length]; if (n && !n.custom) resolvePainting(n); });
}
function vFail(p) {
  $('#vSpin').classList.add('off'); const f = $('#vFallback'); f.hidden = false;
  f.innerHTML = fallbackHtml(p);
}
const step = d => { const i = V.list.indexOf(V.p); loadViewer(V.list[(i + d + V.list.length) % V.list.length]); };
export function syncViewerFav() { if (!V.p || V.p.custom) return; const on = favs.has(V.p.t), b = $('#vFav'); b.classList.toggle('on', on); b.textContent = on ? 'Saved' : 'Save'; }
$('#vPrev').onclick = () => step(-1); $('#vNext').onclick = () => step(1);
$('#vFav').onclick = () => V.p && !V.p.custom && toggleFav(V.p);
$('#vArtist').onclick = () => { const p = V.p; if (p.custom) { if (!p.showcase && V.canOpenEx) { const ex = exhibitionById(p.exId); if (ex) openExhibition(ex); } } else openArtist(p.a); };
$('#vShare').onclick = async () => {
  const h = V.p.custom ? (V.p.showcase ? '' : '#exhibition-' + V.p.exId) : '#painting-' + V.p.slug, url = location.origin + location.pathname + h;
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { window.prompt('Copy this link:', url); }
};
$('#vEnquire').onclick = () => { if (V.p && V.p.custom) openEnquiry(V.p); };
vWrap.addEventListener('contextmenu', e => { if (V.p && V.p.custom) e.preventDefault(); });

/* swipe to the next work */
let sx = null;
$('#vStage').addEventListener('touchstart', e => { sx = e.touches.length === 1 && !isZoomed() ? e.touches[0].clientX : null; }, { passive: true });
$('#vStage').addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 70 && V.list.length > 1) step(dx < 0 ? 1 : -1); }, { passive: true });

export function viewerKey(k) {
  if (k === 'ArrowRight' && V.list.length > 1) step(1); else if (k === 'ArrowLeft' && V.list.length > 1) step(-1);
  else if (k === '+' || k === '=') zoomBy(1.5); else if (k === '-') zoomBy(1 / 1.5); else if (k === '0') resetZoom();
}
