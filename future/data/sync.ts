import type { ChakkiDb } from './db';

export const KINDS = ['customers', 'orders', 'money', 'flour', 'settings', 'expenses', 'closings'] as const;
const ADD_ONLY = ['money', 'flour', 'closings'];
export type Rec = { kind: string; id: string; data: unknown; updated_at?: string };
export type Pushed = { at: string } | { conflict: { data: unknown; at: string } } | { error: string };
export type Remote = {
  push(rec: Rec, addOnly: boolean, base?: string): Promise<Pushed>; // base = server version this phone last saw
  pull(since: string): Promise<Rec[]>; // oldest first
};
export type Conflict = { key: string; kind: string; id: string; mine: unknown; theirs: unknown; at: string };

/** Same content, whatever order the fields are in. */
export const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every(k => same(x[k], y[k]));
};

export async function sync(d: ChakkiDb, remote: Remote, since: string) {
  let problems = 0;
  const byRecord = new Map<string, number[]>();
  for (const q of await d.outbox.orderBy('seq').toArray()) byRecord.set(`${q.table}|${q.rowId}`, [...(byRecord.get(`${q.table}|${q.rowId}`) ?? []), q.seq!]);
  for (const [key, seqs] of byRecord) {
    const [kind, id] = key.split('|'), data = await d.table(kind).get(id);
    if (!data) { await d.outbox.bulkDelete(seqs); continue; }
    if (await d.conflicts.get(key)) { problems++; continue; } // waits for the person to choose
    const r = await remote.push({ kind, id, data }, ADD_ONLY.includes(kind), (await d.syncBase.get(key))?.at);
    if ('error' in r) problems++;
    else if ('conflict' in r) { problems++; await d.conflicts.put({ key, kind, id, mine: data, theirs: r.conflict.data, at: r.conflict.at }); }
    else { await d.syncBase.put({ key, at: r.at }); await d.outbox.bulkDelete(seqs); }
  }
  const waiting = new Set((await d.outbox.toArray()).map(q => `${q.table}|${q.rowId}`));
  let cursor = since;
  for (let page = await remote.pull(since); page.length; page = await remote.pull(cursor)) {
    for (const r of page) {
      const key = `${r.kind}|${r.id}`;
      if (!(KINDS as readonly string[]).includes(r.kind) || waiting.has(key)) continue;
      try { await d.table(r.kind).put(r.data); await d.syncBase.put({ key, at: r.updated_at! }); }
      catch { problems++; } // e.g. the same token on two phones
    }
    const last = page[page.length - 1].updated_at!;
    if (last <= cursor) break;
    cursor = last;
  }
  return { problems, pending: await d.outbox.count(), cursor };
}

/** The person's choice. 'mine' is uploaded on the next sync; 'theirs' replaces this phone's copy. */
export const resolve = (d: ChakkiDb, c: Conflict, keep: 'mine' | 'theirs') =>
  d.transaction('rw', [d.table(c.kind), d.outbox, d.syncBase, d.conflicts], async () => {
    if (keep === 'theirs') {
      await d.table(c.kind).put(c.theirs);
      await d.outbox.filter(q => q.table === c.kind && q.rowId === c.id).delete();
    }
    await d.syncBase.put({ key: c.key, at: c.at });
    await d.conflicts.delete(c.key);
  });
