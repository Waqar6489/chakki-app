import { fee, MAUND_G, Power, Product, Rates } from './rules';

/** "96.5" or Urdu digits "۹۶٫۵" -> grams. Refuses empty, zero, negative and extra decimals. */
export function parseKg(text: string): number {
  const s = text.trim().replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x6f0)).replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660)).replace('٫', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(s) || Number(s) <= 0) throw new Error('Enter the weight in kg');
  return Math.round(Number(s) * 1000);
}

export type Order = { product?: Product; power: Power; cleaning: boolean; receivedG: number; cleanedG?: number; correctionReason?: string; millingStarted: boolean; maundG: number; rates: Rates };

/** Keeps its own copy of the rates, so later rate changes never alter this order. */
export const newOrder = (rates: Rates, power: Power, cleaning: boolean, receivedG: number, maundG = MAUND_G, product: Product = 'flour'): Order =>
  ({ product, power, cleaning, receivedG, maundG, millingStarted: false, rates: structuredClone(rates) });

export function rateOf(o: Order) {
  const table = o.product === 'daliya' ? o.rates.daliya : o.rates;
  if (!table) throw new Error('Set the Daliya rates first');
  return table[o.power][o.cleaning ? 'cleaning' : 'plain'];
}
// The fee is on the total wheat given. The cleaned weight is only a record for the customer.
export const billableG = (o: Order) => o.receivedG;
export const orderFee = (o: Order, flourShareG = 0) => fee(billableG(o), rateOf(o), flourShareG, o.maundG);

export function recordCleaned(o: Order, cleanedG: number, correctionReason?: string) {
  if (!o.cleaning) throw new Error('This order has no cleaning');
  if (!Number.isInteger(cleanedG) || cleanedG <= 0) throw new Error('Invalid weight');
  if (cleanedG > o.receivedG && !correctionReason?.trim()) throw new Error('Cleaned weight is more than received weight. Check the scale.');
  return { order: { ...o, cleanedG, correctionReason }, lossG: o.receivedG - cleanedG };
}

export function changePower(o: Order, power: Power, customerAgreed: boolean): Order {
  if (o.millingStarted) throw new Error('Milling has started. Power cannot change.');
  if (!customerAgreed) throw new Error('The customer must agree first');
  return { ...o, power };
}
