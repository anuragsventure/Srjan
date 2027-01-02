// The schedule of picture credits on the Legal page.
import { esc } from './text.js?v=eb5dd7d165';
import { ARTISTS as A, MANI, PAINTINGS as rows, wingOf } from './collection.js?v=eb5dd7d165';

const I = MANI || {};
const note = document.getElementById('creditsNote'), box = document.getElementById('creditList');
if (!rows.length) note.textContent = 'The schedule of credits is being prepared.';
else { note.hidden = true; fill(); }

function fill() {
  const licLink = function (c) { return c.licUrl ? '<a href="' + esc(c.licUrl) + '" target="_blank" rel="noopener">' + esc(c.lic) + '</a>' : esc(c.lic); };
  const srcLink = function (c) { return c.page ? '<a href="' + esc(c.page) + '" target="_blank" rel="noopener">Source</a>' + (/BY/.test(c.lic) && c.title ? '<br><small>' + esc(c.title) + '</small>' : '') : ''; }; /* the older licences ask for the title the photographer gave */
  const head = '<thead><tr><th>Picture</th><th>Creator</th><th>Credit</th><th>Licence</th><th>Source</th></tr></thead>';
  ['Art', 'Spaces', 'Design'].forEach(function (w) {
    const list = rows.filter(function (p) { return wingOf(p) === w; }).sort(function (a, b) { return a.t.localeCompare(b.t); });
    if (!list.length) return;
    let html = '<details><summary>' + w + ' (' + list.length + ' works)</summary><table class="credit-table">' + head + '<tbody>';
    list.forEach(function (p) {
      const a = A[p.a] || {}, c = window.SrjanCredit('p:' + p.t, I['p:' + p.t], a.n);
      html += '<tr><td data-l="Picture">' + esc(p.t) + '</td><td data-l="Creator">' + esc(a.n || '') + '</td><td data-l="Credit">' + esc(c.by) + '</td><td data-l="Licence">' + licLink(c) + '</td><td data-l="Source">' + srcLink(c) + '</td></tr>';
    });
    box.insertAdjacentHTML('beforeend', html + '</tbody></table></details>');
  });
  const ports = Object.keys(I).filter(function (k) { return k.indexOf('a:') === 0; }).sort();
  if (ports.length) {
    let ph = '<details><summary>Portraits of creators (' + ports.length + ')</summary><table class="credit-table">' + head.replace('<th>Picture</th><th>Creator</th>', '<th>Portrait of</th><th></th>') + '<tbody>';
    ports.forEach(function (k) { const c = window.SrjanCredit(k, I[k], ''); ph += '<tr><td data-l="Portrait of">' + esc(k.slice(2)) + '</td><td></td><td data-l="Credit">' + esc(c.by) + '</td><td data-l="Licence">' + licLink(c) + '</td><td data-l="Source">' + srcLink(c) + '</td></tr>'; });
    box.insertAdjacentHTML('beforeend', ph + '</tbody></table></details>');
  }
}
