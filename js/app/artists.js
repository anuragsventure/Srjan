// The list of creators and the page of one creator.
import { esc } from './text.js?v=e665271050';
import { $, el } from './dom.js?v=e665271050';
import { ARTISTS, PAINTINGS } from './collection.js?v=e665271050';
import { frameFor, paintInto, resolveArtist, sized } from './pictures.js?v=e665271050';
import { lazy, reveal } from './observers.js?v=e665271050';
import { doClose, openOv } from './overlays.js?v=e665271050';
import { openViewer } from './viewer.js?v=e665271050';

function portraitInto(box, a) {
  box.innerHTML = `<span class="mono">${esc(a.n.replace(/^(Raja|J\. ?M\. ?W\.|J\.-A\.-D\.) /, '').charAt(0))}</span>`;
  if (!a.pw) return;
  resolveArtist(a).then(r => { if (!r) return; const im = new Image(); im.alt = a.n; im.onload = () => { box.innerHTML = ''; box.appendChild(im); }; im.src = sized(r.t0, 250); });
}
export function buildArtists() {
  const g = $('#artistsGrid');
  Object.keys(ARTISTS).forEach((k, i) => {
    const a = ARTISTS[k], works = PAINTINGS.filter(p => p.a === k); if (!works.length) return;
    const b = el('button', 'artist');
    b.innerHTML = `<div class="portrait"></div><div><strong>${esc(a.n)}</strong><small>${esc(a.life)}</small><em>${works.length} ${works.length === 1 ? 'work' : 'works'}</em></div>`;
    b.addEventListener('click', () => openArtist(k)); g.appendChild(b); reveal(b, (i % 4) * 50);
    const box = $('.portrait', b); box.innerHTML = `<span class="mono">${esc(a.n.charAt(0))}</span>`; lazy(b, () => portraitInto(box, a));
  });
}
export function openArtist(k) {
  const a = ARTISTS[k];
  $('#apName').textContent = a.n; $('#apLife').textContent = a.life; $('#apFrom').textContent = a.from; $('#apBio').textContent = a.bio;
  portraitInto($('#apPortrait'), a);
  const box = $('#apWorks'); box.innerHTML = '';
  const works = PAINTINGS.filter(p => p.a === k);
  works.forEach(p => {
    const b = el('button');
    b.innerHTML = `<div class="frame ${frameFor(p)}"><div class="mat"><div class="art"><img alt="${esc(p.t)}"></div></div></div><span>${esc(p.t)}<br><i>${esc(p.y)}</i></span>`;
    paintInto(p, $('.art', b), $('img', b), 500); b.onclick = () => openViewer(p, works); box.appendChild(b);
  });
  doClose($('#viewer')); doClose($('#exhibition'));
  openOv($('#artistPanel'));
}
