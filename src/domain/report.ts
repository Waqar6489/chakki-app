import type { OrderRow, MoneyRow, FlourRow } from '../data/db';
import { flourBalance } from './rules';

export type Period = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom';
/** Calendar date in Pakistan, as YYYY-MM-DD. */
export const pkDay = (d: Date | string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));

export function range(p: Period, now: Date, from = '', to = ''): [string, string] {
  const today = pkDay(now), back = (n: number) => pkDay(new Date(now.getTime() - n * 86_400_000));
  if (p === 'custom') return [from || '0000', to || today];
  if (p === 'yesterday') return [back(1), back(1)];
  return [p === 'today' ? today : p === 'week' ? back(6) : p === 'month' ? today.slice(0, 8) + '01' : today.slice(0, 5) + '01-01', today];
}

export type All = { orders: OrderRow[]; money: MoneyRow[]; flour: FlourRow[] };
export function summarize(all: All, [from, to]: [string, string], power = '', customerId = '') {
  const inRange = (x: { createdAt: string }) => { const d = pkDay(x.createdAt); return d >= from && d <= to; };
  const mine = <T extends { customerId: string }>(l: T[]) => customerId ? l.filter(x => x.customerId === customerId) : l;
  const orders = mine(all.orders).filter(o => !o.cancelled && (!power || o.power === power));
  const list = orders.filter(inRange), money = mine(all.money), flour = mine(all.flour);
  const sum = <T>(l: T[], f: (x: T) => number) => l.reduce((s, x) => s + f(x), 0);
  const balances = <T extends { customerId: string }>(l: T[], f: (g: T[]) => number) => [...new Set(l.map(x => x.customerId))].map(id => f(l.filter(x => x.customerId === id)));
  return {
    orders: list,
    count: list.length,
    wheatG: sum(list, o => o.receivedG),
    producedG: sum(list, o => o.producedG ?? 0),
    cashPaisa: sum(money.filter(inRange), m => m.type === 'payment' ? m.paisa : m.type === 'refund' ? -m.paisa : 0),
    givenG: sum(flour.filter(inRange), f => f.type === 'given' ? f.grams : f.type === 'returned' ? -f.grams : 0),
    // balances as they are now, whatever the period
    duePaisa: sum(balances(money, g => sum(g, m => m.type === 'payment' ? -m.paisa : m.paisa)), v => Math.max(v, 0)),
    owedG: sum(balances(flour, flourBalance), v => Math.max(v, 0)),
    waitingClean: orders.filter(o => o.cleaning && !o.cleanedG).length,
    waitingMill: orders.filter(o => (!o.cleaning || o.cleanedG) && !o.producedG).length,
  };
}

/** CSV cell that Excel will not run as a formula. */
export const cell = (v: unknown) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };

/** Points for the charts: at least 7 days; long periods are grouped into at most 12 steps. */
export function series(all: All, [from, to]: [string, string], power = '', customerId = '') {
  const DAY = 86_400_000, end = Date.parse(to), asked = Date.parse(from);
  const start = Math.min(Number.isNaN(asked) ? end - 364 * DAY : Math.max(asked, end - 364 * DAY), end - 6 * DAY);
  const days = Math.round((end - start) / DAY) + 1, size = Math.ceil(days / (days <= 14 ? days : 12));
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  return Array.from({ length: Math.ceil(days / size) }, (_, i) => {
    const a = iso(start + i * size * DAY), b = iso(Math.min(start + ((i + 1) * size - 1) * DAY, end)), s = summarize(all, [a, b], power, customerId);
    const billed = all.money.filter(m => (!customerId || m.customerId === customerId) && (m.type === 'charge' || m.type === 'adjustment') && pkDay(m.createdAt) >= a && pkDay(m.createdAt) <= b).reduce((n, m) => n + m.paisa, 0);
    return { label: a.slice(5), wheatG: s.wheatG, cashPaisa: s.cashPaisa, udhaarPaisa: Math.max(billed - s.cashPaisa, 0) };
  });
}
/** Only milled orders: how much of the wheat became flour, and how much was bran or loss. */
export function milled(orders: All['orders']) {
  const done = orders.filter(o => o.producedG);
  const wheatG = done.reduce((n, o) => n + o.receivedG, 0), flourG = done.reduce((n, o) => n + o.producedG!, 0);
  return { wheatG, flourG, lossG: Math.max(wheatG - flourG, 0) };
}
