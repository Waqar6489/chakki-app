// Runs on Supabase. The service key exists only here, never in the app.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle, Admin } from './logic.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const must = <T>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };
const members = () => db.from('memberships');
const admin: Admin = {
  member: async (b, u) => must(await members().select('user_id,role,blocked').match({ business_id: b, user_id: u }).maybeSingle()),
  list: async b => Promise.all((must(await members().select('user_id,role,blocked').eq('business_id', b)) ?? []).map(async m => ({ ...m, email: (await db.auth.admin.getUserById(m.user_id)).data.user?.email }))),
  createUser: async (email, password) => must(await db.auth.admin.createUser({ email, password, email_confirm: true })).user!.id,
  deleteUser: async id => void (await db.auth.admin.deleteUser(id)),
  addMember: async (b, u, role) => void must(await members().insert({ business_id: b, user_id: u, role })),
  setBlocked: async (b, u, blocked) => void must(await members().update({ blocked }).match({ business_id: b, user_id: u })),
};
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
    const { data } = await db.auth.getUser(token);
    const r = await handle(admin, data.user?.id ?? null, await req.json());
    return Response.json(r.body, { status: r.status, headers: cors });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : 'Failed' }, { status: 500, headers: cors });
  }
});
