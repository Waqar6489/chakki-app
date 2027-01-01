import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Key, Lang, LANGS, greetingKey, t } from './i18n';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, BUSINESS } from '../data/db';
import { Opening, Search, UpdateBar, Customer } from './parts';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/noto-nastaliq-urdu/arabic-400.css';
import '@fontsource/noto-nastaliq-urdu/arabic-700.css';
import './style.css';
import { NewOrder } from './order';
import { CatalogPage } from './catalogPage';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import { Consent, applyMotion, useReady } from './extra';
import { moneyDue } from '../domain/accounts';
import { Legal } from './legal';
import { canOpen, currentRole, checkInDue, lastCheck } from '../domain/roles';
import { LockScreen, Security } from './lock';
import { Deposits, EditCustomer } from './deposit';
import { Expenses, Closing } from './cash';
import { Dashboard, Reports } from './reports';
import { Receipt } from './receipt';
import { BackupPage } from './backupPage';
import { Give } from './give';
import { More, MillSettings, About } from './more';
import { clock, hourNow } from './time';
import { Profile, WheatHome } from './profile';
import { Money } from './pay';
import { Work, useOpenOrders } from './work';
import { stage } from '../data/db';
import { AddCustomer, Customers, Bell, useSettings } from './screens';


const P: Record<string, string> = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10', work: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 6a3 3 0 100 6 3 3 0 000-6zm0-6v6',
  customers: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-8 15-8 16 0', money: 'M3 6h18v12H3zm9 3a3 3 0 100 6 3 3 0 000-6z', more: 'M5 12h.01M12 12h.01M19 12h.01',
  wheat: 'M12 21V6M12 11c-4 0-5-3-5-5 3 0 5 2 5 5zm0 0c4 0 5-3 5-5-3 0-5 2-5 5zm0 6c-4 0-5-3-5-5 3 0 5 2 5 5zm0 0c4 0 5-3 5-5-3 0-5 2-5 5z',
  find: 'M11 4a7 7 0 100 14 7 7 0 000-14zm9 16l-4-4', give: 'M8 3h8l-2 4c4 3 6 7 5 11q-1 3-4 3H9q-3 0-4-3c-1-4 1-8 5-11z',
  deposit: 'M3 8h18v12H3zM2 4h20v4H2zm8 8h4', dashboard: 'M4 4h7v7H4zm9 0h7v4h-7zm0 7h7v9h-7zM4 14h7v6H4z',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14l-1.5 1.5m-11 11L5 19', moon: 'M20 14A8 8 0 1110 4a7 7 0 0010 10z',
};
const Icon = ({ n, s = 26 }: { n: string; s?: number }) => <svg aria-hidden="true" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={P[n === 'pay' ? 'money' : n]} /></svg>;

