import { FormEvent, useEffect, useState } from 'react';
import { supabase } from '../data/remote';
import { syncNow, syncStatus } from '../data/autoSync';
import { NewPassword } from './staff';
import { Conflicts } from './conflicts';
import { Key, Lang, t } from './i18n';
import { dayTime } from './time';

const label: Record<ReturnType<typeof syncStatus>['state'], Key> = { off: 'syncOff', signedOut: 'signedOut', syncing: 'syncing', synced: 'synced', attention: 'attention', offline: 'offlineSaved', noMill: 'noMill', otherMill: 'otherMill' };

export function Account({ lang }: { lang: Lang }) {
  const [s, setS] = useState(syncStatus), [email, setEmail] = useState(''), [pass, setPass] = useState(''), [err, setErr] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { const f = () => setS(syncStatus()); addEventListener('sync-status', f); return () => removeEventListener('sync-status', f); }, []);
  if (!supabase) return <p className="card">{t(lang, 'syncOff')}</p>;
  async function signIn(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(false);
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password: pass });
    setErr(!!error); setPass(''); setBusy(false); if (!error) void syncNow();
  }
  if (s.state === 'signedOut') return <div className="stack"><Conflicts lang={lang} /><form className="card" onSubmit={signIn}>
    <label>{t(lang, 'email')}<input type="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label>{t(lang, 'pass')}<input type="password" value={pass} onChange={e => setPass(e.target.value)} /></label>
    {err && <p className="error" role="alert">{t(lang, 'signFail')}</p>}
    <p className="error">{t(lang, 'uploadWarn')}</p>
    <button className="btn wide" disabled={busy || !email || !pass}>{t(lang, 'signIn')}</button>
  </form></div>;
  return <div className="stack">
    <Conflicts lang={lang} />
    <p className="card" role="status"><b>{t(lang, label[s.state])}</b>{s.pending ? <><br />{t(lang, 'waitingSend')}: <bdi>{s.pending}</bdi></> : null}{s.at && <><br /><bdi>{dayTime(s.at)}</bdi></>}</p>
    <button type="button" className="btn wide" onClick={() => void syncNow()}>{t(lang, 'syncNow')}</button>
    <NewPassword lang={lang} />
    <button type="button" className="btn ghost" onClick={async () => { await supabase!.auth.signOut(); void syncNow(); }}>{t(lang, 'signOut')}</button>
  </div>;
}
