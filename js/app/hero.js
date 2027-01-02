// The top of the home page: the work of the day and the moving wall behind it.
import { $ } from './dom.js?v=839d6f4fe4';
import { MANI, PAINTINGS } from './collection.js?v=839d6f4fe4';
import { frameFor, paintInto, resolvePainting, setCreditLine, setSize, sized } from './pictures.js?v=839d6f4fe4';
import { openViewer } from './viewer.js?v=839d6f4fe4';

export function buildReel() {
  const box = $('#heroReel'); if (!box) return;
  const day = Math.floor(Date.now() / 864e5), all = PAINTINGS;
  const pick = n => { const out = [], step = Math.max(1, Math.floor(all.length / n)); for (let i = 0; i < n && i * step < all.length; i++) out.push(all[(i * step + day * 3) % all.length]); return out; };
  const fill = (row, list) => {
    const mk = () => list.map(p => { const f = document.createElement('figure'); const im = new Image(); im.alt = ''; im.decoding = 'async'; im.loading = 'lazy'; im.draggable = false; setSize(im, p); f.appendChild(im); resolvePainting(p).then(r => { if (r) im.src = sized(r.t0, 480); else f.remove(); }); return f; });
    mk().forEach(f => row.appendChild(f)); mk().forEach(f => row.appendChild(f)); /* the list twice, so the loop has no seam */
  };
  const a = pick(9), b = pick(9).reverse();
  fill($('#reelA'), a); fill($('#reelB'), b);
}
/* ───────── hero featured ───────── */
const POOL = ['Mona Lisa', 'The Starry Night', 'Girl with a Pearl Earring', 'The Birth of Venus', 'The Great Wave off Kanagawa', 'Liberty Leading the People', 'The Kiss', 'The Night Watch', 'Las Meninas', 'Water Lilies', 'Wanderer above the Sea of Fog', 'Impression, Sunrise', 'The Creation of Adam', 'The School of Athens', 'The Scream', 'Hunters in the Snow', 'Bani Thani', 'The Arnolfini Portrait', 'Galaxy of Musicians'];
export function buildFeatured() {
  const pool = PAINTINGS.filter(p => POOL.includes(p.t)), p = pool[Math.floor(Date.now() / 864e5) % pool.length];
  $('#featuredFrame').className = 'frame frame-lg ' + frameFor(p);
  const art = $('#featuredImg'), img = new Image(), size = MANI['p:' + p.t];
  if (size && size.w && size.h) $('#featuredFrame').style.setProperty('--r', size.w / size.h);
  img.alt = p.t; img.decoding = 'async'; img.fetchPriority = 'high'; setSize(img, p); art.appendChild(img);
  paintInto(p, art, img, innerWidth > 900 ? 1080 : 720); /* the frame is at most 210 wide on a phone */
  $('#featuredTitle').textContent = p.t; $('#featuredMeta').textContent = `${p.artist.n}, ${p.y}`;
  const ft = $('#featured'); ft.onclick = () => openViewer(p, PAINTINGS);
  ft.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openViewer(p, PAINTINGS); } };
  setCreditLine($('#featuredCredit'), p, false);
}
