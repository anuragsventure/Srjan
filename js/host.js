/* Srjan: host an exhibition (application form) */
(function () {
  'use strict';
  const { openOv, closeOv, toast, esc, $, $$ } = window.Srjan;
  const Store = window.SrjanStore;
  const root = $('#hostForm'), form = $('#hf');
  const MAX_BYTES = 25 * 1024 * 1024;
  let stepNo = 1, works = [], portrait = null, busy = false, needReset = true, mode = 'exhibition';
  const showcase = () => mode === 'showcase';
  const maxWorks = () => showcase() ? 6 : Store.maxWorks;
  const order = () => showcase() ? [1, 3, 4] : [1, 2, 3, 4];

  $('#demoNote').hidden = !Store.demo;

  /* ───────── images ───────── */
  async function toBitmap(file) {
    if (window.createImageBitmap) { try { return await createImageBitmap(file); } catch (e) { } }
    return new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => res(im); im.onerror = rej; im.src = u; });
  }
  async function shrink(src, max, q) {
    const w0 = src.width, h0 = src.height, k = Math.min(1, max / Math.max(w0, h0));
    const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
    return new Promise(res => c.toBlob(b => res(b), 'image/jpeg', q));
  }
  async function processFile(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error(`${file.name} is not a JPG, PNG or WebP image.`);
    if (file.size > MAX_BYTES) throw new Error(`${file.name} is larger than 25 MB.`);
    const bmp = await toBitmap(file);
    if (bmp.width < 600 && bmp.height < 600) throw new Error(`${file.name} is too small. Please use an image at least 600 pixels on its longest side.`);
    const full = await shrink(bmp, 2000, .86), thumb = await shrink(bmp, 700, .82);
    return { full, thumb, url: URL.createObjectURL(thumb) };
  }

  /* ───────── steps ───────── */
  function show(n) {
    stepNo = n; const ord = order(), pos = ord.indexOf(n);
    $$('section[data-step]', form).forEach(sec => sec.hidden = +sec.dataset.step !== n);
    $$('#stepper li').forEach((li, i) => { const st = i + 1, vis = ord.includes(st); li.hidden = !vis; li.classList.toggle('on', st === n); li.classList.toggle('past', vis && ord.indexOf(st) < pos); });
    $('#stepper').style.gridTemplateColumns = `repeat(${ord.length},1fr)`;
    $('#hfBack').hidden = pos === 0; $('#hfNext').hidden = n === 4; $('#hfSubmit').hidden = n !== 4;
    $('#formError').hidden = true;
    if (n === 4) buildReview();
    root.scrollTop = 0;
  }
  /* errors are shown as text beside the field and marked for screen readers, not by colour alone */
  function fail(msg, nodes) {
    const e = $('#formError'); e.textContent = msg; e.hidden = false;
    (nodes || []).forEach((n, k) => {
      const box = n.closest('.fld, .check'); if (box) box.classList.add('bad');
      n.setAttribute('aria-invalid', 'true');
      if (box && !$('.fld-msg', box)) { const m = document.createElement('span'); m.className = 'fld-msg'; m.id = 'err-' + (n.name || n.dataset.f || k) + '-' + Date.now(); m.textContent = msg; box.appendChild(m); n.setAttribute('aria-describedby', m.id); }
    });
    if (nodes && nodes[0]) nodes[0].focus({ preventScroll: false });
  }
  const clearBad = () => { $$('.bad', root).forEach(n => n.classList.remove('bad')); $$('[aria-invalid]', root).forEach(n => { n.removeAttribute('aria-invalid'); n.removeAttribute('aria-describedby'); }); $$('.fld-msg', root).forEach(n => n.remove()); };
  form.addEventListener('input', e => { $('#formError').hidden = true; const f = e.target.closest('.fld, .check'); if (f) f.classList.remove('bad'); const c = $(`.count[data-for="${e.target.name}"]`); if (c) c.textContent = `${e.target.value.length} / ${e.target.maxLength}`; });

  function validate(n) {
    clearBad();
    const q = sel => $$(sel, $(`section[data-step="${n}"]`, form));
    if (n === 1 || n === 2) {
      const bad = q('[required]').filter(i => !i.value.trim());
      if (bad.length) { fail('Please fill in the required fields.', bad); return false; }
      if (n === 1) {
        const em = form.email; if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.value.trim())) { fail('Please enter a valid email address.', [em]); return false; }
        if (form.bio.value.trim().length < 40) { fail('Please write at least a couple of sentences about yourself.', [form.bio]); return false; }
      }
      if (n === 2) {
        if (form.statement.value.trim().length < 60) { fail('Please write a short exhibition statement (at least a few sentences).', [form.statement]); return false; }
        if (form.start.value && form.end.value && form.end.value < form.start.value) { fail('The closing date must come after the opening date.', [form.end]); return false; }
      }
    }
    if (n === 3) {
      if (!works.length) { fail('Please add at least one artwork.'); return false; }
      const noTitle = works.filter(w => !w.title.trim());
      if (noTitle.length) { fail('Every artwork needs a title.', $$('.work-item input[data-f="title"]').filter(i => !i.value.trim())); return false; }
    }
    return true;
  }
  $('#hfNext').onclick = () => { if (!busy && validate(stepNo)) { const o = order(); show(o[o.indexOf(stepNo) + 1]); } };
  $('#hfBack').onclick = () => { const o = order(); show(o[o.indexOf(stepNo) - 1]); };

  /* ───────── portrait ───────── */
  $('#hfPortraitFile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error('Please choose a JPG, PNG or WebP photo.');
      if (f.size > 8 * 1024 * 1024) throw new Error('Please choose a photo smaller than 8 MB.');
      const bmp = await toBitmap(f); portrait = await shrink(bmp, 600, .85);
      const box = $('#hfPortrait'); box.innerHTML = ''; const im = new Image(); im.alt = 'Your portrait'; im.src = URL.createObjectURL(portrait); box.appendChild(im);
    } catch (x) { fail(x.message); }
    e.target.value = '';
  });

  /* ───────── works ───────── */
  function renderWorks() {
    const list = $('#worksList'); list.innerHTML = '';
    works.forEach((w, i) => {
      const d = document.createElement('div'); d.className = 'work-item';
      d.innerHTML = `<div class="thumb"><img alt="" src="${w.url}"></div>
        <div class="work-fields">
          <label class="fld"><span>Title <i>required</i></span><input data-f="title" type="text" maxlength="160" value="${esc(w.title)}"></label>
          <label class="fld"><span>Photo credit <i>optional</i></span><input data-f="credit" type="text" maxlength="120" value="${esc(w.credit)}" placeholder="Photographer or source"></label>
          <div class="work-row">
            <label class="fld"><span>Year</span><input data-f="year" type="text" maxlength="20" value="${esc(w.year)}"></label>
            <label class="fld"><span>Medium</span><input data-f="medium" type="text" maxlength="120" value="${esc(w.medium)}" placeholder="Oil on canvas"></label>
            <label class="fld"><span>Size</span><input data-f="dimensions" type="text" maxlength="60" value="${esc(w.dimensions)}" placeholder="60 x 80 cm"></label>
          </div>
          <label class="fld"><span>Description <i>optional</i></span><textarea data-f="description" maxlength="1500" rows="3">${esc(w.description)}</textarea></label>
          <div class="work-sale">
            <label class="check"><input type="checkbox" data-f="introOk" ${w.introOk ? 'checked' : ''}><span>Open to introductions for this work</span></label>
            <p class="muted small">If you tick this, Srjan may introduce you to a person who asks about this work. Any sale is agreed and completed directly between you and that person, outside this Site. Srjan does not sell works and does not handle payment. Srjan may charge you a commission on a sale made through its introduction, on terms you agree with Srjan in writing before the introduction.</p>
          </div>
          <div><button type="button" class="btn btn-ghost small" data-remove>Remove this work</button></div>
        </div>`;
      d.addEventListener('input', e => {
        const f = e.target.dataset.f; if (!f) return;
        w[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
        e.target.closest('.fld') && e.target.closest('.fld').classList.remove('bad');
      });
      $('[data-remove]', d).onclick = () => { URL.revokeObjectURL(w.url); works.splice(i, 1); renderWorks(); };
      list.appendChild(d);
    });
    $('#drop').hidden = works.length >= maxWorks();
  }
  async function addFiles(files) {
    const room = maxWorks() - works.length; const take = [...files].slice(0, room);
    if (files.length > room) fail(`You can add up to ${maxWorks()} works. Only the first ${room} were added.`);
    for (const f of take) {
      try { const r = await processFile(f); works.push({ credit: '', title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 120), year: '', medium: '', dimensions: '', description: '', introOk: false, full: r.full, thumb: r.thumb, url: r.url }); }
      catch (x) { fail(x.message || 'That image could not be read.'); }
    }
    renderWorks();
  }
  $('#hfFiles').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));

  /* ───────── review and submit ───────── */
  function buildReview() {
    const v = n => form[n].value.trim();
    const head = showcase() ? 'Featured works' : v('title');
    $('#review').innerHTML = `<h4>${esc(head)}</h4>
      <div class="r"><b>By</b><span>${esc(v('name'))}, ${esc(v('city'))}, ${esc(v('country'))}</span></div>
      <div class="r"><b>Wing</b><span>${esc(v('wing'))}</span></div>
      <div class="r"><b>Type</b><span>${showcase() ? 'Feature request for the Featured room' : esc(v('category')) + ' exhibition'}</span></div>
      <div class="r"><b>Works</b><span>${works.length}, of which ${works.filter(w => w.introOk).length} open to introductions</span></div>
      <div class="review-thumbs">${works.map(w => `<img alt="" src="${w.url}">`).join('')}</div>`;
  }
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return;
    if (form.website_url.value) { done('00000000'); return; }
    clearBad();
    const req = ['c1', 'c2', 'c3', 'c4'].map(n => form[n]);
    const miss = req.filter(c => !c.checked);
    if (miss.length) { fail('Please confirm each statement in "Rights and consent" to continue.', miss); return; }
    let last = 0, cnt = 0, storageOk = true;
    try { last = +(localStorage.getItem('srjan.lastSubmit') || 0); cnt = +(localStorage.getItem('srjan.submitCount') || 0); } catch (x) { storageOk = false; }
    if (Date.now() - last < 3600e3 && cnt >= 3) { fail('You have sent several applications recently. Please try again later.'); return; }
    busy = true; $('#hfSubmit').disabled = true; $('#hfBack').disabled = true; $('#progress').hidden = false; $('#formError').hidden = true;
    $('#hfSubmit').textContent = 'Sending 0%'; $('#progressBar').style.width = '0%';
    const v = n => form[n].value.trim();
    try {
      const res = await Store.submit({
        wing: v('wing'), credits: showcase() ? '' : v('credits'),
        host: { name: v('name'), city: v('city'), country: v('country'), bio: v('bio'), links: v('links') },
        kind: mode,
        exhibition: showcase() ? { title: ('Featured: ' + v('name')).slice(0, 120), category: 'Painting', statement: '', start: '', end: '' } : { title: v('title'), category: v('category'), statement: v('statement'), start: form.start.value, end: form.end.value },
        email: v('email'), phone: v('phone'), promoOk: form.promo.checked, portrait,
        works: works.map(w => ({ credit: (w.credit || '').trim(), title: w.title.trim(), year: w.year.trim(), medium: w.medium.trim(), dimensions: w.dimensions.trim(), description: w.description.trim(), introOk: w.introOk, full: w.full, thumb: w.thumb }))
      }, p => { const pc = Math.round(p * 100); $('#progressBar').style.width = pc + '%'; $('#hfSubmit').textContent = 'Sending ' + pc + '%'; $('#progress').setAttribute('aria-valuenow', pc); });
      try { localStorage.setItem('srjan.lastSubmit', Date.now()); localStorage.setItem('srjan.submitCount', (Date.now() - last < 3600e3 ? cnt : 0) + 1); } catch (x) { }
      done(res.ref);
    } catch (x) {
      console.error(x); fail('Sorry, your application could not be sent. Please check your connection and try again. Nothing was saved.');
    }
    busy = false; $('#hfSubmit').textContent = 'Submit for review'; $('#hfSubmit').disabled = false; $('#hfBack').disabled = false; $('#progress').hidden = true;
  });
  function done(ref) {
    form.hidden = true; $('#stepper').hidden = true; $('#demoNote').hidden = !Store.demo; $('.sheet-head', root).hidden = true;
    $('#refCode').textContent = ref; $('#doneWhat').textContent = showcase() ? 'work' : 'exhibition'; $('#hfDone').hidden = false; root.scrollTop = 0; needReset = true;
  }
  $('#doneClose').onclick = () => closeOv(root);

  /* ───────── open ───────── */
  function setMode(m) {
    mode = m;
    $('#hfEyebrow').textContent = showcase() ? 'Feature your work' : 'Apply to host';
    $('#hfTitle').textContent = showcase() ? 'Feature your work' : 'Host an exhibition';
    $('#hfLede').textContent = showcase() ? 'Three short steps. Your work appears in the Featured room for your wing once our team has reviewed it.' : 'Four short steps. Nothing goes live until our team has reviewed it.';
    $('#maxWorks').textContent = maxWorks();
  }
  function reset() {
    form.reset(); works.forEach(w => URL.revokeObjectURL(w.url)); works = []; portrait = null; renderWorks();
    $('#hfPortrait').innerHTML = '<span class="mono">+</span>'; clearBad();
    form.hidden = false; $('#stepper').hidden = false; $('.sheet-head', root).hidden = false; $('#hfDone').hidden = true;
    $$('.count', form).forEach(c => c.textContent = `0 / ${c.dataset.for === 'bio' ? 1500 : 3000}`);
    setMode(mode); show(1);
  }
  window.SrjanHost = {
    open(m) {
      m = m === 'showcase' ? 'showcase' : 'exhibition';
      if (needReset || m !== mode) { mode = m; reset(); needReset = false; }
      openOv(root);
    }
  };
})();
