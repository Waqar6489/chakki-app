import { Ic, ph } from './kit';
import { FormEvent, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, updateCustomer, stage, BUSINESS, CustomerRow } from '../data/db';
import { flourBalance } from '../domain/rules';
import { Key, Lang, t } from './i18n';
import { dayTime } from './time';

/** Whose wheat or flour is still at the chakki. */
export function Deposits({ lang }: { lang: Lang }) {
  const list = useLiveQuery(async () => {
    const rows = await Promise.all((await db.customers.where('businessId').equals(BUSINESS).sortBy('token')).map(async c => {
      const flour = await db.flour.where('customerId').equals(c.id).sortBy('createdAt');
      const wheat = (await db.orders.where('customerId').equals(c.id).toArray()).filter(o => stage(o) === 'clean' || stage(o) === 'mill').reduce((s, o) => s + o.receivedG, 0);
      return { c, wheat, held: Math.max(flourBalance(flour), 0), last: flour.filter(f => f.type === 'given').at(-1)?.createdAt };
    }));
    return rows.filter(x => x.wheat || x.held);
  }, []);
  if (!list) return null;
  const kg = (g: number) => `${g / 1000} kg`, total = (k: 'wheat' | 'held') => list.reduce((s, x) => s + x[k], 0);
  return <div className="stack">
    <p className="card">{t(lang, 'wheatWaiting')}: <b><bdi>{kg(total('wheat'))}</bdi></b><br />{t(lang, 'flourHeld')}: <b><bdi>{kg(total('held'))}</bdi></b></p>
    {!list.length && <p>{t(lang, 'noDeposit')}</p>}
    {list.map(({ c, wheat, held, last }) => <div className="card" key={c.id}>
      <a href={'#customer:' + c.id}><b>{t(lang, 'token')} {c.token} · {c.name} ›</b></a>
      {wheat > 0 && <p>{t(lang, 'wheatWaiting')}: <b><bdi>{kg(wheat)}</bdi></b></p>}
      {held > 0 && <><p>{t(lang, 'flourHeld')}: <b className="big"><bdi>{kg(held)}</bdi></b>{last && <><br />{t(lang, 'lastPickup')}: <bdi>{dayTime(last)}</bdi></>}</p><a className="btn give-btn" href={'#give:' + c.id}><Ic n="bag" />{t(lang, 'give')}</a></>}
    </div>)}
  </div>;
}

function EditForm({ lang, c }: { lang: Lang; c: CustomerRow }) {
  const [v, setV] = useState({ name: c.name, phone: c.phone, address: c.address ?? '', token: String(c.token) }), [err, setErr] = useState<Key>();
  const set = (k: keyof typeof v, x: string) => { setV({ ...v, [k]: x }); setErr(undefined); };
  async function save(e: FormEvent) {
    e.preventDefault();
    try { await updateCustomer(db, c.id, { ...v, token: Number(v.token) }); location.hash = 'customer:' + c.id; }
    catch (x) { const m = String(x); setErr(m.includes('taken') ? 'taken' : m.includes('name') ? 'needName' : 'badToken'); }
  }
  return <form className="card" onSubmit={save}>
    <label>{t(lang, 'name')}<input placeholder={ph(lang, 'name')} value={v.name} onChange={e => set('name', e.target.value)} /></label>
    <label>{t(lang, 'phone')}<input placeholder={ph(lang, 'phone')} type="tel" dir="ltr" value={v.phone} onChange={e => set('phone', e.target.value.replace(/[^\d+\- ]/g, ''))} /></label>
    <label>{t(lang, 'address')}<textarea placeholder={ph(lang, 'address')} rows={2} value={v.address} onChange={e => set('address', e.target.value)} /></label>
    <label>{t(lang, 'token')}<input placeholder={ph(lang, 'token')} inputMode="numeric" value={v.token} onChange={e => set('token', e.target.value.replace(/\D/g, ''))} /></label>
    {err && <p className="error" role="alert">{t(lang, err)}</p>}
    <button className="btn"><Ic n="save" />{t(lang, 'save')}</button>
  </form>;
}
export function EditCustomer({ lang, id }: { lang: Lang; id?: string }) {
  const c = useLiveQuery(async () => (await db.customers.get(id ?? '')) ?? null, [id]);
  if (c === undefined) return null;
  return c ? <EditForm key={c.id} lang={lang} c={c} /> : <p>{t(lang, 'none')}</p>;
}
