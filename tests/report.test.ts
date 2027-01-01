import { describe, it, expect } from 'vitest';
import { summarize, range, cell, series, milled, All } from '../src/domain/report';

describe('dashboard', () => {
  const at = '2026-12-27T08:00:00Z';
  const order = (id: string, power: string, extra = {}) => ({ id, customerId: id, power, cleaning: false, receivedG: 100000, createdAt: at, ...extra });
  const all = { orders: [order('a', 'solar', { producedG: 90000 }), order('b', 'electricity'), order('x', 'solar', { cancelled: 'wrong' })],
    money: [{ customerId: 'a', type: 'charge', paisa: 62500, createdAt: at }, { customerId: 'a', type: 'payment', paisa: 70000, createdAt: at }, { customerId: 'b', type: 'charge', paisa: 75000, createdAt: at }],
    flour: [{ customerId: 'a', type: 'produced', grams: 90000, createdAt: at }, { customerId: 'a', type: 'given', grams: 40000, createdAt: at }] } as unknown as All;
  it('adds up, filters and skips cancelled orders', () => {
    const s = summarize(all, range('today', new Date(at)));
    expect([s.count, s.wheatG, s.cashPaisa, s.duePaisa, s.owedG, s.waitingMill]).toEqual([2, 200000, 70000, 75000, 50000, 1]);
    expect(summarize(all, range('today', new Date(at)), 'solar').count).toBe(1);
    expect(summarize(all, range('yesterday', new Date(at))).count).toBe(0);
  });
  it('uses Pakistan dates and blocks Excel formulas', () => {
    expect(range('today', new Date('2026-12-26T20:00:00Z'))).toEqual(['2026-12-27', '2026-12-27']);
    expect(cell('=1+1')).toBe(`"'=1+1"`);
  });
  it('builds chart points and the milled yield', () => {
    const p = series(all, ['2026-12-27', '2026-12-27']);
    expect([p.length, p.at(-1)!.wheatG, p.at(-1)!.cashPaisa, p.at(-1)!.udhaarPaisa]).toEqual([7, 200000, 70000, 67500]);
    expect(series(all, ['2026-01-01', '2026-12-27']).length).toBeLessThanOrEqual(12);
    expect(milled(summarize(all, ['2026-12-27', '2026-12-27']).orders)).toEqual({ wheatG: 100000, flourG: 90000, lossG: 10000 });
  });
});
