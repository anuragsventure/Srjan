// Zooming and moving the picture in the viewer: buttons, wheel, drag, pinch and double tap.
import { $ } from './dom.js?v=839d6f4fe4';

export const vImg = $('#vImg'), vWrap = $('#vWrap');
const Z = { z: 1, x: 0, y: 0 };
export const isZoomed = () => Z.z !== 1;
function applyZoom(anim) {
  const w = vImg.clientWidth, h = vImg.clientHeight, mx = Math.max(0, (w * Z.z - w) / 2), my = Math.max(0, (h * Z.z - h) / 2);
  Z.x = Math.max(-mx, Math.min(mx, Z.x)); Z.y = Math.max(-my, Math.min(my, Z.y));
  vImg.style.transition = anim === false ? 'none' : ''; vImg.style.transform = `translate(${Z.x}px,${Z.y}px) scale(${Z.z})`;
  vWrap.classList.toggle('zoomed', Z.z > 1);
}
export function resetZoom() { Z.z = 1; Z.x = Z.y = 0; applyZoom(); }
export function zoomBy(f) { Z.z = Math.max(1, Math.min(5, Z.z * f)); if (Z.z === 1) Z.x = Z.y = 0; applyZoom(); }
$('#zIn').onclick = () => zoomBy(1.5); $('#zOut').onclick = () => zoomBy(1 / 1.5); $('#zReset').onclick = resetZoom;
$('#vStage').addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.18 : 1 / 1.18); }, { passive: false });
const ptrs = new Map(); let drag = null, moved = false, pinch = null, lastTap = 0;
const pdist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
vWrap.addEventListener('pointerdown', e => {
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { vWrap.setPointerCapture(e.pointerId); } catch (x) { }
  if (ptrs.size === 1) { drag = { x: e.clientX, y: e.clientY, ox: Z.x, oy: Z.y }; moved = false; }
  else if (ptrs.size === 2) { pinch = { d: pdist(), z: Z.z }; drag = null; moved = true; }
});
vWrap.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2 && pinch) { Z.z = Math.max(1, Math.min(5, pinch.z * pdist() / pinch.d)); if (Z.z === 1) Z.x = Z.y = 0; applyZoom(false); return; }
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
  if (Z.z > 1) { vWrap.classList.add('drag'); Z.x = drag.ox + dx; Z.y = drag.oy + dy; applyZoom(false); }
});
const endPtr = e => {
  const was = ptrs.size; ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (!ptrs.size) {
    vWrap.classList.remove('drag');
    if (e.type === 'pointerup' && !moved && was === 1) {
      const now = Date.now(), dbl = now - lastTap < 320; lastTap = now;
      if (e.pointerType === 'mouse' || dbl) { if (Z.z > 1) resetZoom(); else { Z.z = 2.4; applyZoom(); } }
    }
    drag = null;
  }
};
vWrap.addEventListener('pointerup', endPtr); vWrap.addEventListener('pointercancel', endPtr);
