import { Ic, ph } from './kit';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { check, hasPin, removePin, setPin, waitMs } from '../data/pin';
import { DocName, Legal, LegalLinks } from './legal';
import { Key, Lang, t } from './i18n';

const IDLE = 10 * 60_000;
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);
const PinInput = ({ label, value, set }: { label: string; value: string; set: (v: string) => void }) =>
  <label>{label}<input type="password" inputMode="numeric" autoComplete="off" value={value} onChange={e => set(digits(e.target.value))} /></label>;

/** Covers the app without closing it, so a half-filled form is still there after unlocking. */
export function LockScreen({ lang }: { lang: Lang }) {
  const [locked, setLocked] = useState(() => hasPin(localStorage)), [pin, setP] = useState(''), [code, setCode] = useState(''), [forgot, setForgot] = useState(false), [msg, setMsg] = useState<Key>(), [busy, setBusy] = useState(false);
  const [reading, setReading] = useState<DocName>();
  const ref = useRef<HTMLDialogElement>(null), last = useRef(Date.now());
  useEffect(() => {
    const idle = () => { if (hasPin(localStorage) && Date.now() - last.current > IDLE) setLocked(true); };
    const touch = () => { idle(); last.current = Date.now(); }, now = () => setLocked(true);
    const i = setInterval(idle, 15_000);
    addEventListener('pointerdown', touch); addEventListener('keydown', touch); addEventListener('lock-now', now); document.addEventListener('visibilitychange', idle);
    return () => { clearInterval(i); removeEventListener('pointerdown', touch); removeEventListener('keydown', touch); removeEventListener('lock-now', now); document.removeEventListener('visibilitychange', idle); };
  }, []);
  useEffect(() => { const d = ref.current; if (!d) return; if (locked && !d.open) d.showModal(); if (!locked && d.open) d.close(); }, [locked]);
  async function unlock(e: FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true); setMsg(undefined);
    const ok = await check(localStorage, forgot ? 'code' : 'pin', forgot ? code : pin);
    if (ok) { if (forgot) removePin(localStorage); last.current = Date.now(); setLocked(false); setForgot(false); if (forgot) location.hash = 'security'; }
    else setMsg(waitMs(localStorage) ? 'waitTry' : 'wrongPin');
    setP(''); setCode(''); setBusy(false);
  }
  return <dialog ref={ref} className="lock" onCancel={e => e.preventDefault()} onClose={() => { if (locked) ref.current?.showModal(); }}>
    {reading ? <div className="stack"><button type="button" className="btn ghost" onClick={() => setReading(undefined)}><Ic n="close" />{t(lang, 'no')}</button><Legal lang={lang} name={reading} /></div> : <><form onSubmit={unlock}><img src="/icon-192.png" alt="" width="96" height="96" /><h2>E-Chakki Khata</h2><p className="tagline">Har Dane Ka Mukammal Hisab</p>
      {forgot ? <label>{t(lang, 'recovery')}<input placeholder={ph(lang, 'recovery')} value={code} onChange={e => setCode(e.target.value)} autoComplete="off" /></label> : <><p>{t(lang, 'enterPin')}</p>
        <div className="dots" role="status" aria-label={`${pin.length}/6`}>{[0, 1, 2, 3, 4, 5].map(i => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
        <div className="pad" onKeyDown={e => { if (/^\d$/.test(e.key)) setP(p => digits(p + e.key)); if (e.key === 'Backspace') setP(p => p.slice(0, -1)); }}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map(k => <button type="button" key={k} autoFocus={k === '1'} onClick={() => setP(p => k === 'C' ? '' : k === '⌫' ? p.slice(0, -1) : digits(p + k))}>{k}</button>)}
        </div></>}
      {msg && <p className="error" role="alert">{t(lang, msg)}</p>}
      <button className="btn wide" disabled={busy || (forgot ? !code : pin.length !== 6)}><Ic n="lock" />{t(lang, 'unlock')}</button>
      <p><button type="button" className="btn ghost" onClick={() => { setForgot(!forgot); setMsg(undefined); }}>{t(lang, forgot ? 'enterPin' : 'forgot')}</button></p>
    </form><p style={{ textAlign: 'center' }}><small>Built by Waqar Ali</small></p><LegalLinks lang={lang} onClick={setReading} /></>}
  </dialog>;
}

export function Security({ lang }: { lang: Lang }) {
  const [on, setOn] = useState(() => hasPin(localStorage)), [old, setOld] = useState(''), [a, setA] = useState(''), [b, setB] = useState(''), [code, setCode] = useState(''), [msg, setMsg] = useState<Key>();
  const allowed = async () => { if (!on || (await check(localStorage, 'pin', old))) return true; setMsg(waitMs(localStorage) ? 'waitTry' : 'wrongPin'); return false; };
  async function save(e: FormEvent) {
    e.preventDefault(); if (a.length !== 6 || a !== b || !(await allowed())) return;
    setCode(await setPin(localStorage, a)); setOn(true); setOld(''); setA(''); setB(''); setMsg('saved');
  }
  async function off() { if (await allowed()) { removePin(localStorage); setOn(false); setOld(''); setCode(''); setMsg(undefined); } }
  return <div className="stack">
    {code && <div className="card" role="status"><p>{t(lang, 'writeCode')}</p><p className="code"><bdi dir="ltr">{code.match(/.{4}/g)!.join(' ')}</bdi></p></div>}
    <form className="card" onSubmit={save}>
      {on && <PinInput label={t(lang, 'oldPin')} value={old} set={setOld} />}
      <PinInput label={t(lang, 'newPin')} value={a} set={setA} /><PinInput label={t(lang, 'againPin')} value={b} set={setB} />
      {b.length === 6 && a !== b && <p className="error" role="alert">{t(lang, 'pinDiffer')}</p>}
      {msg && <p className={msg === 'saved' ? 'saved' : 'error'}>{t(lang, msg)}</p>}
      <button className="btn" disabled={a.length !== 6 || a !== b || (on && old.length !== 6)}><Ic n="save" />{t(lang, 'save')}</button>
    </form>
    {on && <><button type="button" className="btn wide" onClick={() => dispatchEvent(new Event('lock-now'))}><Ic n="lock" />{t(lang, 'lockNow')}</button>
      <button type="button" className="btn ghost" disabled={old.length !== 6} onClick={off}>{t(lang, 'pinOff')}</button></>}
    <p>{t(lang, 'pinNote')}</p>
  </div>;
}
