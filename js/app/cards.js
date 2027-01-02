// One framed work with its label. opts.list is the set the viewer steps through.
import { esc } from './text.js?v=839d6f4fe4';
import { $, el } from './dom.js?v=839d6f4fe4';
import { roomById } from './collection.js?v=839d6f4fe4';
import { frameFor, paintInto } from './pictures.js?v=839d6f4fe4';
import { lazy, reveal } from './observers.js?v=839d6f4fe4';
import { openViewer } from './viewer.js?v=839d6f4fe4';

export function makeCard(p, i, opts) {
  const c = el('div', 'card');
  c.dataset.key = p.custom ? 'c:' + p.id : p.t;
  c.innerHTML = `<div class="frame ${frameFor(p)}"><div class="mat"><div class="art"><img alt="" decoding="async" draggable="false"></div></div></div>
    ${p.custom && p.introOk ? '<span class="tag">Open to introductions</span>' : ''}
    <button type="button" class="plaque" aria-label="${esc('Open ' + p.t + ' by ' + p.artist.n)}"><strong>${esc(p.t)}</strong><span>${esc(p.artist.n)}</span><small>${esc(p.y)}</small></button>`;
  const art = $('.art', c), img = $('img', c);
  img.alt = p.t + ' by ' + p.artist.n;
  const rm = roomById(p.mv); if (rm && rm.fit === 'cover') art.classList.add('cover');
  lazy(c, () => paintInto(p, art, img, 500));
  if (p.custom) c.addEventListener('contextmenu', e => e.preventDefault());
  if (!opts.noReveal) reveal(c, (i % 6) * 55);
  const open = () => openViewer(p, opts.list);
  $('.frame', c).addEventListener('click', open);
  $('.plaque', c).addEventListener('click', open);
  return c;
}
