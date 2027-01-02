// Pages that open over the site: focus, the Back button, and the address of what is open.
import { $, $$ } from './dom.js?v=c5bcf7527f';

const stack = []; let lastFocus = null, hist = 0; const openers = new Map(), hiding = new Map();
/* a page can leave a function here to be run when it closes */
export const whenClosed = {};
/* a page that is closing is not hidden yet, so ask this and not "hidden" */
export const isOpen = node => stack.includes(node);
export const topOverlay = () => stack[stack.length - 1];
export function openOv(node) {
  if (!stack.length) lastFocus = document.activeElement;
  if (!openers.has(node)) openers.set(node, document.activeElement);
  if (!stack.includes(node)) stack.push(node);
  if (hist < stack.length) { try { history.pushState({ srjan: 1 }, ''); hist++; } catch (e) { } }
  clearTimeout(hiding.get(node)); /* opened again while it was still closing: the old timer must not hide it */
  node.hidden = false; node.scrollTop = 0;
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!isOpen(node)) return; node.classList.add('open'); focusInside(node, 5); }));
  document.body.classList.add('locked');
}
/* a page cannot take the focus while it is still invisible, so this tries for a few frames after it starts to open */
function focusInside(node, tries) {
  const c = $('.close', node); if (!c || topOverlay() !== node || node.contains(document.activeElement)) return;
  c.focus({ preventScroll: true });
  if (document.activeElement !== c && tries) requestAnimationFrame(() => focusInside(node, tries - 1));
}
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
/* keep Tab inside the open page, and inside the Enter page before it is dismissed */
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const intro = $('#intro'), top = stack[stack.length - 1] || (intro && !intro.classList.contains('gone') ? intro : null);
  if (!top) return;
  const items = $$(FOCUSABLE, top).filter(n => n.offsetParent !== null || n === document.activeElement);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (!top.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
export function doClose(node) {
  if (!node || node.hidden) return;
  node.classList.remove('open');
  const i = stack.indexOf(node); if (i > -1) stack.splice(i, 1);
  if (whenClosed[node.id]) whenClosed[node.id]();
  if (node.id === 'viewer' || node.id === 'exhibition') clearHash();
  const back = openers.get(node); openers.delete(node);
  if (!stack.length) document.body.classList.remove('locked');
  const target = stack.length ? null : (back && document.contains(back) ? back : lastFocus);
  if (target && target.focus) { try { target.focus({ preventScroll: true }); } catch (e) { } }
  hiding.set(node, setTimeout(() => { if (!node.classList.contains('open')) node.hidden = true; }, 520));
}
let backTimer, lateBack = false;
/* closing from a button or Escape goes through history so the phone Back button stays in step */
export function closeOv(node) {
  if (!node || node.hidden) return;
  if (stack[stack.length - 1] === node && hist >= stack.length) {
    clearTimeout(backTimer); history.back();
    /* if the browser is slow to go back, close now, and do not let the late answer close whatever is open by then */
    backTimer = setTimeout(() => { if (stack.includes(node)) { lateBack = true; doClose(node); setTimeout(() => { lateBack = false; }, 2000); } }, 350);
  } else doClose(node);
}
addEventListener('popstate', () => {
  clearTimeout(backTimer); hist = Math.max(0, hist - 1);
  if (lateBack) { lateBack = false; return; }
  while (stack.length > hist) doClose(stack[stack.length - 1]);
});
let route = 'home';
export const currentRoute = () => route;
export const setRoute = r => { route = r; };
const routeHash = () => route === 'home' ? '' : '#' + route;
export const clearHash = () => { try { if (/^#(painting|exhibition)-/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search + routeHash()); } catch (e) { } };
export const setHash = h => { try { history.replaceState(history.state, '', h); } catch (e) { } };
document.addEventListener('click', e => {
  const c = e.target.closest('[data-close]'); if (c) { closeOv(c.closest('.overlay')); return; }
  if (e.target.classList && e.target.classList.contains('overlay') && ['viewer', 'artistPanel', 'exhibition', 'enquiry', 'artistHub'].includes(e.target.id)) closeOv(e.target);
});
