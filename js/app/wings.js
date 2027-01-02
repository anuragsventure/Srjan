// The Art, Spaces and Design pages: one door for each room.
import { esc } from './text.js?v=ff6ee94a30';
import { $, el } from './dom.js?v=ff6ee94a30';
import { PAINTINGS, ROOMS, FEAT, MANI, byRoom, wingOf } from './collection.js?v=ff6ee94a30';
import { loadPicture, preview, resolvePainting, sized } from './pictures.js?v=ff6ee94a30';
import { applyClosed } from './backend.js?v=ff6ee94a30';
import { lazy, reveal } from './observers.js?v=ff6ee94a30';
import { openRoom } from './room.js?v=ff6ee94a30';

/* works by living creators, set once they have loaded */
export let SHOW = [];
export const setShowcase = list => { SHOW = list; };
let wing = 'Art';
export const setWing = w => { wing = w; };
const WING_PAGE = {
  Art: { route: 'art', title: 'Art', lede: 'Rooms of paintings, drawings and folk art, arranged by period and tradition. Step into a room to see its works and read their stories.' },
  Spaces: { route: 'spaces', title: 'Spaces', lede: 'Architecture from India and the world, and Living Spaces for modern featured homes.' },
  Design: { route: 'design', title: 'Design', lede: 'Rooms of furniture, objects and craft, arranged by period and tradition. Step into a room to see its works and read their stories.' }
};
$('#allWorksBtn').onclick = () => openRoom({ all: true, wing });
export function renderWingPage() {
  const info = WING_PAGE[wing];
  $('#wpTitle').textContent = info.title; $('#wpLede').textContent = info.lede;
  $('#allWorksBtn').textContent = `Browse all ${info.title} works`;
  $('#allWorksBtn').hidden = wing === 'Spaces';
  buildRooms();
}
/* the first work with a picture becomes the background of the door */
function lazyCover(b, list) {
  const bg = $('.room-bg', b), show = u => { bg.style.backgroundImage = `url("${u}")`; };
  for (const p of list) { const e = MANI['p:' + p.t], soft = e && preview(e.s + '-480.webp'); if (soft) { show(soft); break; } }
  lazy(b, async () => { for (const p of list.slice(0, 4)) { const rec = await resolvePainting(p); if (rec) { loadPicture(sized(rec.t0, 700), show); break; } } });
}
function buildRooms() {
  const g = $('#roomsGrid'); g.innerHTML = '';
  if (wing === 'Spaces') {
    const living = SHOW.filter(p => p.wing === 'Spaces');
    const arch = PAINTINGS.filter(p => wingOf(p) === 'Spaces');
    const doors = [
      { title: 'Architecture', yrs: 'India and the world', blurb: 'Historic and famous buildings: palaces, temples, havelis, forts, houses and landmarks.', count: arch.length + ' buildings', spec: { space: 'architecture' }, list: arch },
      { title: 'Living Spaces', yrs: 'Modern featured homes', blurb: 'Modern homes and interiors by living designers, featured only with permission.', count: living.length ? living.length + (living.length === 1 ? ' space' : ' spaces') : applyClosed() ? 'For creators: how to appear here' : 'Waiting for its first featured home', spec: { featured: true, wing: 'Spaces', space: 'living' }, list: living }
    ];
    doors.forEach((d, i) => {
      const b = el('button', 'room feature' + (d.list.length ? '' : ' opencall'));
      b.innerHTML = `<div class="room-bg"></div><span class="yrs">${esc(d.yrs)}</span><h3>${esc(d.title)}</h3><p>${esc(d.blurb)}</p><span class="count">${esc(d.count)}</span>`;
      b.addEventListener('click', () => openRoom(d.spec)); g.appendChild(b); reveal(b, i * 70);
      lazyCover(b, d.list);
    });
    return;
  }
  const order = ROOMS.filter(r => !r.hidden && (r.wing || 'Art') === wing).filter(r => byRoom(r.id).length > 0).sort((a, b) => { const k = r => r.id === 'Indian Masters' ? 0 : /^Bharat/.test(r.id) ? 1 : 2; return k(a) - k(b); });
  order.forEach((r, i) => {
    const list = byRoom(r.id), b = el('button', 'room' + (r.id === 'Indian Masters' ? ' feature' : ''));
    b.innerHTML = `<div class="room-bg"></div>${r.id === 'Indian Masters' ? '<span class="flag">Spotlight on India</span>' : ''}<span class="yrs">${esc(r.years)}</span><h3>${esc(r.name)}</h3><p>${esc(r.blurb)}</p><span class="count">${list.length} works</span>`;
    b.addEventListener('click', () => openRoom({ id: r.id }));
    g.appendChild(b); reveal(b, (i % 4) * 70);
    lazyCover(b, list);
  });
  const mine = SHOW.filter(p => p.wing === wing);
  const f = FEAT[wing], b = el('button', 'room' + (mine.length ? '' : ' opencall'));
  b.innerHTML = `<div class="room-bg"></div>${mine.length ? '' : `<span class="flag">${applyClosed() ? 'For creators' : 'Open call'}</span>`}<span class="yrs">${esc(f[1])}</span><h3>${esc(f[0])}</h3><p>${esc(f[2])}</p><span class="count">${mine.length ? mine.length + (mine.length === 1 ? ' work' : ' works') : applyClosed() ? 'How to appear here' : 'Be the first to appear'}</span>`;
  b.addEventListener('click', () => openRoom({ featured: true, wing })); g.appendChild(b); reveal(b, 0);
  const t = mine.length && (mine[0].thumb || mine[0].img); if (t) $('.room-bg', b).style.backgroundImage = `url("${t}")`;
}
