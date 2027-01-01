import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import { resolve, Conflict } from '../data/sync';
import { syncNow } from '../data/autoSync';
import { Key, Lang, t } from './i18n';

/** The parts of a record a person recognises. */
function describe(lang: Lang, kind: string, v: any): string[] {
  const kg = (g?: number) => g ? `${g / 1000} kg` : '—';
  if (kind === 'customers') return [`${t(lang, 'token')} ${v.token}`, v.name, v.phone, v.address].filter(Boolean);
  if (kind === 'orders') return [`${t(lang, 'given')}: ${kg(v.receivedG)}`, t(lang, v.power === 'solar' ? 'solar' : 'electric'), `${t(lang, 'afterClean')}: ${kg(v.cleanedG)}`, `${t(lang, 'producedKg')}: ${kg(v.producedG)}`, `${t(lang, 'fee')}: ${kg(v.flourShareG)} ${t(lang, 'flourWord')}`, ...(v.cancelled ? [`${t(lang, 'cancelled')}: ${v.cancelled}`] : [])];
  if (kind === 'expenses') return [t(lang, v.category as Key), `Rs ${v.paisa / 100}`, ...(v.cancelled ? [t(lang, 'cancelled')] : [])];
  const rates = v.rates ? (['solar', 'electricity'] as const).flatMap(p => (['plain', 'cleaning'] as const).map(k => `${t(lang, p === 'solar' ? 'solar' : 'electric')}, ${t(lang, k === 'plain' ? 'plain' : 'withClean')}: Rs ${v.rates[p][k].cashPaisa / 100} / ${kg(v.rates[p][k].flourG)}`)) : [];
  return [v.millName, v.ownerName, v.phone, v.address, ...rates].filter(Boolean);
}

export function Conflicts({ lang }: { lang: Lang }) {
  const list = useLiveQuery(() => db.conflicts.toArray(), []), [err, setErr] = useState(false);
  if (!list?.length) return null;
  const choose = (c: Conflict, keep: 'mine' | 'theirs') => resolve(db, c, keep).then(() => syncNow(), () => setErr(true));
  return <div className="stack">
    <h2>{t(lang, 'conflictTitle')}</h2>
    {err && <p className="error" role="alert">{t(lang, 'failed')}</p>}
    {list.map(c => <div className="card" key={c.key}>
      {(['mine', 'theirs'] as const).map(side => <div key={side} className="side">
        <b>{t(lang, side === 'mine' ? 'thisPhone' : 'otherPhone')}</b>
        {describe(lang, c.kind, c[side]).map((line, i) => <div key={i}><bdi>{line}</bdi></div>)}
        <button type="button" className="btn wide" onClick={() => choose(c, side)}>{t(lang, side === 'mine' ? 'keepMine' : 'keepOther')}</button>
      </div>)}
      {c.kind === 'orders' && <p className="error">{t(lang, 'checkBalance')}</p>}
    </div>)}
  </div>;
}
