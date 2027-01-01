import { describe, it, expect } from 'vitest';
import { SAMPLE_RATES as R, fee, flourBalance, addFlourEntry, checkPayment, nextToken, checkToken, FlourEntry } from '../src/domain/rules';

describe('mill rules', () => {
  it('charges cash or flour, solar and electricity', () => {
    expect(fee(96000, R.solar.cleaning)).toEqual({ cashPaisa: 84000, flourG: 0 });
    expect(fee(96000, R.solar.cleaning, 96000)).toEqual({ cashPaisa: 0, flourG: 9600 });
    expect(fee(96000, R.electricity.cleaning)).toEqual({ cashPaisa: 100800, flourG: 0 });
    expect(fee(96000, R.electricity.cleaning, 96000).flourG).toBe(10800);
  });
  it('splits without charging twice', () =>
    expect(fee(96000, R.solar.cleaning, 40000)).toEqual({ cashPaisa: 49000, flourG: 4000 }));
  it('keeps the deposit balance and saves once', () => {
    const give = (id: string, grams: number): FlourEntry => ({ id, type: 'given', grams });
    let l: FlourEntry[] = [{ id: 'p', type: 'produced', grams: 180000 }, { id: 'f', type: 'fee', grams: fee(200000, R.solar.plain, 200000).flourG }];
    expect(flourBalance(l)).toBe(165000);
    l = addFlourEntry(l, give('a', 40000)); l = addFlourEntry(l, give('a', 40000));
    expect(flourBalance(l)).toBe(125000);
    l = addFlourEntry(l, give('b', 25000));
    expect(flourBalance(l)).toBe(100000);
    expect(() => addFlourEntry(l, give('c', 100001))).toThrow('Advance');
  });
  it('refuses bad input', () => {
    expect(() => fee(0, R.solar.plain)).toThrow();
    expect(() => checkPayment(100000, 84000)).toThrow('Rs 160 extra');
    expect(checkPayment(100000, 84000, true)).toEqual({ remaining: 0, credit: 16000 });
    expect(checkPayment(50000, 84000).remaining).toBe(34000);
    expect(nextToken([1, 14])).toBe(15);
    expect(() => checkToken(14, [14])).toThrow('already taken');
  });
});
