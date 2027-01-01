import { Ic } from './kit';
import { useState } from 'react';
import { db, changeOrderPower, OrderRow } from '../data/db';
import { orderFee } from '../domain/orders';
import { Lang, t } from './i18n';

/** Shows old and new fee first; the person confirms that the customer agreed. */
export function PowerChange({ lang, o }: { lang: Lang; o: OrderRow }) {
  const [open, setOpen] = useState(false), [err, setErr] = useState(false);
  const to = o.power === 'solar' ? 'electricity' : 'solar', name = (p: string) => t(lang, p === 'solar' ? 'solar' : 'electric');
  const fee = (p: typeof o.power) => orderFee({ ...o, power: p }).cashPaisa / 100;
  if (!open) return <p><button type="button" className="btn ghost" onClick={() => setOpen(true)}>{t(lang, 'changeTo')} {name(to)}</button></p>;
  return <div className="estimate">
    <p>{name(o.power)}: <bdi>Rs {fee(o.power)}</bdi> → {name(to)}: <b><bdi>Rs {fee(to)}</bdi></b></p>
    {err && <p className="error" role="alert">{t(lang, 'failed')}</p>}
    <button type="button" className="btn ghost" onClick={() => setOpen(false)}><Ic n="close" />{t(lang, 'no')}</button>{' '}
    <button type="button" className="btn" onClick={() => changeOrderPower(db, o.id, to, true).then(() => setOpen(false), () => setErr(true))}>{t(lang, 'agreed')}</button>
  </div>;
}
