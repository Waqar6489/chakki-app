import { Ic, ph } from './kit';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, giveFlour, uuid7, BUSINESS, CustomerRow } from '../data/db';
import { moneyDue } from '../domain/accounts';
import { flourBalance } from '../domain/rules';
import { parseKg } from '../domain/orders';
import { Lang, t } from './i18n';
import { ConfirmDialog, CustomerBanner, matches } from './parts';

const kgText = (g: number) => `${Math.abs(g) / 1000} kg`;

function GiveForm({ lang, c }: { lang: Lang; c: CustomerRow }) {
  const data = useLiveQuery(async () => ({
    bal: flourBalance(await db.flour.where('customerId').equals(c.id).toArray()),
    due: moneyDue(await db.money.where('customerId').equals(c.id).toArray()),
  }), [c.id]);
  const [kg, setKg] = useState(''), [op, setOp] = useState(uuid7), [ask, setAsk] = useState(false), [done, setDone] = useState(false), [err, setErr] = useState(false);
  if (!data) return null;
  let g = 0; try { g = parseKg(kg); } catch { /* button stays off */ }
  const left = data.bal - g, advance = g > 0 && left < 0;
  const after = `${t(lang, left < 0 ? 'custOwes' : 'millOwes')}: ${kgText(left)}`;
  async function save() {
    setAsk(false);
    try { await giveFlour(db, op, c.id, g, advance); setDone(true); setKg(''); setOp(uuid7()); } catch { setErr(true); }
  }
  return <div className="stack">
    <p className="card">{t(lang, data.bal < 0 ? 'custOwes' : 'millOwes')}<br /><b className="big"><bdi>{kgText(data.bal)}</bdi></b>{data.due > 0 && <><br /><span className="error">{t(lang, 'dueNow')}: <bdi>Rs {data.due / 100}</bdi></span></>}</p>
    <div className="card">
      <label>{t(lang, 'giveKg')}<input placeholder={ph(lang, 'giveKg')} inputMode="decimal" value={kg} onChange={e => { setKg(e.target.value); setDone(false); setErr(false); }} /></label>
      {data.bal > 0 && <p><button type="button" className="btn ghost" onClick={() => { setKg(String(data.bal / 1000)); setDone(false); }}>{t(lang, 'allFlour')}: <bdi>{kgText(data.bal)}</bdi></button></p>}
      {kg && !g && <p className="error" role="alert">{t(lang, 'needKg')}</p>}
      {g > 0 && <p><b>{after}</b></p>}
      {advance && <p className="error">{t(lang, 'advance')}</p>}
      {err && <p className="error" role="alert">{t(lang, 'failed')}</p>}
      {done && <p className="saved" role="status">✓ {t(lang, 'saved')}</p>}
      <button className="btn" disabled={!g} onClick={() => setAsk(true)}><Ic n="save" />{t(lang, 'save')}</button>
    </div>
    <ConfirmDialog lang={lang} open={ask} c={c} detail={`${kgText(g)} · ${after}${advance ? ' · ' + t(lang, 'advance') : ''}`} onYes={save} onNo={() => setAsk(false)} />
  </div>;
}

export function Give({ lang, id }: { lang: Lang; id?: string }) {
  const all = useLiveQuery(async () => Promise.all((await db.customers.where('businessId').equals(BUSINESS).sortBy('token')).map(async c => ({ ...c, bal: flourBalance(await db.flour.where('customerId').equals(c.id).toArray()) }))), []);
  const [q, setQ] = useState('');
  if (!all) return null;
  const c = all.find(x => x.id === id);
  if (c) return <div className="stack"><CustomerBanner lang={lang} c={c} /><p><a href="#give">{t(lang, 'change')}</a></p><GiveForm key={c.id} lang={lang} c={c} /></div>;
  const list = q.trim() ? matches(all, q) as typeof all : all;
  return <div className="stack"><label>{t(lang, 'choose')}<input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t(lang, 'search')} /></label>
    {!list.length && <p>{t(lang, 'none')}</p>}
    {list.map(x => <a key={x.id} className="row card" href={'#give:' + x.id}><strong>{t(lang, 'token')} {x.token}</strong><span>{x.name}</span>{x.bal !== 0 && <em className="tag"><bdi>{x.bal < 0 ? '−' : ''}{kgText(x.bal)}</bdi></em>}</a>)}
  </div>;
}
