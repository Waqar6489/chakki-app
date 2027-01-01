import { Ic, ph } from './kit';
import { FormEvent, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, uuid7, addCustomer, CustomerRow, BUSINESS } from '../data/db';
import { nextToken } from '../domain/rules';
import { canOpen, currentRole } from '../domain/roles';
import { lastBackup } from './backupPage';
import { Key, Lang, t } from './i18n';
import { matches } from './parts';

const useCustomers = () => useLiveQuery(() => db.customers.where('businessId').equals(BUSINESS).sortBy('token'), []);
const errKey = (e: unknown): Key => { const m = String(e); return m.includes('taken') ? 'taken' : m.includes('name') ? 'needName' : m.includes('token') ? 'badToken' : m.includes('kg') ? 'needKg' : 'failed'; };

export function Customers({ lang }: { lang: Lang }) {
  const all = useCustomers() ?? [], [q, set] = useState(''), [f, setF] = useState<'allWord' | 'inProgress' | 'udhaar' | 'flourBal'>('allWord');
  const groups = useLiveQuery(async () => {
    const due = new Map<string, number>(), bal = new Map<string, number>();
    for (const m of await db.money.toArray()) due.set(m.customerId, (due.get(m.customerId) ?? 0) + (m.type === 'payment' ? -m.paisa : m.paisa));
    for (const x of await db.flour.toArray()) bal.set(x.customerId, (bal.get(x.customerId) ?? 0) + (x.type === 'given' || x.type === 'fee' ? -x.grams : x.grams));
    const busy = new Set((await db.orders.toArray()).filter(o => !o.cancelled && !o.producedG).map(o => o.customerId));
    return { inProgress: busy, udhaar: new Set([...due].filter(e => e[1] > 0).map(e => e[0])), flourBal: new Set([...bal].filter(e => e[1] !== 0).map(e => e[0])) };
  }, []);
  const list = (q.trim() ? matches(all, q) as CustomerRow[] : all).filter(c => f === 'allWord' || groups?.[f].has(c.id));
  return <div className="stack">
    <a className="btn wide" href="#addcustomer"><Ic n="add" />{t(lang, 'add')}</a>
    <div className="search"><input type="search" value={q} onChange={e => set(e.target.value)} placeholder={t(lang, 'search')} aria-label={t(lang, 'search')} /></div>
    <div className="chips">{(['allWord', 'inProgress', 'udhaar', 'flourBal'] as const).map(k => <button type="button" key={k} aria-pressed={f === k} onClick={() => setF(k)}>{t(lang, k)}</button>)}</div>
    {!list.length && <p>{t(lang, all.length ? 'none' : 'noCustomers')}</p>}
    {list.map(c => <a key={c.id} className="row card" href={'#customer:' + c.id}><strong>{t(lang, 'token')} {c.token}</strong><span>{c.name}{c.phone && <><br /><bdi dir="ltr">{c.phone}</bdi></>}{c.address && <><br />{c.address}</>}</span><em aria-hidden="true">›</em></a>)}
  </div>;
}

export function AddCustomer({ lang, initialName = '', next = 'customer' }: { lang: Lang; initialName?: string; next?: 'customer' | 'wheat' }) {
  const all = useCustomers(), [id] = useState(uuid7), [name, setName] = useState(initialName), [phone, setPhone] = useState(''), [address, setAddress] = useState(''), [token, setToken] = useState<string>(), [err, setErr] = useState<Key>(), [busy, setBusy] = useState(false);
  if (!all) return null;
  const used = all.map(c => c.token), taken = token !== undefined && used.includes(Number(token));
  async function save(e: FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true);
    try { await addCustomer(db, id, { name, phone, address, token: token === undefined ? undefined : Number(token) }); location.hash = next + ':' + id; }
    catch (x) { setErr(errKey(x)); setBusy(false); }
  }
  const digits = phone.replace(/\D/g, ''), samePhone = digits ? all.find(c => c.phone.replace(/\D/g, '') === digits) : undefined;
  return <form className="card" onSubmit={save}>
    <label>{t(lang, 'name')}<input placeholder={ph(lang, 'name')} value={name} onChange={e => { setName(e.target.value); setErr(undefined); }} /></label>
    <label>{t(lang, 'phone')}<input placeholder={ph(lang, 'phone')} type="tel" dir="ltr" value={phone} onChange={e => setPhone(e.target.value.replace(/[^\d+\- ]/g, ''))} /></label>
    {samePhone && <p className="error">{t(lang, 'samePhone')}: {t(lang, 'token')} {samePhone.token} · {samePhone.name}</p>}
    <label>{t(lang, 'address')}<textarea placeholder={ph(lang, 'address')} rows={2} value={address} onChange={e => setAddress(e.target.value)} /></label>
    <label>{t(lang, 'token')}<input placeholder={ph(lang, 'token')} inputMode="numeric" value={token ?? String(nextToken(used))} onChange={e => { setToken(e.target.value.replace(/\D/g, '')); setErr(undefined); }} /></label>
    {(taken || err) && <p className="error" role="alert">{t(lang, taken ? 'taken' : err!)}</p>}
    <button className="btn" disabled={busy || taken}><Ic n="save" />{t(lang, 'save')}</button>
  </form>;
}

export const useSettings = () => useLiveQuery(async () => (await db.settings.get('main')) ?? null, []);

export function Bell({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState(false), s = useSettings();
  const items = useLiveQuery(async () => Promise.all((await db.orders.orderBy('createdAt').reverse().filter(o => !o.producedG && !o.cancelled).limit(10).toArray()).map(async o => ({ id: o.id, token: (await db.customers.get(o.customerId))?.token, key: (o.cleaning && !o.cleanedG ? 'waitClean' : 'waitMill') as Key }))), [], []);
  const noRates = s !== undefined && !s?.rates && !s?.catalog && canOpen(currentRole(), 'rates'), last = lastBackup(), due = canOpen(currentRole(), 'backup') && items.length > 0 && (!last || Date.now() - Date.parse(last) > 86_400_000), count = items.length + (noRates ? 1 : 0) + (due ? 1 : 0), clashes = useLiveQuery(() => db.conflicts.count(), [], 0);
  return <div className="bell" onKeyDown={e => e.key === 'Escape' && setOpen(false)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <button aria-expanded={open} aria-label={`${t(lang, 'alerts')}: ${count + clashes}`} onClick={e => { e.currentTarget.focus(); setOpen(!open); }}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24"><path d="M6 9a6 6 0 0112 0c0 6 2 7 2 8H4c0-1 2-2 2-8zm4 11a2 2 0 004 0" /></svg>
      {count + clashes > 0 && <b key={count + clashes} aria-hidden="true">{count + clashes}</b>}
    </button>
    {open && <div className="panel card"><h2>{t(lang, 'alerts')}</h2>
      {!(count + clashes) && <p>{t(lang, 'noAlerts')}</p>}
      {due && <a href="#backup" onClick={() => setOpen(false)}>{t(lang, 'backupDue')}</a>}
      {noRates && <a href="#rates" onClick={() => setOpen(false)}>{t(lang, 'setRates')}</a>}
      {items.map(i => <a key={i.id} href="#work" onClick={() => setOpen(false)}>{t(lang, 'token')} {i.token} · {t(lang, i.key)}</a>)}
    </div>}
  </div>;
}

