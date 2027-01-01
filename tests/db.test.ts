import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { ChakkiDb, addCustomer, addOrder, addPayment, saveMill, saveRates, giveFlour, cancelOrder, reverseEntry, addExpense, cancelExpense, updateCustomer, saveCatalog, receiptNo, markNotified, changeOrderPower, pauseMilling, workStep, settle, uuid7 } from '../src/data/db';
import { defaultCatalog } from '../src/domain/catalog';
import { SAMPLE_RATES } from '../src/domain/rules';

describe('saving on the device', () => {
  it('gives tokens, refuses duplicates and saves once', async () => {
    const d = new ChakkiDb('t1'), id = uuid7();
    await addCustomer(d, id, { name: 'Sample Ali', phone: '' });
    await addCustomer(d, id, { name: 'Sample Ali', phone: '' });
    expect((await addCustomer(d, uuid7(), { name: 'Sample Bibi', phone: '' })).token).toBe(2);
    await expect(addCustomer(d, uuid7(), { name: 'X', phone: '', token: 1 })).rejects.toThrow('already taken');
    expect([await d.customers.count(), await d.outbox.count()]).toEqual([2, 2]);
  });
  it('saves rates with history and refuses empty ones', async () => {
    const d = new ChakkiDb('t3');
    await saveRates(d, SAMPLE_RATES); await saveMill(d, { millName: 'Sample Mill', ownerName: 'Sample Owner', phone: '', address: '' });
    await expect(saveRates(d, { ...SAMPLE_RATES, solar: { ...SAMPLE_RATES.solar, plain: { cashPaisa: 0, flourG: 3000 } } })).rejects.toThrow('rate');
    expect((await d.settings.get('main'))?.ownerName).toBe('Sample Owner');
    expect([(await d.settings.get('main'))?.millName, await d.rateHistory.count()]).toEqual(['Sample Mill', 1]);
  });
  it('charges and produces once through cleaning and milling', async () => {
    const d = new ChakkiDb('t4'), c = await addCustomer(d, uuid7(), { name: 'Sample', phone: '' });
    const o = await addOrder(d, uuid7(), { customerId: c.id, rates: SAMPLE_RATES, power: 'solar', cleaning: true, receivedG: 100000 });
    expect(await d.money.count()).toBe(1);
    await expect(workStep(d, o.id, 'start')).rejects.toThrow('Cleaning');
    await workStep(d, o.id, 'clean', 96000); await workStep(d, o.id, 'clean', 96000);
    await workStep(d, o.id, 'start'); await workStep(d, o.id, 'finish', 90000); await workStep(d, o.id, 'finish', 90000);
    expect((await d.money.toArray()).map(m => m.paisa)).toEqual([87500]);
    expect((await d.flour.toArray()).map(f => f.grams)).toEqual([90000]);
  });
  it('never charges a fee twice, in cash or flour', async () => {
    const d = new ChakkiDb('t5'), c = await addCustomer(d, uuid7(), { name: 'Sample', phone: '' });
    const o = await addOrder(d, uuid7(), { customerId: c.id, rates: SAMPLE_RATES, power: 'solar', cleaning: true, receivedG: 100000 });
    await workStep(d, o.id, 'clean', 96000); await workStep(d, o.id, 'start'); await workStep(d, o.id, 'finish', 90000);
    const op = uuid7(), both = { orderId: o.id, flourKeptG: 4000, cashPaisa: 52500, creditConfirmed: false };
    await settle(d, op, both); await settle(d, op, both);
    const due = async () => (await d.money.toArray()).reduce((s, m) => s + (m.type === 'payment' ? -m.paisa : m.paisa), 0);
    const flour = async () => (await d.flour.toArray()).reduce((s, f) => s + (f.type === 'fee' ? -f.grams : f.grams), 0);
    expect([await due(), await flour()]).toEqual([0, 86000]);
    await settle(d, uuid7(), { orderId: o.id, flourKeptG: 10000, cashPaisa: 0, creditConfirmed: false });
    expect([await due(), await flour()]).toEqual([-52500, 80000]);
    await expect(settle(d, uuid7(), { ...both, flourKeptG: 10000, cashPaisa: 100 })).rejects.toThrow('extra');
    await settle(d, uuid7(), { orderId: o.id, flourKeptG: 10400, cashPaisa: 0, creditConfirmed: false, extraFlourG: 400 });
    expect(await flour()).toBe(79600);
  });
  it('gives flour bit by bit, once per save', async () => {
    const d = new ChakkiDb('t6'), c = await addCustomer(d, uuid7(), { name: 'Sample', phone: '' }), a = uuid7();
    await d.flour.add({ id: uuid7(), businessId: 'local', deviceId: 'x', createdAt: '', customerId: c.id, orderId: '', type: 'produced', grams: 165000 });
    await giveFlour(d, a, c.id, 40000); await giveFlour(d, a, c.id, 40000); await giveFlour(d, uuid7(), c.id, 25000);
    for (const q of await d.outbox.toArray()) if (q.table === 'flour') expect(await d.flour.get(q.rowId)).toBeDefined(); // every pickup can sync
    await expect(giveFlour(d, uuid7(), c.id, 100001)).rejects.toThrow('Advance');
    expect((await d.flour.toArray()).filter(f => f.type === 'given').reduce((s, f) => s + f.grams, 0)).toBe(65000);
  });
  it('corrects mistakes by reversing, once, with a reason', async () => {
    const d = new ChakkiDb('t7'), c = await addCustomer(d, uuid7(), { name: 'Sample', phone: '' }), pay = uuid7(), give = uuid7();
    const o = await addOrder(d, uuid7(), { customerId: c.id, rates: SAMPLE_RATES, power: 'solar', cleaning: false, receivedG: 100000 });
    await workStep(d, o.id, 'start'); await workStep(d, o.id, 'finish', 90000);
    await addPayment(d, pay, c.id, 62500); await giveFlour(d, give, c.id, 40000);
    const due = async () => (await d.money.toArray()).reduce((s, m) => s + (m.type === 'payment' ? -m.paisa : m.paisa), 0);
    const bal = async () => (await d.flour.toArray()).reduce((s, f) => s + (f.type === 'given' ? -f.grams : f.grams), 0);
    await expect(reverseEntry(d, 'money', pay, ' ')).rejects.toThrow('reason');
    await reverseEntry(d, 'money', pay, 'typed wrong'); await reverseEntry(d, 'money', pay, 'typed wrong');
    await reverseEntry(d, 'flour', give, 'not taken');
    expect([await due(), await bal()]).toEqual([62500, 90000]);
    await addPayment(d, uuid7(), c.id, 62500);
    await cancelOrder(d, o.id, 'wrong weight'); await cancelOrder(d, o.id, 'wrong weight');
    expect([await due(), await bal()]).toEqual([-62500, 0]);
  });
  it('saves an expense once and keeps cancelled ones', async () => {
    const d = new ChakkiDb('t8'), id = uuid7();
    await addExpense(d, id, { category: 'labour', paisa: 20000, note: '' }); await addExpense(d, id, { category: 'labour', paisa: 20000, note: '' });
    await expect(addExpense(d, uuid7(), { category: 'labour', paisa: 0, note: '' })).rejects.toThrow('amount');
    await cancelExpense(d, id, 'typed twice');
    expect((await d.expenses.toArray()).map(e => e.cancelled)).toEqual(['typed twice']);
  });
  it('edits a customer but never takes another token', async () => {
    const d = new ChakkiDb('t9'), a = await addCustomer(d, uuid7(), { name: 'A', phone: '' });
    await addCustomer(d, uuid7(), { name: 'B', phone: '' });
    await expect(updateCustomer(d, a.id, { name: 'A', phone: '', address: '', token: 2 })).rejects.toThrow('taken');
    await updateCustomer(d, a.id, { name: 'A new', phone: '', address: 'Village', token: 1 });
    expect((await d.customers.get(a.id))?.name).toBe('A new');
  });
  it('changes power once before milling and can pause', async () => {
    const d = new ChakkiDb('t10'), c = await addCustomer(d, uuid7(), { name: 'S', phone: '' });
    const o = await addOrder(d, uuid7(), { customerId: c.id, rates: SAMPLE_RATES, power: 'solar', cleaning: false, receivedG: 100000 });
    await expect(changeOrderPower(d, o.id, 'electricity', false)).rejects.toThrow('agree');
    await changeOrderPower(d, o.id, 'electricity', true); await changeOrderPower(d, o.id, 'electricity', true);
    expect((await d.money.toArray()).reduce((s, m) => s + m.paisa, 0)).toBe(75000);
    await workStep(d, o.id, 'start');
    await expect(changeOrderPower(d, o.id, 'solar', true)).rejects.toThrow('Milling');
    await pauseMilling(d, o.id, true);
    await expect(workStep(d, o.id, 'finish', 90000)).rejects.toThrow('paused');
    await pauseMilling(d, o.id, false); await workStep(d, o.id, 'finish', 90000);
    expect(await d.flour.count()).toBe(1);
  });
  it('records advance flour with the order, once, and keeps it after cancelling', async () => {
    const d = new ChakkiDb('t11'), c = await addCustomer(d, uuid7(), { name: 'S', phone: '' }), id = uuid7();
    const input = { customerId: c.id, rates: SAMPLE_RATES, power: 'solar' as const, cleaning: false, receivedG: 60000, advanceG: 10000 };
    await addOrder(d, id, input); await addOrder(d, id, input); await workStep(d, id, 'start'); await workStep(d, id, 'finish', 50000); await markNotified(d, id); await cancelOrder(d, id, 'test');
    expect((await d.flour.toArray()).map(f => [f.type, f.grams])).toContainEqual(['given', 10000]);
    expect((await d.flour.toArray()).reduce((s, f) => s + (f.type === 'given' ? -f.grams : f.grams), 0)).toBe(-10000);
  });
  it('charges Daliya at its own rates', async () => {
    const d = new ChakkiDb('t12'), c = await addCustomer(d, uuid7(), { name: 'S', phone: '' });
    const base = { customerId: c.id, power: 'solar' as const, cleaning: false, receivedG: 80000, product: 'daliya' as const };
    await addOrder(d, uuid7(), { ...base, rates: SAMPLE_RATES });
    expect((await d.money.toArray())[0]).toMatchObject({ paisa: 40000 });
    await expect(addOrder(d, uuid7(), { ...base, rates: { ...SAMPLE_RATES, daliya: undefined } })).rejects.toThrow('Daliya');
  });
  it('saves categories and products, and numbers receipts 1, 2', async () => {
    const d = new ChakkiDb('t13'), c = await addCustomer(d, uuid7(), { name: 'S', phone: '' }), list = defaultCatalog();
    list.push({ id: 'm', name: 'Makai', products: [{ id: 'ma', name: 'Makai Atta', rates: list[0].products[0].rates }] });
    await saveCatalog(d, list);
    await expect(saveCatalog(d, [{ id: 'x', name: 'Empty', products: [] }])).rejects.toThrow('product');
    const twice = structuredClone(list); twice[0].products.push({ ...twice[0].products[0], id: 'copy', name: 'atta' });
    await expect(saveCatalog(d, twice)).rejects.toThrow('already exists');
    const base = { customerId: c.id, rates: list[1].products[0].rates, power: 'solar' as const, cleaning: false, receivedG: 40000, item: { category: 'Makai', product: 'Makai Atta' } };
    const a = await addOrder(d, uuid7(), base); await new Promise(r => setTimeout(r, 5)); const b = await addOrder(d, uuid7(), base);
    expect([(await d.settings.get('main'))!.catalog!.length, await receiptNo(d, a), await receiptNo(d, b), b.item?.product]).toEqual([2, 1, 2, 'Makai Atta']);
  });
  it('keeps data after reopening and protects payments', async () => {
    const d = new ChakkiDb('t2'), c = await addCustomer(d, uuid7(), { name: 'Sample', phone: '' }), pay = uuid7();
    await addOrder(d, uuid7(), { customerId: c.id, rates: SAMPLE_RATES, power: 'solar', cleaning: true, receivedG: 100000 });
    await expect(addPayment(d, pay, c.id, 100000)).rejects.toThrow('extra');
    await addPayment(d, pay, c.id, 100000, true); await addPayment(d, pay, c.id, 100000, true);
    d.close(); await d.open();
    expect([await d.orders.count(), await d.money.count()]).toEqual([1, 2]);
  });
});
