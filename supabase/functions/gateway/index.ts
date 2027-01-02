// Starts the gateway on Supabase. The rules are in handler.ts, which the tests in _work/tests run without a server.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { createHandler } from './handler.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
Deno.serve(createHandler({ sb, env: (name: string) => Deno.env.get(name), fetch }));
