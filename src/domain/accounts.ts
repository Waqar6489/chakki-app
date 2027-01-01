export type MoneyEntry = { type: 'charge' | 'payment' | 'refund' | 'adjustment'; paisa: number };
const SIGN = { charge: 1, payment: -1, refund: 1, adjustment: 1 } as const;
/** Positive: customer owes. Negative: customer credit. */
export const moneyDue = (e: MoneyEntry[]) => e.reduce((s, x) => s + SIGN[x.type] * x.paisa, 0);

export function paymentStatus(e: MoneyEntry[], delivered: boolean) {
  const due = moneyDue(e);
  if (due <= 0) return 'Paid';
  if (delivered) return 'Udhaar';
  return e.some(x => x.type === 'payment') ? 'Partial' : 'Due';
}

type Fee = { cashPaisa: number; flourG: number };
/** Changing cash/flour posts only the difference; nothing is edited or charged twice. */
export const changeSettlement = (from: Fee, to: Fee) => ({ moneyAdjustmentPaisa: to.cashPaisa - from.cashPaisa, flourAdjustmentG: from.flourG - to.flourG });

/** Cancelling reverses the charge; money already paid stays as credit. */
export const cancelCharge = (e: MoneyEntry[]): MoneyEntry[] => {
  const charged = e.reduce((s, x) => s + (x.type === 'charge' || x.type === 'adjustment' ? x.paisa : 0), 0);
  return charged ? [...e, { type: 'adjustment', paisa: -charged }] : e;
};

/** Payments clear the oldest charge first. Days are counted from delivery. */
export function overduePaisa(charges: { paisa: number; deliveredOn: string }[], paidPaisa: number, today: string, limitDays = 30) {
  let paid = paidPaisa, late = 0;
  for (const c of [...charges].sort((a, b) => a.deliveredOn.localeCompare(b.deliveredOn))) {
    const open = c.paisa - Math.min(paid, c.paisa);
    paid -= c.paisa - open;
    if (open && (Date.parse(today) - Date.parse(c.deliveredOn)) / 86_400_000 > limitDays) late += open;
  }
  return late;
}

export function dailyClosing(d: { opening: number; received: number; expenses: number; refunds: number; counted: number }) {
  const expected = d.opening + d.received - d.expenses - d.refunds;
  return { expected, difference: d.counted - expected };
}

/** openingG includes stock adjustments. balances: + mill owes customer, - customer owes mill. */
export function millStock(openingG: number, feeFlourG: number, balances: number[]) {
  const held = balances.reduce((s, b) => s + Math.max(b, 0), 0);
  const lent = balances.reduce((s, b) => s + Math.max(-b, 0), 0);
  const own = openingG + feeFlourG - lent;
  return { own, held, physical: own + held };
}
