import { Ic, ph } from './kit';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, settle, shareFor, stage, uuid7, BUSINESS, CustomerRow, OrderRow } from '../data/db';
import { moneyDue } from '../domain/accounts';
import { flourBalance } from '../domain/rules';
import { billableG, orderFee, parseKg } from '../domain/orders';
import { dayTime } from './time';
import { Key, Lang, t } from './i18n';
import { ConfirmDialog, CustomerBanner, matches } from './parts';

const rs = (p: number) => `Rs ${Math.abs(p) / 100}`;

function PayForm({ lang, c, o, due }: { lang: Lang; c: CustomerRow; o: OrderRow; due: number }) {
  const old = orderFee(o, o.flourShareG ?? 0), full = orderFee(o, billableG(o)).flourG;
  const [mode, setMode] = useState<'cash' | 'flour' | 'both'>(!old.flourG ? 'cash' : old.cashPaisa ? 'both' : 'flour');
  const [kept, setKept] = useState<string>(), [cashText, setCash] = useState<string>();
  const [op, setOp] = useState(uuid7), [ask, setAsk] = useState(false), [done, setDone] = useState(false), [err, setErr] = useState(false);
  // Cash and Flour start filled from the wheat weight; Both starts empty. The owner can change either.
  const flourText = kept ?? (mode === 'flour' ? String(full / 1000) : '');
  let keptG = 0, keptBad = false;
  if (mode !== 'cash') { try { keptG = parseKg(flourText); } catch { keptBad = true; } }
  const extraG = Math.max(keptG - full, 0), next = orderFee(o, shareFor(o, keptG)), newDue = due + next.cashPaisa - old.cashPaisa;
  const cash = cashText ?? (mode === 'cash' && newDue > 0 ? String(newDue / 100) : '');
  const cashBad = cash !== '' && !/^\d+$/.test(cash), paid = mode === 'flour' || cashBad ? 0 : Number(cash) * 100;
  const left = newDue - paid, changed = next.flourG !== old.flourG, tooMuch = keptG > (o.producedG ?? 0) && mode !== 'cash';
  const ok = !keptBad && !tooMuch && !(mode !== 'flour' && cashBad) && (changed || paid > 0 || extraG > 0);
  const result = `${t(lang, left > 0 ? 'stillDue' : left < 0 ? 'credit' : 'settled')}${left ? ' ' + rs(left) : ''}`;
  async function save() {
    setAsk(false);
    try { await settle(db, op, { orderId: o.id, flourKeptG: keptG, cashPaisa: paid, creditConfirmed: left < 0, extraFlourG: extraG }); setDone(true); location.hash = 'receipt:' + o.id; setCash(undefined); setKept(undefined); setMode('cash'); setOp(uuid7()); }
    catch { setErr(true); }
  }
  const pick = (m: typeof mode) => { setMode(m); setKept(undefined); setCash(undefined); setDone(false); setErr(false); };
  return <div className="card">
    <fieldset className="three"><legend>{t(lang, 'how')}</legend>{(['cash', 'flour', 'both'] as const).map(m => <button type="button" key={m} aria-pressed={mode === m} disabled={m !== 'cash' && !o.producedG} onClick={() => pick(m)}>{t(lang, m === 'cash' ? 'cashWord' : m === 'flour' ? 'flourWord' : 'bothWord')}</button>)}</fieldset>
    {!o.producedG && <p>{t(lang, 'flourLater')}</p>}
    {mode !== 'cash' && <label>{t(lang, 'keptKg')}<input placeholder={ph(lang, 'keptKg')} inputMode="decimal" value={flourText} onChange={e => { setKept(e.target.value); setDone(false); setErr(false); }} /><small>{t(lang, 'feeIs')}: <bdi>{full / 1000} kg</bdi></small></label>}
    {extraG > 0 && !tooMuch && <p className="error">{t(lang, 'extraFlour')}: <bdi>{extraG / 1000} kg</bdi></p>}
    {tooMuch && <p className="error" role="alert">{t(lang, 'overProduced')}</p>}
    {mode !== 'flour' && <label>{t(lang, 'received')}<input placeholder={ph(lang, 'received')} inputMode="numeric" value={cash} onChange={e => { setCash(e.target.value); setDone(false); setErr(false); }} /></label>}
    <p className="estimate">{t(lang, 'dueNow')}: <b><bdi>{newDue < 0 ? '-' : ''}{rs(newDue)}</bdi></b></p>
    {cashBad && <p className="error" role="alert">{t(lang, 'wholeRs')}</p>}
    {ok && <p><b>{result}</b></p>}
    {err && <p className="error" role="alert">{t(lang, 'failed')}</p>}
    {done && <p className="saved" role="status">✓ {t(lang, 'saved')}</p>}
    <button className="btn" disabled={!ok} onClick={() => setAsk(true)}><Ic n="save" />{t(lang, 'save')}</button>
    <ConfirmDialog lang={lang} open={ask} c={c} detail={`${rs(paid)} · ${(next.flourG + extraG) / 1000} kg · ${result}${left < 0 ? ' · ' + t(lang, 'keepCredit') : ''}`} onYes={save} onNo={() => setAsk(false)} />
  </div>;
}

