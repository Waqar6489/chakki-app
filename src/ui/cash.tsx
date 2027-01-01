import { Ic, ph } from './kit';
import { FormEvent, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, addExpense, cancelExpense, saveClosing, uuid7 } from '../data/db';
import { dailyClosing } from '../domain/accounts';
import { pkDay } from '../domain/report';
import { Key, Lang, t } from './i18n';
import { Correct } from './correct';
import { dayTime } from './time';

const rs = (p: number) => `${p < 0 ? '−' : ''}Rs ${Math.abs(p) / 100}`;
const whole = (s: string) => (/^\d+$/.test(s) ? Number(s) * 100 : NaN);
const cats: Key[] = ['electricBill', 'labour', 'repair', 'transport', 'packing', 'other'];

export function Expenses({ lang }: { lang: Lang }) {
  const list = useLiveQuery(async () => (await db.expenses.toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50), []);
  const [cat, setCat] = useState<Key>('electricBill'), [amount, setAmount] = useState(''), [note, setNote] = useState(''), [op, setOp] = useState(uuid7), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  const paisa = whole(amount);
  async function save(e: FormEvent) {
    e.preventDefault(); if (busy || !(paisa > 0)) return; setBusy(true);
    try { await addExpense(db, op, { category: cat, paisa, note }); setAmount(''); setNote(''); setOp(uuid7()); setDone(true); } finally { setBusy(false); }
  }
  return <div className="stack">
    <form className="card" onSubmit={save}>
      <label>{t(lang, 'category')}<select value={cat} onChange={e => setCat(e.target.value as Key)}>{cats.map(c => <option key={c} value={c}>{t(lang, c)}</option>)}</select></label>
      <label>{t(lang, 'amountRs')}<input placeholder={ph(lang, 'amountRs')} inputMode="numeric" value={amount} onChange={e => { setAmount(e.target.value); setDone(false); }} /></label>
      <label>{t(lang, 'note')}<input placeholder={ph(lang, 'note')} value={note} onChange={e => setNote(e.target.value)} /></label>
      {amount && !(paisa > 0) && <p className="error" role="alert">{t(lang, 'wholeRs')}</p>}
      {done && <p className="saved" role="status">✓ {t(lang, 'saved')}</p>}
      <button className="btn" disabled={busy || !(paisa > 0)}><Ic n="save" />{t(lang, 'save')}</button>
    </form>
    {list?.map(x => <div className="card" key={x.id}><b>{t(lang, x.category as Key)} · <bdi>{rs(x.paisa)}</bdi></b><br /><bdi>{dayTime(x.createdAt)}</bdi>{x.note && <> · {x.note}</>}
      {x.cancelled ? <p className="error">{t(lang, 'cancelled')}: {x.cancelled}</p> : <Correct lang={lang} label="cancelExpense" run={r => cancelExpense(db, x.id, r)} />}</div>)}
  </div>;
}

export function Closing({ lang }: { lang: Lang }) {
  const day = pkDay(new Date());
  const data = useLiveQuery(async () => {
    const today = (x: { createdAt: string }) => pkDay(x.createdAt) === day;
    const closings = (await db.closings.toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      received: (await db.money.toArray()).filter(today).reduce((s, m) => s + (m.type === 'payment' ? m.paisa : m.type === 'refund' ? -m.paisa : 0), 0),
      expenses: (await db.expenses.toArray()).filter(x => today(x) && !x.cancelled).reduce((s, x) => s + x.paisa, 0),
      previous: closings.find(c => c.day < day)?.counted ?? 0, closings: closings.slice(0, 14),
    };
  }, [day]);
  const [openText, setOpen] = useState<string>(), [counted, setCounted] = useState(''), [op, setOp] = useState(uuid7), [done, setDone] = useState(false);
  if (!data) return null;
  const openStr = openText ?? String(data.previous / 100), opening = whole(openStr), cash = whole(counted), ok = opening >= 0 && cash >= 0;
  const r = dailyClosing({ opening: opening || 0, received: data.received, expenses: data.expenses, refunds: 0, counted: cash || 0 });
  async function save() {
    await saveClosing(db, op, { day, opening, received: data!.received, expenses: data!.expenses, expected: r.expected, counted: cash, difference: r.difference });
    setCounted(''); setOp(uuid7()); setDone(true);
  }
  return <div className="stack">
    <div className="card">
      <label>{t(lang, 'openingCash')}<input placeholder={ph(lang, 'openingCash')} inputMode="numeric" value={openStr} onChange={e => setOpen(e.target.value)} /></label>
      <p>{t(lang, 'cashIn')}: <b><bdi>{rs(data.received)}</bdi></b><br />{t(lang, 'expenses')}: <b><bdi>{rs(data.expenses)}</bdi></b><br />{t(lang, 'expected')}: <b><bdi>{rs(r.expected)}</bdi></b></p>
      <label>{t(lang, 'counted')}<input placeholder={ph(lang, 'counted')} inputMode="numeric" value={counted} onChange={e => { setCounted(e.target.value); setDone(false); }} /></label>
      {ok && <p className={r.difference ? 'error' : 'saved'}>{t(lang, r.difference < 0 ? 'short' : r.difference > 0 ? 'over' : 'matched')}{r.difference !== 0 && <> <bdi>{rs(Math.abs(r.difference))}</bdi></>}</p>}
      {done && <p className="saved" role="status">✓ {t(lang, 'saved')}</p>}
      <button type="button" className="btn" disabled={!ok} onClick={save}><Ic n="check" />{t(lang, 'closeDay')}</button>
    </div>
    {data.closings.map(c => <div className="card" key={c.id}><b><bdi>{dayTime(c.createdAt)}</bdi></b><br />{t(lang, 'counted')}: <bdi>{rs(c.counted)}</bdi> · {t(lang, c.difference < 0 ? 'short' : c.difference > 0 ? 'over' : 'matched')}{c.difference !== 0 && <> <bdi>{rs(Math.abs(c.difference))}</bdi></>}</div>)}
  </div>;
}
