import { createClient } from '@supabase/supabase-js';
import { Remote, same } from './sync';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_KEY as string | undefined;
/** A secret key would give every visitor full access, so it is refused. */
function isSecret(k: string) {
  if (k.startsWith('sb_secret_')) return true;
  try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch { return false; }
}
export const supabase = url && key && !isSecret(key) ? createClient(url, key) : null;

export const remoteFor = (business: string): Remote => ({
  async push(rec, addOnly, base) {
    const row = { business_id: business, kind: rec.kind, id: rec.id, data: rec.data }, table = () => supabase!.from('records');
    const now = () => table().select('data,updated_at').match({ business_id: business, kind: rec.kind, id: rec.id }).maybeSingle();
    if (addOnly) {
      const { error } = await table().upsert(row, { onConflict: 'business_id,kind,id', ignoreDuplicates: true });
      return error ? { error: error.message } : { at: new Date().toISOString() };
    }
    // change it only if nobody else changed it since this phone last saw it (checked by the server in one step)
    const first = base
      ? await table().update({ data: rec.data }).match({ business_id: business, kind: rec.kind, id: rec.id }).eq('updated_at', base).select('updated_at')
      : await table().insert(row).select('updated_at');
    if (first.data?.length) return { at: first.data[0].updated_at as string };
    const current = await now();
    if (!current.data) return { error: first.error?.message ?? current.error?.message ?? 'not saved' };
    const theirs = current.data as { data: unknown; updated_at: string };
    return same(theirs.data, rec.data) ? { at: theirs.updated_at } : { conflict: { data: theirs.data, at: theirs.updated_at } };
  },
  async pull(since) {
    const { data, error } = await supabase!.from('records').select('kind,id,data,updated_at').eq('business_id', business).gt('updated_at', since).order('updated_at').limit(500);
    if (error) throw new Error(error.message);
    return data ?? [];
  },
});