function Account({ lang, c }: { lang: Lang; c: CustomerRow }) {
  const [pickId, setPick] = useState<string>();
  const data = useLiveQuery(async () => ({
    due: moneyDue(await db.money.where('customerId').equals(c.id).toArray()),
    flour: flourBalance(await db.flour.where('customerId').equals(c.id).toArray()),
    orders: (await db.orders.where('customerId').equals(c.id).sortBy('createdAt')).reverse(),
  }), [c.id]);
  if (!data) return null;
  const ready = data.orders.filter(o => !o.cancelled), o = ready.find(x => x.id === pickId) ?? ready[0];
  return <div className="stack">
    <CustomerBanner lang={lang} c={c} />
    <p className="card">{t(lang, data.due < 0 ? 'credit' : 'dueNow')}: <b><bdi>{rs(data.due)}</bdi></b><br />{t(lang, data.flour < 0 ? 'custOwes' : 'millOwes')}: <b><bdi>{Math.abs(data.flour) / 1000} kg</bdi></b></p>
    {ready.length > 1 && <label>{t(lang, 'order')}<select value={o.id} onChange={e => setPick(e.target.value)}>{ready.map(x => <option key={x.id} value={x.id}>{dayTime(x.createdAt)} · {billableG(x) / 1000} kg</option>)}</select></label>}
    {o ? <PayForm key={o.id} lang={lang} c={c} o={o} due={data.due} /> : <p>{t(lang, 'notFinal')}</p>}
  </div>;
}

export function Money({ lang, id }: { lang: Lang; id?: string }) {
  const all = useLiveQuery(() => db.customers.where('businessId').equals(BUSINESS).sortBy('token'), []), [q, setQ] = useState('');
  const status = useLiveQuery(async () => Object.fromEntries(await Promise.all((await db.customers.toArray()).map(async x => {
    const money = await db.money.where('customerId').equals(x.id).toArray();
    const d = moneyDue(money);
    return [x.id, d > 0 ? { k: 'dueNow', d }  : money.length ? { k: 'paid', d: 0 } : null] as const;
  }))), []);
  if (!all) return null;
  const c = all.find(x => x.id === id);
  if (c) return <><p><a href="#money">{t(lang, 'change')}</a></p><Account key={c.id} lang={lang} c={c} /></>;
  const list = q.trim() ? matches(all, q) as CustomerRow[] : all;
  return <><p>{t(lang, 'choose')}</p><div className="search"><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t(lang, 'search')} aria-label={t(lang, 'search')} /></div>
    {!list.length && <p>{t(lang, 'none' as Key)}</p>}
    {list.map(x => <a key={x.id} className="row card" href={'#money:' + x.id}><strong>{t(lang, 'token')} {x.token}</strong><span>{x.name}</span>{status?.[x.id] && <em className={'tag ' + status[x.id]!.k}>{t(lang, status[x.id]!.k as Key)}{status[x.id]!.d ? <> <bdi>{rs(status[x.id]!.d)}</bdi></> : null}</em>}</a>)}</>;
}
