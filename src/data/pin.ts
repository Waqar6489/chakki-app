type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Secret = { salt: string; hash: string };
type Saved = { pin: Secret; code: Secret; fails: number; until: number };
const KEY = 'pinLock';

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hash(value: string, salt: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 210_000, hash: 'SHA-256' }, k, 256));
}
const seal = async (v: string): Promise<Secret> => { const salt = hex(crypto.getRandomValues(new Uint8Array(16))); return { salt, hash: await hash(v, salt) }; };
const read = (s: Store): Saved | null => { try { return JSON.parse(s.getItem(KEY) ?? 'null'); } catch { return null; } };
export const hasPin = (s: Store) => !!read(s);
export const waitMs = (s: Store, now = Date.now()) => Math.max((read(s)?.until ?? 0) - now, 0);

/** Stores only salted hashes. Returns a one-time recovery code to write down. */
export async function setPin(s: Store, pin: string) {
  if (!/^\d{6}$/.test(pin)) throw new Error('PIN must be 6 digits');
  const code = hex(crypto.getRandomValues(new Uint8Array(6))).toUpperCase();
  s.setItem(KEY, JSON.stringify({ pin: await seal(pin), code: await seal(code), fails: 0, until: 0 } satisfies Saved));
  return code;
}
/** After 5 wrong tries each further try must wait longer. Also used for the recovery code. */
export async function check(s: Store, kind: 'pin' | 'code', value: string, now = Date.now()) {
  const v = read(s);
  if (!v || now < v.until) return false;
  const ok = (await hash(kind === 'code' ? value.replace(/\s/g, '').toUpperCase() : value, v[kind].salt)) === v[kind].hash;
  const fails = ok ? 0 : v.fails + 1;
  s.setItem(KEY, JSON.stringify({ ...v, fails, until: fails >= 5 ? now + 30_000 * 2 ** Math.min(fails - 5, 5) : 0 }));
  return ok;
}
export const removePin = (s: Store) => s.removeItem(KEY);
