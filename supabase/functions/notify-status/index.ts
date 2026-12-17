// Sends the approval or decline email when an administrator changes the status of an exhibition.
// NOT DEPLOYED. Connect it with a Database Webhook (Dashboard, Database, Webhooks): table exhibitions, event UPDATE,
// type Supabase Edge Function, function notify-status, and add the HTTP header  x-webhook-secret: <WEBHOOK_SECRET>.
// Nothing is sent unless MAIL_ENABLED is "true" (see mail.ts).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { mail, tplApproved, tplRejected } from '../gateway/mail.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('WEBHOOK_SECRET') || !Deno.env.get('WEBHOOK_SECRET')) return new Response('Forbidden', { status: 403 });
  const ev = await req.json().catch(() => null);
  const n = ev?.record, o = ev?.old_record;
  if (!n || !o || n.status === o.status || !['approved', 'rejected'].includes(n.status)) return new Response('ok');
  const { data: priv } = await sb.from('exhibition_private').select('email').eq('exhibition_id', n.id).maybeSingle();
  if (priv?.email) await mail(priv.email, n.status === 'approved' ? tplApproved(n.host_name, n.title) : tplRejected(n.host_name, n.title));
  return new Response('ok');
});
