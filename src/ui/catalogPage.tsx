import { FormEvent, useState } from 'react';
import { db, saveCatalog, uuid7 } from '../data/db';
import { Category, Product, nameKey, ByPower } from '../domain/catalog';
import { Lang, t } from './i18n';
import { Ic, ph } from './kit';
import { useCatalog } from './order';

const POWERS = ['solar', 'electricity'] as const, KINDS = ['plain', 'cleaning'] as const;
type Edit = { cat?: string; prod?: Product };

function RateForm({ lang, list, edit, done }: { lang: Lang; list: Category[]; edit: Edit; done: (saved: boolean) => void }) {
  const [catName, setCat] = useState(''), [name, setName] = useState(edit.prod?.name ?? ''), [err, setErr] = useState('');
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(POWERS.flatMap(p => KINDS.flatMap(k => { const r = edit.prod?.rates[p][k]; return [[p + k + 'c', r ? String(r.cashPaisa / 100) : ''], [p + k + 'f', r ? String(r.flourG / 1000) : '']]; }))));
  async function save(e: FormEvent) {
    e.preventDefault();
    const rate = (p: string, k: string) => ({ cashPaisa: Math.round(Number(v[p + k + 'c']) * 100), flourG: Math.round(Number(v[p + k + 'f']) * 1000) });
    const rates = Object.fromEntries(POWERS.map(p => [p, { plain: rate(p, 'plain'), cleaning: rate(p, 'cleaning') }])) as ByPower;
    const next = structuredClone(list), product = { id: edit.prod?.id ?? uuid7(), name: name.trim(), rates };
    const cat = next.find(c => c.id === edit.cat);
    if (!cat) next.push({ id: uuid7(), name: catName.trim(), products: [product] });
    else { const i = cat.products.findIndex(p => p.id === product.id); if (i < 0) cat.products.push(product); else cat.products[i] = product; }
    const clash = !cat ? list.some(c => nameKey(c.name) === nameKey(catName)) : cat.products.filter(p => nameKey(p.name) === nameKey(name)).length > 1;
    if (clash) return setErr(t(lang, 'exists'));
    try { await saveCatalog(db, next); done(true); } catch (x) { setErr(x instanceof Error ? x.message : t(lang, 'failed')); }
  }
  return <form className="card rate-form" onSubmit={save}>
    {!edit.cat && <label>{t(lang, 'categoryWord')}<input placeholder={ph(lang, 'categoryWord')} value={catName} onChange={e => { setCat(e.target.value); setErr(''); }} /></label>}
    <label>{t(lang, 'productWord')}<input placeholder={ph(lang, 'productWord')} value={name} onChange={e => { setName(e.target.value); setErr(''); }} /></label>
    <p><b>{t(lang, 'ratePage')} ({t(lang, 'perMaund')})</b></p>
    {POWERS.map(p => <div className="rategroup" key={p}><h3><Ic n={p === 'solar' ? 'sun' : 'bolt'} />{t(lang, p === 'solar' ? 'solar' : 'electric')}</h3>
      {KINDS.map(k => <div className="raterow" key={k}><span>{t(lang, k === 'plain' ? 'plain' : 'withClean')}</span>
        {(['c', 'f'] as const).map(f => <label key={f}>{t(lang, f === 'c' ? 'cashRs' : 'flourKg')}<input inputMode="decimal" placeholder={f === 'c' ? 'Rs' : 'kg'} value={v[p + k + f]} onChange={e => { setV({ ...v, [p + k + f]: e.target.value }); setErr(''); }} /></label>)}</div>)}</div>)}
    {err && <p className="error" role="alert">{err}</p>}
    <div className="pair"><button type="button" className="btn ghost" onClick={() => done(false)}><Ic n="close" />{t(lang, 'no')}</button><button type="submit" className="btn"><Ic n="save" />{t(lang, 'save')}</button></div>
  </form>;
}

export function CatalogPage({ lang }: { lang: Lang }) {
  const c = useCatalog(), [edit, setEdit] = useState<Edit>(), [ask, setAsk] = useState(''), [msg, setMsg] = useState<'saved' | 'failed'>();
  if (!c) return null;
  if (edit) return <RateForm lang={lang} list={c.list} edit={edit} done={s => { setEdit(undefined); setMsg(s ? 'saved' : undefined); }} />;
  async function remove(catId: string, prodId: string) {
    const next = structuredClone(c!.list).map(x => x.id === catId ? { ...x, products: x.products.filter(p => p.id !== prodId) } : x).filter(x => x.products.length);
    setAsk('');
    try { await saveCatalog(db, next, true); setMsg('saved'); } catch { setMsg('failed'); }
  }
  const total = c.list.reduce((n, x) => n + x.products.length, 0);
  return <div className="stack">
    {msg && <p role="status" className={msg === 'saved' ? 'saved' : 'error'}>{t(lang, msg)}</p>}
    {c.sample && <p className="error">{t(lang, 'sample')}</p>}
    {c.list.map(cat => <section className="card" key={cat.id}><h3>{cat.name}</h3>
      {cat.products.map(p => <div className="prodrow" key={p.id}>
        <div><b>{p.name}</b><small>{t(lang, 'solar')}: <bdi>Rs {p.rates.solar.plain.cashPaisa / 100} / {p.rates.solar.plain.flourG / 1000} kg</bdi></small>
          {cat.products.filter(x => nameKey(x.name) === nameKey(p.name)).length > 1 && <small className="error">{t(lang, 'exists')}</small>}</div>
        <button type="button" className="btn ghost" onClick={() => { setEdit({ cat: cat.id, prod: p }); setMsg(undefined); }}><Ic n="edit" />{t(lang, 'editWord')}</button>
        {total > 1 && <button type="button" className="btn danger" onClick={() => ask === p.id ? void remove(cat.id, p.id) : setAsk(p.id)}><Ic n="close" />{t(lang, ask === p.id ? 'sure' : 'remove')}</button>}
      </div>)}
      <button type="button" className="btn wide" onClick={() => { setEdit({ cat: cat.id }); setMsg(undefined); }}><Ic n="add" />{t(lang, 'newProduct')}</button></section>)}
    <button type="button" className="btn wide ghost" onClick={() => { setEdit({}); setMsg(undefined); }}><Ic n="add" />{t(lang, 'newCategory')}</button>
  </div>;
}
