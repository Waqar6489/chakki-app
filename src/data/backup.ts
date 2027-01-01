import type { ChakkiDb } from './db';

const TABLES = ['customers', 'orders', 'money', 'flour', 'settings', 'rateHistory', 'outbox', 'expenses', 'closings'] as const;
type Data = Record<(typeof TABLES)[number], unknown[]>;
export type Backup = { app: 'mian-chakki'; version: 1; createdAt: string; data: Data };
const ITERATIONS = 600_000;

const b64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function keyFrom(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Everything in one password-protected text file. */
export async function makeBackup(d: ChakkiDb, password: string): Promise<string> {
  if (password.length < 8) throw new Error('Password is too short');
  const data = await d.transaction('r', TABLES.map(n => d.table(n)), async () =>
    Object.fromEntries(await Promise.all(TABLES.map(async n => [n, await d.table(n).toArray()]))) as Data);
  const plain: Backup = { app: 'mian-chakki', version: 1, createdAt: new Date().toISOString(), data };
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt), new TextEncoder().encode(JSON.stringify(plain)));
  return JSON.stringify({ salt: b64(salt), iv: b64(iv), sealed: b64(new Uint8Array(sealed)) });
}

/** Opens and checks a file without changing anything. A wrong password or edited file is refused. */
export async function readBackup(text: string, password: string): Promise<Backup> {
  const f = JSON.parse(text);
  const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(f.iv) }, await keyFrom(password, bytes(f.salt)), bytes(f.sealed));
  const b = JSON.parse(new TextDecoder().decode(out)) as Backup;
  if (b.data) { b.data.expenses ??= []; b.data.closings ??= []; } // files made before these existed
  if (b.app !== 'mian-chakki' || b.version !== 1 || !TABLES.every(n => Array.isArray(b.data?.[n]))) throw new Error('Not a Mian Chakki backup');
  return b;
}

/** Replaces everything, all or nothing. */
export const restoreBackup = (d: ChakkiDb, b: Backup) =>
  d.transaction('rw', [...TABLES, 'syncBase', 'conflicts'].map(n => d.table(n)), async () => {
    // forget what the server looked like, so old restored data cannot silently replace newer data
    await d.syncBase.clear(); await d.conflicts.clear();
    for (const n of TABLES) { await d.table(n).clear(); await d.table(n).bulkAdd(b.data[n] as object[]); }
  });
