// Asking Srjan for an introduction to the creator of a work.
import { isEmail } from './text.js?v=caea941b6a';
import { $, $$, toast } from './dom.js?v=caea941b6a';
import { closeOv, openOv } from './overlays.js?v=caea941b6a';
import { Store } from './backend.js?v=caea941b6a';

let enqWork = null;
export function openEnquiry(p) {
  enqWork = p; $('#enqSub').textContent = `${p.t} by ${p.artist.n}`; $('#enqError').hidden = true; $('#enqForm').reset(); openOv($('#enquiry'));
}
$('#enqForm').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, err = $('#enqError'); err.hidden = true;
  if (f.website_url.value) return;
  const name = f.name.value.trim(), email = f.email.value.trim();
  $$('[aria-invalid]', f).forEach(n => n.removeAttribute('aria-invalid'));
  if (!name) { err.textContent = 'Please enter your name.'; err.hidden = false; f.name.setAttribute('aria-invalid', 'true'); f.name.focus(); return; }
  if (!isEmail(email)) { err.textContent = 'Please enter a valid email address.'; err.hidden = false; f.email.setAttribute('aria-invalid', 'true'); f.email.focus(); return; }
  const btn = $('button[type=submit]', f); btn.disabled = true; btn.textContent = 'Sending';
  try {
    await Store.enquire({ exhibitionId: enqWork.exId, exhibitionTitle: enqWork.exTitle, workId: String(enqWork.id), workTitle: enqWork.t, name, email, message: f.message.value.trim() });
    closeOv($('#enquiry')); toast(Store.demo ? 'Demo mode: request saved on this device' : 'Your request has been sent');
  } catch (x) { err.textContent = 'Sorry, the request could not be sent. Please try again.'; err.hidden = false; }
  btn.disabled = false; btn.textContent = 'Send request';
});
