import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { canOpen, canCorrect } from '../src/domain/roles';
import { ChakkiDb, addCustomer, uuid7 } from '../src/data/db';
import { wipeDevice } from '../src/data/wipe';

describe('roles and blocked phones', () => {
  it('limits correction buttons and backup by role', () => {
    expect(['owner', 'manager', 'operator', 'accountant', 'viewer'].map(r => canCorrect(r, 'cancelOrder'))).toEqual([true, true, false, false, false]);
    expect([canCorrect('accountant', 'undoPay'), canCorrect('operator', 'undoPay'), canOpen('operator', 'backup'), canOpen('manager', 'backup'), canCorrect(null, 'cancelOrder')]).toEqual([true, false, false, true, true]);
  });
  it('removes all data from a blocked phone', async () => {
    const d = new ChakkiDb('w1'), removed: string[] = [];
    await addCustomer(d, uuid7(), { name: 'Sample', phone: '' });
    await wipeDevice(d, { removeItem: k => void removed.push(k) });
    expect([await d.customers.count(), await d.outbox.count(), removed.includes('millId')]).toEqual([0, 0, true]);
  });
});
