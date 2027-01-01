import { Ic } from './kit';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, stage, cancelOrder, reverseEntry } from '../data/db';
import { moneyDue } from '../domain/accounts';
import { flourBalance } from '../domain/rules';
import { orderFee } from '../domain/orders';
import { dayTime } from './time';
import { Key, Lang, t } from './i18n';
import { CustomerBanner } from './parts';
import { canOpen, currentRole } from '../domain/roles';
import { Correct } from './correct';

const stageKey = { clean: 'waitClean', mill: 'waitMill', done: 'milled', cancelled: 'cancelled' } as const;

export function Profile({ lang, id }: { lang: Lang; id?: string }) {
  const data = useLiveQuery(async () => {
    const c = await db.customers.get(id ?? '');
    return c ? { c, orders: (await db.orders.where('customerId').equals(c.id).sortBy('createdAt')).reverse(),
      money: await db.money.where('customerId').equals(c.id).sortBy('createdAt'), flour: await db.flour.where('customerId').equals(c.id).sortBy('createdAt') } : null;
  }, [id]);
  if (data === undefined) return null;
  if (!data) return <p>{t(lang, 'none')}</p>;
  const { c, orders, money, flour } = data, due = moneyDue(money), bal = flourBalance(flour);
  return <div className="stack">
    <CustomerBanner lang={lang} c={c} />
    {canOpen(currentRole(), 'give') && <a className="btn wide give-btn" href={'#give:' + c.id}><Ic n="bag" />{t(lang, 'give')}</a>}{canOpen(currentRole(), 'edit') && <a href={'#edit:' + c.id}><Ic n="edit" />{t(lang, 'editCustomer')}</a>}<div className="pair">{canOpen(currentRole(), 'wheat') && <a className="btn" href={'#wheat:' + c.id}><Ic n="wheat" />{t(lang, 'wheat')}</a>}{canOpen(currentRole(), 'money') && <a className="btn" href={'#money:' + c.id}><Ic n="money" />{t(lang, 'pay')}</a>}</div>
    <p className="card">{t(lang, due < 0 ? 'credit' : 'dueNow')}: <b><bdi>Rs {Math.abs(due) / 100}</bdi></b><br />{t(lang, bal < 0 ? 'custOwes' : 'millOwes')}: <b><bdi>{Math.abs(bal) / 1000} kg</bdi></b></p>
    <h2>{t(lang, 'history')}</h2>
    {!orders.length && !money.length && <p>{t(lang, 'noHistory')}</p>}
    {orders.map(o => <article className="card" key={o.id}><b>{t(lang, 'order')} · <bdi>{dayTime(o.createdAt)}</bdi></b><br />
      {t(lang, 'given')}: <bdi>{o.receivedG / 1000} kg</bdi> · {t(lang, o.power === 'solar' ? 'solar' : 'electric')}<br />
      {o.cleanedG ? <>{t(lang, 'afterClean')}: <b><bdi>{o.cleanedG / 1000} kg</bdi></b> · {t(lang, 'loss')}: <bdi>{(o.receivedG - o.cleanedG) / 1000} kg</bdi><br /></> : null}
      {t(lang, stageKey[stage(o)])}{!o.cancelled && <> · {t(lang, 'fee')} <bdi>Rs {orderFee(o, o.flourShareG ?? 0).cashPaisa / 100}</bdi> + <bdi>{orderFee(o, o.flourShareG ?? 0).flourG / 1000} kg</bdi></>}
      <p><a href={'#receipt:' + o.id}><Ic n="receipt" />{t(lang, 'receipt')}</a></p>
      {o.cancelled ? <><br /><i>{o.cancelled}</i></> : <Correct lang={lang} label="cancelOrder" run={r => cancelOrder(db, o.id, r)} />}</article>)}
    {money.filter(m => m.type === 'payment' || m.type === 'refund').map(m => <div className="card" key={m.id}>{t(lang, m.type === 'refund' ? 'payUndone' : 'paidCash')}: <b><bdi>Rs {m.paisa / 100}</bdi></b><br /><bdi>{dayTime(m.createdAt)}</bdi>{m.note && <><br /><i>{m.note}</i></>}
      {m.type === 'payment' && !money.some(x => x.id === 'undo-' + m.id) && <Correct lang={lang} label="undoPay" run={r => reverseEntry(db, 'money', m.id, r)} />}</div>)}
    {flour.map(f => <div className="card" key={f.id}>{t(lang, f.type === 'produced' ? 'producedKg' : f.type === 'fee' ? 'keptKg' : f.type === 'given' ? 'flourGiven' : f.type === 'returned' ? 'flourBack' : 'adjusted')}: <b><bdi>{f.grams / 1000} kg</bdi></b><br /><bdi>{dayTime(f.createdAt)}</bdi>{f.note && <><br /><i>{f.note}</i></>}
      {f.type === 'given' && !flour.some(x => x.id === 'undo-' + f.id) && <Correct lang={lang} label="undoFlour" run={r => reverseEntry(db, 'flour', f.id, r)} />}</div>)}
  </div>;
}

export function WheatHome({ lang }: { lang: Lang }) {
  const list = useLiveQuery(async () => Promise.all((await db.orders.orderBy('createdAt').reverse().limit(30).toArray()).map(async o => ({ o, c: (await db.customers.get(o.customerId))! }))), []);
  return <div className="stack">
    <a className="btn wide" href="#wheat:new"><Ic n="wheat" />{t(lang, 'wheat')}</a>
    {list?.map(({ o, c }) => <a className="row card" key={o.id} href={'#customer:' + c.id}><strong>{t(lang, 'token')} {c.token}</strong><span>{c.name}<br /><bdi>{o.receivedG / 1000} kg</bdi> · {t(lang, stageKey[stage(o)])}</span></a>)}
  </div>;
}

