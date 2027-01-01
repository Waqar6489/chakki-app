import type { CustomerRow, MoneyRow, FlourRow, ExpenseRow } from '../data/db';
import { flourBalance } from './rules';
import { pkDay } from './report';

export type Sheet = (string | number)[][];
type All = { customers: CustomerRow[]; money: MoneyRow[]; flour: FlourRow[]; expenses: ExpenseRow[] };
const due = (l: MoneyRow[]) => l.reduce((s, m) => s + (m.type === 'payment' ? -m.paisa : m.paisa), 0);

/** Rows for a date range. Balances are as of now. */
export function sheet(kind: 'payments' | 'flour' | 'expenseList' | 'balances', all: All, [from, to]: [string, string], who = ''): Sheet {
  const inRange = (x: { createdAt: string }) => { const d = pkDay(x.createdAt); return d >= from && d <= to; };
  const by = new Map(all.customers.map(c => [c.id, c])), token = (id: string) => by.get(id)?.token ?? '', name = (id: string) => by.get(id)?.name ?? '';
  const mine = <T extends { customerId: string; createdAt: string }>(l: T[]) => l.filter(x => inRange(x) && (!who || x.customerId === who));
  if (kind === 'payments') return [['Date', 'Token', 'Name', 'Type', 'Rs', 'Note'], ...mine(all.money).filter(m => m.type === 'payment' || m.type === 'refund').map(m => [pkDay(m.createdAt), token(m.customerId), name(m.customerId), m.type === 'refund' ? 'removed' : 'payment', (m.type === 'refund' ? -m.paisa : m.paisa) / 100, m.note ?? ''])];
  if (kind === 'flour') return [['Date', 'Token', 'Name', 'Type', 'kg', 'Note'], ...mine(all.flour).map(f => [pkDay(f.createdAt), token(f.customerId), name(f.customerId), f.type, f.grams / 1000, f.note ?? ''])];
  if (kind === 'expenseList') return [['Date', 'Type', 'Rs', 'Note'], ...all.expenses.filter(e => !e.cancelled && inRange(e)).map(e => [pkDay(e.createdAt), e.category, e.paisa / 100, e.note])];
  return [['Token', 'Name', 'Phone', 'Due Rs', 'Flour kg'], ...all.customers.filter(c => !who || c.id === who).map(c =>
    [c.token, c.name, c.phone, due(all.money.filter(m => m.customerId === c.id)) / 100, flourBalance(all.flour.filter(f => f.customerId === c.id)) / 1000])];
}
