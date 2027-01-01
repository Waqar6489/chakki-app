import { db } from './db';
import { wipeDevice } from './wipe';
import { supabase, remoteFor } from './remote';
import { sync } from './sync';

export type Status = { state: 'off' | 'signedOut' | 'syncing' | 'synced' | 'attention' | 'offline' | 'noMill' | 'otherMill'; pending?: number; at?: string };
let status: Status = { state: 'off' }, running = false;
const set = (s: Status) => { status = s; dispatchEvent(new Event('sync-status')); };
export const syncStatus = () => status;

export async function syncNow() {
  if (!supabase || running) return;
  running = true;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return set({ state: 'signedOut' });
    if (!navigator.onLine) return set({ state: 'offline', pending: await db.outbox.count() });
    const { data: mine, error } = await supabase.from('memberships').select('business_id,role,blocked').eq('user_id', session.user.id).limit(1);
    if (error) throw error;
    const mill = mine?.[0]?.business_id as string | undefined;
    if (mine?.[0]?.blocked) { // only on a clear answer from the server, never on an error
      await wipeDevice(db, localStorage); await supabase.auth.signOut(); set({ state: 'signedOut' }); location.hash = 'account'; return;
    }
    if (!mill) return set({ state: 'noMill' });
    localStorage.setItem('role', mine![0].role);
    localStorage.setItem('checkedAt', new Date().toISOString()); // the server answered just now
    const linked = localStorage.getItem('millId'); // one phone holds one mill's data
    if (linked && linked !== mill) return set({ state: 'otherMill' });
    localStorage.setItem('millId', mill);
    set({ state: 'syncing' });
    const since = localStorage.getItem('syncCursor') ?? '1970-01-01T00:00:00Z';
    const r = await sync(db, remoteFor(mill), since);
    // re-read the last minute next time, in case a slow upload landed late
    if (!r.problems) localStorage.setItem('syncCursor', new Date(Math.max(Date.parse(r.cursor) - 60_000, 0)).toISOString());
    set({ state: r.problems ? 'attention' : 'synced', pending: r.pending, at: new Date().toISOString() });
  } catch {
    set({ state: 'attention', pending: await db.outbox.count() });
  } finally { running = false; }
}

export function startSync() {
  if (!supabase) return;
  addEventListener('online', syncNow); setInterval(syncNow, 30_000); void syncNow();
}
