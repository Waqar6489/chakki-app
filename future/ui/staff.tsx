import { FormEvent, useEffect, useState } from 'react';
import { supabase } from '../data/remote';
import { Key, Lang, t } from './i18n';

type Person = { user_id: string; role: string; blocked: boolean; email?: string };
const roles = ['operator', 'manager', 'accountant', 'viewer'];

export function Staff({ lang }: { lang: Lang }) {
  const [list, setList] = useState<Person[]>(), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [role, setRole] = useState('operator'), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  async function call(body: object) {
    setBusy(true); setErr('');
    try {
      const { data, error } = await supabase!.functions.invoke('staff', { body: { business: localStorage.getItem('millId'), ...body } });
      if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error ?? error.message);
      return data;
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const load = () => call({ action: 'list' }).then(d => d && setList(d.staff));
  useEffect(() => { if (supabase && localStorage.getItem('role') === 'owner') void load(); }, []);
  if (!supabase || localStorage.getItem('role') !== 'owner') return <p className="card">{t(lang, 'ownerOnly')}</p>;
  async function add(e: FormEvent) {
    e.preventDefault(); setDone(false);
    if (await call({ action: 'add', email, password, role })) { setEmail(''); setPassword(''); setDone(true); await load(); }
  }
  return <div className="stack">
    <form className="card" onSubmit={add}>
      <label>{t(lang, 'email')}<input type="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>{t(lang, 'tempPass')}<input dir="ltr" autoComplete="off" value={password} onChange={e => setPassword(e.target.value)} /></label>
      <label>{t(lang, 'role')}<select value={role} onChange={e => setRole(e.target.value)}>{roles.map(r => <option key={r} value={r}>{t(lang, r as Key)}</option>)}</select></label>
      {done && <p className="saved" role="status">✓ {t(lang, 'saved')}</p>}
      <button className="btn wide" disabled={busy || !email || password.length < 8}>{t(lang, 'addStaff')}</button>
    </form>
    {err && <p className="error" role="alert"><bdi>{err}</bdi></p>}
    {list?.map(p => <div className="card" key={p.user_id}><b><bdi>{p.email}</bdi></b><br />{t(lang, p.role as Key)}{p.blocked && <> · <span className="error">{t(lang, 'blockedWord')}</span></>}
      {p.role !== 'owner' && <p><button type="button" className={p.blocked ? 'btn ghost' : 'btn danger'} disabled={busy} onClick={() => call({ action: 'block', user: p.user_id, blocked: !p.blocked }).then(load)}>{t(lang, p.blocked ? 'unblock' : 'block')}</button></p>}</div>)}
  </div>;
}

export function NewPassword({ lang }: { lang: Lang }) {
  const [v, setV] = useState(''), [msg, setMsg] = useState<Key>();
  async function save(e: FormEvent) {
    e.preventDefault();
    const { error } = await supabase!.auth.updateUser({ password: v });
    setMsg(error ? 'failed' : 'saved'); if (!error) setV('');
  }
  return <form className="card" onSubmit={save}><label>{t(lang, 'myPass')}<input type="password" autoComplete="new-password" value={v} onChange={e => setV(e.target.value)} /></label>
    {msg && <p className={msg === 'saved' ? 'saved' : 'error'}>{t(lang, msg)}</p>}<button className="btn" disabled={v.length < 8}>{t(lang, 'save')}</button></form>;
}