const useRoute = () => {
  const [r, set] = useState(location.hash.slice(1) || 'home');
  useEffect(() => { const f = () => set(location.hash.slice(1) || 'home'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r;
};
const read = (): Lang => { try { const v = localStorage.getItem('lang'); return v === 'ur' || v === 'ro' ? v : 'en'; } catch { return 'en'; } };

const TITLES: Record<string, Key> = { addcustomer: 'add', customer: 'customers', edit: 'editCustomer', find: 'customers', money: 'pay', mill: 'millSettings', rates: 'ratePage', backup: 'backup', closing: 'closing' };

function App() {
  const route = useRoute(), [lang, setLang] = useState<Lang>(read), [now, setNow] = useState(new Date());
  const [startup, setStartup] = useState<'opening' | 'loading' | 'ready' | 'error'>('opening'), [splashDone, setSplashDone] = useState(false);
  useEffect(() => { document.documentElement.lang = lang === 'ro' ? 'ur-Latn' : lang; document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr'; try { localStorage.setItem('lang', lang); } catch { /* keeps working */ } }, [lang]);
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(i); }, []);
  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        await db.open();
        if (active) setStartup('loading');
        await Promise.all(db.tables.map(table => table.count()));
        if (active) setStartup('ready');
      } catch (error) {
        console.error('Application startup failed while opening local data', error);
        if (active) setStartup('error');
      }
    }
    void initialize();
    return () => { active = false; };
  }, []);
  const customers = useLiveQuery(() => db.customers.where('businessId').equals(BUSINESS).toArray(), [], []);
  const settings = useSettings();
  const millName = settings?.millName ?? 'E-Chakki Khata', ownerName = settings?.ownerName;
  const h = hourNow(now), x = (k: Key) => t(lang, k);
  const nav: Key[] = ['home', 'work', 'customers', 'money', 'more'];
  const tiles: Key[] = ['wheat', 'find', 'pay', 'give', 'deposit', 'dashboard'];
  const [base, arg] = route.split(':');
  const page = base === 'find' ? 'customers' : base;
  const known = [...nav, ...tiles, 'addcustomer', 'customer', 'edit', 'receipt', 'mill', 'rates', 'backup', 'about', 'expenses', 'closing', 'security', 'account', 'staff', 'privacy', 'terms', 'license', 'reports'].includes(page) ? page : 'home';
  const tab = ['mill', 'rates', 'backup', 'about', 'expenses', 'closing', 'security', 'account', 'staff', 'privacy', 'terms', 'license'].includes(known) ? 'more' : known === 'pay' ? 'money' : known === 'addcustomer' || known === 'customer' || known === 'edit' ? 'customers' : known;
  const open = useOpenOrders() ?? [], readyCount = useReady().length;
  const unpaid = useLiveQuery(async () => { const due = new Map<string, number>(); for (const e of await db.money.toArray()) due.set(e.customerId, (due.get(e.customerId) ?? 0) + moneyDue([e])); return [...due.values()].filter(v => v > 0).length; }, [], 0);
  return <div className="shell">
    <Opening lang={lang} status={startup} onComplete={() => setSplashDone(true)} onRetry={() => location.reload()} />
    {splashDone && <><Consent lang={lang} /><LockScreen lang={lang} /></>}
    <UpdateBar lang={lang} />
    <nav>{nav.filter(k => canOpen(currentRole(), k)).map(k => <a key={k} href={'#' + k} aria-current={tab === k ? 'page' : undefined}><Icon n={k} /><span>{x(k)}</span></a>)}</nav>
    <div className="content">
    <header className="appbar">
      {known !== 'home' && <button type="button" className="back" aria-label={x('backWord')} onClick={() => history.length > 1 ? history.back() : (location.hash = 'home')}><svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg></button>}
      <div className="brand"><img src="/icon-192.png" alt="" width="36" height="36" /><div>
        <h1><bdi>{known === 'home' ? millName : x(TITLES[known] ?? known as Key)}</bdi></h1>
        <p className="owner">✓ {x('onPhone')}</p></div></div>
      <div className="actions"><Bell lang={lang} />
        <select aria-label={x('language')} value={lang} onChange={e => setLang(e.target.value as Lang)}>{LANGS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></div>
      </header>
    <main key={route}>
      {startup === 'error' && <div className="startup-error" role="alert">{x('bootError')} <button type="button" className="btn" onClick={() => location.reload()}>{x('retry')}</button></div>}
      {checkInDue(currentRole(), lastCheck()) && !['account', 'about', 'more', 'security', 'privacy', 'terms', 'license'].includes(known)
        ? <div className="card"><p>{x('checkIn')}</p><a className="btn" href="#account">{x('account')}</a></div>
        : !canOpen(currentRole(), known) ? <p className="card">{x('notAllowed')}</p> : known === 'home' ? <>
        <p className="today"><Icon n={h >= 5 && h < 17 ? 'sun' : 'moon'} s={20} /><bdi>{now.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', weekday: 'long', day: 'numeric', month: 'long' })}</bdi> · <bdi>{clock(now)}</bdi></p>
        <h2 className="hello">{x(greetingKey(h))}{ownerName ? `, ${ownerName}` : ''}</h2>
        <Search lang={lang} customers={customers} />
        <section className="tiles">{tiles.filter(k => canOpen(currentRole(), k)).map(k => <a key={k} className={'tile ' + k} href={k === 'wheat' ? '#wheat:new' : '#' + k}><Icon n={k} s={40} />{x(k)}</a>)}</section>
        <section className="card"><h2>{x('waiting')}</h2><div className="counts">{([['cleanTab', open.filter(q => stage(q.o) === 'clean').length, 'work'], ['millTab', open.filter(q => stage(q.o) === 'mill').length, 'work'], ['readyTab', readyCount, 'work'], ['unpaid', unpaid, 'money']] as const).map(([k, n, h]) => <a key={k} href={'#' + h}><b>{n}</b>{x(k)}</a>)}</div></section>
      </> : known === 'customers' ? <><h2>{x('customers')}</h2><Customers lang={lang} /></>
        : known === 'addcustomer' ? <><h2>{x('add')}</h2><AddCustomer lang={lang} /></>
        : known === 'customer' ? <><h2>{x('customers')}</h2><Profile lang={lang} id={arg} /></>
        : known === 'receipt' ? <><h2 className="no-print">{x('receipt')}</h2><Receipt lang={lang} id={arg} /></>
        : known === 'reports' ? <Reports lang={lang} />
        : known === 'dashboard' ? <><h2>{x('dashboard')}</h2><Dashboard lang={lang} /></>
        : known === 'deposit' ? <><h2>{x('deposit')}</h2><Deposits lang={lang} /></>
        : known === 'edit' ? <><h2>{x('editCustomer')}</h2><EditCustomer lang={lang} id={arg} /></>
        : known === 'work' ? <><h2>{x('work')}</h2><Work lang={lang} /></>
        : known === 'money' || known === 'pay' ? <><h2>{x('pay')}</h2><Money lang={lang} id={arg} /></>
        : known === 'give' ? <><h2>{x('give')}</h2><Give lang={lang} id={arg} /></>
        : known === 'more' ? <><h2>{x('more')}</h2><More lang={lang} /></>
        : known === 'mill' ? <><h2>{x('millSettings')}</h2><MillSettings lang={lang} /></>
        : known === 'rates' ? <><h2>{x('ratePage')}</h2><CatalogPage lang={lang} /></>
        : known === 'backup' ? <><h2>{x('backup')}</h2><BackupPage lang={lang} /></>
        : known === 'expenses' ? <><h2>{x('expenses')}</h2><Expenses lang={lang} /></>
        : known === 'closing' ? <><h2>{x('closing')}</h2><Closing lang={lang} /></>
        : known === 'security' ? <><h2>{x('security')}</h2><Security lang={lang} /></>
        : known === 'privacy' || known === 'terms' || known === 'license' ? <><h2>{x(known)}</h2><Legal lang={lang} name={known} /></>
        : known === 'about' ? <><h2>{x('about')}</h2><About lang={lang} /></>
        : known === 'wheat' ? <><h2>{x('wheat')}</h2>{!arg ? <WheatHome lang={lang} /> : <NewOrder key={arg} lang={lang} id={arg} />}</>
        : <section className="card"><h2>{x(known as Key)}</h2><p>{x('soon')}</p><a className="btn" href="#home">{x('back')}</a></section>}
    </main></div>
  </div>;
}
navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear our data
applyMotion();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
