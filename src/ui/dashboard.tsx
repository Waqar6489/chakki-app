import { Ic } from './kit';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, BUSINESS } from '../data/db';
import { cell, Period, pkDay, range, summarize } from '../domain/report';
import { sheet } from '../domain/exports';
import { orderFee } from '../domain/orders';
import { Key, Lang, t } from './i18n';

const periods: Period[] = ['today', 'yesterday', 'week', 'month', 'year', 'custom'];

export function Dashboard({ lang }: { lang: Lang }) {
  const [p, setP] = useState<Period>('today'), [from, setFrom] = useState(''), [to, setTo] = useState(''), [power, setPower] = useState(''), [who, setWho] = useState('');
  const all = useLiveQuery(async () => ({ orders: await db.orders.toArray(), money: await db.money.toArray(), flour: await db.flour.toArray(), expenses: await db.expenses.toArray(), customers: await db.customers.where('businessId').equals(BUSINESS).sortBy('token') }), []);
  if (!all) return null;
  const r = range(p, new Date(), from, to), s = summarize(all, r, power, who), kg = (g: number) => `${g / 1000} kg`, rs = (v: number) => `Rs ${v / 100}`;
  const cards: [Key, string, string?][] = [['ordersWord', String(s.count), '#wheat'], ['given', kg(s.wheatG)], ['producedKg', kg(s.producedG)],
  ...(power ? [] : [['cashIn', rs(s.cashPaisa), '#money'], ['flourGiven', kg(s.givenG), '#give'], ['dueAll', rs(s.duePaisa), '#money'], ['millOwes', kg(s.owedG), '#give']] as [Key, string, string][]),
  ...(power || who ? [] : [['expenses', rs(all.expenses.filter(e => !e.cancelled && pkDay(e.createdAt) >= r[0] && pkDay(e.createdAt) <= r[1]).reduce((n, e) => n + e.paisa, 0)), '#expenses'] as [Key, string, string]]),
  ['cleanTab', String(s.waitingClean), '#work'], ['millTab', String(s.waitingMill), '#work']];
  function save(file: string, rows: unknown[][]) {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(x => x.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    a.href = url; a.download = `${file}-${r[0]}-to-${r[1]}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  function csv() {
    const head = ['Date', 'Token', 'Name', 'Power', 'Wheat kg', 'After cleaning kg', 'Flour produced kg', 'Fee Rs', 'Fee flour kg'];
    const rows = s.orders.map(o => {
      const c = all!.customers.find(x => x.id === o.customerId), f = orderFee(o, o.flourShareG ?? 0);
      return [pkDay(o.createdAt), c?.token, c?.name, o.power, o.receivedG / 1000, o.cleanedG ? o.cleanedG / 1000 : '', o.producedG ? o.producedG / 1000 : '', f.cashPaisa / 100, f.flourG / 1000];
    });
    save('orders', [head, ...rows]);
  }
  return <div className="stack">
    <fieldset className="three no-print">{periods.map(x => <button type="button" key={x} aria-pressed={p === x} onClick={() => setP(x)}>{t(lang, x)}</button>)}</fieldset>
    {p === 'custom' && <div className="pair no-print"><label>{t(lang, 'from')}<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label>{t(lang, 'to')}<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label></div>}
    <fieldset className="three no-print">{[['', 'allWord'], ['solar', 'solar'], ['electricity', 'electric']].map(([v, k]) => <button type="button" key={v} aria-pressed={power === v} onClick={() => setPower(v)}>{t(lang, k as Key)}</button>)}</fieldset>
    <label className="no-print">{t(lang, 'customers')}<select value={who} onChange={e => setWho(e.target.value)}><option value="">{t(lang, 'allWord')}</option>{all.customers.map(c => <option key={c.id} value={c.id}>{t(lang, 'token')} {c.token} · {c.name}</option>)}</select></label>
    <p><bdi>{r[0] === r[1] ? r[0] : `${r[0] === '0000' ? '…' : r[0]} – ${r[1]}`}</bdi></p>
    <div className="stats">{cards.map(([k, v, h]) => h ? <a className="card" key={k} href={h}><span>{t(lang, k)}</span><b><bdi>{v}</bdi></b></a> : <div className="card" key={k}><span>{t(lang, k)}</span><b><bdi>{v}</bdi></b></div>)}</div>
    {power && <p>{t(lang, 'powerNote')}</p>}
    <button type="button" className="btn wide no-print" onClick={csv} disabled={!s.count}><Ic n="file" />{t(lang, 'excel')}</button>
    <div className="stack no-print">{(['payments', 'flour', 'expenseList', 'balances'] as const).map(k =>
      <button type="button" className="btn ghost" key={k} onClick={() => save(k, sheet(k, all, r, who))}>{t(lang, k === 'flour' ? 'flourWord' : k)} (Excel)</button>)}</div>
    <button type="button" className="btn ghost no-print" onClick={() => window.print()}><Ic n="print" />{t(lang, 'print')}</button>
  </div>;
}
