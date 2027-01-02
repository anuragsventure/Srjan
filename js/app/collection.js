// The collection as visitors see it: works with a saved picture whose copyright term has ended.
import { norm, slugOf } from './text.js?v=b628c4a747';

/* images.js (built by _work/tools/build-images.mjs) lists every picture saved on this site. When it exists, a work without a picture is not shown. */
export const MANI = window.IMGS && Object.keys(window.IMGS).length ? window.IMGS : null;
if (!MANI) { addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.setAttribute('role', 'alert'); d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:999;padding:14px 18px;background:#1c1915;color:#f6efe0;text-align:center;font:15px/1.4 sans-serif'; d.textContent = 'The pictures could not be loaded. Please refresh the page.'; document.body.appendChild(d); }); }
const NOW = Date.now();
/* works still in copyright in India (Copyright Act 1957, section 22) carry an "after" date and stay hidden until then */
export const PAINTINGS = window.PAINTINGS.filter(p => !(p.after && NOW < Date.parse(p.after))).filter(p => MANI && MANI['p:' + p.t]);
export const ROOMS = window.ROOMS;
export const ARTISTS = window.ARTISTS;
/* ───────── prepare collection ───────── */
PAINTINGS.forEach((p, i) => {
  p.id = i; p.slug = slugOf(p.t); p.artist = ARTISTS[p.a];
  const m = /\d{4}/.exec(p.y);
  if (m) p.yr = +m[0]; else { const c = /(\d{1,2})(st|nd|rd|th) century/.exec(p.y); p.yr = c ? (+c[1] - 1) * 100 + 50 : 1000; }
  p.hay = norm([p.t, p.artist.n, p.med, p.loc, p.mv, p.s, p.y].join(' '));
});
export const byRoom = id => PAINTINGS.filter(p => p.mv === id);
export const akey = p => p.a || ('c:' + p.artist.n);
export const byTitle = t => PAINTINGS.find(p => p.t === t);
export const roomById = id => ROOMS.find(r => r.id === id);
export const wingOf = p => { const r = roomById(p.mv); return (r && r.wing) || p.wing || 'Art'; };
export const LINKMAP = {};
(window.LINKS || []).forEach(([x, y, why]) => { (LINKMAP[x] = LINKMAP[x] || []).push({ t: y, why }); (LINKMAP[y] = LINKMAP[y] || []).push({ t: x, why }); });
export const FEAT = {
  Art: ['Featured Artists', 'Artists of today', 'Contemporary paintings by living artists, reviewed by our curators.'],
  Spaces: ['Living Spaces', 'Modern featured homes', 'Modern homes and interiors by living designers.'],
  Design: ['Featured Designers', 'Makers of today', 'Furniture, objects and textiles by living designers and makers.']
};
