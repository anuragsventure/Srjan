// Pictures: where each one is saved, its frame, its credit and how it is placed on the page.
import { esc } from './text.js?v=f53ab493ce';
import { el } from './dom.js?v=f53ab493ce';
import { MANI } from './collection.js?v=f53ab493ce';

/* ───────── picture records: only from the saved list (images.js). There is no live search. ───────── */
function resolveRecord(key) {
  const e = MANI && MANI[key];
  if (!e) return Promise.resolve(null);
  return Promise.resolve(key[0] === 'a' ? { t0: e.s + '-320.webp', o: null, page: e.page } : { t0: e.s + '-1080.webp', o: null, w: e.w, h: e.h, page: e.page });
}
export const resolvePainting = p => p.custom
  ? Promise.resolve(p.img ? { t0: p.thumb || p.img, o: p.img } : null)
  : resolveRecord('p:' + p.t);
export const resolveArtist = a => resolveRecord('a:' + a.n);
export const sized = (u, w) => {
  const m = u && /^(img\/w\/.+)-(480|720|1080|1600)\.webp$/.exec(u);
  if (m) return m[1] + '-' + (w <= 420 ? 480 : w <= 800 ? 720 : w <= 1200 ? 1080 : 1600) + '.webp';
  return (u && u.includes('/thumb/')) ? u.replace(/\/\d+px-/, `/${w}px-`) : u;
};

export const fallbackHtml = p => `<small>IMAGE UNAVAILABLE</small><span>${esc(p.t)}</span><small>${esc(p.artist.n.toUpperCase())}</small>`;
const fallbackNode = p => el('div', 'fallback-art', fallbackHtml(p));
export async function paintInto(p, art, img, width) {
  const r = await resolvePainting(p);
  if (!r) { art.classList.add('fail'); art.appendChild(fallbackNode(p)); return null; }
  img.decoding = 'async'; img.onload = () => art.classList.add('ok');
  img.onerror = () => { if (img.src !== r.t0) img.src = r.t0; else { art.classList.add('fail'); art.appendChild(fallbackNode(p)); } };
  img.src = sized(r.t0, width);
  return r;
}


/* wooden and gilt frames, chosen by room so each wing has its own character */
const FRAME = { 'Indian Heritage': 'f-oak', 'Wonders of the World': 'f-black', 'Objects and Furniture': 'f-walnut', 'Pattern and Craft': 'f-oak', 'Renaissance': 'f-gilt', 'Baroque & Golden Age': 'f-walnut', 'Romantic & Neoclassical': 'f-gilt', 'Impressionism': 'f-oak', 'Post-Impressionism': 'f-oak', 'Modern & Surrealism': 'f-black', 'Indian Masters': 'f-walnut', 'East Asian': 'f-black', 'Bharat Courts': 'f-gilt', 'Bharat Walls': 'f-oak', 'Victorian Dreams': 'f-gilt', 'Temples of India': 'f-oak', 'Forts and Tombs': 'f-walnut', 'Stepwells and Observatories': 'f-oak', 'Buildings of the World': 'f-black', 'Textiles of India': 'f-walnut', 'Craft Treasures': 'f-oak' };
const CYCLE = ['f-black', 'f-oak', 'f-walnut'];
export const frameFor = p => p.custom ? CYCLE[[...String(p.exId)].reduce((a, c) => a + c.charCodeAt(0), 0) % 3] : (FRAME[p.mv] || 'f-oak');

/* credit of a work, or null when there is none (works by living creators carry their own notice) */
export function creditOf(p) {
  const mi = MANI && !p.custom && MANI['p:' + p.t];
  return mi && mi.lic ? window.SrjanCredit('p:' + p.t, mi, p.artist && p.artist.n) : null;
}
export function setCreditLine(node, p, newTab = true) {
  if (!node) return;
  const c = creditOf(p);
  node.innerHTML = c ? `Credit: ${esc(c.by)}. Licence: ${esc(c.lic)}. <a href="legal.html#credits"${newTab ? ' target="_blank" rel="noopener"' : ''}>Image credits</a>` : '';
}
/* width and height of the saved picture, so the page does not move when it loads */
export function setSize(img, p) { const mi = MANI['p:' + p.t]; if (mi && mi.w && mi.h) { img.width = mi.w; img.height = mi.h; } }
