// The room page: a list of works with search, filters and sorting.
import { esc, norm } from './text.js?v=64bf9b3ba3';
import { $ } from './dom.js?v=64bf9b3ba3';
import { PAINTINGS, FEAT, akey, byRoom, roomById, wingOf } from './collection.js?v=64bf9b3ba3';
import { FILTERS, regionOf, typeOf } from './filters.js?v=64bf9b3ba3';
import { isOpen, openOv } from './overlays.js?v=64bf9b3ba3';
import { favs } from './favourites.js?v=64bf9b3ba3';
import { makeCard } from './cards.js?v=64bf9b3ba3';
import { applyClosed } from './backend.js?v=64bf9b3ba3';
import { SHOW } from './wings.js?v=64bf9b3ba3';
import { startGallery } from './gallery3d.js?v=64bf9b3ba3';
import { openHub } from './navigation.js?v=64bf9b3ba3';

let shown = [];
const CLOSED = Object.fromEntries([['Art', 'works by living artists'], ['Spaces', 'homes and interiors by living architects and designers'], ['Design', 'furniture, objects and textiles by living designers and makers']].map(([w, t]) => [w, `This room is for ${t}. Applications are closed at present.`]));
const R = { spec: null, base: [], q: '', artist: '', sort: 'curated', f1: '', f2: '', f3: '' };
function fillExtra(id, label, values, allLabel) {
  const wrap = $('#' + id + 'wrap'), sel = $('#' + id);
  const uniq = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  wrap.hidden = !uniq.length; $('#' + id + 'label').textContent = label;
  sel.innerHTML = `<option value="">${esc(allLabel)}</option>` + uniq.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
}
const activeFilters = () => FILTERS[R.spec.space] || FILTERS[R.wing] || [];
function setupFilters() {
  ['rf1','rf2','rf3'].forEach(id => { $('#' + id + 'wrap').hidden = true; $('#' + id).value = ''; });
  R.f1 = R.f2 = R.f3 = '';
  activeFilters().forEach(([label, group, all], i) => fillExtra('rf' + (i + 1), label, R.base.map(group), all));
}
function fillArtistSelect(base) {
  const sel = $('#rartist'), names = {}; base.forEach(p => { names[akey(p)] = p.artist.n; });
  const keys = Object.keys(names).sort((x, y) => names[x].localeCompare(names[y]));
  sel.innerHTML = '<option value="">All Creators</option>' + keys.map(k => `<option value="${esc(k)}">${esc(names[k])}</option>`).join('');
}
export function openRoom(spec) {
  R.spec = spec; R.q = ''; R.artist = ''; R.sort = 'curated'; R.f1 = R.f2 = R.f3 = ''; R.wing = spec.wing || (spec.space ? 'Spaces' : '');
  $('#rq').value = ''; $('#rsort').value = 'curated';
  const note = $('#rmNote'); note.hidden = true;
  if (spec.id) {
    const r = roomById(spec.id); R.base = byRoom(r.id); R.wing = r.wing || 'Art';
    $('#rmEyebrow').textContent = (r.wing || 'Art') + ' Room'; $('#rmTitle').textContent = r.name; $('#rmYears').textContent = r.years; $('#rmBlurb').textContent = r.blurb;
    if (r.note) { note.innerHTML = r.note.split('\n\n').map(t => `<p>${esc(t)}</p>`).join(''); note.hidden = false; }
  } else if (spec.space === 'architecture') {
    const rank = { 'Buildings of the World': 0, 'Indian Heritage': 1, 'Homes of India': 2, 'Temples of India': 3, 'Forts and Tombs': 4, 'Stepwells and Observatories': 5, 'Historic Interiors': 6 };
    R.base = PAINTINGS.filter(p => wingOf(p) === 'Spaces').slice().sort((a, b) => (rank[a.mv] ?? 9) - (rank[b.mv] ?? 9) || a.id - b.id);
    $('#rmEyebrow').textContent = 'Spaces'; $('#rmTitle').textContent = 'Architecture'; $('#rmYears').textContent = 'India and the world'; $('#rmBlurb').textContent = 'Historic and famous buildings from India, Europe, the Americas, Asia and beyond. Filter by region, building type or era.';
  } else if (spec.featured) {
    const f = FEAT[spec.wing || 'Art']; R.base = SHOW.filter(p => p.wing === (spec.wing || 'Art'));
    $('#rmEyebrow').textContent = f[1]; $('#rmTitle').textContent = f[0]; $('#rmYears').textContent = ''; $('#rmBlurb').textContent = f[2];
  } else if (spec.saved) {
    R.base = PAINTINGS.filter(p => favs.has(p.t));
    $('#rmEyebrow').textContent = 'My Collection'; $('#rmTitle').textContent = 'Saved Works'; $('#rmYears').textContent = ''; $('#rmBlurb').textContent = 'Paintings you have saved on this device.';
  } else {
    R.base = spec.wing ? PAINTINGS.filter(p => wingOf(p) === spec.wing) : PAINTINGS.slice();
    $('#rmEyebrow').textContent = spec.search ? 'Search' : 'Srjan'; $('#rmTitle').textContent = spec.wing ? `All ${spec.wing} Works` : 'All Works'; $('#rmYears').textContent = ''; $('#rmBlurb').textContent = spec.wing ? `Every ${spec.wing} work on Srjan, ${R.base.length} in all.` : `Every work on Srjan, ${PAINTINGS.length} in all.`;
  }
  $('#rmYears').hidden = !$('#rmYears').textContent;
  fillArtistSelect(R.spec.saved ? PAINTINGS : R.base); setupFilters();
  applyRoom();
  if (!isOpen($('#room'))) openOv($('#room')); else $('#room').scrollTop = 0;
  if (spec.search) setTimeout(() => $('#rq').focus(), 350);
}
function applyRoom() {
  const base = R.spec.saved ? PAINTINGS.filter(p => favs.has(p.t)) : R.base, q = norm(R.q.trim());
  const extra = activeFilters().map(([, group], i) => [group, R['f' + (i + 1)]]), extraOk = p => extra.every(([group, want]) => !want || group(p) === want);
  const list = base.filter(p => (!R.artist || akey(p) === R.artist) && extraOk(p) && (!q || q.split(/\s+/).every(w => norm([p.hay, p.loc, p.med, regionOf(p), typeOf(p)].join(' ')).includes(w))));
  const s = R.sort;
  if (s === 'old') list.sort((a, b) => a.yr - b.yr); else if (s === 'new') list.sort((a, b) => b.yr - a.yr);
  else if (s === 'artist') list.sort((a, b) => a.artist.n.localeCompare(b.artist.n) || a.yr - b.yr); else if (s === 'title') list.sort((a, b) => a.t.localeCompare(b.t));
  shown = list;
  const grid = $('#rmGrid'); grid.innerHTML = '';
  const frag = document.createDocumentFragment(); list.forEach((p, i) => frag.appendChild(makeCard(p, i, { list }))); grid.appendChild(frag);
  $('#rmEmpty').hidden = list.length > 0;
  const openCall = !!(R.spec.featured && !base.length), noSaved = !!(R.spec.saved && !base.length);
  $('#rmEmptyText').textContent = openCall ? applyClosed() ? CLOSED[R.spec.wing || 'Art'] : `No featured work yet. This room is for living creators in the ${R.spec.wing || 'Art'} wing. Apply to be the first to appear here.` : noSaved ? 'You have not saved any works yet. Use Save on any work.' : 'No works match your search.';
  $('#rmReset').hidden = openCall || noSaved; $('#rmApply').hidden = !openCall; $('#rmApply').textContent = applyClosed() ? 'How to Feature Your Work' : 'Apply to Be Featured'; $('#room .toolbar').hidden = openCall; const cr = $('#room .cr-note'); if (cr) cr.hidden = openCall;
  $('#rmCount').textContent = list.length ? `${list.length} ${list.length === 1 ? 'work' : 'works'}` : '';
  $('#rmTour').hidden = list.length < 2;
  $('#favCount').textContent = favs.size;
}
let rqt;
$('#rq').addEventListener('input', e => { clearTimeout(rqt); rqt = setTimeout(() => { R.q = e.target.value; applyRoom(); }, 160); });
$('#rartist').onchange = e => { R.artist = e.target.value; applyRoom(); };
$('#rsort').onchange = e => { R.sort = e.target.value; applyRoom(); };
['f1', 'f2', 'f3'].forEach(f => { $('#r' + f).onchange = e => { R[f] = e.target.value; applyRoom(); }; });
$('#rmApply').onclick = () => openHub();
$('#rmReset').onclick = () => { R.q = R.artist = R.f1 = R.f2 = R.f3 = ''; $('#rq').value = ''; $('#rartist').value = ''; ['rf1','rf2','rf3'].forEach(id => $('#' + id).value = ''); applyRoom(); };
$('#rmTour').onclick = () => startGallery({ title: $('#rmTitle').textContent, works: shown });

/* called when a work is saved or removed while the Saved page is open */
export const refreshSavedRoom = () => { if (R.spec && R.spec.saved && !$('#room').hidden) applyRoom(); };
