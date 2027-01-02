// The guided tour: one work at a time, moved by swiping. Nothing on the site opens it at the moment (startTour).
import { esc } from './text.js?v=e665271050';
import { $ } from './dom.js?v=e665271050';
import { PAINTINGS, roomById, wingOf } from './collection.js?v=e665271050';
import { frameFor, resolvePainting, setCreditLine, sized } from './pictures.js?v=e665271050';
import { openOv } from './overlays.js?v=e665271050';

const T = { list: [], i: 0, dir: 1 };
export function startTour(list) { T.list = (list && list.length > 1 ? list : PAINTINGS).slice(); T.i = 0; T.dir = 1; openOv($('#tour')); showSlide(); }
/* Pictures are fetched ahead of time and swapped in only when ready, so the frame never empties or flashes. */
const tourPics = {};
const tourFetch = src => tourPics[src] || (tourPics[src] = new Promise(res => { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => { }).then(() => res(src)) : res(src)); im.onerror = () => res(null); im.src = src; }));
const tourSrc = p => resolvePainting(p).then(r => r ? { src: sized(r.t0, innerWidth > 900 ? 1600 : 1080), bg: sized(r.t0, 480), raw: r.t0 } : null);
function showSlide() {
  const p = T.list[T.i], room = roomById(p.mv);
  $('.frame-tour').className = 'frame frame-tour ' + frameFor(p);
  $('#tRoom').textContent = room ? `${wingOf(p)}: ${room.name}` : ''; $('#tTitle').textContent = p.t; $('#tMeta').textContent = `${p.artist.n}, ${p.y}`; $('#tStory').textContent = p.s; setCreditLine($('#tCredit'), p);
  const img = $('#tImg'), fb = $('#tFallback'), art = $('.tour-art');
  if (art.offsetHeight) art.style.minHeight = art.offsetHeight + 'px'; /* hold the frame size until the next picture is ready */
  img.classList.remove('on'); fb.hidden = true; img.alt = p.t;
  tourSrc(p).then(async s => {
    if (T.list[T.i] !== p) return;
    if (!s) { art.style.minHeight = ''; img.removeAttribute('src'); fb.hidden = false; fb.innerHTML = `<small>Image unavailable</small><span>${esc(p.t)}</span>`; return; }
    const ok = await tourFetch(s.src); if (T.list[T.i] !== p) return;
    img.onerror = () => { if (img.src.indexOf(s.raw) < 0) img.src = s.raw; };
    img.onload = () => { if (T.list[T.i] !== p) return; art.style.minHeight = ''; requestAnimationFrame(() => img.classList.add('on')); };
    img.src = ok || s.raw; $('#tourBg').style.backgroundImage = `url("${s.bg}")`;
  });
  /* fetch the next two slides in advance */
  [1, 2].forEach(k => { const nx = T.list[(T.i + k) % T.list.length]; if (nx) tourSrc(nx).then(s => { if (s) { tourFetch(s.src); const b = new Image(); b.src = s.bg; } }); });
  [...$('#tDots').children].forEach((d, k) => d.classList.toggle('on', k === T.i % 3));
  const cap = $('.tour-caption'), st = $('.tour-stage'); [cap, st].forEach(el => { el.classList.remove('swL', 'swR'); void el.offsetWidth; el.classList.add(T.dir > 0 ? 'swL' : 'swR'); });
}
export const tourStep = d => { T.dir = d; T.i = (T.i + d + T.list.length) % T.list.length; showSlide(); };
/* Swipe (touch, pen or mouse drag) and sideways trackpad scroll. The tour never ends: after the last picture it returns to the first. */
(() => {
  const el = $('#tour'); let sx = 0, sy = 0, on = false, t0 = 0, lastWheel = 0;
  el.addEventListener('pointerdown', e => { if (e.target.closest('.close') || (e.pointerType === 'mouse' && e.button !== 0)) return; on = true; sx = e.clientX; sy = e.clientY; t0 = Date.now(); });
  const end = e => { if (!on) return; on = false; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2 && Date.now() - t0 < 1800) { tourStep(dx < 0 ? 1 : -1); const h = $('#tHint'); if (h) h.style.opacity = '0'; } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { on = false; });
  el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 30 && Date.now() - lastWheel > 600) { lastWheel = Date.now(); tourStep(e.deltaX > 0 ? 1 : -1); } }, { passive: true });
  el.addEventListener('dragstart', e => e.preventDefault());
})();
