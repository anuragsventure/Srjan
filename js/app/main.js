// Starts the site: the Enter page, shared links, and building the home page.
import { $ } from './dom.js?v=97021ab28f';
import { MANI, PAINTINGS } from './collection.js?v=97021ab28f';
import { Store, applyClosed } from './backend.js?v=97021ab28f';
import { releaseLazy } from './observers.js?v=97021ab28f';
import { buildArtists } from './artists.js?v=97021ab28f';
import { buildFeatured, buildReel } from './hero.js?v=97021ab28f';
import { saveFavs } from './favourites.js?v=97021ab28f';
import { openViewer } from './viewer.js?v=97021ab28f';
import { communityEx, curatedEx, exhibitionById, openExhibition, showExhibitions, showcaseWorks } from './exhibitions.js?v=97021ab28f';
import { goto, isWingRoute, parseRoute } from './navigation.js?v=97021ab28f';
import { renderWingPage, setShowcase } from './wings.js?v=97021ab28f';

function dust() {
  const cv = $('#dust'); if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cx = cv.getContext('2d'); let W, H;
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; }; size(); addEventListener('resize', size);
  const P = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.8 + .3, v: Math.random() * .35 + .08, a: Math.random() * .7 + .2, d: Math.random() * 6 }));
  (function loop(t) {
    if ($('#intro').classList.contains('gone')) return; cx.clearRect(0, 0, W, H);
    P.forEach(p => { p.y -= p.v; p.x += Math.sin(t / 1800 + p.d) * .25; if (p.y < -5) { p.y = H + 5; p.x = Math.random() * W; } cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fillStyle = `rgba(232,200,120,${p.a * (.6 + .4 * Math.sin(t / 700 + p.d))})`; cx.fill(); });
    requestAnimationFrame(loop);
  })(0);
}
function openGate() { releaseLazy(); $('#intro').classList.add('gone'); document.body.classList.remove('locked'); try { sessionStorage.setItem('srjan.entered', '1'); } catch (e) { } }
/* The visitor always presses Enter first when opening the link. A shared link to one work or exhibition opens it right after Enter. */
let deepLink = false;
function enter() { openGate(); if (deepLink) { deepLink = false; handleHash(); } }

function handleHash() {
  let m = /^#painting-([a-z0-9-]+)$/.exec(location.hash);
  /* a link carries the name of the work. Older links carried a list position, which still opens the work at that position. */
  const hit = m && (PAINTINGS.find(x => x.slug === m[1]) || (/^\d+$/.test(m[1]) ? PAINTINGS[+m[1]] : null));
  if (hit) { openGate(); openViewer(hit, PAINTINGS); return true; }
  m = /^#exhibition-(.+)$/.exec(location.hash);
  if (m) { const ex = exhibitionById(m[1]); if (ex) { openGate(); openExhibition(ex); return true; } }
  return false;
}

/* ───────── init ───────── */
async function init() {
  window.__srjanReady = true;
  $('#enter').onclick = enter;
  if (!MANI) { $('#enter').onclick = () => openGate(); return; } /* no saved picture list: show nothing rather than unchecked pictures */
  $('#yr').textContent = new Date().getFullYear();
  buildArtists(); buildFeatured(); saveFavs(); goto(parseRoute(), { noScroll: true });
  /* the self playing wall starts after the featured work has loaded, so the two do not compete for the network */
  const fi = $('#featuredImg img'); let reelStarted = false; const startReel = () => { if (!reelStarted) { reelStarted = true; releaseLazy(); buildReel(); } };
  /* its address is set a moment after this, so "complete" cannot be asked here: a picture without an address counts as complete */
  fi.addEventListener('load', startReel); fi.addEventListener('error', startReel); setTimeout(startReel, 4000);
  showExhibitions(curatedEx());
  if (applyClosed()) document.body.classList.add('no-apply');
  $('#enter').onclick = enter;
  /* Every new visit starts at the Enter page. In the same tab it is not asked again: reload, the Back button, another link. */
  let seen = false; try { seen = sessionStorage.getItem('srjan.entered') === '1'; } catch (e) { }
  if (seen) { openGate(); handleHash(); }
  else { deepLink = /^#(painting|exhibition)-/.test(location.hash); dust(); }
  try { const all = await Store.listApproved(); const works = showcaseWorks(all); setShowcase(works); if (works.length && isWingRoute()) renderWingPage(); showExhibitions(communityEx(all).concat(curatedEx())); } catch (e) { showExhibitions(curatedEx(), true); /* offline or not configured */ }
}
init().catch(e => { console.error(e); const b = $('#enter'); if (b) b.onclick = openGate; });
