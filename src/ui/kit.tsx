import { ReactNode } from 'react';
import { Key, Lang, t } from './i18n';

const PATHS = { save: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7', add: 'M12 5v14M5 12h14', print: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z', send: 'M3 11l18-8-8 18-2-8z', check: 'M4 12l5 5L20 6', close: 'M6 6l12 12M18 6L6 18', wheat: 'M12 21V7M12 12c-4 0-5-3-5-5 3 0 5 2 5 5zm0 0c4 0 5-3 5-5-3 0-5 2-5 5z', money: 'M3 6h18v12H3zm9 3a3 3 0 100 6 3 3 0 000-6z', bag: 'M8 3h8l-2 4c4 3 6 7 5 11q-1 3-4 3H9q-3 0-4-3c-1-4 1-8 5-11z', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4', receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', file: 'M6 3h9l4 4v14H6zM12 10v7m-3-3l3 3 3-3', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14l-1.5 1.5m-11 11L5 19', bolt: 'M13 2L4 14h7l-1 8 9-12h-7z', broom: 'M14 4l6 6M15 9l-6 6m-5 1l4-4 4 4-4 4z' };
export type IconName = keyof typeof PATHS;
export const Ic = ({ n }: { n: IconName }) => <svg className="ic" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[n]} /></svg>;

/** "Enter …" text shown inside an empty field. */
export const ph = (lang: Lang, k: Key) => lang === 'ur' ? `${t(lang, k)} لکھیں` : lang === 'ro' ? `${t(lang, k)} likhein` : `Enter ${t(lang, k).toLowerCase()}`;

export const Step = ({ n, title, children }: { n: number; title: string; children: ReactNode }) => <section className="card step-card"><h3><b>{n}</b>{title}</h3>{children}</section>;

/** Used wherever there are exactly two choices. */
export function Cards<T extends string>({ value, onPick, options }: { value: T | ''; onPick: (v: T) => void; options: { v: T; label: string; note?: string; icon: IconName }[] }) {
  return <div className="cards">{options.map(o => <button type="button" key={o.v} aria-pressed={value === o.v} onClick={() => onPick(o.v)}><Ic n={o.icon} /><b>{o.label}</b>{o.note && <small>{o.note}</small>}</button>)}</div>;
}
