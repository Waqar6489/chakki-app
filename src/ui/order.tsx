import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, addOrder, uuid7, BUSINESS } from '../data/db';
import { Category, defaultCatalog } from '../domain/catalog';
import { newOrder, orderFee, parseKg } from '../domain/orders';
import { Power } from '../domain/rules';
import { Lang, t } from './i18n';
import { Cards, Ic, Step, ph } from './kit';
import { ConfirmDialog, matches } from './parts';
import { AddCustomer } from './screens';

export const useCatalog = () => useLiveQuery(async () => { const s = await db.settings.get('main'); return { list: s?.catalog ?? defaultCatalog(s?.rates), sample: !s?.catalog && !s?.rates }; }, []);

export function NewOrder({ lang, id }: { lang: Lang; id?: string }) {
  const customers = useLiveQuery(() => db.customers.where('businessId').equals(BUSINESS).sortBy('token'), []), catalog = useCatalog();
  const [q, setQ] = useState(''), [adding, setAdding] = useState(false);
  if (!customers || !catalog) return null;
  const c = customers.find(x => x.id === id);
  if (!c) {
    if (adding) return <div className="stack"><button type="button" className="btn ghost" onClick={() => setAdding(false)}><Ic n="close" />{t(lang, 'no')}</button><AddCustomer lang={lang} initialName={/^\d+$/.test(q) ? '' : q} next="wheat" /></div>;
    const list = q.trim() ? matches(customers, q) as typeof customers : customers.slice(-20).reverse();
    return <Step n={1} title={t(lang, 'choose')}>
      <input type="search" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={t(lang, 'search')} aria-label={t(lang, 'search')} />
      <div className="options">{list.map(x => <a key={x.id} href={'#wheat:' + x.id}><b>{t(lang, 'token')} {x.token} — {x.name}</b><bdi dir="ltr">{x.phone}</bdi></a>)}</div>
      {!list.length && <p>{t(lang, 'none')}</p>}
      <button type="button" className="btn wide" onClick={() => setAdding(true)}><Ic n="add" />{t(lang, 'add')}</button>
    </Step>;
  }
  return <><Step n={1} title={t(lang, 'choose')}><div className="banner top"><strong>{t(lang, 'token')} {c.token}</strong><span><b>{c.name}</b> <bdi dir="ltr">{c.phone}</bdi></span><a href="#wheat:new">{t(lang, 'change')}</a></div></Step><Form key={c.id} lang={lang} c={c} list={catalog.list} sample={catalog.sample} /></>;
}

function Form({ lang, c, list, sample }: { lang: Lang; c: { id: string; token: number; name: string; phone: string }; list: Category[]; sample: boolean }) {
  const [cat, setCat] = useState(list[0].id), [prod, setProd] = useState(''), [kg, setKg] = useState(''), [power, setPower] = useState<Power | ''>(''), [clean, setClean] = useState<'yes' | 'no' | ''>(''), [adv, setAdv] = useState<'yes' | 'no'>('no'), [advKg, setAdvKg] = useState('');
  const [op, setOp] = useState(uuid7), [ask, setAsk] = useState(false), [saved, setSaved] = useState<string>(), [err, setErr] = useState(false);
  const category = list.find(x => x.id === cat) ?? list[0], product = category.products.find(p => p.id === prod) ?? category.products[0];
  const num = (s: string) => { try { return parseKg(s); } catch { return 0; } };
  const grams = num(kg), advG = adv === 'yes' ? num(advKg) : 0, ready = grams > 0 && !!power && !!clean && (adv === 'no' || advG > 0);
  const order = grams && power && clean ? newOrder(product.rates, power, clean === 'yes', grams) : null;
  const cash = order ? orderFee(order).cashPaisa / 100 : 0, fee = order ? orderFee(order, grams).flourG / 1000 : 0;
  async function save() {
    setAsk(false);
    try { await addOrder(db, op, { customerId: c.id, rates: product.rates, power: power as Power, cleaning: clean === 'yes', receivedG: grams, advanceG: advG, item: { category: category.name, product: product.name } }); setSaved(op); }
    catch { setErr(true); }
  }
  if (saved) return <div className="card" role="status"><p className="saved"><Ic n="check" />{t(lang, 'saved')}</p><div className="pair"><a className="btn" href={'#receipt:' + saved}><Ic n="receipt" />{t(lang, 'receipt')}</a><button type="button" className="btn" onClick={() => { setSaved(undefined); setOp(uuid7()); setKg(''); setPower(''); setClean(''); setAdv('no'); setAdvKg(''); }}><Ic n="add" />{t(lang, 'wheat')}</button></div></div>;
  return <div className="order-grid">
    <div className="stack">
      <Step n={2} title={t(lang, 'categoryWord')}><select aria-label={t(lang, 'categoryWord')} value={category.id} onChange={e => { setCat(e.target.value); setProd(''); }}>{list.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Step>
      <Step n={3} title={t(lang, 'productWord')}><select aria-label={t(lang, 'productWord')} value={product.id} onChange={e => setProd(e.target.value)}>{category.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Step>
      <Step n={4} title={t(lang, 'totalKg')}><input inputMode="decimal" aria-label={t(lang, 'totalKg')} placeholder={ph(lang, 'totalKg')} value={kg} onChange={e => setKg(e.target.value)} />{kg && !grams && <p className="error">{t(lang, 'needKg')}</p>}</Step>
      <Step n={5} title={t(lang, 'power')}><Cards value={power} onPick={setPower} options={[{ v: 'solar', label: t(lang, 'solar'), icon: 'sun' }, { v: 'electricity', label: t(lang, 'electric'), icon: 'bolt' }]} /></Step>
      <Step n={6} title={t(lang, 'cleaning')}><Cards value={clean} onPick={setClean} options={[{ v: 'yes', label: t(lang, 'yesWord'), icon: 'broom' }, { v: 'no', label: t(lang, 'noWord'), icon: 'close' }]} /></Step>
      <Step n={7} title={`${t(lang, 'advanceWord')} ${product.name}?`}><Cards value={adv} onPick={setAdv} options={[{ v: 'yes', label: t(lang, 'yesWord'), icon: 'bag' }, { v: 'no', label: t(lang, 'noWord'), icon: 'close' }]} />
        {adv === 'yes' && <input inputMode="decimal" aria-label={t(lang, 'advanceKg')} placeholder={ph(lang, 'advanceKg')} value={advKg} onChange={e => setAdvKg(e.target.value)} />}</Step>
    </div>
    <aside className="card estimate-card"><small>{t(lang, 'fee')}{sample && ` · ${t(lang, 'sample')}`}</small>
      <p>{t(lang, 'cashWord')}<b><bdi>Rs {cash}</bdi></b></p><p>{t(lang, 'or')} {product.name}<b><bdi>{fee} kg</bdi></b></p>
      {err && <p className="error" role="alert">{t(lang, 'failed')}</p>}
      <button type="button" className="btn wide" disabled={!ready} onClick={() => setAsk(true)}><Ic n="save" />{t(lang, 'saveOrder')}</button></aside>
    <ConfirmDialog lang={lang} open={ask} c={c} detail={`${product.name} · ${grams / 1000} kg · Rs ${cash} / ${fee} kg`} onYes={save} onNo={() => setAsk(false)} />
  </div>;
}
