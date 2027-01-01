import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { ChakkiDb, addCustomer, addOrder, updateCustomer, uuid7 } from '../src/data/db';
import { sync, resolve, same, Rec, Remote } from '../src/data/sync';
import { SAMPLE_RATES } from '../src/domain/rules';

function server() {
  const rows = new Map<string, Rec>(); let tick = 0, down = false;
  const remote: Remote = {
    async push(r, addOnly, base) {
      if (down) return { error: 'offline' };
      const k = r.kind + r.id, old = rows.get(k);
      if (old && addOnly) return { at: old.updated_at! };
      if (old && base !== old.updated_at) return same(old.data, r.data) ? { at: old.updated_at! } : { conflict: { data: old.data, at: old.updated_at! } };
      const at = String(++tick).padStart(6, '0'); rows.set(k, { ...r, updated_at: at }); return { at };
    },
    async pull(since) { return [...rows.values()].filter(r => r.updated_at! > since).sort((a, b) => a.updated_at!.localeCompare(b.updated_at!)); },
  };
  return { rows, remote, fail: (v: boolean) => { down = v; } };
}

describe('sync', () => {
  it('keeps changes until sent, sends once and fills a second phone', async () => {
    const s = server(), a = new ChakkiDb('s1'), b = new ChakkiDb('s2');
    const c = await addCustomer(a, uuid7(), { name: 'Sample', phone: '' });
    await addOrder(a, uuid7(), { customerId: c.id, rates: SAMPLE_RATES, power: 'solar', cleaning: false, receivedG: 100000 });
    s.fail(true);
    expect((await sync(a, s.remote, '')).pending).toBe(3);
    s.fail(false);
    expect((await sync(a, s.remote, '')).pending).toBe(0);
    await sync(a, s.remote, '');
    expect(s.rows.size).toBe(3);
    await sync(b, s.remote, '');
    expect([await b.customers.count(), await b.orders.count(), await b.money.count(), await b.outbox.count()]).toEqual([1, 1, 1, 0]);
  });
  it('reports the same token created on two phones instead of losing one', async () => {
    const s = server(), a = new ChakkiDb('s3'), b = new ChakkiDb('s4');
    await addCustomer(a, uuid7(), { name: 'A', phone: '' }); await addCustomer(b, uuid7(), { name: 'B', phone: '' });
    await sync(a, s.remote, '');
    const stopped: Remote = { ...s.remote, push: async () => ({ error: 'duplicate token' }) };
    const r = await sync(b, stopped, '');
    expect([r.problems > 0, r.pending, (await b.customers.toArray())[0].name]).toEqual([true, 1, 'B']);
  });
  it('asks instead of overwriting when two phones change one customer', async () => {
    const s = server(), a = new ChakkiDb('s5'), b = new ChakkiDb('s6');
    const c = await addCustomer(a, uuid7(), { name: 'Start', phone: '' });
    await sync(a, s.remote, ''); await sync(b, s.remote, '');
    const edit = (d: ChakkiDb, name: string) => updateCustomer(d, c.id, { name, phone: '', address: '', token: 1 });
    await edit(a, 'From A'); await edit(b, 'From B');
    await sync(a, s.remote, ''); await sync(b, s.remote, '');
    const [clash] = await b.conflicts.toArray();
    expect([(clash.mine as { name: string }).name, (clash.theirs as { name: string }).name]).toEqual(['From B', 'From A']);
    expect((await b.customers.get(c.id))?.name).toBe('From B');
    await resolve(b, clash, 'mine'); await sync(b, s.remote, ''); await sync(a, s.remote, '');
    expect([(await a.customers.get(c.id))?.name, await b.conflicts.count(), await b.outbox.count()]).toEqual(['From B', 0, 0]);
  });
});
