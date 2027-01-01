import { describe, it, expect } from 'vitest';
import { setPin, check, waitMs, hasPin } from '../src/data/pin';

const m = new Map<string, string>();
const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };

describe('PIN', () => {
  it('stores no readable PIN, slows guessing and accepts the recovery code', async () => {
    await expect(setPin(store, '1234')).rejects.toThrow('6 digits');
    const code = await setPin(store, '482913');
    expect([hasPin(store), m.get('pinLock')!.includes('482913'), m.get('pinLock')!.includes(code)]).toEqual([true, false, false]);
    expect(await check(store, 'pin', '482913')).toBe(true);
    for (let i = 0; i < 5; i++) await check(store, 'pin', '000000', 1000);
    expect(waitMs(store, 1000)).toBe(30000);
    expect(await check(store, 'pin', '482913', 2000)).toBe(false);
    expect(await check(store, 'code', code.toLowerCase(), 40000)).toBe(true);
  }, 30000);
});
