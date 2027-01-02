// Starts notify-status on Supabase. The rules are in handler.ts.
// NOT DEPLOYED. Connect it with a Database Webhook (Dashboard, Database, Webhooks): table exhibitions, events UPDATE and DELETE,
// type Supabase Edge Function, function notify-status, and add the HTTP header  x-webhook-secret: <WEBHOOK_SECRET>.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { createHandler } from './handler.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
Deno.serve(createHandler({ sb, env: (name: string) => Deno.env.get(name), fetch }));
