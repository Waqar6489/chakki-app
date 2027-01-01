import { Ic, ph } from './kit';
import { useState } from 'react';
import { canCorrect, currentRole } from '../domain/roles';
import { Key, Lang, t } from './i18n';

/** Two steps and a reason, so nothing is reversed by one accidental tap. */
export function Correct({ lang, label, run }: { lang: Lang; label: Key; run: (reason: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false), [reason, setReason] = useState(''), [err, setErr] = useState(false);
  if (!canCorrect(currentRole(), label)) return null;
  if (!open) return <p><button type="button" className="btn ghost" onClick={() => setOpen(true)}>{t(lang, label)}</button></p>;
  return <div className="correct">
    <label>{t(lang, 'reason')}<input placeholder={ph(lang, 'reason')} value={reason} onChange={e => setReason(e.target.value)} /></label>
    {err && <p className="error" role="alert">{t(lang, 'failed')}</p>}
    <button type="button" className="btn ghost" onClick={() => setOpen(false)}><Ic n="close" />{t(lang, 'no')}</button>{' '}
    <button type="button" className="btn danger" disabled={!reason.trim()} onClick={() => run(reason).then(() => setOpen(false), () => setErr(true))}>{t(lang, label)}</button>
  </div>;
}
