import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, BUSINESS } from '../data/db';
import { cell, Period, pkDay, range, summarize, series, milled } from '../domain/report';
import { Key, Lang, t } from './i18n';
import { Ic } from './kit';
import { Line, Grouped, Stacked, Spark } from './charts';

type P = Period | 'twoDays';
const dayBefore = (n: number) => pkDay(new Date(Date.now() - n * 86_400_000));

function useFilters(lang: Lang, periods: P[]) {
  const [p, setP] = useState<P>('today'), [from, setFrom] = useState(''), [to, setTo] = useState(''), [power, setPower] = useState(''), [who, setWho] = useState('');
  const all = useLiveQuery(async () => ({ orders: await db.orders.toArray(), money: await db.money.toArray(), flour: await db.flour.toArray(), expenses: await db.expenses.toArray(), customers: await db.customers.where('businessId').equals(BUSINESS).sortBy('token') }), []);
  const r: [string, string] = p === 'twoDays' ? [dayBefore(1), dayBefore(0)] : range(p, new Date(), from, to);
  const bar = <div className="card filters no-print">
    <div className="chips">{periods.map(x => <button type="button" key={x} aria-pressed={p === x} onClick={() => setP(x)}>{t(lang, x)}</button>)}</div>
    {p === 'custom' && <div className="pair"><label>{t(lang, 'from')}<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label>{t(lang, 'to')}<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label></div>}
    <div className="pair"><select aria-label={t(lang, 'customers')} value={who} onChange={e => setWho(e.target.value)}><option value="">{t(lang, 'customers')}: {t(lang, 'allWord')}</option>{all?.customers.map(c => <option key={c.id} value={c.id}>{t(lang, 'token')} {c.token} · {c.name}</option>)}</select>
      <select aria-label={t(lang, 'powerSource')} value={power} onChange={e => setPower(e.target.value)}><option value="">{t(lang, 'powerSource')}: {t(lang, 'allWord')}</option><option value="solar">{t(lang, 'solar')}</option><option value="electricity">{t(lang, 'electric')}</option></select></div>
  </div>;
  if (!all) return { bar, data: null };
  const s = summarize(all, r, power, who);
  const expense = who ? 0 : all.expenses.filter(e => !e.cancelled && pkDay(e.createdAt) >= r[0] && pkDay(e.createdAt) <= r[1]).reduce((n, e) => n + e.paisa, 0);
  return { bar, data: { all, s, r, expense, points: series(all, r, power, who), out: milled(s.orders) } };
}

function Charts({ lang, points, out }: { lang: Lang; points: ReturnType<typeof series>; out: ReturnType<typeof milled> }) {
  return <>
    <div className="two"><section className="card"><h3>{t(lang, 'trend')}</h3><Line unit="kg" points={points.map(p => ({ label: p.label, v: p.wheatG / 1000 }))} /></section>
      <section className="card"><h3>{t(lang, 'moneyVs')}</h3><Grouped names={[t(lang, 'cashIn'), t(lang, 'udhaar')]} rows={points.map(p => ({ label: p.label, a: p.cashPaisa / 100, b: p.udhaarPaisa / 100 }))} /></section></div>
    <section className="card"><h3>{t(lang, 'yieldTitle')}</h3>{out.wheatG ? <Stacked total={`${t(lang, 'totalWheat')}: ${out.wheatG / 1000} kg`} parts={[{ name: t(lang, 'flourReceived'), v: out.flourG / 1000, cls: 'flourpart' }, { name: t(lang, 'bran'), v: out.lossG / 1000, cls: 'branpart' }]} /> : <p>{t(lang, 'noHistory')}</p>}</section>
  </>;
}

export function Dashboard({ lang }: { lang: Lang }) {
  const { bar, data } = useFilters(lang, ['today', 'week', 'month', 'custom']);
  if (!data) return bar;
  const { s, expense, all } = data;
  const cards: [Key, string, string][] = [['wheatIn', `${s.wheatG / 1000} kg`, '#wheat'], ['flourReceived', `${s.producedG / 1000} kg`, '#work'], ['cashIn', `Rs ${s.cashPaisa / 100}`, '#money'], ['udhaar', `Rs ${s.duePaisa / 100}`, '#customers'], ['expenses', `Rs ${expense / 100}`, '#expenses']];
  return <div className="stack">{bar}
    <div className="kpis">{cards.map(([k, v, h]) => <a className="card" key={k} href={h}><span>{t(lang, k)}</span><b><bdi>{v}</bdi></b>{k === 'wheatIn' && <Spark values={data.points.map(p => p.wheatG)} />}{k === 'cashIn' && <Spark values={data.points.map(p => p.cashPaisa)} />}</a>)}</div>
    <Charts lang={lang} points={data.points} out={data.out} />
    <section className="card received-list"><h3>{t(lang, 'receivedList')} ({s.count})</h3>{!s.count && <p>{t(lang, 'noHistory')}</p>}
      {s.orders.slice(-50).reverse().map(o => { const c = all.customers.find(x => x.id === o.customerId); return <a className="listrow" key={o.id} href={'#receipt:' + o.id}><span><b>{t(lang, 'token')} {c?.token} · {c?.name}</b><small><bdi>{pkDay(o.createdAt)}</bdi> · {t(lang, o.power === 'solar' ? 'solar' : 'electric')}</small></span><b><bdi>{o.receivedG / 1000} kg</bdi></b></a>; })}</section>
  </div>;
}

export function Reports({ lang }: { lang: Lang }) {
  const { bar, data } = useFilters(lang, ['today', 'twoDays', 'week', 'month', 'year', 'custom']);
  if (!data) return bar;
  const { s, r, expense, all } = data;
  const rows: [Key, string][] = [['ordersWord', String(s.count)], ['wheatIn', `${s.wheatG / 1000} kg`], ['flourReceived', `${s.producedG / 1000} kg`], ['cashIn', `Rs ${s.cashPaisa / 100}`], ['udhaar', `Rs ${s.duePaisa / 100}`], ['expenses', `Rs ${expense / 100}`], ['netCash', `Rs ${(s.cashPaisa - expense) / 100}`]];
  function excel() {
    const head = ['Date', 'Token', 'Name', 'Product type', 'Power source', 'Total wheat kg', 'After cleaning kg', 'Flour received kg'];
    const orders = s.orders.map(o => { const c = all.customers.find(x => x.id === o.customerId); return [pkDay(o.createdAt), c?.token, c?.name, o.item?.product ?? o.product ?? 'flour', o.power, o.receivedG / 1000, o.cleanedG ? o.cleanedG / 1000 : '', o.producedG ? o.producedG / 1000 : '']; });
    const csv = '\ufeff' + [['Report', r[0], r[1]], ...rows.map(([k, v]) => [t(lang, k), v]), [], head, ...orders].map(x => x.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.href = url; a.download = `e-chakki-report-${r[0]}-to-${r[1]}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return <div className="stack">{bar}
    <div className="pair no-print"><button type="button" className="btn" onClick={() => window.print()}><Ic n="print" />{t(lang, 'pdf')}</button><button type="button" className="btn" onClick={excel}><Ic n="file" />Excel</button></div>
    <section className="card"><h3>{t(lang, 'report')} <bdi>{r[0] === r[1] ? r[0] : `${r[0]} – ${r[1]}`}</bdi></h3>{rows.map(([k, v]) => <div className="listrow" key={k}><span>{t(lang, k)}</span><b><bdi>{v}</bdi></b></div>)}</section>
    <Charts lang={lang} points={data.points} out={data.out} />
  </div>;
}
