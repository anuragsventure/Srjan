/* Srjan gallery engine (no dependencies) */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const enc = encodeURIComponent;
  const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const safeUrl = u => { u = (u || '').trim(); if (!u) return ''; if (/^https?:\/\//i.test(u)) return u; if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(u)) return 'https://' + u; return ''; };

  /* images.js (built by _work/tools/build-images.mjs) lists every picture saved on this site. When it exists, a work without a picture is not shown. */
  const MANI = window.IMGS && Object.keys(window.IMGS).length ? window.IMGS : null;
  if (!MANI) { addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.setAttribute('role', 'alert'); d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:999;padding:14px 18px;background:#1c1915;color:#f6efe0;text-align:center;font:15px/1.4 sans-serif'; d.textContent = 'The pictures could not be loaded. Please refresh the page.'; document.body.appendChild(d); }); }
  const NOW = Date.now();
  /* works still in copyright in India (Copyright Act 1957, section 22) carry an "after" date and stay hidden until then */
  const PAINTINGS = window.PAINTINGS.filter(p => !(p.after && NOW < Date.parse(p.after))).filter(p => MANI && MANI['p:' + p.t]);
  const ROOMS = window.ROOMS, ARTISTS = window.ARTISTS, Store = window.SrjanStore;

  const slugOf = t => norm(t).replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  /* ───────── prepare collection ───────── */
  PAINTINGS.forEach((p, i) => {
    p.id = i; p.slug = slugOf(p.t); p.artist = ARTISTS[p.a];
    const m = /\d{4}/.exec(p.y);
    if (m) p.yr = +m[0]; else { const c = /(\d{1,2})(st|nd|rd|th) century/.exec(p.y); p.yr = c ? (+c[1] - 1) * 100 + 50 : 1000; }
    p.hay = norm([p.t, p.artist.n, p.med, p.loc, p.mv, p.s, p.y].join(' '));
  });
  const byRoom = id => PAINTINGS.filter(p => p.mv === id);
  const akey = p => p.a || ('c:' + p.artist.n);
  const byTitle = t => PAINTINGS.find(p => p.t === t);
  const wingOf = p => { const r = ROOMS.find(x => x.id === p.mv); return (r && r.wing) || p.wing || 'Art'; };
  const LINKMAP = {};
  (window.LINKS || []).forEach(([x, y, why]) => { (LINKMAP[x] = LINKMAP[x] || []).push({ t: y, why }); (LINKMAP[y] = LINKMAP[y] || []).push({ t: x, why }); });
  const WALKLIST = (window.WALK || []).map(t => PAINTINGS.find(p => p.t === t)).filter(Boolean);
  const FEAT = {
    Art: ['Featured Artists', 'Artists of today', 'Contemporary paintings by living artists, reviewed by our curators.'],
    Spaces: ['Living Spaces', 'Modern featured homes', 'Modern homes and interiors by living designers, featured only with permission and reviewed by our curators.'],
    Design: ['Featured Designers', 'Makers of today', 'Furniture, objects and textiles by living designers and makers.']
  };

  /* ───────── picture records: only from the saved list (images.js). There is no live search. ───────── */
  function resolveRecord(key) {
    const e = MANI && MANI[key];
    if (!e) return Promise.resolve(null);
    return Promise.resolve(key[0] === 'a' ? { t0: e.s + '-320.webp', o: null, page: e.page } : { t0: e.s + '-1080.webp', o: null, w: e.w, h: e.h, page: e.page });
  }
  const resolvePainting = p => p.custom
    ? Promise.resolve(p.img ? { t0: p.thumb || p.img, o: p.img } : null)
    : resolveRecord('p:' + p.t);
  const resolveArtist = a => resolveRecord('a:' + a.n);
  const sized = (u, w) => {
    const m = u && /^(img\/w\/.+)-(480|720|1080|1600)\.webp$/.exec(u);
    if (m) return m[1] + '-' + (w <= 420 ? 480 : w <= 800 ? 720 : w <= 1200 ? 1080 : 1600) + '.webp';
    return (u && u.includes('/thumb/')) ? u.replace(/\/\d+px-/, `/${w}px-`) : u;
  };

  const fallbackNode = p => el('div', 'fallback-art', `<small>IMAGE UNAVAILABLE</small><span>${esc(p.t)}</span><small>${esc(p.artist.n.toUpperCase())}</small>`);
  async function paintInto(p, art, img, width) {
    const r = await resolvePainting(p);
    if (!r) { art.classList.add('fail'); art.appendChild(fallbackNode(p)); return null; }
    img.decoding = 'async'; img.onload = () => art.classList.add('ok');
    img.onerror = () => { if (img.src !== r.t0) img.src = r.t0; else { art.classList.add('fail'); art.appendChild(fallbackNode(p)); } };
    img.src = sized(r.t0, width);
    return r;
  }

  /* ───────── observers ───────── */
  const lazyIOs = new Map();
  const lazyIOFor = root => {
    let io = lazyIOs.get(root);
    if (!io) { io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { io.unobserve(en.target); const f = en.target._lazy; if (f) f(); } }), { root, rootMargin: '1200px 0px' }); lazyIOs.set(root, io); }
    return io;
  };
  /* the node is usually added to the page a moment after this call, so the page it sits in is looked up just after */
  const lazy = (node, fn) => { node._lazy = fn; Promise.resolve().then(() => lazyIOFor(node.closest('.overlay') || null).observe(node)); };
  const revealIO = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); } }), { threshold: .08, rootMargin: '0px 0px -4% 0px' });
  const reveal = (node, delay) => { node.classList.add('reveal'); node.style.transitionDelay = (delay || 0) + 'ms'; revealIO.observe(node); };

  /* ───────── overlays ───────── */
  const stack = []; let lastFocus = null, hist = 0; const openers = new Map();
  function openOv(node) {
    if (!stack.length) lastFocus = document.activeElement;
    if (!openers.has(node)) openers.set(node, document.activeElement);
    if (!stack.includes(node)) stack.push(node);
    if (hist < stack.length) { try { history.pushState({ srjan: 1 }, ''); hist++; } catch (e) { } }
    node.hidden = false; node.scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('open')));
    document.body.classList.add('locked');
    const c = $('.close', node); if (c) c.focus({ preventScroll: true });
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
  function doClose(node) {
    if (!node || node.hidden) return;
    node.classList.remove('open');
    const i = stack.indexOf(node); if (i > -1) stack.splice(i, 1);
    if (node.id === 'tour') stopTour(); if (node.id === 'g3') cancelAnimationFrame(G.raf);
    if (node.id === 'viewer' || node.id === 'exhibition') clearHash();
    const back = openers.get(node); openers.delete(node);
    if (!stack.length) document.body.classList.remove('locked');
    const target = stack.length ? null : (back && document.contains(back) ? back : lastFocus);
    if (target && target.focus) { try { target.focus({ preventScroll: true }); } catch (e) { } }
    setTimeout(() => { if (!node.classList.contains('open')) node.hidden = true; }, 520);
  }
  /* closing from a button or Escape goes through history so the phone Back button stays in step */
  function closeOv(node) {
    if (!node || node.hidden) return;
    if (stack[stack.length - 1] === node && hist >= stack.length) {
      history.back();
      setTimeout(() => { if (stack.includes(node)) { hist = Math.max(0, hist - 1); doClose(node); } }, 350); /* if the browser ignored Back */
    } else doClose(node);
  }
  addEventListener('popstate', () => { hist = Math.max(0, hist - 1); while (stack.length > hist) doClose(stack[stack.length - 1]); });
  let route = 'home';
  const routeHash = () => route === 'home' ? '' : '#' + route;
  const clearHash = () => { try { if (/^#(painting|exhibition)-/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search + routeHash()); } catch (e) { } };
  const setHash = h => { try { history.replaceState(history.state, '', h); } catch (e) { } };
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-close]'); if (c) { closeOv(c.closest('.overlay')); return; }
    if (e.target.classList && e.target.classList.contains('overlay') && ['viewer', 'artistPanel', 'exhibition', 'enquiry', 'artistHub'].includes(e.target.id)) closeOv(e.target);
  });
  let tt; function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); }

  /* ───────── state ───────── */
  const favsIn = store.get('srjan.favs', []);
  let favs = new Set(Array.isArray(favsIn) ? favsIn.filter(x => typeof x === 'string' && x.length < 200) : []);
  let favsOk = true;
  const saveFavs = () => { favsOk = store.set('srjan.favs', [...favs]); $('#favCount').textContent = favs.size; };
  let view = PAINTINGS.slice();

  /* wooden and gilt frames, chosen by room so each wing has its own character */
  const FRAME = { 'Indian Heritage': 'f-oak', 'Wonders of the World': 'f-black', 'Objects and Furniture': 'f-walnut', 'Pattern and Craft': 'f-oak', 'Renaissance': 'f-gilt', 'Baroque & Golden Age': 'f-walnut', 'Romantic & Neoclassical': 'f-gilt', 'Impressionism': 'f-oak', 'Post-Impressionism': 'f-oak', 'Modern & Surrealism': 'f-black', 'Indian Masters': 'f-walnut', 'East Asian': 'f-black', 'Bharat Courts': 'f-gilt', 'Bharat Walls': 'f-oak', 'Victorian Dreams': 'f-gilt', 'Temples of India': 'f-oak', 'Forts and Tombs': 'f-walnut', 'Stepwells and Observatories': 'f-oak', 'Buildings of the World': 'f-black', 'Textiles of India': 'f-walnut', 'Craft Treasures': 'f-oak' };
  const CYCLE = ['f-black', 'f-oak', 'f-walnut'];
  const frameFor = p => p.custom ? CYCLE[[...String(p.exId)].reduce((a, c) => a + c.charCodeAt(0), 0) % 3] : (FRAME[p.mv] || 'f-oak');

  /* ───────── cards ───────── */
  function makeCard(p, i, opts = {}) {
    const c = el('div', 'card');
    c.dataset.key = p.custom ? 'c:' + p.id : p.t;
    const saved = !p.custom && favs.has(p.t);
    c.innerHTML = `<div class="frame ${frameFor(p)}"><div class="mat"><div class="art"><img alt="" decoding="async" draggable="false"></div></div></div>
      ${p.custom && p.introOk ? '<span class="tag">Open to introductions</span>' : ''}
      ${p.custom ? '' : `<button type="button" class="save ${saved ? 'on' : ''}" aria-pressed="${saved}" aria-label="Save ${esc(p.t)}">${saved ? 'Saved' : 'Save'}</button>`}
      <button type="button" class="plaque" aria-label="${esc('Open ' + p.t + ' by ' + p.artist.n)}"><strong>${esc(p.t)}</strong><span>${esc(p.artist.n)}</span><small>${esc(p.y)}</small></button>`;
    const art = $('.art', c), img = $('img', c);
    img.alt = p.t + ' by ' + p.artist.n;
    const rm = ROOMS.find(r => r.id === p.mv); if (rm && rm.fit === 'cover') art.classList.add('cover');
    lazy(c, () => paintInto(p, art, img, 500));
    if (p.custom) c.addEventListener('contextmenu', e => e.preventDefault());
    if (!opts.noReveal) reveal(c, (i % 6) * 55);
    const open = () => openViewer(p, opts.list || view);
    $('.frame', c).addEventListener('click', open);
    $('.plaque', c).addEventListener('click', open);
    const sv = $('.save', c); if (sv) sv.addEventListener('click', e => { e.stopPropagation(); toggleFav(p); });
    return c;
  }
  function toggleFav(p) {
    const on = !favs.has(p.t); on ? favs.add(p.t) : favs.delete(p.t); saveFavs();
    $$('.card').forEach(c => { if (c.dataset.key === p.t) { const b = $('.save', c); if (b) { b.classList.toggle('on', on); b.textContent = on ? 'Saved' : 'Save'; b.setAttribute('aria-pressed', on); } } });
    syncViewerFav(); toast(!favsOk ? 'Your browser is blocking storage, so this is kept only until you close the page.' : on ? 'Saved to your collection' : 'Removed from your collection');
    if (R.spec && R.spec.saved && !$('#room').hidden) applyRoom();
  }

  /* ───────── rooms ───────── */
  let SHOW = [], wing = 'Art';
  const WING_PAGE = {
    Art: { route: 'art', title: 'Art', lede: 'Rooms of paintings, drawings and folk art, arranged by period and tradition. Step into a room to see its works and read their stories.' },
    Spaces: { route: 'spaces', title: 'Spaces', lede: 'Architecture from India and the world, and Living Spaces for modern featured homes.' },
    Design: { route: 'design', title: 'Design', lede: 'Rooms of furniture, objects and craft, arranged by period and tradition. Step into a room to see its works and read their stories.' }
  };
  function renderWingPage() {
    const info = WING_PAGE[wing];
    $('#wpTitle').textContent = info.title; $('#wpLede').textContent = info.lede;
    $('#allWorksBtn').textContent = `Browse all ${info.title} works`;
    $('#allWorksBtn').hidden = wing === 'Spaces';
    buildRooms();
  }
  function buildRooms() {
    const g = $('#roomsGrid'); g.innerHTML = '';
    if (wing === 'Spaces') {
      const living = SHOW.filter(p => p.wing === 'Spaces');
      const arch = PAINTINGS.filter(p => wingOf(p) === 'Spaces');
      const doors = [
        { title: 'Architecture', yrs: 'India and the world', blurb: 'Historic and famous buildings: palaces, temples, havelis, forts, houses and landmarks.', count: arch.length + ' buildings', spec: { space: 'architecture' }, list: arch },
        { title: 'Living Spaces', yrs: 'Modern featured homes', blurb: 'Modern homes and interiors by living designers, featured only with permission.', count: living.length ? living.length + (living.length === 1 ? ' space' : ' spaces') : 'Waiting for its first featured home', spec: { featured: true, wing: 'Spaces', space: 'living' }, list: living }
      ];
      doors.forEach((d, i) => {
        const b = el('button', 'room feature');
        b.innerHTML = `<div class="room-bg"></div><span class="yrs">${esc(d.yrs)}</span><h3>${esc(d.title)}</h3><p>${esc(d.blurb)}</p><span class="count">${esc(d.count)}</span>`;
        b.addEventListener('click', () => openRoom(d.spec)); g.appendChild(b); reveal(b, i * 70);
        lazy(b, async () => { for (const p of d.list.slice(0, 4)) { const rec = await resolvePainting(p); if (rec) { $('.room-bg', b).style.backgroundImage = `url("${sized(rec.t0, 700)}")`; break; } } });
      });
    }
    if (wing === 'Spaces') return;
    const order = ROOMS.filter(r => !r.hidden && (r.wing || 'Art') === wing).filter(r => byRoom(r.id).length > 0).sort((a, b) => { const k = r => r.id === 'Indian Masters' ? 0 : /^Bharat/.test(r.id) ? 1 : 2; return k(a) - k(b); });
    order.forEach((r, i) => {
      const list = byRoom(r.id), b = el('button', 'room' + (r.id === 'Indian Masters' ? ' feature' : ''));
      b.innerHTML = `<div class="room-bg"></div>${r.id === 'Indian Masters' ? '<span class="flag">Spotlight on India</span>' : ''}<span class="yrs">${esc(r.years)}</span><h3>${esc(r.name)}</h3><p>${esc(r.blurb)}</p><span class="count">${list.length} works</span>`;
      b.addEventListener('click', () => openRoom({ id: r.id }));
      g.appendChild(b); reveal(b, (i % 4) * 70);
      lazy(b, async () => { for (const p of list.slice(0, 4)) { const rec = await resolvePainting(p); if (rec) { $('.room-bg', b).style.backgroundImage = `url("${sized(rec.t0, 700)}")`; break; } } });
    });
    const mine = SHOW.filter(p => p.wing === wing);
    if (wing !== 'Spaces') {
      const f = FEAT[wing], b = el('button', 'room' + (mine.length ? '' : ' opencall'));
      b.innerHTML = `<div class="room-bg"></div>${mine.length ? '' : '<span class="flag">Open call</span>'}<span class="yrs">${esc(f[1])}</span><h3>${esc(f[0])}</h3><p>${esc(f[2])}</p><span class="count">${mine.length ? mine.length + (mine.length === 1 ? ' work' : ' works') : 'Be the first to appear'}</span>`;
      b.addEventListener('click', () => openRoom({ featured: true, wing })); g.appendChild(b); reveal(b, 0);
      const t = mine.length && (mine[0].thumb || mine[0].img); if (t) $('.room-bg', b).style.backgroundImage = `url("${t}")`;
    }
  }
  const R = { spec: null, base: [], q: '', artist: '', sort: 'curated', f1: '', f2: '', f3: '' };
  const regionOf = p => { const s = norm([p.loc, p.t, p.artist && p.artist.from].join(' ')); if (/india|delhi|jaipur|rajasthan|kerala|tamil|gujarat|maharashtra|uttar|madhya|odisha|karnataka|telangana|west bengal|punjab|haryana|assam|goa|kashmir|ladakh|bihar|jharkhand|chhattisgarh|uttarakhand|himachal|andhra|mumbai|kolkata|chennai|hyderabad|ahmedabad|varanasi|lucknow|agra|mysore|udaipur|jodhpur|jaisalmer|bikaner|amer|chettinad|hampi|khajuraho|konark|puri|madurai|thanjavur|sanchi|ellora|ajanta|fatehpur|golconda|bijapur|mandu|orchha|gwalior|kutch|paithan|patan|kolhapur/.test(s)) return 'India'; if (/france|paris|spain|italy|rome|germany|england|london|britain|netherlands|dutch|austria|vienna|portugal|greece|turkey|istanbul|czech|poland|hungary|belgium|switzerland|denmark|sweden|norway|finland|ireland|scotland|wales|europe/.test(s)) return 'Europe'; if (/america|united states|usa|new york|chicago|california|mexico|peru|brazil|canada|argentina|chile/.test(s)) return 'Americas'; if (/china|japan|korea|thailand|cambodia|indonesia|java|bali|vietnam|myanmar|nepal|bhutan|sri lanka|iran|persia|iraq|egypt|morocco|uzbekistan|samarkand|asia/.test(s)) return 'Asia and beyond'; return 'World'; };
  const typeOf = p => { const s = norm([p.t, p.mv, p.med].join(' ')); if (/temple|stupa|mosque|church|cathedral|monastery|shrine/.test(s)) return 'Temples and sacred places'; if (/fort|palace|mahal|haveli|mansion|castle/.test(s)) return 'Palaces, forts and havelis'; if (/stepwell|observator|bridge|station|tomb|mausoleum/.test(s)) return 'Stepwells, tombs and landmarks'; if (/house|home|bungalow|villa|interior|room|hall|courtyard/.test(s)) return 'Homes and interiors'; return 'Great buildings'; };
  const eraOf = p => p.yr < 1500 ? 'Before 1500' : p.yr < 1800 ? '1500 to 1799' : p.yr < 1900 ? '1800 to 1899' : '1900 onward';
  const roomOf = p => { const s = norm([p.t, p.med, p.s].join(' ')); if (/living|drawing|lounge/.test(s)) return 'Living room'; if (/bedroom/.test(s)) return 'Bedroom'; if (/kitchen|dining/.test(s)) return 'Kitchen and dining'; if (/courtyard|terrace|balcony|garden/.test(s)) return 'Courtyard and outdoors'; return 'Whole home'; };
  const cityOf = p => (p.loc || '').split(',')[0].trim() || 'Not stated';
  const styleOf = p => p.med || p.mv || 'Featured';
  function fillExtra(id, label, values, allLabel) {
    const wrap = $('#' + id + 'wrap'), sel = $('#' + id);
    const uniq = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
    wrap.hidden = !uniq.length; $('#' + id + 'label').textContent = label;
    sel.innerHTML = `<option value="">${esc(allLabel)}</option>` + uniq.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
  }
  function setupSpaceFilters() {
    ['rf1','rf2','rf3'].forEach(id => { $('#' + id + 'wrap').hidden = true; $('#' + id).value = ''; });
    R.f1 = R.f2 = R.f3 = '';
    if (R.spec.space === 'architecture') {
      fillExtra('rf1', 'Region', R.base.map(regionOf), 'All regions');
      fillExtra('rf2', 'Building type', R.base.map(typeOf), 'All building types');
      fillExtra('rf3', 'Era', R.base.map(eraOf), 'All eras');
    } else if (R.spec.space === 'living') {
      fillExtra('rf1', 'Room', R.base.map(roomOf), 'All rooms');
      fillExtra('rf2', 'City', R.base.map(cityOf), 'All cities');
      fillExtra('rf3', 'Style', R.base.map(styleOf), 'All styles');
    } else if (R.wing === 'Art') {
      fillExtra('rf1', 'Period', R.base.map(eraOf), 'All periods');
      fillExtra('rf2', 'Region', R.base.map(regionOf), 'All regions');
      fillExtra('rf3', 'Medium', R.base.map(x => x.med), 'All mediums');
    } else if (R.wing === 'Design') {
      fillExtra('rf1', 'Category', R.base.map(x => x.mv), 'All categories');
      fillExtra('rf2', 'Material', R.base.map(x => x.med), 'All materials');
      fillExtra('rf3', 'Region', R.base.map(regionOf), 'All regions');
    }
  }
  function fillArtistSelect(base) {
    const sel = $('#rartist'), names = {}; base.forEach(p => { names[akey(p)] = p.artist.n; });
    const keys = Object.keys(names).sort((x, y) => names[x].localeCompare(names[y]));
    sel.innerHTML = '<option value="">All creators</option>' + keys.map(k => `<option value="${esc(k)}">${esc(names[k])}</option>`).join('');
  }
  function openRoom(spec) {
    R.spec = spec; R.q = ''; R.artist = ''; R.sort = 'curated'; R.f1 = R.f2 = R.f3 = ''; R.wing = spec.wing || (spec.space ? 'Spaces' : '');
    $('#rq').value = ''; $('#rsort').value = 'curated';
    const note = $('#rmNote'); note.hidden = true;
    if (spec.id) {
      const r = ROOMS.find(x => x.id === spec.id); R.base = byRoom(r.id); R.wing = r.wing || 'Art';
      $('#rmEyebrow').textContent = (r.wing || 'Art') + ' room'; $('#rmTitle').textContent = r.name; $('#rmYears').textContent = r.years; $('#rmBlurb').textContent = r.blurb;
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
      $('#rmEyebrow').textContent = 'My collection'; $('#rmTitle').textContent = 'Saved works'; $('#rmYears').textContent = ''; $('#rmBlurb').textContent = 'Paintings you have saved on this device.';
    } else {
      R.base = spec.wing ? PAINTINGS.filter(p => wingOf(p) === spec.wing) : PAINTINGS.slice();
      $('#rmEyebrow').textContent = spec.search ? 'Search' : 'Srjan'; $('#rmTitle').textContent = spec.wing ? `All ${spec.wing} works` : 'All works'; $('#rmYears').textContent = ''; $('#rmBlurb').textContent = spec.wing ? `Every ${spec.wing} work on Srjan, ${R.base.length} in all.` : `Every work on Srjan, ${PAINTINGS.length} in all.`;
    }
    $('#rmYears').hidden = !$('#rmYears').textContent;
    fillArtistSelect(R.spec.saved ? PAINTINGS : R.base); setupSpaceFilters();
    applyRoom();
    if ($('#room').hidden) openOv($('#room')); else $('#room').scrollTop = 0;
    if (spec.search) setTimeout(() => $('#rq').focus(), 350);
  }
  function applyRoom() {
    const base = R.spec.saved ? PAINTINGS.filter(p => favs.has(p.t)) : R.base, q = norm(R.q.trim());
    const extraOk = p => R.spec.space === 'architecture'
      ? (!R.f1 || regionOf(p) === R.f1) && (!R.f2 || typeOf(p) === R.f2) && (!R.f3 || eraOf(p) === R.f3)
      : R.spec.space === 'living'
        ? (!R.f1 || roomOf(p) === R.f1) && (!R.f2 || cityOf(p) === R.f2) && (!R.f3 || styleOf(p) === R.f3)
        : R.wing === 'Art'
          ? (!R.f1 || eraOf(p) === R.f1) && (!R.f2 || regionOf(p) === R.f2) && (!R.f3 || p.med === R.f3)
          : R.wing === 'Design'
            ? (!R.f1 || p.mv === R.f1) && (!R.f2 || p.med === R.f2) && (!R.f3 || regionOf(p) === R.f3)
            : true;
    const list = base.filter(p => (!R.artist || akey(p) === R.artist) && extraOk(p) && (!q || q.split(/\s+/).every(w => norm([p.hay, p.loc, p.med, regionOf(p), typeOf(p)].join(' ')).includes(w))));
    const s = R.sort;
    if (s === 'old') list.sort((a, b) => a.yr - b.yr); else if (s === 'new') list.sort((a, b) => b.yr - a.yr);
    else if (s === 'artist') list.sort((a, b) => a.artist.n.localeCompare(b.artist.n) || a.yr - b.yr); else if (s === 'title') list.sort((a, b) => a.t.localeCompare(b.t));
    view = list;
    const grid = $('#rmGrid'); grid.innerHTML = '';
    const frag = document.createDocumentFragment(); list.forEach((p, i) => frag.appendChild(makeCard(p, i, { list }))); grid.appendChild(frag);
    $('#rmEmpty').hidden = list.length > 0;
    const openCall = !!(R.spec.featured && !base.length), noSaved = !!(R.spec.saved && !base.length);
    $('#rmEmptyText').textContent = openCall ? R.spec.space === 'living' ? 'This room is waiting for its first featured home. Modern spaces will appear here only with designer, photographer or owner permission.' : `No featured work yet. This room is for living creators in the ${R.spec.wing || 'Art'} wing. Apply to be the first to appear here.` : noSaved ? 'You have not saved any works yet. Use Save on any work.' : 'No works match your search.';
    $('#rmReset').hidden = openCall || noSaved; $('#rmApply').hidden = !openCall; $('#room .toolbar').hidden = openCall;
    $('#rmCount').textContent = list.length ? `${list.length} ${list.length === 1 ? 'work' : 'works'}` : '';
    $('#rmTour').hidden = list.length < 2;
    $('#favCount').textContent = favs.size;
  }
  $('#rq').addEventListener('input', e => { clearTimeout(rqt); rqt = setTimeout(() => { R.q = e.target.value; applyRoom(); }, 160); });
  let rqt;
  $('#rartist').onchange = e => { R.artist = e.target.value; applyRoom(); };
  $('#rsort').onchange = e => { R.sort = e.target.value; applyRoom(); };
  $('#rf1').onchange = e => { R.f1 = e.target.value; applyRoom(); };
  $('#rf2').onchange = e => { R.f2 = e.target.value; applyRoom(); };
  $('#rf3').onchange = e => { R.f3 = e.target.value; applyRoom(); };
  $('#rmApply').onclick = () => openHub();
  $('#rmReset').onclick = () => { R.q = R.artist = R.f1 = R.f2 = R.f3 = ''; $('#rq').value = ''; $('#rartist').value = ''; ['rf1','rf2','rf3'].forEach(id => $('#' + id).value = ''); applyRoom(); };
  $('#rmTour').onclick = () => startGallery({ title: $('#rmTitle').textContent, works: view });

  /* ───────── masters ───────── */
  function portraitInto(box, a) {
    box.innerHTML = `<span class="mono">${esc(a.n.replace(/^(Raja|J\. ?M\. ?W\.|J\.-A\.-D\.) /, '').charAt(0))}</span>`;
    if (!a.pw) return;
    resolveArtist(a).then(r => { if (!r) return; const im = new Image(); im.alt = a.n; im.onload = () => { box.innerHTML = ''; box.appendChild(im); }; im.src = sized(r.t0, 250); });
  }
  function buildArtists() {
    const g = $('#artistsGrid');
    Object.keys(ARTISTS).forEach((k, i) => {
      const a = ARTISTS[k], works = PAINTINGS.filter(p => p.a === k); if (!works.length) return;
      const b = el('button', 'artist');
      b.innerHTML = `<div class="portrait"></div><div><strong>${esc(a.n)}</strong><small>${esc(a.life)}</small><em>${works.length} ${works.length === 1 ? 'work' : 'works'}</em></div>`;
      b.addEventListener('click', () => openArtist(k)); g.appendChild(b); reveal(b, (i % 4) * 50);
      const box = $('.portrait', b); box.innerHTML = `<span class="mono">${esc(a.n.charAt(0))}</span>`; lazy(b, () => portraitInto(box, a));
    });
  }
  function openArtist(k) {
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

  /* ───────── viewer ───────── */
  const V = { p: null, list: [], z: 1, x: 0, y: 0 };
  const vImg = $('#vImg'), vWrap = $('#vWrap');
  function openViewer(p, list) {
    V.list = list && list.includes(p) ? list : [p];
    if ($('#viewer').hidden) openOv($('#viewer'));
    loadViewer(p);
  }
  function loadViewer(p) {
    V.p = p; resetZoom();
    const cu = !!p.custom;
    $('#vFrame').className = 'frame frame-view ' + frameFor(p);
    if (cu && !p.showcase) setHash('#exhibition-' + p.exId); else if (!cu) setHash('#painting-' + p.slug); else clearHash();
    const room = ROOMS.find(r => r.id === p.mv);
    $('#vRoom').textContent = cu ? p.exTitle : (room ? room.name : p.mv);
    $('#vTitle').textContent = p.t;
    const ab = $('#vArtist'); ab.textContent = p.artist.n; ab.classList.toggle('plain', cu && (!V.canOpenEx || !!p.showcase));
    $('#vYears').textContent = cu ? p.artist.from : `${p.artist.life}, ${p.artist.from}`;
    $('#vDateRow').hidden = !p.y; $('#vDate').textContent = p.y || ''; $('#vMedRow').hidden = !p.med; $('#vMed').textContent = p.med || '';
    $('#vDimRow').hidden = !(cu && p.dimensions); $('#vDim').textContent = p.dimensions || '';
    $('#vLoc').textContent = cu ? 'Exhibited on Srjan' : p.loc;
    const text = cu ? p.s : p.s;
    $('#vStoryHead').textContent = cu ? 'About the work' : 'The story'; $('#vStory').textContent = text; $('#vStory').hidden = !text; $('#vStoryHead').hidden = !text;
    $('#vLookBox').hidden = !p.lc; if (p.lc) $('#vLook').textContent = p.lc;
    const lk = cu ? [] : (LINKMAP[p.t] || []).map(x => ({ p: byTitle(x.t), why: x.why })).filter(x => x.p);
    const ll = $('#vLinkList'); ll.innerHTML = ''; $('#vLinks').hidden = !lk.length;
    lk.forEach(x => {
      const b = el('button', 'link-item'); b.innerHTML = `<span class="li-img"><img alt=""></span><span><strong>${esc(x.p.t)}</strong><small>${esc(x.p.artist.n)}</small><em>${esc(x.why)}</em></span>`;
      resolvePainting(x.p).then(r => { if (r) $('img', b).src = sized(r.t0, 250); });
      b.onclick = () => { V.list = [x.p, ...lk.map(y => y.p).filter(q => q !== x.p), p]; loadViewer(x.p); };
      ll.appendChild(b);
    });
    $('#vSale').hidden = !(cu && p.introOk);
    const rn = $('#vRights'); rn.hidden = !cu; if (cu) rn.textContent = `Copyright ${p.artist.n}.${p.credit ? ' Photography: ' + p.credit + '.' : ''} All rights reserved. This image may not be copied or reused without written permission.`;
    $('#vFav').hidden = cu; $('#vWiki').hidden = cu; $('#vOrig').hidden = cu;
    const i = V.list.indexOf(p); $('#vCount').textContent = V.list.length > 1 ? `${i + 1} of ${V.list.length}` : '';
    $('#vPrev').hidden = $('#vNext').hidden = V.list.length < 2;
    $('#viewer').scrollTop = 0; syncViewerFav();
    $('#vWiki').href = 'https://en.wikipedia.org/w/index.php?search=' + enc(p.t + ' ' + p.artist.n); $('#vOrig').removeAttribute('href');
    $('#vCredit').hidden = true; vImg.classList.remove('on'); vImg.removeAttribute('src'); vImg.alt = `${p.t} by ${p.artist.n}`;
    $('#vFallback').hidden = true; $('#vSpin').classList.remove('off');
    resolvePainting(p).then(r => {
      if (V.p !== p) return;
      if (!r) return vFail(p);
      if (r.page) $('#vWiki').href = r.page; if (r.o) $('#vOrig').href = r.o; else $('#vOrig').hidden = true;
      const cr = $('#vCredit'), mi = MANI && MANI['p:' + p.t];
      if (mi && !cu && mi.lic) { const c = window.SrjanCredit('p:' + p.t, mi, p.artist && p.artist.n); cr.innerHTML = `Credit: ${esc(c.by)}. Licence: ${c.licUrl ? `<a href="${esc(c.licUrl)}" target="_blank" rel="noopener">${esc(c.lic)}</a>` : esc(c.lic)}. Source: <a href="${esc(c.page)}" target="_blank" rel="noopener">Wikimedia Commons</a>. Resized for display and, in some views, cropped to fit.`; cr.hidden = false; } else cr.hidden = true;
      vImg.onload = () => { if (V.p === p) { vImg.classList.add('on'); $('#vSpin').classList.add('off'); } };
      vImg.onerror = () => { if (vImg.src !== r.t0) vImg.src = r.t0; else vFail(p); };
      vImg.src = cu ? (p.img || r.t0) : sized(r.t0, innerWidth > 900 ? 1600 : 1080);
    });
    [-1, 1].forEach(d => { const n = V.list[(i + d + V.list.length) % V.list.length]; if (n && !n.custom) resolvePainting(n); });
  }
  function vFail(p) {
    $('#vSpin').classList.add('off'); const f = $('#vFallback'); f.hidden = false;
    f.innerHTML = `<small>IMAGE UNAVAILABLE</small><span>${esc(p.t)}</span><small>${esc(p.artist.n.toUpperCase())}</small>`;
  }
  const step = d => { const i = V.list.indexOf(V.p); loadViewer(V.list[(i + d + V.list.length) % V.list.length]); };
  function syncViewerFav() { if (!V.p || V.p.custom) return; const on = favs.has(V.p.t), b = $('#vFav'); b.classList.toggle('on', on); b.textContent = on ? 'Saved' : 'Save'; }
  $('#vPrev').onclick = () => step(-1); $('#vNext').onclick = () => step(1);
  $('#vFav').onclick = () => V.p && !V.p.custom && toggleFav(V.p);
  $('#vArtist').onclick = () => { const p = V.p; if (p.custom) { if (!p.showcase && V.canOpenEx !== false) { const ex = EX.find(x => x.id === p.exId); if (ex) openExhibition(ex); } } else openArtist(p.a); };
  $('#vShare').onclick = async () => {
    const h = V.p.custom ? (V.p.showcase ? '' : '#exhibition-' + V.p.exId) : '#painting-' + V.p.slug, url = location.origin + location.pathname + h;
    try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { window.prompt('Copy this link:', url); }
  };
  $('#vEnquire').onclick = () => { if (V.p && V.p.custom) openEnquiry(V.p); };
  vWrap.addEventListener('contextmenu', e => { if (V.p && V.p.custom) e.preventDefault(); });

  function applyZoom(anim) {
    const w = vImg.clientWidth, h = vImg.clientHeight, mx = Math.max(0, (w * V.z - w) / 2), my = Math.max(0, (h * V.z - h) / 2);
    V.x = Math.max(-mx, Math.min(mx, V.x)); V.y = Math.max(-my, Math.min(my, V.y));
    vImg.style.transition = anim === false ? 'none' : ''; vImg.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.z})`;
    vWrap.classList.toggle('zoomed', V.z > 1);
  }
  function resetZoom() { V.z = 1; V.x = V.y = 0; applyZoom(); }
  function zoomBy(f) { V.z = Math.max(1, Math.min(5, V.z * f)); if (V.z === 1) V.x = V.y = 0; applyZoom(); }
  $('#zIn').onclick = () => zoomBy(1.5); $('#zOut').onclick = () => zoomBy(1 / 1.5); $('#zReset').onclick = resetZoom;
  $('#vStage').addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.18 : 1 / 1.18); }, { passive: false });
  const ptrs = new Map(); let drag = null, moved = false, pinch = null, lastTap = 0;
  const pdist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  vWrap.addEventListener('pointerdown', e => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { vWrap.setPointerCapture(e.pointerId); } catch (x) { }
    if (ptrs.size === 1) { drag = { x: e.clientX, y: e.clientY, ox: V.x, oy: V.y }; moved = false; }
    else if (ptrs.size === 2) { pinch = { d: pdist(), z: V.z }; drag = null; moved = true; }
  });
  vWrap.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && pinch) { V.z = Math.max(1, Math.min(5, pinch.z * pdist() / pinch.d)); if (V.z === 1) V.x = V.y = 0; applyZoom(false); return; }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
    if (V.z > 1) { vWrap.classList.add('drag'); V.x = drag.ox + dx; V.y = drag.oy + dy; applyZoom(false); }
  });
  const endPtr = e => {
    const was = ptrs.size; ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (!ptrs.size) {
      vWrap.classList.remove('drag');
      if (e.type === 'pointerup' && !moved && was === 1) {
        const now = Date.now(), dbl = now - lastTap < 320; lastTap = now;
        if (e.pointerType === 'mouse' || dbl) { if (V.z > 1) resetZoom(); else { V.z = 2.4; applyZoom(); } }
      }
      drag = null;
    }
  };
  vWrap.addEventListener('pointerup', endPtr); vWrap.addEventListener('pointercancel', endPtr);
  let sx = null;
  $('#vStage').addEventListener('touchstart', e => { sx = e.touches.length === 1 && V.z === 1 ? e.touches[0].clientX : null; }, { passive: true });
  $('#vStage').addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 70 && V.list.length > 1) step(dx < 0 ? 1 : -1); }, { passive: true });

  /* ───────── exhibitions ───────── */
  let EX = [], exFilter = 'curated', exLoadFail = false;
  function curatedEx() {
    return window.EXHIBITIONS.map(e => ({ id: e.id, kind: 'curated', title: e.title, by: 'Curated by Srjan', tagline: e.tagline, text: e.text, works: e.works.map(byTitle).filter(Boolean), host: null, thread: !!e.thread })).filter(x => x.works.length >= 3);
  }
  function communityEx(list) {
    return list.filter(r => r.kind !== 'showcase').map(r => {
      const artist = { n: r.host.name, life: '', from: [r.host.city, r.host.country].filter(Boolean).join(', ') };
      const works = r.works.map(w => ({ custom: true, id: w.id, exId: r.id, exTitle: r.title, t: w.title, y: w.year || '', med: w.medium || '', dimensions: w.dimensions || '', s: w.description || '', credit: w.credit || '', introOk: w.introOk, img: w.img, thumb: w.thumb, artist }));
      return { id: r.id, kind: 'artist', wing: r.wing || 'Art', credits: r.credits || '', title: r.title, by: r.host.name, tagline: [r.category, artist.from].filter(Boolean).join(', '), text: r.statement, works, host: r.host, featured: r.featured, category: r.category, start: r.start, end: r.end };
    });
  }
  function showcaseWorks(list) {
    const out = [];
    list.filter(r => r.kind === 'showcase').forEach(r => {
      const artist = { n: r.host.name, life: '', from: [r.host.city, r.host.country].filter(Boolean).join(', ') };
      r.works.forEach(w => {
        const wg = r.wing || 'Art';
        const p = { custom: true, showcase: true, wing: wg, id: w.id, exId: r.id, exTitle: FEAT[wg][0], t: w.title, y: w.year || '', med: w.medium || '', dimensions: w.dimensions || '', s: w.description || '', credit: w.credit || '', introOk: w.introOk, img: w.img, thumb: w.thumb, artist };
        const m = /\d{4}/.exec(p.y); p.yr = m ? +m[0] : 0;
        p.hay = norm([p.t, artist.n, p.med, p.s, p.y].join(' '));
        out.push(p);
      });
    });
    return out;
  }
  const fmtDate = d => { try { return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return d; } };
  function exMeta(ex) {
    const bits = [`${ex.works.length} ${ex.works.length === 1 ? 'work' : 'works'}`];
    if (ex.category) bits.push(ex.category);
    if (ex.start && ex.end) bits.push(`${fmtDate(ex.start)} to ${fmtDate(ex.end)}`); else if (ex.start) bits.push('From ' + fmtDate(ex.start)); else if (ex.kind === 'curated') bits.push('Permanent exhibition');
    return bits.join(', ');
  }
  function renderEx() {
    const g = $('#exGrid'); g.innerHTML = '';
    const nA = EX.filter(e => e.kind === 'curated').length, nB = EX.filter(e => e.kind === 'artist').length;
    $('#nCurated').textContent = nA; $('#nArtist').textContent = nB;
    const list = EX.filter(e => e.kind === exFilter);
    list.forEach((ex, i) => {
      const b = el('button', 'ex-card');
      b.innerHTML = `<div class="ex-cover">${[0, 1, 2].map(() => '<div class="cell"><img alt="" decoding="async" draggable="false"></div>').join('')}</div>
        <div class="ex-info"><span class="eyebrow">${ex.thread ? 'Thread' : ex.kind === 'curated' ? 'Curated by Srjan' : 'Hosted by a creator, ' + esc(ex.wing || 'Art')}</span><h3>${esc(ex.title)}</h3><span class="by">${esc(ex.kind === 'curated' ? ex.tagline : 'By ' + ex.by)}</span><p>${esc(ex.text)}</p><span class="meta">${esc(exMeta(ex))}</span></div>`;
      $$('.cell', b).forEach((cell, k) => {
        const p = ex.works[k] || ex.works[0]; if (!p) return;
        lazy(cell, async () => { const r = await resolvePainting(p); if (!r) return; const im = $('img', cell); im.onload = () => cell.classList.add('ok'); im.src = sized(r.t0, 400); });
      });
      b.addEventListener('click', () => openExhibition(ex)); g.appendChild(b); reveal(b, (i % 3) * 70);
    });
    if (exFilter === 'artist' && !list.length) g.appendChild(el('p', 'ex-empty', exLoadFail ? 'Exhibitions hosted by creators could not be loaded. Please check your connection and try again later.' : 'This room is waiting for its first artist.<br><em>Artist exhibitions will open here soon.</em>'));
  }
  $('#exTabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; exFilter = b.dataset.k;
    $$('#exTabs button').forEach(c => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-selected', on); c.tabIndex = on ? 0 : -1; }); $('#exGrid').setAttribute('aria-labelledby', b.id); renderEx();
  });
  $('#exTabs').addEventListener('keydown', e => {
    const tabs = $$('#exTabs button'), i = tabs.indexOf(document.activeElement); if (i < 0) return;
    let j = -1; if (e.key === 'ArrowRight') j = (i + 1) % tabs.length; else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = tabs.length - 1;
    if (j > -1) { e.preventDefault(); tabs[j].focus(); tabs[j].click(); }
  });

  function hostCard(h) {
    const link = safeUrl(h.links);
    const wrap = $('#exHost');
    wrap.innerHTML = `<div class="top"><div class="portrait"></div><div><h3>${esc(h.name)}</h3><span class="where">${esc([h.city, h.country].filter(Boolean).join(', '))}</span></div></div>
      ${h.bio ? `<p>${esc(h.bio)}</p>` : ''}${link ? `<a href="${esc(link)}" target="_blank" rel="noopener nofollow">${esc(h.links)}</a>` : (h.links ? `<p>${esc(h.links)}</p>` : '')}`;
    const box = $('.portrait', wrap);
    if (h.portrait) { const im = new Image(); im.alt = h.name; im.onload = () => { box.innerHTML = ''; box.appendChild(im); }; im.src = h.portrait; box.innerHTML = `<span class="mono">${esc(h.name.charAt(0))}</span>`; }
    else box.innerHTML = `<span class="mono">${esc(h.name.charAt(0))}</span>`;
    wrap.hidden = false;
  }
  function openExhibition(ex) {
    G.cur = ex; $('#exWalk').hidden = !(ex.works && ex.works.length > 1);
    $('#exKind').textContent = ex.thread ? 'Thread, curated by Srjan' : ex.kind === 'curated' ? 'Exhibition' : (ex.wing || 'Art') + ' exhibition hosted by a creator';
    const cr = $('#exCredits'); cr.hidden = !ex.credits; if (ex.credits) $('#exCreditsText').textContent = ex.credits;
    $('#exTitle').textContent = ex.title; $('#exBy').textContent = ex.kind === 'curated' ? ex.by : 'By ' + ex.by;
    $('#exMeta').textContent = exMeta(ex); $('#exText').textContent = ex.text;
    if (ex.host) hostCard(ex.host); else $('#exHost').hidden = true;
    const rn = $('#exRights'); rn.hidden = ex.kind === 'curated'; if (ex.kind === 'artist') rn.textContent = `Works in this exhibition are the copyright of ${ex.by} and of any photographer, designer or maker credited. Reproduction or reuse without written permission is not allowed.`;
    const g = $('#exWorks'); g.innerHTML = '';
    ex.works.forEach((p, i) => g.appendChild(makeCard(p, i, { list: ex.works, noReveal: true })));
    doClose($('#viewer')); doClose($('#artistPanel'));
    if ($('#exhibition').hidden) openOv($('#exhibition')); else $('#exhibition').scrollTop = 0;
    setHash('#exhibition-' + ex.id);
  }
  /* viewer opened from an exhibition should not reopen it when the host name is tapped */
  const _openViewer = openViewer;
  openViewer = function (p, list) { V.canOpenEx = !($('#exhibition') && !$('#exhibition').hidden); _openViewer(p, list); };

  /* enquiry */
  let enqWork = null;
  function openEnquiry(p) {
    enqWork = p; $('#enqSub').textContent = `${p.t} by ${p.artist.n}`; $('#enqError').hidden = true; $('#enqForm').reset(); openOv($('#enquiry'));
  }
  $('#enqForm').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, err = $('#enqError'); err.hidden = true;
    if (f.website_url.value) return;
    const name = f.name.value.trim(), email = f.email.value.trim();
    $$('[aria-invalid]', f).forEach(n => n.removeAttribute('aria-invalid'));
    if (!name) { err.textContent = 'Please enter your name.'; err.hidden = false; f.name.setAttribute('aria-invalid', 'true'); f.name.focus(); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = 'Please enter a valid email address.'; err.hidden = false; f.email.setAttribute('aria-invalid', 'true'); f.email.focus(); return; }
    const btn = $('button[type=submit]', f); btn.disabled = true; btn.textContent = 'Sending';
    try {
      await Store.enquire({ exhibitionId: enqWork.exId, exhibitionTitle: enqWork.exTitle, workId: String(enqWork.id), workTitle: enqWork.t, name, email, message: f.message.value.trim() });
      closeOv($('#enquiry')); toast(Store.demo ? 'Demo mode: request saved on this device' : 'Your request has been sent');
    } catch (x) { err.textContent = 'Sorry, the request could not be sent. Please try again.'; err.hidden = false; }
    btn.disabled = false; btn.textContent = 'Send request';
  });


  function setCreditLine(node, p) {
    if (!node) return;
    const mi = MANI && !p.custom && MANI['p:' + p.t];
    if (!mi || !mi.lic) { node.textContent = ''; return; }
    const c = window.SrjanCredit('p:' + p.t, mi, p.artist && p.artist.n);
    node.innerHTML = `Credit: ${esc(c.by)}. Licence: ${esc(c.lic)}. <a href="legal.html#credits" target="_blank" rel="noopener">Image credits</a>`;
  }
  /* ───────── 3D gallery walk: paintings hang on one endless curved wall; swipe or drag to walk along it ───────── */
  const G = { list: [], pos: 0, target: 0, raf: 0, imgs: [], ex: null };
  const WALLS = [['Stone', '#d9d2c3', '#bdb4a2'], ['Sage', '#b9c4ad', '#97a58b'], ['Ink blue', '#2f3f57', '#1f2b3e'], ['Charcoal', '#3a3835', '#262523'], ['Terracotta', '#c98f73', '#a8715a']];
  const circ = (i, pos, n) => { let d = (i - pos) % n; if (d > n / 2) d -= n; if (d < -n / 2) d += n; return d; };
  function g3Draw() {
    const n = G.list.length, room = $('#g3Room'), cur = ((Math.round(G.pos) % n) + n) % n;
    const w = G.imgs.map(f => Math.max(160, f.firstChild.offsetWidth || 240)), gap = Math.max(22, Math.min(90, room.clientWidth * 0.055));
    const step = k => (w[((k % n) + n) % n] + w[(((k + 1) % n) + n) % n]) / 2 + gap; /* distance from picture k to the next one, so no two pictures can touch */
    const a = Math.floor(G.pos), f = G.pos - a, lo = -Math.floor((n - 1) / 2), hi = Math.ceil((n - 1) / 2), avg = w.reduce((s, v) => s + v, 0) / n + gap;
    const x = {}; x[0] = -f * step(a); for (let m = 1; m <= hi; m++) x[m] = (m === 1 ? (1 - f) * step(a) : x[m - 1] + step(a + m - 1));
    for (let m = -1; m >= lo; m--) x[m] = x[m + 1] - step(a + m);
    const shown = new Set();
    for (let m = lo; m <= hi; m++) {
      const i = (((a + m) % n) + n) % n, el = G.imgs[i], xx = x[m], d = xx / avg, ad = Math.abs(d); shown.add(i);
      if (ad > 3) { el.style.visibility = 'hidden'; continue; }
      el.style.visibility = 'visible';
      el.style.transform = `translate3d(${xx}px,0,${-ad * 120}px) rotateY(${Math.max(-1, Math.min(1, d)) * -26}deg) scale(${1 - Math.min(ad, 2) * 0.05})`;
      el.style.opacity = Math.max(0, 1 - Math.max(0, ad - 1.6) * 0.65); el.style.zIndex = String(100 - Math.round(ad * 10));
      el.classList.toggle('on', i === cur);
    }
    G.imgs.forEach((el, i) => { if (!shown.has(i)) el.style.visibility = 'hidden'; });
  }
  function g3Info() {
    const n = G.list.length, p = G.list[((Math.round(G.pos) % n) + n) % n];
    setCreditLine($('#g3Credit'), p); $('#g3Title').textContent = p.t; $('#g3Meta').textContent = `${p.artist ? p.artist.n : ''}${p.y ? ', ' + p.y : ''}`;
    [...$('#g3Dots').children].forEach((d, k) => d.classList.toggle('on', k === ((Math.round(G.pos) % n) + n) % n % 3));
  }
  function g3Animate() {
    cancelAnimationFrame(G.raf);
    const step = () => { const diff = G.target - G.pos; if (Math.abs(diff) < 0.002) { G.pos = G.target; g3Draw(); g3Info(); return; } G.pos += diff * 0.14; g3Draw(); G.raf = requestAnimationFrame(step); };
    G.raf = requestAnimationFrame(step);
  }
  function g3Go(k) { G.target = Math.round(G.target) + k; g3Animate(); g3Info(); }
  function startGallery(ex) {
    G.ex = ex; G.list = ex.works.slice(); if (G.list.length < 2) return;
    const wall = $('#g3Wall'); wall.innerHTML = ''; G.imgs = []; G.pos = G.target = 0;
    $('#g3Ex').textContent = ex.title;
    G.list.forEach(p => {
      const f = document.createElement('figure'); f.className = 'g3-art'; const im = document.createElement('img'); im.alt = p.t; im.draggable = false; im.onload = () => g3Draw(); f.appendChild(im);
      const sp = document.createElement('i'); sp.className = 'g3-spot'; f.appendChild(sp); wall.appendChild(f); G.imgs.push(f);
      resolvePainting(p).then(r => { if (r) im.src = sized(r.t0, 1080); });
    });
    const cc = $('#g3Colors'); cc.innerHTML = '';
    WALLS.forEach(([name, a, b], k) => { const bt = document.createElement('button'); bt.type = 'button'; bt.title = name; bt.setAttribute('aria-label', 'Wall colour ' + name); bt.style.background = a; bt.onclick = () => { $('#g3').style.setProperty('--wa', a); $('#g3').style.setProperty('--wb', b); $('#g3').classList.toggle('dark', k === 2 || k === 3); [...cc.children].forEach(x => x.classList.remove('on')); bt.classList.add('on'); }; cc.appendChild(bt); if (k === 0) bt.click(); });
    openOv($('#g3')); g3Draw(); g3Info();
  }
  (() => {
    const el = $('#g3'); let down = false, sx = 0, sp0 = 0, moved = 0, lastW = 0;
    el.addEventListener('pointerdown', e => { if (e.target.closest('.close,.g3-walls')) return; down = true; sx = e.clientX; sp0 = G.pos; moved = 0; cancelAnimationFrame(G.raf); });
    el.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx)); G.pos = sp0 - dx / Math.max(260, el.clientWidth * 0.42); G.target = G.pos; g3Draw(); });
    const end = () => { if (!down) return; down = false; G.target = Math.round(G.pos); g3Animate(); g3Info(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 25 && Date.now() - lastW > 450) { lastW = Date.now(); g3Go(e.deltaX > 0 ? 1 : -1); } }, { passive: true });
    el.addEventListener('dragstart', e => e.preventDefault());
    addEventListener('keydown', e => { if ($('#g3').hidden) return; if (e.key === 'ArrowRight') g3Go(1); else if (e.key === 'ArrowLeft') g3Go(-1); });
    $('#exWalk').onclick = () => { const id = location.hash.replace('#exhibition-', ''); const ex = G.cur || EX.find(x => x.id === id); if (ex) startGallery(ex); };
  })();
  /* ───────── guided tour ───────── */
  const T = { list: [], i: 0, dir: 1 };
  function startTour(list) { T.list = (list && list.length > 1 ? list : PAINTINGS).slice(); T.i = 0; T.dir = 1; openOv($('#tour')); showSlide(); }
  /* Pictures are fetched ahead of time and swapped in only when ready, so the frame never empties or flashes. */
  const tourPics = {};
  const tourFetch = src => tourPics[src] || (tourPics[src] = new Promise(res => { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => { }).then(() => res(src)) : res(src)); im.onerror = () => res(null); im.src = src; }));
  const tourSrc = p => resolvePainting(p).then(r => r ? { src: sized(r.t0, innerWidth > 900 ? 1600 : 1080), bg: sized(r.t0, 480), raw: r.t0 } : null);
  function showSlide() {
    const p = T.list[T.i], room = ROOMS.find(r => r.id === p.mv);
    $('.frame-tour').className = 'frame frame-tour ' + frameFor(p);
    $('#tRoom').textContent = room ? `${wingOf(p)}: ${room.name}` : ''; $('#tTitle').textContent = p.t; $('#tMeta').textContent = `${p.artist.n}, ${p.y}`; $('#tStory').textContent = p.s; setCreditLine($('#tCredit'), p);
    const img = $('#tImg'), fb = $('#tFallback'), art = $('.tour-art');
    if (art.offsetHeight) art.style.minHeight = art.offsetHeight + 'px'; /* hold the frame size until the next picture is ready */
    img.classList.remove('on'); fb.hidden = true; img.alt = p.t;
    tourSrc(p).then(async s => {
      if (T.list[T.i] !== p) return;
      if (!s) { art.style.minHeight = ''; img.removeAttribute('src'); fb.hidden = false; fb.innerHTML = `<small>IMAGE UNAVAILABLE</small><span>${esc(p.t)}</span>`; return; }
      const ok = await tourFetch(s.src); if (T.list[T.i] !== p) return;
      img.onerror = () => { if (img.src.indexOf(s.raw) < 0) img.src = s.raw; };
      img.onload = () => { if (T.list[T.i] !== p) return; art.style.minHeight = ''; requestAnimationFrame(() => img.classList.add('on')); };
      img.src = ok || s.raw; $('#tourBg').style.backgroundImage = `url("${s.bg}")`;
    });
    /* fetch the next two slides in advance */
    [1, 2].forEach(k => { const nx = T.list[(T.i + k) % T.list.length]; if (nx) tourSrc(nx).then(s => { if (s) { tourFetch(s.src); const b = new Image(); b.src = s.bg; } }); });
    [...$('#tDots').children].forEach((d, k) => d.classList.toggle('on', k === T.i % 3));
    const cap = $('.tour-caption'), st = $('.tour-stage'); [cap, st].forEach(el => { el.classList.remove('swL', 'swR'); void el.offsetWidth; el.classList.add(T.dir > 0 ? 'swL' : 'swR'); });
  }
  const tourStep = d => { T.dir = d; T.i = (T.i + d + T.list.length) % T.list.length; showSlide(); };
  const stopTour = () => { };
  /* Swipe (touch, pen or mouse drag) and sideways trackpad scroll. The tour never ends: after the last picture it returns to the first. */
  (() => {
    const el = $('#tour'); let sx = 0, sy = 0, on = false, t0 = 0, lastWheel = 0;
    el.addEventListener('pointerdown', e => { if (e.target.closest('.close') || (e.pointerType === 'mouse' && e.button !== 0)) return; on = true; sx = e.clientX; sy = e.clientY; t0 = Date.now(); });
    const end = e => { if (!on) return; on = false; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2 && Date.now() - t0 < 1800) { tourStep(dx < 0 ? 1 : -1); const h = $('#tHint'); if (h) h.style.opacity = '0'; } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { on = false; });
    el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 30 && Date.now() - lastWheel > 600) { lastWheel = Date.now(); tourStep(e.deltaX > 0 ? 1 : -1); } }, { passive: true });
    el.addEventListener('dragstart', e => e.preventDefault());
  })();

  /* ───────── keys ───────── */
  document.addEventListener('keydown', e => {
    const top = stack[stack.length - 1];
    if (e.key === 'Escape' && top) { closeOv(top); return; }
    if (!top) { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); openRoom({ all: true, search: true }); } return; }
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (top.id === 'viewer') {
      if (e.key === 'ArrowRight' && V.list.length > 1) step(1); else if (e.key === 'ArrowLeft' && V.list.length > 1) step(-1);
      else if (e.key === '+' || e.key === '=') zoomBy(1.5); else if (e.key === '-') zoomBy(1 / 1.5); else if (e.key === '0') resetZoom();
    } else if (top.id === 'tour') {
      if (e.key === 'ArrowRight') tourStep(1); else if (e.key === 'ArrowLeft') tourStep(-1); 
    }
  });

  /* ───────── hero reel: a soft, self playing gallery wall ───────── */
  function buildReel() {
    const box = $('#heroReel'); if (!box) return;
    const day = Math.floor(Date.now() / 864e5), all = PAINTINGS.filter(p => !p.custom);
    const pick = n => { const out = [], step = Math.max(1, Math.floor(all.length / n)); for (let i = 0; i < n && i * step < all.length; i++) out.push(all[(i * step + day * 3) % all.length]); return out; };
    const fill = (row, list) => {
      const mk = () => list.map(p => { const f = document.createElement('figure'); const im = new Image(); im.alt = ''; im.decoding = 'async'; im.loading = 'lazy'; im.draggable = false; { const mi = MANI['p:' + p.t]; if (mi && mi.w && mi.h) { im.width = mi.w; im.height = mi.h; } } f.appendChild(im); resolvePainting(p).then(r => { if (r) im.src = sized(r.t0, 480); else f.remove(); }); return f; });
      mk().forEach(f => row.appendChild(f)); mk().forEach(f => row.appendChild(f)); /* the list twice, so the loop has no seam */
    };
    const a = pick(9), b = pick(9).reverse();
    fill($('#reelA'), a); fill($('#reelB'), b);
  }
  /* ───────── hero featured ───────── */
  const POOL = ['Mona Lisa', 'The Starry Night', 'Girl with a Pearl Earring', 'The Birth of Venus', 'The Great Wave off Kanagawa', 'Liberty Leading the People', 'The Kiss', 'The Night Watch', 'Las Meninas', 'Water Lilies', 'Wanderer above the Sea of Fog', 'Impression, Sunrise', 'The Creation of Adam', 'The School of Athens', 'The Scream', 'Hunters in the Snow', 'Bani Thani', 'The Arnolfini Portrait', 'Galaxy of Musicians'];
  function buildFeatured() {
    const pool = PAINTINGS.filter(p => POOL.includes(p.t)), p = pool[Math.floor(Date.now() / 864e5) % pool.length];
    $('#featuredFrame').className = 'frame frame-lg ' + frameFor(p);
    const art = $('#featuredImg'), img = new Image(); img.alt = p.t; img.decoding = 'async'; { const mi = MANI['p:' + p.t]; if (mi && mi.w && mi.h) { img.width = mi.w; img.height = mi.h; } } art.appendChild(img);
    paintInto(p, art, img, 1080);
    $('#featuredTitle').textContent = p.t; $('#featuredMeta').textContent = `${p.artist.n}, ${p.y}`;
    const ft = $('#featured'); ft.onclick = () => openViewer(p, PAINTINGS);
    ft.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openViewer(p, PAINTINGS); } };
    const mi = MANI['p:' + p.t]; if (mi && mi.lic) { const c = window.SrjanCredit('p:' + p.t, mi, p.artist.n); const cl = $('#featuredCredit'); if (cl) cl.innerHTML = `Credit: ${esc(c.by)}. Licence: ${esc(c.lic)}. <a href="legal.html#credits">Image credits</a>`; }
  }

  /* ───────── navigation ───────── */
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
  const applyClosed = () => Store.demo && !/[?&]demo=1/.test(location.search);
  const openHub = () => { if (applyClosed()) return; openOv(hub); };
  $$('.opt', hub).forEach(b => b.addEventListener('click', () => { doClose(hub); window.SrjanHost && window.SrjanHost.open(b.dataset.mode); }));
  const openArtistsIdx = () => openOv($('#artistsIdx'));
  $$('#navlinks a').forEach(x => x.addEventListener('click', e => {
    closeMenu();
    if (x.id === 'navSearchM') { e.preventDefault(); openRoom({ all: true, search: true }); }
    else if (x.dataset.route && location.hash.slice(1) === (x.getAttribute('href') || '').slice(1)) { e.preventDefault(); goto(x.dataset.route); }
  }));
  $('#navHub').onclick = openHub;
  document.addEventListener('click', e => { if ($('#navlinks').classList.contains('open') && !e.target.closest('#navlinks, #menuBtn')) closeMenu(); });
  $('#searchBtn').onclick = () => openRoom({ all: true, search: true });
  $('#favBtn').onclick = () => openRoom({ saved: true });
  $('#allWorksBtn').onclick = () => openRoom({ all: true, wing });
  $('#footArtists').onclick = openArtistsIdx;
  $('#footHost').onclick = openHub;
  document.addEventListener('click', e => {
    if (e.target.closest('[data-host]')) openHub();
  });
  /* pages: home (hero + exhibitions) and one page each for Art, Spaces and Design */
  const ROUTES = { home: 1, exhibitions: 1, art: 'Art', spaces: 'Spaces', design: 'Design' };
  const isWingRoute = () => typeof ROUTES[route] === 'string';
  function goto(r, opts) {
    opts = opts || {}; if (!(r in ROUTES)) r = 'home'; route = r;
    const wingPage = typeof ROUTES[r] === 'string';
    $('#page-home').hidden = wingPage; $('#page-wing').hidden = !wingPage;
    if (wingPage) { wing = ROUTES[r]; renderWingPage(); }
    $$('#navlinks a[data-route], #tabbar button[data-go]').forEach(n => n.classList.toggle('on', (n.dataset.route || n.dataset.go) === r));
    if (!opts.noScroll) { if (r === 'exhibitions') requestAnimationFrame(() => $('#exhibitions').scrollIntoView()); else window.scrollTo({ top: 0, behavior: 'instant' }); }
  }
  const parseRoute = () => { const h = location.hash.slice(1); return h in ROUTES ? h : 'home'; };
  addEventListener('hashchange', () => { if (/^#(painting|exhibition)-/.test(location.hash)) return; goto(parseRoute()); });
  $('#tabbar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const go = b.dataset.go, h = go === 'home' ? '' : '#' + go; if (location.hash === h || (!location.hash && go === 'home')) goto(go); else location.hash = h || '#home'; });
  $$('.section-head').forEach(n => reveal(n, 0));

  /* ───────── entrance ───────── */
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
  function openGate() { $('#intro').classList.add('gone'); document.body.classList.remove('locked'); try { sessionStorage.setItem('srjan.entered', '1'); } catch (e) { } }
  /* The visitor always presses Enter first when opening the link. A shared link to one work or exhibition opens it right after Enter. */
  let deepLink = false;
  function enter() { openGate(); if (deepLink) { deepLink = false; handleHash(); } }

  function handleHash() {
    let m = /^#painting-([a-z0-9-]+)$/.exec(location.hash);
    /* a link carries the name of the work. Older links carried a list position, which still opens the work at that position. */
    const hit = m && (PAINTINGS.find(x => x.slug === m[1]) || (/^\d+$/.test(m[1]) ? PAINTINGS[+m[1]] : null));
    if (hit) { openGate(); openViewer(hit, PAINTINGS); return true; }
    m = /^#exhibition-(.+)$/.exec(location.hash);
    if (m) { const ex = EX.find(x => x.id === m[1]); if (ex) { openGate(); openExhibition(ex); return true; } }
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
    const fi = $('#featuredImg img'); let reelStarted = false; const startReel = () => { if (!reelStarted) { reelStarted = true; buildReel(); } };
    if (fi && !fi.complete) { fi.addEventListener('load', startReel); fi.addEventListener('error', startReel); setTimeout(startReel, 4000); } else startReel();
    EX = curatedEx(); renderEx();
    if (applyClosed()) document.body.classList.add('no-apply');
    $('#enter').onclick = enter;
    /* The Enter page is skipped only when the visitor comes back inside this tab: the back button, or a link from the Legal page. */
    let seen = false; try { seen = sessionStorage.getItem('srjan.entered') === '1'; } catch (e) { }
    let comeback = false;
    try { const nv = performance.getEntriesByType('navigation')[0]; comeback = (nv && nv.type === 'back_forward') || (!!document.referrer && new URL(document.referrer).origin === location.origin); } catch (e) { }
    if (seen && comeback) { $('#intro').classList.add('gone'); document.body.classList.remove('locked'); if (/^#(painting|exhibition)-/.test(location.hash)) deepLink = true, handleHash(); }
    else { deepLink = /^#(painting|exhibition)-/.test(location.hash); dust(); }
    try { const all = await Store.listApproved(); SHOW = showcaseWorks(all); if (SHOW.length && isWingRoute()) renderWingPage(); const community = communityEx(all); EX = community.concat(curatedEx()); renderEx(); } catch (e) { exLoadFail = true; renderEx(); /* offline or not configured */ }
  }
  window.Srjan = { openOv, closeOv, toast, esc, safeUrl, el, $, $$ };
  init().catch(e => { console.error(e); const b = $('#enter'); if (b) b.onclick = openGate; });
})();
