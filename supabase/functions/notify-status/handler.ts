// Runs when an administrator changes or deletes an exhibition.
//  * Declined or deleted: deletes the picture files. SQL may not do this on Supabase, so it goes through the Storage API.
//  * Approved or declined: sends the email. Nothing is sent unless MAIL_ENABLED is "true" (see ../gateway/mail.ts).
import { mail, tplApproved, tplRejected } from '../gateway/mail.ts';

const BUCKET = 'artworks';
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function createHandler({ sb, env, fetch }: { sb: any; env: (name: string) => string | undefined; fetch: typeof globalThis.fetch }) {
  async function deleteFiles(id: string) {
    if (!RE_UUID.test(id)) return true;
    const { data, error } = await sb.storage.from(BUCKET).list(id); if (error) return false;
    if (!data?.length) return true;
    return !(await sb.storage.from(BUCKET).remove(data.map((f: { name: string }) => `${id}/${f.name}`))).error;
  }
  return async (req: Request): Promise<Response> => {
    const secret = env('WEBHOOK_SECRET');
    if (!secret || req.headers.get('x-webhook-secret') !== secret) return new Response('Forbidden', { status: 403 });
    const ev = await req.json().catch(() => null), n = ev?.record, o = ev?.old_record;
    if (ev?.type === 'DELETE' && o) return await deleteFiles(String(o.id)) ? new Response('ok') : new Response('Files not deleted', { status: 500 });
    if (!n || !o || n.status === o.status || !['approved', 'rejected'].includes(n.status)) return new Response('ok');
    const cleared = n.status !== 'rejected' || await deleteFiles(String(n.id));
    if (!cleared) return new Response('Files not deleted', { status: 500 }); // the email says the pictures are deleted, so it must not go out
    const { data: priv } = await sb.from('exhibition_private').select('email').eq('exhibition_id', n.id).maybeSingle();
    if (priv?.email) await mail(priv.email, n.status === 'approved' ? tplApproved(n.host_name, n.title) : tplRejected(n.host_name, n.title), env, fetch);
    return new Response('ok');
  };
}
