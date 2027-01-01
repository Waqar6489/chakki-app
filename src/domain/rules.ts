export type Power = 'solar' | 'electricity';
export type Rate = { cashPaisa: number; flourG: number }; // per maund
type ByPower = Record<Power, { plain: Rate; cleaning: Rate }>;
export type Product = 'flour' | 'daliya';
export type Rates = ByPower & { daliya?: ByPower };
export const MAUND_G = 40_000;
export const SAMPLE_RATES: Rates = {
  solar: { plain: { cashPaisa: 25000, flourG: 3000 }, cleaning: { cashPaisa: 35000, flourG: 4000 } },
  electricity: { plain: { cashPaisa: 30000, flourG: 3500 }, cleaning: { cashPaisa: 42000, flourG: 4500 } },
  daliya: {
    solar: { plain: { cashPaisa: 20000, flourG: 2000 }, cleaning: { cashPaisa: 28000, flourG: 3000 } },
    electricity: { plain: { cashPaisa: 25000, flourG: 2500 }, cleaning: { cashPaisa: 34000, flourG: 3500 } },
  },
};

const whole = (n: number, min: number, what: string) => {
  if (!Number.isInteger(n) || n < min) throw new Error(`Invalid ${what}`);
};

/** Fee for billable wheat; flourShareG is the part of the WHEAT settled in flour, so nothing is charged twice. */
export function fee(billableG: number, rate: Rate, flourShareG = 0, maundG = MAUND_G) {
  whole(billableG, 1, 'weight'); whole(flourShareG, 0, 'flour share'); whole(maundG, 1, 'maund');
  if (flourShareG > billableG) throw new Error('Flour share is more than the wheat');
  const cashPaisa = Math.round(((billableG - flourShareG) * rate.cashPaisa) / maundG / 100) * 100;
  const flourG = Math.round((flourShareG * rate.flourG) / maundG / 10) * 10;
  return { cashPaisa, flourG };
}

export type FlourEntry = { id: string; type: 'produced' | 'fee' | 'given' | 'returned' | 'adjustment'; grams: number };
const SIGN = { produced: 1, fee: -1, given: -1, returned: 1, adjustment: 1 } as const;
export const flourBalance = (e: FlourEntry[]) => e.reduce((s, x) => s + SIGN[x.type] * x.grams, 0);

/** Adds once per operation ID; a second press of Save changes nothing. */
export function addFlourEntry(list: FlourEntry[], entry: FlourEntry, advanceConfirmed = false): FlourEntry[] {
  if (list.some(x => x.id === entry.id)) return list;
  if (entry.type !== 'adjustment') whole(entry.grams, 1, 'weight');
  if (entry.type === 'given' && entry.grams > flourBalance(list) && !advanceConfirmed)
    throw new Error('More than the balance. Confirm Advance flour.');
  return [...list, entry];
}

/** Extra money is saved as customer credit, only after the person confirms it. */
export function checkPayment(paisa: number, duePaisa: number, creditConfirmed = false) {
  whole(paisa, 1, 'amount');
  const credit = Math.max(paisa - Math.max(duePaisa, 0), 0);
  if (credit && !creditConfirmed) throw new Error(`Rs ${credit / 100} extra. Keep as customer credit?`);
  return { remaining: Math.max(duePaisa - paisa, 0), credit };
}

export const nextToken = (used: number[]) => used.reduce((m, t) => Math.max(m, t), 0) + 1;
export function checkToken(token: number, used: number[]) {
  whole(token, 1, 'token');
  if (used.includes(token))
    throw new Error('This token number is already taken. Please choose a different token number.');
}
