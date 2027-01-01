import { Ic, ph } from './kit';
import { FormEvent, useState } from 'react';
import { db, saveMill } from '../data/db';
import { Lang, t } from './i18n';
import { canOpen, currentRole } from '../domain/roles';
import { LegalLinks } from './legal';
import { MotionSwitch } from './extra';
import { useSettings } from './screens';

export const APP_VERSION = '0.9.0';
const SUPPORT = '03186965159', OWNER_SITE = 'https://waqar-ali-portfolio-ten.vercel.app/';

export function More({ lang }: { lang: Lang }) {
  return <div className="stack"><MotionSwitch lang={lang} />{([['mill', 'millSettings'], ['rates', 'ratePage'], ['reports', 'reports'], ['expenses', 'expenses'], ['closing', 'closing'], ['security', 'security'], ['backup', 'backup'], ['about', 'about']] as const).filter(([h]) => canOpen(currentRole(), h)).map(([h, k]) => <a key={h} className="row card" href={'#' + h}><strong>{t(lang, k)}</strong><em aria-hidden="true">›</em></a>)}</div>;
}

function MillForm({ lang, old }: { lang: Lang; old: { millName?: string; ownerName?: string; phone?: string; address?: string } }) {
  const [v, setV] = useState({ millName: old.millName ?? 'E-Chakki Khata', ownerName: old.ownerName ?? '', phone: old.phone ?? '', address: old.address ?? '' }), [state, setState] = useState<'saved' | 'needName'>();
  const set = (k: keyof typeof v, x: string) => { setV({ ...v, [k]: x }); setState(undefined); };
  async function save(e: FormEvent) { e.preventDefault(); try { await saveMill(db, v); setState('saved'); } catch { setState('needName'); } }
  return <form className="card" onSubmit={save}>
    <label>{t(lang, 'millName')}<input placeholder={ph(lang, 'millName')} value={v.millName} maxLength={60} onChange={e => set('millName', e.target.value)} /></label>
    <label>{t(lang, 'ownerName')}<input placeholder={ph(lang, 'ownerName')} value={v.ownerName} maxLength={60} onChange={e => set('ownerName', e.target.value)} /></label>
    <label>{t(lang, 'phone')}<input placeholder={ph(lang, 'phone')} type="tel" dir="ltr" value={v.phone} onChange={e => set('phone', e.target.value.replace(/[^\d+\- ]/g, ''))} /></label>
    <label>{t(lang, 'address')}<textarea placeholder={ph(lang, 'address')} rows={2} value={v.address} onChange={e => set('address', e.target.value)} /></label>
    {state === 'needName' && <p className="error" role="alert">{t(lang, 'millName')}</p>}
    {state === 'saved' && <p className="saved" role="status">✓ {t(lang, 'saved')}</p>}
    <button className="btn"><Ic n="save" />{t(lang, 'save')}</button>
  </form>;
}
export function MillSettings({ lang }: { lang: Lang }) {
  const s = useSettings();
  return s === undefined ? null : <MillForm lang={lang} old={s ?? {}} />;
}

export function About({ lang }: { lang: Lang }) {
  return <div className="stack">
    <div className="card about"><img className="logo" src="/logo.png" alt="E-Chakki Khata" width="720" height="296" /><p className="tagline">Har Dane Ka Mukammal Hisab</p><p>{t(lang, 'aboutText')}</p><p>{t(lang, 'version')} <bdi>{APP_VERSION}</bdi></p></div>
    <div className="card"><p>{t(lang, 'builtBy')}: <b>Waqar Ali</b></p><a href={OWNER_SITE} target="_blank" rel="noopener noreferrer">{t(lang, 'website')}</a></div>
    <LegalLinks lang={lang} />
    <p><small>© 2026 Waqar Ali</small></p>
    <a className="btn wide support" href={'https://wa.me/92' + SUPPORT.slice(1)} target="_blank" rel="noopener noreferrer">{t(lang, 'support')} · <bdi dir="ltr">{SUPPORT}</bdi></a>
  </div>;
}
