import { describe, it, expect } from 'vitest';
import { waNumber } from '../src/ui/receipt';

describe('receipt', () => {
  it('formats Pakistani mobile numbers and rejects others', () => {
    for (const n of ['0318 6965159', '3186965159', '+92 318 6965159', '00923186965159']) expect(waNumber(n)).toBe('923186965159');
    expect(waNumber('12345')).toBe('');
    expect(waNumber('')).toBe('');
  });
});
