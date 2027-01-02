// The menu, the phone tab bar, keyboard shortcuts, and the pages: home, Art, Spaces and Design.
import { $, $$ } from './dom.js?v=839d6f4fe4';
import { applyClosed } from './backend.js?v=839d6f4fe4';
import { closeOv, currentRoute, doClose, openOv, setRoute, topOverlay } from './overlays.js?v=839d6f4fe4';
import { reveal } from './observers.js?v=839d6f4fe4';
import { renderWingPage, setWing } from './wings.js?v=839d6f4fe4';
import { openRoom } from './room.js?v=839d6f4fe4';
import { viewerKey } from './viewer.js?v=839d6f4fe4';
import { tourStep } from './tour.js?v=839d6f4fe4';
import { openApplication } from './host.js?v=839d6f4fe4';

const openSearch = () => openRoom({ all: true, search: true });
const nav = $('#nav'); let lastY = 0;
addEventListener('scroll', () => {
  const y = scrollY; nav.classList.toggle('solid', y > 40);
  nav.classList.toggle('hide', y > 500 && y > lastY + 6 && !$('#navlinks').classList.contains('open'));
  if (y < lastY - 6) nav.classList.remove('hide'); lastY = y;
}, { passive: true });
const menu = $('#menuBtn');
const closeMenu = () => { $('#navlinks').classList.remove('open'); menu.setAttribute('aria-expanded', false); };
menu.onclick = () => { const o = $('#navlinks').classList.toggle('open'); menu.setAttribute('aria-expanded', o); };
const hub = $('#artistHub');
/* while applications are closed the page says so, and gives the Instagram page as the way to reach Srjan */
export function openHub() { const shut = applyClosed(); $('#hubOpen').hidden = shut; $('#hubClosed').hidden = !shut; openOv(hub); }
$('#navHubM').onclick = e => { e.preventDefault(); closeMenu(); openHub(); };
$$('.opt', hub).forEach(b => b.addEventListener('click', () => { doClose(hub); openApplication(b.dataset.mode); }));
$$('#navlinks a').forEach(x => x.addEventListener('click', e => {
  closeMenu();
  if (x.id === 'navSearchM') { e.preventDefault(); openSearch(); }
  else if (x.dataset.route && location.hash.slice(1) === (x.getAttribute('href') || '').slice(1)) { e.preventDefault(); goto(x.dataset.route); }
}));
$('#navHub').onclick = openHub;
document.addEventListener('click', e => { if ($('#navlinks').classList.contains('open') && !e.target.closest('#navlinks, #menuBtn')) closeMenu(); });
$('#searchBtn').onclick = openSearch;
$('#favBtn').onclick = () => openRoom({ saved: true });
$('#footArtists').onclick = () => openOv($('#artistsIdx'));
$('#footHost').onclick = openHub;
document.addEventListener('click', e => {
  if (e.target.closest('[data-host]')) openHub();
});
/* pages: home (hero + exhibitions) and one page each for Art, Spaces and Design */
const ROUTES = { home: 1, exhibitions: 1, art: 'Art', spaces: 'Spaces', design: 'Design' };
export const isWingRoute = () => typeof ROUTES[currentRoute()] === 'string';
export function goto(r, opts) {
  opts = opts || {}; if (!(r in ROUTES)) r = 'home'; setRoute(r);
  const wingPage = typeof ROUTES[r] === 'string';
  $('#page-home').hidden = wingPage; $('#page-wing').hidden = !wingPage;
  if (wingPage) { setWing(ROUTES[r]); renderWingPage(); }
  $$('#navlinks a[data-route], #tabbar button[data-go]').forEach(n => n.classList.toggle('on', (n.dataset.route || n.dataset.go) === r));
  if (!opts.noScroll) { if (r === 'exhibitions') requestAnimationFrame(() => $('#exhibitions').scrollIntoView()); else window.scrollTo({ top: 0, behavior: 'instant' }); }
}
export const parseRoute = () => { const h = location.hash.slice(1); return h in ROUTES ? h : 'home'; };
const WORK_LINK = /#(painting|exhibition)-/;
addEventListener('hashchange', e => {
  if (WORK_LINK.test(location.hash)) return;
  if (WORK_LINK.test(e.oldURL) && parseRoute() === currentRoute()) return; /* a work was closed: the page under it stays where it was */
  goto(parseRoute());
});
$('#tabbar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const go = b.dataset.go, h = go === 'home' ? '' : '#' + go; if (location.hash === h || (!location.hash && go === 'home')) goto(go); else location.hash = h || '#home'; });
$$('.section-head').forEach(n => reveal(n, 0));

/* ───────── keys ───────── */
document.addEventListener('keydown', e => {
  const top = topOverlay();
  if (e.key === 'Escape' && top) { closeOv(top); return; }
  if (!top) { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); } return; }
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (top.id === 'viewer') viewerKey(e.key);
  else if (top.id === 'tour') { if (e.key === 'ArrowRight') tourStep(1); else if (e.key === 'ArrowLeft') tourStep(-1); }
});
