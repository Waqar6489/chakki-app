import type { ChakkiDb } from './db';

/** Removes all mill data from this phone. Used only when the server says this person is blocked. */
export async function wipeDevice(d: ChakkiDb, store: Pick<Storage, 'removeItem'>) {
  await d.transaction('rw', d.tables, async () => { await Promise.all(d.tables.map(t => t.clear())); });
  for (const k of ['millId', 'role', 'syncCursor', 'lastBackup', 'checkedAt']) store.removeItem(k);
}
