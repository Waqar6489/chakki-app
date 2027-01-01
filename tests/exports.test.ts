import { describe, it, expect } from 'vitest';
import { sheet } from '../src/domain/exports';

describe('reports and check-in', () => {
  const at = '2026-12-27T08:00:00Z', day: [string, string] = ['2026-12-27', '2026-12-27'];
  const all = { customers: [{ id: 'a', token: 1, name: 'Sample', phone: '' }], money: [{ customerId: 'a', type: 'charge', paisa: 62500, createdAt: at }, { customerId: 'a', type: 'payment', paisa: 50000, createdAt: at }],
    flour: [{ customerId: 'a', type: 'produced', grams: 90000, createdAt: at }], expenses: [{ category: 'labour', paisa: 20000, note: '', createdAt: at }, { category: 'repair', paisa: 100, note: '', createdAt: at, cancelled: 'x' }] } as never;
  it('builds each report', () => {
    expect(sheet('payments', all, day)[1]).toEqual(['2026-12-27', 1, 'Sample', 'payment', 500, '']);
    expect(sheet('balances', all, day)[1]).toEqual([1, 'Sample', '', 125, 90]);
    expect([sheet('expenseList', all, day).length, sheet('flour', all, ['2026-01-01', '2026-01-02']).length]).toEqual([2, 1]);
  });
});
