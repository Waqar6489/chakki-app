import { describe, it, expect } from 'vitest';
import { SAMPLE_RATES } from '../src/domain/rules';
import { parseKg, newOrder, recordCleaned, orderFee, changePower } from '../src/domain/orders';
import { MoneyEntry, moneyDue, paymentStatus, changeSettlement, cancelCharge, overduePaisa, dailyClosing, millStock } from '../src/domain/accounts';

describe('orders', () => {
  it('reads weights and refuses bad input', () => {
    expect(parseKg('96.5')).toBe(96500);
    expect(parseKg('۹۶')).toBe(96000);
    for (const bad of ['', '0', '-5', '1.2345', 'abc']) expect(() => parseKg(bad)).toThrow();
  });
  it('charges on total wheat, records cleaning and keeps old rates', () => {
    const rates = structuredClone(SAMPLE_RATES), o = newOrder(rates, 'solar', true, 100000);
    rates.solar.cleaning.cashPaisa = 99900;
    expect(orderFee(o).cashPaisa).toBe(87500);
    const done = recordCleaned(o, 96000);
    expect([done.lossG, orderFee(done.order).cashPaisa]).toEqual([4000, 87500]);
    expect(() => recordCleaned(o, 101000)).toThrow('Check the scale');
  });
  it('changes power only before milling and with agreement', () => {
    const o = newOrder(SAMPLE_RATES, 'solar', true, 96000);
    expect(orderFee(changePower(o, 'electricity', true)).cashPaisa).toBe(100800);
    expect(() => changePower(o, 'electricity', false)).toThrow();
    expect(() => changePower({ ...o, millingStarted: true }, 'electricity', true)).toThrow();
  });
});

describe('accounts', () => {
  const charge: MoneyEntry = { type: 'charge', paisa: 84000 }, pay: MoneyEntry = { type: 'payment', paisa: 50000 };
  it('shows Due before delivery and Udhaar after', () => {
    expect([paymentStatus([charge], false), paymentStatus([charge, pay], false), paymentStatus([charge, pay], true)]).toEqual(['Due', 'Partial', 'Udhaar']);
  });
  it('moves a fee from cash to flour without charging twice', () => {
    const c = changeSettlement({ cashPaisa: 84000, flourG: 0 }, { cashPaisa: 0, flourG: 9600 });
    expect(c).toEqual({ moneyAdjustmentPaisa: -84000, flourAdjustmentG: -9600 });
    expect(moneyDue([charge, { type: 'adjustment', paisa: c.moneyAdjustmentPaisa }])).toBe(0);
  });
  it('keeps paid money as credit after cancelling', () => expect(moneyDue(cancelCharge([charge, pay]))).toBe(-50000));
  it('finds overdue oldest first', () =>
    expect(overduePaisa([{ paisa: 30000, deliveredOn: '2026-12-20' }, { paisa: 50000, deliveredOn: '2026-10-01' }], 20000, '2026-12-27')).toBe(30000));
  it('closes the day and counts flour stock', () => {
    expect(dailyClosing({ opening: 2000, received: 4250, expenses: 600, refunds: 0, counted: 5600 })).toEqual({ expected: 5650, difference: -50 });
    expect(millStock(100000, 4000, [36000, -10000])).toEqual({ own: 94000, held: 36000, physical: 130000 });
  });
});
