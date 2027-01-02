// The 3D gallery walk: paintings hang on one endless curved wall; swipe or drag to walk along it.
import { $ } from './dom.js?v=e665271050';
import { MANI } from './collection.js?v=e665271050';
import { loadPicture, preview, resolvePainting, setCreditLine, sized } from './pictures.js?v=e665271050';
import { openOv, whenClosed } from './overlays.js?v=e665271050';

const G = { list: [], pos: 0, target: 0, raf: 0, imgs: [] };
whenClosed.g3 = () => { cancelAnimationFrame(G.raf); G.imgs.forEach(f => g3Load(f, false)); };
const WALLS = [['Stone', '#d9d2c3', '#bdb4a2'], ['Sage', '#b9c4ad', '#97a58b'], ['Ink blue', '#2f3f57', '#1f2b3e'], ['Charcoal', '#3a3835', '#262523'], ['Terracotta', '#c98f73', '#a8715a']];
/* Only the pictures near the visitor are kept. All of them at once can need more memory than a phone has, and the page then closes. */
function g3Load(f, near) {
  const im = f.firstChild;
  if (near && !f._on) { f._on = true; const turn = f._turn = {}; resolvePainting(f._p).then(r => { if (r) loadPicture(sized(r.t0, innerWidth > 900 ? 1080 : 720), u => { im.src = u; }, undefined, () => f._on && f._turn === turn); }); }
  else if (!near && f._on) { f._on = false; if (f._soft) im.src = f._soft; else im.removeAttribute('src'); }
}
function g3Draw() {
  const n = G.list.length, room = $('#g3Room'), cur = ((Math.round(G.pos) % n) + n) % n;
  const w = G.imgs.map(f => { return Math.max(120, f.firstChild.offsetWidth); }), gap = Math.max(22, Math.min(90, room.clientWidth * 0.055));
  const step = k => (w[((k % n) + n) % n] + w[(((k + 1) % n) + n) % n]) / 2 + gap; /* distance from picture k to the next one, so no two pictures can touch */
  const a = Math.floor(G.pos), f = G.pos - a, lo = -Math.floor((n - 1) / 2), hi = Math.ceil((n - 1) / 2), avg = w.reduce((s, v) => s + v, 0) / n + gap;
  const x = {}; x[0] = -f * step(a); for (let m = 1; m <= hi; m++) x[m] = (m === 1 ? (1 - f) * step(a) : x[m - 1] + step(a + m - 1));
  for (let m = -1; m >= lo; m--) x[m] = x[m + 1] - step(a + m);
  const shown = new Set();
  for (let m = lo; m <= hi; m++) {
    const i = (((a + m) % n) + n) % n, el = G.imgs[i], xx = x[m], d = xx / avg, ad = Math.abs(d); shown.add(i); g3Load(el, Math.abs(m) <= 4);
    if (ad > 3) { el.style.visibility = 'hidden'; continue; }
    el.style.visibility = 'visible';
    el.style.transform = `translate3d(${xx}px,0,${-ad * 120}px) rotateY(${Math.max(-1, Math.min(1, d)) * -26}deg) scale(${1 - Math.min(ad, 2) * 0.05})`;
    el.style.opacity = Math.max(0, 1 - Math.max(0, ad - 1.6) * 0.65); el.style.zIndex = String(100 - Math.round(ad * 10));
    el.classList.toggle('on', i === cur);
  }
  G.imgs.forEach((el, i) => { if (!shown.has(i)) el.style.visibility = 'hidden'; });
}
function g3Info() {
  const n = G.list.length, p = G.list[((Math.round(G.pos) % n) + n) % n];
  setCreditLine($('#g3Credit'), p); $('#g3Title').textContent = p.t; $('#g3Meta').textContent = `${p.artist ? p.artist.n : ''}${p.y ? ', ' + p.y : ''}`;
  [...$('#g3Dots').children].forEach((d, k) => d.classList.toggle('on', k === ((Math.round(G.pos) % n) + n) % n % 3));
}
function g3Animate() {
  cancelAnimationFrame(G.raf);
  const step = () => { const diff = G.target - G.pos; if (Math.abs(diff) < 0.002) { G.pos = G.target; g3Draw(); g3Info(); return; } G.pos += diff * 0.14; g3Draw(); G.raf = requestAnimationFrame(step); };
  G.raf = requestAnimationFrame(step);
}
function g3Go(k) { G.target = Math.round(G.target) + k; g3Animate(); g3Info(); }
export function startGallery(ex) {
  G.list = ex.works.slice(); if (G.list.length < 2) return;
  const wall = $('#g3Wall'); wall.innerHTML = ''; G.imgs = []; G.pos = G.target = 0;
  $('#g3Ex').textContent = ex.title;
  G.list.forEach(p => {
    const f = document.createElement('figure'); f.className = 'g3-art'; const im = document.createElement('img'); im.alt = p.t; im.draggable = false; f.appendChild(im);
    /* the frame has the shape of its picture from the start, so nothing is empty and nothing jumps while the picture loads */
    const mi = !p.custom && MANI['p:' + p.t], shape = r => im.style.setProperty('--r', r);
    if (mi && mi.w && mi.h) shape(mi.w / mi.h);
    if (!mi) im.onload = () => { shape(im.naturalWidth / im.naturalHeight); if (f._on) g3Draw(); };
    f._soft = mi ? preview(mi.s + '-480.webp') : ''; if (f._soft) im.src = f._soft;
    const sp = document.createElement('i'); sp.className = 'g3-spot'; f.appendChild(sp); wall.appendChild(f); G.imgs.push(f);
    f._p = p;
  });
  const cc = $('#g3Colors'); cc.innerHTML = '';
  WALLS.forEach(([name, a, b], k) => { const bt = document.createElement('button'); bt.type = 'button'; bt.title = name; bt.setAttribute('aria-label', 'Wall colour ' + name); bt.style.background = a; bt.onclick = () => { $('#g3').style.setProperty('--wa', a); $('#g3').style.setProperty('--wb', b); $('#g3').classList.toggle('dark', k === 2 || k === 3); [...cc.children].forEach(x => x.classList.remove('on')); bt.classList.add('on'); }; cc.appendChild(bt); if (k === 0) bt.click(); });
  openOv($('#g3')); g3Draw(); g3Info();
}
(() => {
  const el = $('#g3'); let down = false, sx = 0, sp0 = 0, moved = 0, lastW = 0;
  el.addEventListener('pointerdown', e => { if (e.target.closest('.close,.g3-walls')) return; down = true; sx = e.clientX; sp0 = G.pos; moved = 0; cancelAnimationFrame(G.raf); });
  el.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx)); G.pos = sp0 - dx / Math.max(260, el.clientWidth * 0.42); G.target = G.pos; g3Draw(); });
  const end = () => { if (!down) return; down = false; G.target = Math.round(G.pos); g3Animate(); g3Info(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 25 && Date.now() - lastW > 450) { lastW = Date.now(); g3Go(e.deltaX > 0 ? 1 : -1); } }, { passive: true });
  el.addEventListener('dragstart', e => e.preventDefault());
  addEventListener('keydown', e => { if ($('#g3').hidden) return; if (e.key === 'ArrowRight') g3Go(1); else if (e.key === 'ArrowLeft') g3Go(-1); });
})();
