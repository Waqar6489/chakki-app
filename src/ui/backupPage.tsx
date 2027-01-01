import { Ic, ph } from './kit';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import { Backup, makeBackup, readBackup, restoreBackup } from '../data/backup';
import { Key, Lang, t } from './i18n';
import { dayTime } from './time';

export const lastBackup = () => { try { return localStorage.getItem('lastBackup'); } catch { return null; } };
function download(text: string, name: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.href = url; a.download = `${name}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.chakki`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function BackupPage({ lang }: { lang: Lang }) {
  const [pass, setPass] = useState(''), [file, setFile] = useState<File>(), [found, setFound] = useState<Backup>(), [msg, setMsg] = useState<Key>(), [busy, setBusy] = useState(false), [last, setLast] = useState(lastBackup);
  async function run(job: () => Promise<void>, fail: Key) { setBusy(true); setMsg(undefined); try { await job(); } catch { setMsg(fail); } setBusy(false); }
  const save = () => run(async () => {
    download(await makeBackup(db, pass), 'e-chakki-khata-backup');
    const now = new Date().toISOString(); try { localStorage.setItem('lastBackup', now); } catch { /* reminder stays */ }
    setLast(now); setMsg('backupMade');
  }, 'failed');
  const open = () => run(async () => setFound(await readBackup(await file!.text(), pass)), 'wrongFile');
  const replace = () => run(async () => {
    download(await makeBackup(db, pass), 'before-restore'); // safety copy of what is on this phone
    await restoreBackup(db, found!); localStorage.removeItem('syncCursor'); setFound(undefined); setMsg('restored');
  }, 'failed');
  const counts = useLiveQuery(async () => [await db.customers.count(), await db.orders.count()], [], [0, 0]);
  return <div className="stack">
    <div className="card"><b>{t(lang, 'dataHere')}</b><p><bdi dir="ltr">{location.origin}</bdi><br />{t(lang, 'customers')}: <bdi>{counts[0]}</bdi> · {t(lang, 'ordersWord')}: <bdi>{counts[1]}</bdi></p><small>{t(lang, 'sameAddress')}</small></div>
    <div className="card"><p>{t(lang, 'lastBackup')}: <b>{last ? <bdi>{dayTime(last)}</bdi> : t(lang, 'never')}</b></p>
      <label>{t(lang, 'password')}<input placeholder={ph(lang, 'password')} type="password" autoComplete="new-password" value={pass} onChange={e => { setPass(e.target.value); setFound(undefined); }} /><small>{t(lang, 'passHint')}</small></label>
      <button className="btn" disabled={busy || pass.length < 8} onClick={save}><Ic n="file" />{t(lang, 'makeFile')}</button></div>
    <div className="card"><label className="file-field">{t(lang, 'restoreFile')}<span className="file-picker"><span className="file-picker-name">{file?.name ?? t(lang, 'chooseFile')}</span><input type="file" aria-label={t(lang, 'restoreFile')} accept=".chakki" onChange={e => { setFile(e.target.files?.[0]); setFound(undefined); setMsg(undefined); }} /></span></label>
      <button className="btn ghost" disabled={busy || !file || pass.length < 8} onClick={open}><Ic n="check" />{t(lang, 'checkFile')}</button>
      {found && <div role="alertdialog"><p><bdi>{dayTime(found.createdAt)}</bdi><br />{t(lang, 'customers')}: <bdi>{found.data.customers.length}</bdi> · {t(lang, 'order')}: <bdi>{found.data.orders.length}</bdi></p>
        <p className="error">{t(lang, 'replaceWarn')}</p><button className="btn" disabled={busy} onClick={replace}><Ic n="file" />{t(lang, 'replaceNow')}</button></div>}</div>
    {msg && <p role="status" className={msg === 'failed' || msg === 'wrongFile' ? 'error' : 'saved'}>{t(lang, msg)}</p>}
  </div>;
}
