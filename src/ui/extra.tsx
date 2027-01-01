import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, markNotified, receiptNo } from '../data/db';
import { DocName, Legal, LegalLinks } from './legal';
import { Ic } from './kit';
import { waNumber } from './receipt';
import { Lang, t } from './i18n';

const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* asks again */ } };

/** First run: the owner accepts the policies once. */
export function Consent({ lang }: { lang: Lang }) {
  const [ok, setOk] = useState(() => !!get('accepted')), [doc, setDoc] = useState<DocName>(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ok) ref.current?.showModal(); }, [ok]);
  if (ok) return null;
  return <dialog ref={ref} className="consent" onCancel={e => e.preventDefault()}>
    {doc ? <><button type="button" className="btn ghost" onClick={() => setDoc(undefined)}><Ic n="close" />{t(lang, 'no')}</button><Legal lang={lang} name={doc} /></>
      : <><img src="/icon-192.png" alt="" width="96" height="96" /><h2>E-Chakki Khata</h2><p>{t(lang, 'accept')}</p><LegalLinks lang={lang} onClick={setDoc} />
        <button type="button" className="btn wide" onClick={() => { put('accepted', new Date().toISOString()); setOk(true); }}>{t(lang, 'agree')}</button></>}
  </dialog>;
}

export const applyMotion = (off = get('noMotion') === '1') => document.body.classList.toggle('no-motion', off);
export function MotionSwitch({ lang }: { lang: Lang }) {
  const [off, setOff] = useState(() => get('noMotion') === '1');
  return <label className="card switch"><input type="checkbox" checked={!off} onChange={e => { put('noMotion', e.target.checked ? '0' : '1'); setOff(!e.target.checked); applyMotion(!e.target.checked); }} /> {t(lang, 'animations')}</label>;
}

export const useReady = () => useLiveQuery(async () => Promise.all((await db.orders.orderBy('createdAt').toArray()).filter(o => o.producedG && !o.cancelled && !o.notified).map(async o => ({ o, c: (await db.customers.get(o.customerId))!, no: await receiptNo(db, o) }))), [], []);

export function ReadyList({ lang }: { lang: Lang }) {
  const list = useReady(), mill = useLiveQuery(() => db.settings.get('main'), []);
  if (!list.length) return <p>{t(lang, 'noWork')}</p>;
  return <>{list.map(({ o, c, no }) => {
    const weight = `\u2066${(o.producedG! / 1000).toFixed(2)}kg\u2069`;
    const msg = `السلام علیکم ${c.name}!\nآپ کا آرڈر تیار ہے، براہ کرم آ کر اپنا ${o.item?.product ?? 'آٹا'} لے جائیں۔ 🌾\nصافی وزن: ${weight}\nرسید نمبر: ${no}\n${mill?.millName ?? 'E-Chakki Khata'}${mill?.phone ? ' | ' + mill.phone : ''}`, n = waNumber(c.phone);
    return <div className="card" key={o.id}><b>{t(lang, 'token')} {c.token} · {c.name}</b><pre dir="rtl" lang="ur" className="msg">{msg}</pre>
      <div className="pair"><a className="btn" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${n}?text=${encodeURIComponent(msg)}`}><Ic n="send" />WhatsApp</a>
      <button type="button" className="btn ghost" onClick={() => void markNotified(db, o.id)}><Ic n="check" />{t(lang, 'informed')}</button></div></div>;
  })}</>;
}
