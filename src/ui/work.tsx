import { Ic } from './kit';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, stage, workStep, pauseMilling, OrderRow, CustomerRow } from '../data/db';
import { orderFee, parseKg, recordCleaned } from '../domain/orders';
import { dayTime } from './time';
import { PowerChange } from './powerChange';
import { ReadyList, useReady } from './extra';
import { Key, Lang, t } from './i18n';
import { ConfirmDialog, matches } from './parts';

export const useOpenOrders = () => useLiveQuery(async () => Promise.all((await db.orders.orderBy('createdAt').toArray()).filter(o => stage(o) === 'clean' || stage(o) === 'mill').map(async o => ({ o, c: (await db.customers.get(o.customerId))! }))), []);

function Step({ lang, o, c }: { lang: Lang; o: OrderRow; c: CustomerRow }) {
  const [kg, setKg] = useState(''), [ask, setAsk] = useState(false), [err, setErr] = useState(false);
  const cleaning = stage(o) === 'clean';
  let g = 0; try { g = parseKg(kg); } catch { /* button stays off */ }
  const tooMuch = cleaning && g > o.receivedG;
  const after = cleaning && g && !tooMuch ? recordCleaned(o, g) : null;
  const run = (step: 'clean' | 'start' | 'finish') => { setAsk(false); workStep(db, o.id, step, g).catch(() => setErr(true)); };
  if (!cleaning && !o.millingStarted) return <div><button className="btn" onClick={() => run('start')}><Ic n="wheat" />{t(lang, 'startMill')}</button><PowerChange lang={lang} o={o} /></div>;
  const pause = (v: boolean) => void pauseMilling(db, o.id, v).catch(() => setErr(true));
  if (o.paused) return <div><p className="error">{t(lang, 'paused')}</p><button className="btn" onClick={() => pause(false)}><Ic n="check" />{t(lang, 'resume')}</button></div>;
  return <div>
    <label>{t(lang, cleaning ? 'cleanedKg' : 'producedKg')}<input inputMode="decimal" value={kg} onChange={e => { setKg(e.target.value); setErr(false); }} /></label>
    {tooMuch && <p className="error" role="alert">{t(lang, 'checkScale')}</p>}
    {!cleaning && g > (o.cleanedG ?? o.receivedG) && <p className="error" role="alert">{t(lang, 'moreFlour')}</p>}
    {after && <p className="estimate">{t(lang, 'given')}: <bdi>{o.receivedG / 1000} kg</bdi><br />{t(lang, 'afterClean')}: <b><bdi>{g / 1000} kg</bdi></b><br />{t(lang, 'loss')}: <bdi>{after.lossG / 1000} kg</bdi><br />{t(lang, 'fee')}: <bdi>Rs {orderFee(o).cashPaisa / 100}</bdi> ({t(lang, 'onTotal')})</p>}
    {err && <p className="error" role="alert">{t(lang, 'failed')}</p>}
    <button className="btn" disabled={!g || tooMuch} onClick={() => setAsk(true)}>{t(lang, cleaning ? 'cleanDone' : 'millDone')}</button>
    {cleaning ? <PowerChange lang={lang} o={o} /> : <p><button type="button" className="btn ghost" onClick={() => pause(true)}><Ic n="close" />{t(lang, 'pause')}</button></p>}
    <ConfirmDialog lang={lang} open={ask} c={c} detail={`${g / 1000} kg`} onYes={() => run(cleaning ? 'clean' : 'finish')} onNo={() => setAsk(false)} />
  </div>;
}

export function Work({ lang }: { lang: Lang }) {
  const all = useOpenOrders(), [tab, setTab] = useState<'clean' | 'mill' | 'ready'>('clean'), ready = useReady(), [q, setQ] = useState(''), [open, setOpen] = useState<string>();
  if (!all) return null;
  const found = q.trim() ? new Set(matches(all.map(x => x.c), q)) : null;
  const list = all.filter(x => stage(x.o) === tab && (!found || found.has(x.c)));
  return <div className="stack">
    <fieldset className="tabs three">{(['clean', 'mill'] as const).map(k => <button type="button" key={k} aria-pressed={tab === k} onClick={() => { setTab(k); setOpen(undefined); }}>{t(lang, k === 'clean' ? 'cleanTab' : 'millTab')} ({all.filter(x => stage(x.o) === k).length})</button>)}<button type="button" aria-pressed={tab === 'ready'} onClick={() => setTab('ready')}>{t(lang, 'readyTab')} ({ready.length})</button></fieldset>
    {tab === 'ready' ? <ReadyList lang={lang} /> : <>
    <div className="search"><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t(lang, 'search')} aria-label={t(lang, 'search')} /></div>
    {!list.length && <p>{t(lang, 'noWork')}</p>}
    {list.map(({ o, c }) => <article className="card job" key={o.id}>
      <button type="button" aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? undefined : o.id)}>
        <strong>{t(lang, 'token')} {c.token}</strong><span>{c.name}<br /><bdi>{o.receivedG / 1000} kg</bdi> · <bdi>{dayTime(o.createdAt)}</bdi> · <em>{o.item?.product ?? t(lang, o.product === 'daliya' ? 'daliya' : 'flourWord')}</em>{o.paused && !o.producedG && <><br /><span className="error">{t(lang, 'paused')}</span></>}</span><i aria-hidden="true">{t(lang, 'openWord')} →</i>
      </button>
      {open === o.id && <div className="step"><Step key={stage(o)} lang={lang} o={o} c={c} /></div>}
    </article>)}
    </>}
  </div>;
}
