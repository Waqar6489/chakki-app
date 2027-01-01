import { Category, checkCatalog } from '../domain/catalog';
import Dexie, { Table } from 'dexie';
type Conflict = { key: string };
import { FlourEntry, addFlourEntry, flourBalance, checkPayment, checkToken, nextToken, Power, Rates } from '../domain/rules';
import { changePower, newOrder, orderFee, recordCleaned, billableG, rateOf, Order } from '../domain/orders';
import { changeSettlement, moneyDue, MoneyEntry } from '../domain/accounts';

export const BUSINESS = 'local'; // replaced by the real mill ID at sign-in
type Meta = { id: string; businessId: string; deviceId: string; createdAt: string };
export type CustomerRow = Meta & { token: number; name: string; phone: string; address?: string };
export type OrderRow = Meta & Order & { customerId: string; producedG?: number; flourShareG?: number; lastOpId?: string; cancelled?: string; paused?: boolean; notified?: boolean; item?: { category: string; product: string } };
export type MoneyRow = Meta & MoneyEntry & { customerId: string; note?: string; orderId?: string };
export type Outbox = { seq?: number; table: string; rowId: string };

/** Time-ordered ID (UUIDv7), so a retried save or sync is recognised. */
export function uuid7(now = Date.now()) {
  const b = crypto.getRandomValues(new Uint8Array(16));
  for (let i = 0; i < 6; i++) b[i] = Math.floor(now / 2 ** (8 * (5 - i))) % 256;
  b[6] = (b[6] & 15) | 112; b[8] = (b[8] & 63) | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export class ChakkiDb extends Dexie {
  customers!: Table<CustomerRow, string>; orders!: Table<OrderRow, string>; money!: Table<MoneyRow, string>; outbox!: Table<Outbox, number>; settings!: Table<Settings, string>; flour!: Table<FlourRow, string>; expenses!: Table<ExpenseRow, string>; closings!: Table<ClosingRow, string>; syncBase!: Table<{ key: string; at: string }, string>; conflicts!: Table<Conflict, string>; rateHistory!: Table<{ seq?: number; rates: Rates; createdAt: string }, number>;
  constructor(name = 'mian-chakki') {
    super(name);
    this.version(1).stores({ customers: 'id, businessId, &[businessId+token], name, phone', orders: 'id, customerId, createdAt', money: 'id, customerId, createdAt', outbox: '++seq' });
    this.version(2).stores({ settings: 'id', rateHistory: '++seq' });
    this.version(3).stores({ flour: 'id, customerId, orderId' });
    this.version(4).stores({ expenses: 'id, createdAt', closings: 'id, day' });
    this.version(5).stores({ syncBase: 'key', conflicts: 'key' });
  }
}
export const db = new ChakkiDb();

const deviceId = () => { try { const v = localStorage.getItem('device') ?? uuid7(); localStorage.setItem('device', v); return v; } catch { return 'unknown'; } };
const meta = (id: string): Meta => ({ id, businessId: BUSINESS, deviceId: deviceId(), createdAt: new Date().toISOString() });

/** Each save writes the record and its sync note together, or neither. opId makes a double press harmless. */
export const addCustomer = (d: ChakkiDb, opId: string, input: { name: string; phone: string; address?: string; token?: number }) =>
  d.transaction('rw', d.customers, d.outbox, async () => {
    const old = await d.customers.get(opId);
    if (old) return old;
    if (!input.name.trim()) throw new Error('Enter the customer name');
    const used = (await d.customers.where('businessId').equals(BUSINESS).toArray()).map(c => c.token);
    const token = input.token ?? nextToken(used);
    checkToken(token, used);
    const row = { ...meta(opId), token, name: input.name.trim(), phone: input.phone.trim(), address: input.address?.trim() ?? '' };
    await d.customers.add(row); await d.outbox.add({ table: 'customers', rowId: opId });
    return row;
  });

export const addOrder = (d: ChakkiDb, opId: string, o: { customerId: string; rates: Rates; power: Power; cleaning: boolean; receivedG: number; advanceG?: number; product?: 'flour' | 'daliya'; item?: OrderRow['item'] }) =>
  d.transaction('rw', [d.customers, d.orders, d.money, d.flour, d.outbox], async () => {
    const old = await d.orders.get(opId);
    if (old) return old;
    if (!(await d.customers.get(o.customerId))) throw new Error('Customer not found');
    if (!Number.isInteger(o.receivedG) || o.receivedG <= 0) throw new Error('Enter the weight in kg');
    const row = { ...meta(opId), ...newOrder(o.rates, o.power, o.cleaning, o.receivedG, undefined, o.product), customerId: o.customerId, item: o.item };
    await d.orders.add(row); await d.outbox.add({ table: 'orders', rowId: opId });
    if (o.advanceG) { // flour taken before milling; not tied to the order, so cancelling keeps it owed
      if (!Number.isInteger(o.advanceG) || o.advanceG < 0) throw new Error('Enter the weight in kg');
      await d.flour.add({ ...meta('adv-' + opId), customerId: o.customerId, orderId: '', type: 'given', grams: o.advanceG, note: 'advance' });
      await d.outbox.add({ table: 'flour', rowId: 'adv-' + opId });
    }
    { // the fee is final at intake
      await d.money.add({ ...meta(opId), customerId: o.customerId, type: 'charge', paisa: orderFee(row).cashPaisa });
      await d.outbox.add({ table: 'money', rowId: opId });
    }
    return row;
  });

export const addPayment = (d: ChakkiDb, opId: string, customerId: string, paisa: number, creditConfirmed = false) =>
  d.transaction('rw', d.money, d.outbox, async () => {
    if (await d.money.get(opId)) return;
    checkPayment(paisa, moneyDue(await d.money.where('customerId').equals(customerId).toArray()), creditConfirmed);
    await d.money.add({ ...meta(opId), customerId, type: 'payment', paisa }); await d.outbox.add({ table: 'money', rowId: opId });
  });

export type Settings = { id: 'main'; millName?: string; ownerName?: string; phone?: string; address?: string; rates?: Rates; catalog?: Category[] };
export const saveMill = (d: ChakkiDb, mill: { millName: string; ownerName?: string; phone: string; address: string }) =>
  d.transaction('rw', d.settings, d.outbox, async () => {
    if (!mill.millName.trim()) throw new Error('Enter the mill name');
    await d.settings.put({ ...(await d.settings.get('main')), id: 'main', ...mill, millName: mill.millName.trim() });
    await d.outbox.add({ table: 'settings', rowId: 'main' });
  });
/** Saves current rates and keeps every earlier rate set as history. */
export const saveRates = (d: ChakkiDb, rates: Rates) =>
  d.transaction('rw', d.settings, d.rateHistory, d.outbox, async () => {
    for (const t of [rates, ...(rates.daliya ? [rates.daliya] : [])]) for (const r of [t.solar.plain, t.solar.cleaning, t.electricity.plain, t.electricity.cleaning])
      if (![r.cashPaisa, r.flourG].every(n => Number.isInteger(n) && n > 0)) throw new Error('Enter every rate');
    await d.settings.put({ ...(await d.settings.get('main')), id: 'main', rates });
    await d.rateHistory.add({ rates, createdAt: new Date().toISOString() });
    await d.outbox.add({ table: 'settings', rowId: 'main' });
  });

export type FlourRow = Meta & FlourEntry & { customerId: string; orderId: string; note?: string };
type Work = 'clean' | 'start' | 'finish';
export const stage = (o: OrderRow) => o.cancelled ? 'cancelled' : o.cleaning && !o.cleanedG ? 'clean' : o.producedG ? 'done' : 'mill';

/** One step of an order. Repeating a finished step changes nothing, so nothing is charged or produced twice. */
export const workStep = (d: ChakkiDb, orderId: string, step: Work, grams = 0) =>
  d.transaction('rw', d.orders, d.money, d.flour, d.outbox, async () => {
    const o = await d.orders.get(orderId);
    if (!o) throw new Error('Order not found');
    if (o.cancelled) throw new Error('Order is cancelled');
    let next: OrderRow = o;
    if (step === 'clean') {
      if (o.cleanedG) return o;
      next = { ...o, ...recordCleaned(o, grams).order };
      if (!(await d.money.get(o.id))) { // orders saved by an older version
        await d.money.add({ ...meta(o.id), customerId: o.customerId, type: 'charge', paisa: orderFee(next).cashPaisa });
        await d.outbox.add({ table: 'money', rowId: o.id });
      }
    } else {
      if (stage(o) === 'clean') throw new Error('Cleaning is not done');
      if (o.producedG || (step === 'start' && o.millingStarted)) return o;
      if (step === 'start') next = { ...o, millingStarted: true };
      else {
        if (!o.millingStarted) throw new Error('Start milling first');
        if (o.paused) throw new Error('Milling is paused');
        if (!Number.isInteger(grams) || grams <= 0) throw new Error('Enter the weight in kg');
        next = { ...o, producedG: grams };
        await d.flour.add({ ...meta(o.id), customerId: o.customerId, orderId: o.id, type: 'produced', grams });
        await d.outbox.add({ table: 'flour', rowId: o.id });
      }
    }
    await d.orders.put(next); await d.outbox.add({ table: 'orders', rowId: o.id });
    return next;
  });

export type Payment = { orderId: string; flourKeptG: number; cashPaisa: number; creditConfirmed: boolean; extraFlourG?: number };
/** Wheat (grams) covered by the flour kept as fee. */
export const shareFor = (o: OrderRow, flourKeptG: number) =>
  flourKeptG >= orderFee(o, billableG(o)).flourG ? billableG(o) : Math.round((flourKeptG * o.maundG) / rateOf(o).flourG);

/** Sets the cash/flour split and takes cash, all or nothing. Only the difference from the earlier split is posted. */
export const settle = (d: ChakkiDb, opId: string, p: Payment) =>
  d.transaction('rw', d.orders, d.money, d.flour, d.outbox, async () => {
    const o = await d.orders.get(p.orderId);
    if (!o) throw new Error('Order not found');
    if (o.lastOpId === opId) return;
    if (o.cancelled) throw new Error('Order is cancelled');
    const share = shareFor(o, p.flourKeptG), oldFee = orderFee(o, o.flourShareG ?? 0), newFee = orderFee(o, share);
    if (newFee.flourG !== oldFee.flourG && !o.producedG) throw new Error('Flour is not produced yet');
    if (newFee.flourG > (o.producedG ?? 0)) throw new Error('Fee is more than the flour produced');
    const change = changeSettlement(oldFee, newFee), who = { customerId: o.customerId };
    const money = async (row: MoneyRow) => { await d.money.add(row); await d.outbox.add({ table: 'money', rowId: row.id }); };
    if (change.moneyAdjustmentPaisa) await money({ ...meta(uuid7()), ...who, type: 'adjustment', paisa: change.moneyAdjustmentPaisa });
    const g = change.flourAdjustmentG;
    if (g) {
      const id = uuid7();
      await d.flour.add({ ...meta(id), ...who, orderId: o.id, type: g < 0 ? 'fee' : 'adjustment', grams: Math.abs(g) });
      await d.outbox.add({ table: 'flour', rowId: id });
    }
    if (p.extraFlourG) { // more flour than the fee, confirmed by the owner
      if (p.extraFlourG + newFee.flourG > (o.producedG ?? 0)) throw new Error('Fee is more than the flour produced');
      const id = uuid7();
      await d.flour.add({ ...meta(id), ...who, orderId: o.id, type: 'fee', grams: p.extraFlourG });
      await d.outbox.add({ table: 'flour', rowId: id });
    }
    if (p.cashPaisa) {
      checkPayment(p.cashPaisa, moneyDue(await d.money.where('customerId').equals(o.customerId).toArray()), p.creditConfirmed);
      await money({ ...meta(opId), ...who, type: 'payment', paisa: p.cashPaisa, orderId: o.id });
    }
    await d.orders.put({ ...o, flourShareG: share, lastOpId: opId }); await d.outbox.add({ table: 'orders', rowId: o.id });
  });

/** Flour collected by the customer. More than the balance needs a confirmed advance. */
export const giveFlour = (d: ChakkiDb, opId: string, customerId: string, grams: number, advanceConfirmed = false) =>
  d.transaction('rw', d.flour, d.outbox, async () => {
    if (await d.flour.get(opId)) return;
    const list = await d.flour.where('customerId').equals(customerId).toArray();
    addFlourEntry(list, { id: opId, type: 'given', grams }, advanceConfirmed); // validates
    await d.flour.add({ ...meta(opId), customerId, orderId: '', type: 'given', grams });
    await d.outbox.add({ table: 'flour', rowId: opId });
  });

const need = (reason: string) => { if (!reason.trim()) throw new Error('Write the reason'); return reason.trim(); };

/** Cancels an order: reverses its fee and its flour. Cash already paid stays as customer credit. */
export const cancelOrder = (d: ChakkiDb, orderId: string, reason: string) =>
  d.transaction('rw', d.orders, d.money, d.flour, d.outbox, async () => {
    const o = await d.orders.get(orderId);
    if (!o) throw new Error('Order not found');
    if (o.cancelled) return;
    const note = need(reason), who = { customerId: o.customerId, note };
    if (await d.money.get(o.id)) {
      const id = uuid7();
      await d.money.add({ ...meta(id), ...who, type: 'adjustment', paisa: -orderFee(o, o.flourShareG ?? 0).cashPaisa });
      await d.outbox.add({ table: 'money', rowId: id });
    }
    const net = flourBalance(await d.flour.where('orderId').equals(o.id).toArray());
    if (net) {
      const id = uuid7();
      await d.flour.add({ ...meta(id), ...who, orderId: o.id, type: 'adjustment', grams: -net });
      await d.outbox.add({ table: 'flour', rowId: id });
    }
    await d.orders.put({ ...o, cancelled: note }); await d.outbox.add({ table: 'orders', rowId: o.id });
  });

/** Reverses one wrong payment or flour pickup, once. */
export const reverseEntry = (d: ChakkiDb, table: 'money' | 'flour', entryId: string, reason: string) =>
  d.transaction('rw', d.money, d.flour, d.outbox, async () => {
    const id = 'undo-' + entryId;
    if (await d[table].get(id)) return;
    const note = need(reason);
    if (table === 'money') {
      const e = await d.money.get(entryId);
      if (e?.type !== 'payment') throw new Error('Only a payment can be corrected');
      await d.money.add({ ...meta(id), customerId: e.customerId, type: 'refund', paisa: e.paisa, note, orderId: e.orderId });
    } else {
      const e = await d.flour.get(entryId);
      if (e?.type !== 'given') throw new Error('Only given flour can be corrected');
      await d.flour.add({ ...meta(id), customerId: e.customerId, orderId: '', type: 'returned', grams: e.grams, note });
    }
    await d.outbox.add({ table, rowId: id });
  });

export type ExpenseRow = Meta & { category: string; paisa: number; note: string; cancelled?: string };
export type ClosingRow = Meta & { day: string; opening: number; received: number; expenses: number; expected: number; counted: number; difference: number };

export const addExpense = (d: ChakkiDb, opId: string, e: { category: string; paisa: number; note: string }) =>
  d.transaction('rw', d.expenses, d.outbox, async () => {
    if (await d.expenses.get(opId)) return;
    if (!e.category.trim() || !Number.isInteger(e.paisa) || e.paisa <= 0) throw new Error('Enter the category and amount');
    await d.expenses.add({ ...meta(opId), ...e, category: e.category.trim() }); await d.outbox.add({ table: 'expenses', rowId: opId });
  });
/** A wrong expense is marked cancelled with a reason, never deleted. */
export const cancelExpense = (d: ChakkiDb, id: string, reason: string) =>
  d.transaction('rw', d.expenses, d.outbox, async () => {
    await d.expenses.update(id, { cancelled: need(reason) }); await d.outbox.add({ table: 'expenses', rowId: id });
  });
export const saveClosing = (d: ChakkiDb, opId: string, c: Omit<ClosingRow, keyof Meta>) =>
  d.transaction('rw', d.closings, d.outbox, async () => {
    if (await d.closings.get(opId)) return;
    await d.closings.add({ ...meta(opId), ...c }); await d.outbox.add({ table: 'closings', rowId: opId });
  });

export const updateCustomer = (d: ChakkiDb, id: string, input: { name: string; phone: string; address: string; token: number }) =>
  d.transaction('rw', d.customers, d.outbox, async () => {
    const c = await d.customers.get(id);
    if (!c) throw new Error('Customer not found');
    if (!input.name.trim()) throw new Error('Enter the customer name');
    checkToken(input.token, (await d.customers.where('businessId').equals(c.businessId).toArray()).filter(x => x.id !== id).map(x => x.token));
    await d.customers.put({ ...c, token: input.token, name: input.name.trim(), phone: input.phone.trim(), address: input.address.trim() });
    await d.outbox.add({ table: 'customers', rowId: id });
  });

/** Solar/electricity can change only before milling, with the customer's agreement. Posts just the fee difference. */
export const changeOrderPower = (d: ChakkiDb, orderId: string, power: Power, agreed: boolean) =>
  d.transaction('rw', d.orders, d.money, d.outbox, async () => {
    const o = await d.orders.get(orderId);
    if (!o || o.cancelled) throw new Error('Order not found');
    if (o.power === power) return;
    const next = { ...o, ...changePower(o, power, agreed) };
    const diff = orderFee(next).cashPaisa - orderFee(o).cashPaisa;
    if (diff && (await d.money.get(o.id))) {
      const id = uuid7();
      await d.money.add({ ...meta(id), customerId: o.customerId, type: 'adjustment', paisa: diff, note: `${o.power} → ${power}` });
      await d.outbox.add({ table: 'money', rowId: id });
    }
    await d.orders.put(next); await d.outbox.add({ table: 'orders', rowId: o.id });
  });

export const pauseMilling = (d: ChakkiDb, orderId: string, paused: boolean) =>
  d.transaction('rw', d.orders, d.outbox, async () => {
    const o = await d.orders.get(orderId);
    if (!o || o.cancelled || o.producedG || !o.millingStarted) throw new Error('Milling is not running');
    await d.orders.put({ ...o, paused }); await d.outbox.add({ table: 'orders', rowId: o.id });
  });

export const markNotified = (d: ChakkiDb, id: string) =>
  d.transaction('rw', d.orders, d.outbox, async () => { await d.orders.update(id, { notified: true }); await d.outbox.add({ table: 'orders', rowId: id }); });

/** Saves categories, products and their rates. Old orders keep the rates they were made with. */
export const saveCatalog = (d: ChakkiDb, catalog: Category[], removing = false) =>
  d.transaction('rw', d.settings, d.outbox, async () => {
    checkCatalog(catalog, removing);
    await d.settings.put({ ...(await d.settings.get('main')), id: 'main', catalog });
    await d.outbox.add({ table: 'settings', rowId: 'main' });
  });
/** 1, 2, 3 … in the order the wheat came in. */
export const receiptNo = async (d: ChakkiDb, o: OrderRow) => d.orders.where('createdAt').belowOrEqual(o.createdAt).count();
