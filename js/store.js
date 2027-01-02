/* Srjan data layer: Supabase when configured, otherwise a local demo store (IndexedDB). */
(function () {
  'use strict';
  const C = window.SRJAN_CONFIG || {};
  const live = !!(C.supabaseUrl && C.supabaseKey);
  let sb = null, sbLoading = null;
  /* the Supabase library is fetched only when a database is configured, so the demo site never downloads it */
  function ensure() {
    if (!live || sb) return Promise.resolve();
    if (!sbLoading) sbLoading = new Promise((res, rej) => {
      const make = () => { try { sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey); res(); } catch (e) { rej(e); } };
      if (window.supabase) return make();
      const sc = document.createElement('script'); sc.src = 'js/vendor/supabase.js'; sc.onload = make; sc.onerror = () => rej(new Error('Could not load the database library')); document.head.appendChild(sc);
    });
    return sbLoading;
  }
  const BUCKET = 'artworks';
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
  const refOf = id => id.replace(/-/g, '').slice(0, 8).toUpperCase();

  /* ───────── demo store (IndexedDB) ───────── */
  let _db;
  function idb() {
    if (_db) return _db;
    _db = new Promise((res, rej) => {
      const r = indexedDB.open('srjan-demo', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('subs', { keyPath: 'id' }); r.result.createObjectStore('enq', { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return _db;
  }
  const tx = async (store, mode, fn) => {
    const d = await idb();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode), s = t.objectStore(store), out = fn(s);
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error);
    });
  };
  const allOf = store => tx(store, 'readonly', s => s.getAll());
  const putOf = (store, v) => tx(store, 'readwrite', s => s.put(v));
  const delOf = (store, k) => tx(store, 'readwrite', s => s.delete(k));
  const blobUrl = b => b ? URL.createObjectURL(b) : null;

  function fromDemo(r) {
    return {
      id: r.id, ref: refOf(r.id), kind: r.kind || 'exhibition', wing: r.wing || 'Art', credits: r.credits || '', status: r.status, featured: !!r.featured, title: r.title, statement: r.statement, category: r.category,
      start: r.start, end: r.end, createdAt: r.createdAt, adminNote: r.adminNote || '', rightsAt: r.rightsAt, promoOk: !!r.promoOk,
      host: { name: r.host.name, city: r.host.city, country: r.host.country, bio: r.host.bio, links: r.host.links, portrait: blobUrl(r.portrait) },
      works: r.works.map((w, i) => ({ id: r.id + ':' + i, title: w.title, year: w.year, medium: w.medium, dimensions: w.dimensions, description: w.description, credit: w.credit, introOk: !!w.introOk, img: blobUrl(w.full), thumb: blobUrl(w.thumb) })),
      priv: { email: r.email, phone: r.phone }
    };
  }

  /* ───────── live mode: every visitor request goes through the Edge Function "gateway" (see supabase/README.md) ───────── */
  const GATEWAY = (C.supabaseUrl || '').replace(/\/$/, '') + '/functions/v1/gateway';
  async function gateway(action, body) {
    const r = await fetch(GATEWAY, { method: 'POST', headers: { 'content-type': 'application/json', apikey: C.supabaseKey, authorization: 'Bearer ' + C.supabaseKey }, body: JSON.stringify({ action, ...body }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'The request could not be completed.');
    return j;
  }
  /* The captcha token comes from Cloudflare Turnstile. It is wired in at go live, together with the site key in config.js. */
  async function captchaToken() {
    if (typeof C.getCaptchaToken === 'function') return C.getCaptchaToken();
    throw new Error('The check that protects the form is not set up yet.');
  }
  function fromGateway(r) {
    return {
      id: r.id, ref: refOf(r.id), kind: r.kind || 'exhibition', wing: r.wing || 'Art', credits: r.credits || '', status: 'approved', featured: !!r.featured, title: r.title, statement: r.statement, category: r.category,
      start: r.start_date, end: r.end_date, createdAt: r.created_at, adminNote: '',
      host: { name: r.host_name, city: r.host_city, country: r.host_country, bio: r.host_bio, links: r.host_links, portrait: r.portrait },
      works: (r.artworks || []).map(w => ({ id: w.id, title: w.title, year: w.year, medium: w.medium, dimensions: w.dimensions, description: w.description, credit: w.credit, introOk: !!w.intro_ok, img: w.image, thumb: w.thumb })),
      priv: null
    };
  }
  /* Admin side only (signed in): the admin reads the tables directly and the database allows it only for listed admins. */
  const signedFor = async paths => { const list = paths.filter(Boolean); if (!list.length) return {}; const { data } = await sb.storage.from(BUCKET).createSignedUrls(list, 3600); const m = {}; (data || []).forEach(x => { if (x.path && x.signedUrl) m[x.path] = x.signedUrl; }); return m; };
  async function fromRow(r) {
    const u = await signedFor([r.portrait_path, ...(r.artworks || []).flatMap(w => [w.image_path, w.thumb_path])]);
    return {
      id: r.id, ref: refOf(r.id), kind: r.kind || 'exhibition', wing: r.wing || 'Art', credits: r.credits || '', status: r.status, featured: !!r.featured, title: r.title, statement: r.statement, category: r.category,
      start: r.start_date, end: r.end_date, createdAt: r.created_at, adminNote: r.admin_note || '', rightsAt: r.rights_accepted_at, promoOk: !!r.promo_ok,
      host: { name: r.host_name, city: r.host_city, country: r.host_country, bio: r.host_bio, links: r.host_links, portrait: u[r.portrait_path] || null },
      works: (r.artworks || []).slice().sort((a, b) => a.sort - b.sort).map(w => ({ id: w.id, title: w.title, year: w.year, medium: w.medium, dimensions: w.dimensions, description: w.description, credit: w.credit, introOk: !!w.intro_ok, img: u[w.image_path], thumb: u[w.thumb_path] })),
      priv: r.exhibition_private ? (Array.isArray(r.exhibition_private) ? r.exhibition_private[0] : r.exhibition_private) : null
    };
  }

  /* files are removed through the Storage API; SQL may not delete them on Supabase */
  async function removeFiles(id) {
    const { data, error } = await sb.storage.from(BUCKET).list(id); if (error) throw error;
    if (data && data.length) { const r = await sb.storage.from(BUCKET).remove(data.map(f => id + '/' + f.name)); if (r.error) throw r.error; }
  }

  const Store = {
    live, demo: !live, maxWorks: C.maxWorks || 12, contactEmail: C.contactEmail || '', adminEmail: '',

    async listApproved() {
      if (!live) { const all = await allOf('subs'); return all.filter(r => r.status === 'approved').sort((a, b) => b.createdAt - a.createdAt).map(fromDemo); }
      const j = await gateway('list', {});
      return (j.exhibitions || []).map(fromGateway);
    },

    /* payload: { host, exhibition, works:[{meta..., full:Blob, thumb:Blob}], portrait:Blob|null, email, phone, promoOk } */
    async submit(pl, onProgress) {
      const id = uid(), step = (n, t) => onProgress && onProgress(n / t);
      if (!live) {
        await putOf('subs', {
          id, kind: pl.kind || 'exhibition', wing: pl.wing || 'Art', credits: pl.credits || '', status: 'pending', featured: false, createdAt: Date.now(), rightsAt: Date.now(), promoOk: pl.promoOk,
          title: pl.exhibition.title, statement: pl.exhibition.statement, category: pl.exhibition.category, start: pl.exhibition.start, end: pl.exhibition.end,
          host: pl.host, portrait: pl.portrait || null, email: pl.email, phone: pl.phone,
          works: pl.works.map(w => ({ credit: w.credit, title: w.title, year: w.year, medium: w.medium, dimensions: w.dimensions, description: w.description, introOk: w.introOk, full: w.full, thumb: w.thumb }))
        });
        step(1, 1); return { ref: refOf(id) };
      }
      const turnstile = await captchaToken();
      const begin = await gateway('begin', { turnstile, works: pl.works.length, portrait: !!pl.portrait });
      const total = pl.works.length * 2 + (pl.portrait ? 1 : 0) + 1; let done = 0;
      /* the gateway chose every path and gives a one time upload link for each; nothing else can be written */
      await ensure();
      const up = async (name, blob) => {
        const l = begin.links[name]; if (!l) throw new Error('Upload link missing');
        const { error } = await sb.storage.from(BUCKET).uploadToSignedUrl(l.path, l.token, blob, { contentType: 'image/jpeg' });
        if (error) throw error; step(++done, total);
      };
      if (pl.portrait) await up('host.jpg', pl.portrait);
      for (let i = 0; i < pl.works.length; i++) { await up(`w${i}.jpg`, pl.works[i].full); await up(`w${i}_t.jpg`, pl.works[i].thumb); }
      const sub = await gateway('submit', { turnstile: await captchaToken(), p: {
        id: begin.id, kind: pl.kind || 'exhibition', wing: pl.wing || 'Art', credits: pl.credits || '', title: pl.exhibition.title, statement: pl.exhibition.statement, category: pl.exhibition.category, start_date: pl.exhibition.start || '', end_date: pl.exhibition.end || '',
        host_name: pl.host.name, host_city: pl.host.city, host_country: pl.host.country, host_bio: pl.host.bio, host_links: pl.host.links, has_portrait: !!pl.portrait,
        email: pl.email, phone: pl.phone, promo_ok: !!pl.promoOk, rights_accepted: true,
        works: pl.works.map(w => ({ title: w.title, year: w.year, medium: w.medium, dimensions: w.dimensions, description: w.description, credit: w.credit, intro_ok: !!w.introOk }))
      } });
      step(total, total);
      return { ref: sub.ref };
    },

    async enquire(e) {
      if (!live) { await putOf('enq', { id: uid(), createdAt: Date.now(), ...e }); return; }
      await gateway('enquire', { turnstile: await captchaToken(), p: e });
    },

    /* ───────── admin ───────── */
    admin: {
      async session() { await ensure();
        if (!live) return { email: 'demo@local' };
        const { data } = await sb.auth.getSession();
        return data.session ? { email: data.session.user.email } : null;
      },
      async signIn(email) { await ensure();
        if (!live) return;
        const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
      },
      async signOut() { await ensure(); if (live) await sb.auth.signOut(); },
      async list(status) { await ensure();
        if (!live) { const all = await allOf('subs'); return all.filter(r => r.status === status).sort((a, b) => b.createdAt - a.createdAt).map(fromDemo); }
        const { data, error } = await sb.from('exhibitions').select('*, artworks(*), exhibition_private(*)').eq('status', status).order('created_at', { ascending: false });
        if (error) throw error; return Promise.all(data.map(fromRow));
      },
      async counts() {
        const out = {};
        for (const s of ['pending', 'approved', 'rejected']) out[s] = (await this.list(s)).length;
        return out;
      },
      async update(id, patch) { await ensure();
        if (!live) {
          const all = await allOf('subs'), r = all.find(x => x.id === id); if (!r) return;
          if (patch.status) r.status = patch.status; if ('featured' in patch) r.featured = patch.featured; if ('adminNote' in patch) r.adminNote = patch.adminNote;
          return putOf('subs', r);
        }
        const row = {};
        if (patch.status) { row.status = patch.status; if (patch.status === 'approved') row.approved_at = new Date().toISOString(); }
        if ('featured' in patch) row.featured = patch.featured;
        if ('adminNote' in patch) row.admin_note = patch.adminNote;
        const { error } = await sb.from('exhibitions').update(row).eq('id', id); if (error) throw error;
        if (patch.status === 'rejected') await removeFiles(id);
      },
      async remove(id) { await ensure();
        if (!live) return delOf('subs', id);
        await removeFiles(id);
        const { error } = await sb.from('exhibitions').delete().eq('id', id); if (error) throw error;
      },
      async enquiries() { await ensure();
        if (!live) return (await allOf('enq')).sort((a, b) => b.createdAt - a.createdAt);
        const { data, error } = await sb.from('enquiries').select('*, artworks(title), exhibitions(title)').order('created_at', { ascending: false });
        if (error) throw error;
        return data.map(r => ({ id: r.id, createdAt: Date.parse(r.created_at), name: r.name, email: r.email, message: r.message, workTitle: r.artworks && r.artworks.title, exhibitionTitle: r.exhibitions && r.exhibitions.title }));
      }
    }
  };
  window.SrjanStore = Store;
})();
