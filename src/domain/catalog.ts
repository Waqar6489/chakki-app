import { Rates, SAMPLE_RATES } from './rules';

export type ByPower = Omit<Rates, 'daliya'>;
export type Product = { id: string; name: string; rates: ByPower };
export type Category = { id: string; name: string; products: Product[] };

/** Starting list. Rates saved by an earlier version are carried over. */
export function defaultCatalog(saved?: Rates): Category[] {
  const { daliya, ...atta } = saved ?? SAMPLE_RATES;
  return [{ id: 'wheat', name: 'Wheat (گندم)', products: [{ id: 'atta', name: 'Atta (آٹا)', rates: atta }, { id: 'daliya', name: 'Daliya (دلیہ)', rates: daliya ?? SAMPLE_RATES.daliya! }] }];
}
/** "Atta" and "Atta (آٹا)" are the same name. */
export const nameKey = (s: string) => s.replace(/\(.*?\)/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
const repeats = (names: string[]) => new Set(names.map(nameKey)).size !== names.length;
export function checkCatalog(list: Category[], removing = false) {
  // removing is allowed even while old duplicates still exist, so they can be cleaned up
  if (!removing && (repeats(list.map(c => c.name)) || list.some(c => repeats(c.products.map(p => p.name))))) throw new Error('This name already exists');
  if (!list.length || list.some(c => !c.name.trim() || !c.products.length)) throw new Error('Every category needs a name and a product');
  for (const c of list) for (const p of c.products) {
    const all = [p.rates.solar.plain, p.rates.solar.cleaning, p.rates.electricity.plain, p.rates.electricity.cleaning];
    if (!p.name.trim() || !all.every(r => [r.cashPaisa, r.flourG].every(n => Number.isInteger(n) && n > 0))) throw new Error(`Enter every rate for ${p.name}`);
  }
}
