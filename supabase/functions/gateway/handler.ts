// Srjan gateway. The rules of the Edge Function. NOT DEPLOYED and NOT TESTED against a live project.
// _work/tests/gateway.test.mjs runs it with stand ins for the database, the captcha and the mail service.
// The website talks only to this function. It holds the service key, so visitors never touch a table or the storage bucket.
//
// Actions (POST JSON { action, turnstile, ... }):
//   list     public: approved exhibitions with short lived signed picture links. Never returns admin_note, email, phone.
//   begin    start an application: checks captcha and rate limit, returns an id and one time upload links for paths chosen here.
//   submit   finish an application: validates every field on the server and saves it as "pending".
//   enquire  ask for an introduction to a work of an approved exhibition.
//
// Secrets (supabase secrets set ...): TURNSTILE_SECRET, RATE_SALT, MAIL_ENABLED ("true" to send mail), MAIL_API_URL, MAIL_API_KEY, MAIL_FROM, ADMIN_NOTIFY_EMAIL, SITE_ORIGIN
import { mail as sendMail, tplApplicantReceived, tplAdminAlert, tplEnquiryAdmin, type Mail } from './mail.ts';

const BUCKET = 'artworks';

const RE_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const RE_PHONE = /^[0-9+()\-. ]{6,30}$/;
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const RE_DATE = /^\d{4}-\d{2}-\d{2}$/;
const realDate = (d: string) => RE_DATE.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const MAX_BODY = 200_000; // characters. Twelve works with the longest texts need about 30,000
const isObject = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v);
const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function sha(t: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

export type Env = (name: string) => string | undefined;
/* sb is the Supabase client with the service key. It and the settings are handed in, so tests can use stand ins. */
export function createHandler({ sb, env, fetch }: { sb: any; env: Env; fetch: typeof globalThis.fetch }) {
  const ORIGIN = env('SITE_ORIGIN') ?? '';
  const cors = { 'Access-Control-Allow-Origin': ORIGIN || 'null', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' };
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });
  const fail = (msg: string, status = 400) => json({ error: msg }, status);
  const mail = (to: string, m: Mail) => sendMail(to, m, env, fetch);

  /* A visitor can add text to the front of x-forwarded-for and so dodge the limits, so cf-connecting-ip (written by Cloudflare) is used when it is there. Check on the real project which one arrives. */
  const ipOf = (req: Request) => (req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  async function who(req: Request) { return (await sha(env('RATE_SALT') + (ipOf(req) || 'unknown'))).slice(0, 32); }

  async function captcha(token: unknown, req: Request) {
    const secret = env('TURNSTILE_SECRET');
    if (!secret) return false;                       // no secret configured: refuse rather than accept everything
    if (typeof token !== 'string' || token.length < 10 || token.length > 4096) return false;
    try {
      const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret, response: token, remoteip: ipOf(req) }) });
      return (await r.json()).success === true;
    } catch { return false; }
  }
  /* true when this visitor has asked too often, and also when that cannot be checked */
  async function limited(kind: string, w: string, max: number, hours: number) {
    const since = new Date(Date.now() - hours * 3600e3).toISOString();
    const { count, error } = await sb.from('request_log').select('id', { count: 'exact', head: true }).eq('kind', kind).eq('who', w).gte('at', since);
    if (error || count === null || count >= max) return true;
    const { error: e2 } = await sb.from('request_log').insert({ kind, who: w });
    return !!e2;
  }

  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return fail('Method not allowed', 405);
    if (!ORIGIN || !env('RATE_SALT')) return fail('The service is not set up yet.', 503);
    if (req.headers.get('origin') !== ORIGIN) return fail('Origin not allowed', 403);
    const raw = await req.text(); if (raw.length > MAX_BODY) return fail('The request is too large.', 413);
    let b: any; try { b = JSON.parse(raw); } catch { return fail('Invalid request'); }
    if (!isObject(b)) return fail('Invalid request');
    const w = await who(req);

    // ---------- list (public, approved only, no private fields) ----------
    if (b.action === 'list') {
      const { data: ex, error } = await sb.from('exhibitions').select('id,kind,wing,credits,title,statement,category,start_date,end_date,host_name,host_city,host_country,host_bio,host_links,portrait_path,featured,approved_at,created_at').eq('status', 'approved').order('approved_at', { ascending: false });
      if (error) return fail('Could not load', 500);
      const ids = (ex ?? []).map((e) => e.id);
      const { data: aw } = ids.length ? await sb.from('artworks').select('id,exhibition_id,sort,title,year,medium,dimensions,description,credit,intro_ok,image_path,thumb_path').in('exhibition_id', ids) : { data: [] };
      const paths = [...(ex ?? []).map((e) => e.portrait_path), ...(aw ?? []).flatMap((a) => [a.image_path, a.thumb_path])].filter(Boolean) as string[];
      const { data: signed } = paths.length ? await sb.storage.from(BUCKET).createSignedUrls(paths, 3600) : { data: [] };
      const url: Record<string, string> = {}; (signed ?? []).forEach((x) => { if (x.path && x.signedUrl) url[x.path] = x.signedUrl; });
      return json({ exhibitions: (ex ?? []).map((e) => ({ ...e, portrait: e.portrait_path ? url[e.portrait_path] ?? null : null, portrait_path: undefined, artworks: (aw ?? []).filter((a) => a.exhibition_id === e.id).sort((p, q) => p.sort - q.sort).map((a) => ({ ...a, image: url[a.image_path] ?? null, thumb: url[a.thumb_path] ?? null, image_path: undefined, thumb_path: undefined })) })) });
    }

    if (!(await captcha(b.turnstile, req))) return fail('Please complete the check and try again.', 403);

    // ---------- begin: new id plus upload links for paths chosen on the server ----------
    if (b.action === 'begin') {
      if (await limited('begin', w, 5, 1)) return fail('Too many applications from this connection. Please try again later.', 429);
      const n = Number(b.works); if (!Number.isInteger(n) || n < 1 || n > 12) return fail('Between 1 and 12 works are allowed.');
      const id = crypto.randomUUID(), paths = [...(b.portrait ? ['host.jpg'] : []), ...Array.from({ length: n }, (_, i) => [`w${i}.jpg`, `w${i}_t.jpg`]).flat()];
      const links: Record<string, { path: string; token: string }> = {};
      for (const p of paths) { const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(`${id}/${p}`); if (error || !data) return fail('Could not prepare the upload', 500); links[p] = { path: data.path, token: data.token }; }
      await sb.from('request_log').insert({ kind: 'open:' + id, who: w });
      return json({ id, links });
    }

    // ---------- submit ----------
    if (b.action === 'submit') {
      const p = isObject(b.p) ? b.p : {}; const id = s(p.id, 36);
      if (!RE_UUID.test(id)) return fail('Invalid application');
      const { count: opened } = await sb.from('request_log').select('id', { count: 'exact', head: true }).eq('kind', 'open:' + id).eq('who', w);
      if (!opened) return fail('This application was not started from this connection.');
      const { data: dup } = await sb.from('exhibitions').select('id').eq('id', id).maybeSingle(); if (dup) return fail('This application was already sent.');
      if (p.rights_accepted !== true) return fail('The rights statements must be accepted.');
      const kind = p.kind === 'showcase' ? 'showcase' : 'exhibition', wing = ['Spaces', 'Design'].includes(p.wing) ? p.wing : 'Art';
      const works = Array.isArray(p.works) ? p.works : [];
      if (works.length < 1 || works.length > (kind === 'showcase' ? 6 : 12)) return fail('Wrong number of works.');
      if (!works.every(isObject)) return fail('Invalid request');
      const email = s(p.email, 160), phone = s(p.phone, 30);
      if (!RE_EMAIL.test(email)) return fail('Please enter a valid email address.');
      if (phone && !RE_PHONE.test(phone)) return fail('Please enter a valid telephone number.');
      const title = s(p.title, 120), name = s(p.host_name, 120);
      if (title.length < 3 || name.length < 2) return fail('Title and name are required.');
      const sd = s(p.start_date, 10) || null, ed = s(p.end_date, 10) || null;
      if ((sd && !realDate(sd)) || (ed && !realDate(ed))) return fail('Please enter valid dates.');
      if (sd && ed && ed < sd) return fail('The closing date must come after the opening date.');
      for (const x of works) if (s(x.title, 160).length < 1) return fail('Every work needs a title.');
      // every file path is built here, never taken from the request; the files must really exist
      const { data: files } = await sb.storage.from(BUCKET).list(id);
      const have = new Set((files ?? []).map((f) => f.name));
      const portrait = p.has_portrait && have.has('host.jpg') ? `${id}/host.jpg` : null;
      for (let i = 0; i < works.length; i++) if (!have.has(`w${i}.jpg`) || !have.has(`w${i}_t.jpg`)) return fail('A picture did not finish uploading. Please try again.');
      const { error: e1 } = await sb.from('exhibitions').insert({ id, kind, wing, status: 'pending', featured: false, credits: s(p.credits, 800) || null, title, statement: s(p.statement, 3000), category: s(p.category, 60) || null, start_date: sd, end_date: ed, host_name: name, host_city: s(p.host_city, 80), host_country: s(p.host_country, 80), host_bio: s(p.host_bio, 1500), host_links: s(p.host_links, 200), portrait_path: portrait, promo_ok: p.promo_ok === true, rights_version: 'v6' });
      if (e1) return fail('Could not save the application', 500);
      // all three records or none: an application without its email address or its works could never be reviewed
      const { error: e2 } = await sb.from('exhibition_private').insert({ exhibition_id: id, email, phone: phone || null });
      const { error: e3 } = e2 ? { error: e2 } : await sb.from('artworks').insert(works.map((x: any, i: number) => ({ exhibition_id: id, sort: i, title: s(x.title, 160), year: s(x.year, 20), medium: s(x.medium, 120), dimensions: s(x.dimensions, 60), description: s(x.description, 1500), credit: s(x.credit, 120) || null, intro_ok: x.intro_ok === true, image_path: `${id}/w${i}.jpg`, thumb_path: `${id}/w${i}_t.jpg` })));
      if (e3) { await sb.from('exhibitions').delete().eq('id', id); return fail('Could not save the application', 500); }
      const ref = id.replace(/-/g, '').slice(0, 8).toUpperCase();
      await mail(email, tplApplicantReceived(name, ref));
      await mail(env('ADMIN_NOTIFY_EMAIL') ?? '', tplAdminAlert(title, name, ref));
      return json({ ref });
    }

    // ---------- enquire ----------
    if (b.action === 'enquire') {
      if (await limited('enquire', w, 5, 1)) return fail('Too many requests from this connection. Please try again later.', 429);
      const p = isObject(b.p) ? b.p : {}; const eid = s(p.exhibitionId, 36), wid = s(p.workId, 36);
      if (!RE_UUID.test(eid) || !RE_UUID.test(wid)) return fail('Invalid request');
      const email = s(p.email, 160), name = s(p.name, 120);
      if (!name || !RE_EMAIL.test(email)) return fail('Please enter your name and a valid email address.');
      const { data: aw } = await sb.from('artworks').select('id,title,intro_ok,exhibition_id,exhibitions!inner(status,title)').eq('id', wid).eq('exhibition_id', eid).maybeSingle();
      if (!aw || !aw.intro_ok || (aw as any).exhibitions.status !== 'approved') return fail('That work is not open to introductions.');
      const { error } = await sb.from('enquiries').insert({ exhibition_id: eid, artwork_id: wid, name, email, message: s(p.message, 1500) });
      if (error) return fail('Could not save the request', 500);
      await mail(env('ADMIN_NOTIFY_EMAIL') ?? '', tplEnquiryAdmin(aw.title, (aw as any).exhibitions.title, name));
      return json({ ok: true });
    }
    return fail('Unknown action');
  };
}
