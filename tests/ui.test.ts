import { describe, it, expect } from 'vitest';
import { matches } from '../src/ui/parts';
import { greetingKey } from '../src/ui/i18n';
const list = [{ token: 1, name: 'Sample Ali', phone: '0300-1111111' }, { token: 14, name: 'Sample Bashir', phone: '0300-2222222' }];
describe('home', () => {
  it('search finds only real matches', () => {
    expect(matches(list, '1').map(c => c.token)).toEqual([1]);
    expect(matches(list, 'bashir')[0].token).toBe(14);
    expect(matches(list, 'xyz')).toEqual([]);
  });
  it('greets by time', () => expect([4, 5, 12, 17, 21].map(greetingKey)).toEqual(['night', 'morning', 'noon', 'evening', 'night']));
});
