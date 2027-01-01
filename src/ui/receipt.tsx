import { Ic } from './kit';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, receiptNo } from '../data/db';
import { moneyDue } from '../domain/accounts';
import { Lang, t } from './i18n';
import { dayTime } from './time';

/** Pakistani mobile numbers in the form WhatsApp needs; '' if it does not look like one. */
export function waNumber(phone: string) {
  const d = phone.replace(/\D/g, '').replace(/^0092/, '92');
  const n = /^03\d{9}$/.test(d) ? '92' + d.slice(1) : /^3\d{9}$/.test(d) ? '92' + d : d;
  return /^923\d{9}$/.test(n) ? n : '';
}

export function Receipt({ lang, id }: { lang: Lang; id?: string }) {
  const data = useLiveQuery(async () => {
    const o = await db.orders.get(id ?? ''), c = o && await db.customers.get(o.customerId);
    if (!o || !c) return null;
    const flour = await db.flour.where('customerId').equals(c.id).toArray(), money = await db.money.where('customerId').equals(c.id).toArray();
    return { o, c, no: await receiptNo(db, o), orders: await db.orders.where('customerId').equals(c.id).count(), mill: await db.settings.get('main'), money, flour, due: moneyDue(money) };
  }, [id]);
  if (data === undefined) return null;
  if (!data) return <p>{t(lang, 'none')}</p>;
  const { o, c, no, orders, mill, due, money, flour } = data, kg = (g: number) => `${Math.abs(g) / 1000} kg`;
  const name = mill?.millName ?? 'E-Chakki Khata', number = String(no);
  // Row names follow the chosen category and product; rows with nothing to say are left out.
  const short = (x: string) => (lang === 'ur' ? x.match(/\((.*?)\)/)?.[1] : undefined) ?? x.replace(/\(.*?\)/g, '').trim();
  const cat = short(o.item?.category ?? 'Wheat (گندم)'), prod = short(o.item?.product ?? (o.product === 'daliya' ? 'Daliya (دلیہ)' : 'Atta (آٹا)'));
  const label = (k: 'totalOf' | 'receivedOf' | 'advanceOf' | 'cutOf' | 'givenOf', x: string) => t(lang, k).replace('{}', x);
  const only = orders === 1; // money and pickups saved without an order number belong to it when there is just one
  const paid = money.reduce((n, m) => n + (m.orderId === o.id || (only && !m.orderId) ? (m.type === 'payment' ? m.paisa : m.type === 'refund' ? -m.paisa : 0) : 0), 0);
  const advance = flour.filter(f => f.id === 'adv-' + o.id).reduce((n, f) => n + f.grams, 0);
  const cut = flour.filter(f => f.orderId === o.id).reduce((n, f) => n + (f.type === 'fee' ? f.grams : f.type === 'adjustment' && !o.cancelled ? -f.grams : 0), 0);
  const taken = only ? flour.reduce((n, f) => n + (f.id.endsWith('adv-' + o.id) ? 0 : f.type === 'given' ? f.grams : f.type === 'returned' ? -f.grams : 0), 0) : 0;
  const rows: [string, string][] = [[t(lang, 'receiptNo'), number], [t(lang, 'name'), c.name], [t(lang, 'productType'), prod], [t(lang, 'powerSource'), t(lang, o.power === 'solar' ? 'solar' : 'electric')], [label('totalOf', cat), kg(o.receivedG)]];
  if (o.cleanedG) rows.push([t(lang, 'afterCleanW'), kg(o.cleanedG)]);
  if (o.cancelled) rows.push([t(lang, 'cancelled'), o.cancelled]);
  else if (o.producedG) rows.push([label('receivedOf', prod), kg(o.producedG)]);
  if (advance) rows.push([label('advanceOf', prod), kg(advance)]);
  if (cut > 0) rows.push([label('cutOf', prod), kg(cut)]);
  if (paid > 0) rows.push([t(lang, 'paidCash'), `Rs ${paid / 100}`]);
  if (taken > 0) rows.push([label('givenOf', prod), kg(taken)]);
  if (due !== 0) rows.push([t(lang, due < 0 ? 'credit' : 'dueNow'), `Rs ${Math.abs(due) / 100}`]);
  const text = [name, dayTime(o.createdAt), ...rows.map(([k, v]) => `${k}: ${v}`)].join('\n');
  const phone = waNumber(c.phone);
  return <div className="stack">
    <article className="card receipt">
      <h2>{name}</h2>{mill?.phone && <p><bdi dir="ltr">{mill.phone}</bdi></p>}{mill?.address && <p>{mill.address}</p>}<p><bdi>{dayTime(o.createdAt)}</bdi></p>
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
      <small>{t(lang, 'balanceNote')}</small>
      <p><small>E-Chakki Khata · Har Dane Ka Mukammal Hisab</small></p>
    </article>
    <button type="button" className="btn wide no-print" onClick={() => window.print()}><Ic n="print" />{t(lang, 'print')}</button>
    <a className="btn wide support no-print" href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"><Ic n="send" />{t(lang, 'whatsapp')}</a>
    {!phone && <p className="error no-print">{t(lang, 'noNumber')}</p>}
    <a className="no-print" href={'#customer:' + c.id}>{t(lang, 'history')}</a>
  </div>;
}
