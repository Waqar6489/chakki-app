import { Ic } from './kit';
import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Lang, t } from './i18n';

export type Customer = { id?: string; token: number; name: string; phone: string; address?: string };
export const matches = (list: Customer[], q: string) => {
  const s = q.trim().toLowerCase();
  return s ? list.filter(c => String(c.token) === s || c.name.toLowerCase().includes(s) || c.phone.replace(/\D/g, '').includes(s.replace(/\D/g, '') || '×')) : [];
};

export function Search({ lang, customers }: { lang: Lang; customers: Customer[] }) {
  const [q, set] = useState(''), found = matches(customers, q);
  return <div className="search">
    <input type="search" value={q} onChange={e => set(e.target.value)} placeholder={t(lang, 'search')} aria-label={t(lang, 'search')} />
    {q.trim() && <ul className="card" role="status">{found.length ? found.map(c => <li key={c.token}>{c.id ? <a href={'#customer:' + c.id}><b>{t(lang, 'token')} {c.token}</b> · {c.name} ›</a> : <><b>{t(lang, 'token')} {c.token}</b> · {c.name}</>}</li>) : <li>{t(lang, 'none')}</li>}</ul>}
  </div>;
}

export function CustomerBanner({ lang, c }: { lang: Lang; c: Customer }) {
  return <div className="banner"><strong>{t(lang, 'token')} {c.token}</strong><span>{c.name}{c.phone && <><br /><bdi dir="ltr">{c.phone}</bdi></>}{c.address && <><br />{c.address}</>}</span></div>;
}

export function ConfirmDialog({ lang, open, c, detail, onYes, onNo }: { lang: Lang; open: boolean; c: Customer; detail: string; onYes: () => void; onNo: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), used = useRef(false);
  useEffect(() => { const d = ref.current!; if (open && !d.open) { used.current = false; d.showModal(); } if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={ref} onCancel={e => { e.preventDefault(); onNo(); }}>
    <CustomerBanner lang={lang} c={c} /><p>{detail}</p>
    <button className="btn ghost" autoFocus onClick={onNo}><Ic n="close" />{t(lang, 'no')}</button>
    <button className="btn" onClick={() => { if (!used.current) { used.current = true; onYes(); } }}><Ic n="check" />{t(lang, 'yes')}</button>
  </dialog>;
}

const OPENING_DURATION_MS = 4000;

export function Opening({ lang, status, onComplete, onRetry }: { lang: Lang; status: 'opening' | 'loading' | 'ready' | 'error'; onComplete: () => void; onRetry: () => void }) {
  const [show, setShow] = useState(() => {
    try { return !sessionStorage.getItem('opened') && !matchMedia('(prefers-reduced-motion: reduce)').matches && localStorage.getItem('noMotion') !== '1'; }
    catch { return false; }
  });
  const [leaving, setLeaving] = useState(false), [loadedParts, setLoadedParts] = useState(0), [elapsed, setElapsed] = useState(0), onCompleteRef = useRef(onComplete);
  const startedAt = useRef(performance.now());
  onCompleteRef.current = onComplete;
  const logoReady = loadedParts >= 4, progress = Math.min(100, elapsed / OPENING_DURATION_MS * 100);
  useEffect(() => { if (!show) onCompleteRef.current(); }, [show]);
  useEffect(() => {
    if (!show || leaving) return;
    let frame = 0;
    const update = () => {
      const nextElapsed = Math.min(OPENING_DURATION_MS, performance.now() - startedAt.current);
      setElapsed(nextElapsed);
      if (nextElapsed < OPENING_DURATION_MS) frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [show, leaving]);
  useEffect(() => {
    if (!show || status !== 'ready' || !logoReady || leaving) return;
    const remaining = Math.max(0, OPENING_DURATION_MS - (performance.now() - startedAt.current));
    const timer = setTimeout(() => {
      setElapsed(OPENING_DURATION_MS);
      setLeaving(true);
    }, remaining);
    return () => clearTimeout(timer);
  }, [show, status, logoReady, leaving]);
  useEffect(() => {
    if (!leaving) return;
    try { sessionStorage.setItem('opened', '1'); } catch { /* splash can still close */ }
    const timer = setTimeout(() => setShow(false), 280);
    return () => clearTimeout(timer);
  }, [leaving]);
  if (!show) return null;
  const dismiss = () => setLeaving(true), loaded = () => setLoadedParts(n => Math.min(4, n + 1));
  return <div className={`opening${leaving ? ' is-leaving' : ''}`} role="status" aria-label="E-Chakki Khata loading">
    <div className="opening-content">
      <div className="opening-logo">
        <img className="opening-logo-still" src="/splash-logo-static.png" alt="E-Chakki Khata logo" onLoad={loaded} onError={loaded} />
        <span className="opening-wheel-window" aria-hidden="true"><img className="opening-wheel" src="/splash-chakki-rotor.png" onLoad={loaded} onError={loaded} /></span>
        <img className="opening-static-base" src="/splash-chakki-base.png" alt="" aria-hidden="true" onLoad={loaded} onError={loaded} />
        <img className="opening-shaft" src="/splash-chakki-shaft.png" alt="" aria-hidden="true" onLoad={loaded} onError={loaded} />
      </div>
      <h1 className="opening-title">E-Chakki Khata</h1>
      <p className="opening-tagline">Your Digital Chakki Management Partner</p>
      <div className="opening-loading">
        <div className="opening-track" role="progressbar" aria-label="Application loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(progress)}>
          <span className="opening-fill" style={{ width: `${progress}%` }} />
        </div>
        <span className="opening-percent"><bdi>{Math.floor(progress)}%</bdi></span>
      </div>
      {status === 'error' && <p className="opening-error" role="alert">{t(lang, 'bootError')} <button type="button" className="opening-retry" onClick={onRetry}>{t(lang, 'retry')}</button></p>}
    </div>
    <button type="button" className="opening-skip" onClick={dismiss}>{t(lang, 'skip')}</button>
  </div>;
}

export function UpdateBar({ lang }: { lang: Lang }) {
  const { needRefresh: [need], updateServiceWorker } = useRegisterSW();
  return need ? <div className="update" role="status">{t(lang, 'update')} <button className="btn" onClick={() => updateServiceWorker(true)}>{t(lang, 'now')}</button></div> : null;
}
