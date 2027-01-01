import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { ChakkiDb, addCustomer, uuid7 } from '../src/data/db';
import { makeBackup, readBackup, restoreBackup } from '../src/data/backup';

describe('backup', () => {
  it('restores onto a new phone, and refuses a wrong password or edited file', async () => {
    const a = new ChakkiDb('b1'), b = new ChakkiDb('b2');
    await addCustomer(a, uuid7(), { name: 'Sample Ali', phone: '' });
    await addCustomer(b, uuid7(), { name: 'Old', phone: '' });
    const file = await makeBackup(a, 'sample-password');
    expect(file).not.toContain('Sample Ali');
    await expect(readBackup(file, 'wrong-password')).rejects.toThrow();
    const f = JSON.parse(file); f.sealed = (f.sealed[0] === 'A' ? 'B' : 'A') + f.sealed.slice(1);
    await expect(readBackup(JSON.stringify(f), 'sample-password')).rejects.toThrow();
    await restoreBackup(b, await readBackup(file, 'sample-password'));
    expect((await b.customers.toArray()).map(c => c.name)).toEqual(['Sample Ali']);
    await expect(makeBackup(a, 'short')).rejects.toThrow('short');
  }, 30000);
});
