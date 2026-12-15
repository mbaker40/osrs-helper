/** Pure sums behind the Blast Furnace tab. */

export interface Range {
  low: number;
  high: number;
}
export interface FurnaceFees {
  cofferPerHour: number;
  foremanFee: number;
  foremanMinutes: number;
  foremanFreeLevel: number;
}
/** Priced fields are null when a live price is missing. */
export interface FurnaceBar {
  id: string;
  materialCost?: number | null;
  value?: number | null;
}
export interface FurnaceRate {
  id: string;
  level: number;
  coalBagRequired: boolean;
  products: readonly {
    barId: string;
    perHour?: Range | null;
    perHourCoalBag: Range;
  }[];
  xpPerHour?: Range | null;
  xpPerHourCoalBag: Range;
}

/** Sale value less ore and coal; null when either is unknown. */
export const profitOf = (row: { materialCost?: number | null; value?: number | null }) =>
  row.materialCost == null || row.value == null ? null : row.value - row.materialCost;

/** XP an hour with or without a coal bag; null when the row cannot be done without one. */
export const xpRange = (rate: FurnaceRate, coalBag: boolean): Range | null =>
  coalBag ? rate.xpPerHourCoalBag : (rate.xpPerHour ?? null);

export const barsRange = (
  product: FurnaceRate['products'][number],
  coalBag: boolean,
): Range | null => (coalBag ? product.perHourCoalBag : (product.perHour ?? null));

/**
 * Coffer plus foreman for an hour. The foreman is free from level 60, and a row that needs
 * level 60 or more can only be used by someone who does not pay him. With the level unknown the
 * row's own level decides, so nobody is shown less than the fee they would owe at that level.
 */
export function feesPerHour(fees: FurnaceFees, rowLevel: number, level: number | null): number {
  const pays = Math.max(rowLevel, level ?? 0) < fees.foremanFreeLevel;
  return fees.cofferPerHour + (pays ? (fees.foremanFee * 60) / fees.foremanMinutes : 0);
}

/** Profit an hour after both fees; null when a price or the rate is missing. */
export function profitRange(
  rate: FurnaceRate,
  bars: ReadonlyMap<string, FurnaceBar>,
  fees: FurnaceFees,
  coalBag: boolean,
  level: number | null,
): Range | null {
  const fee = feesPerHour(fees, rate.level, level);
  let low = -fee;
  let high = -fee;
  for (const p of rate.products) {
    const bar = bars.get(p.barId);
    const each = bar ? profitOf(bar) : null;
    const made = barsRange(p, coalBag);
    if (each == null || !made) return null;
    low += each * made.low;
    high += each * made.high;
  }
  // At a loss per bar, making more of them loses more.
  return { low: Math.min(low, high), high: Math.max(low, high) };
}

/** The usable row with the highest low end of `value`; null with no level or nothing to rank. */
export function bestRate<R extends FurnaceRate>(
  rates: readonly R[],
  level: number | null,
  value: (rate: R) => Range | null,
): { rate: R; range: Range } | null {
  if (level == null) return null;
  let best: { rate: R; range: Range } | null = null;
  for (const rate of rates) {
    const range = rate.level <= level ? value(rate) : null;
    if (range && (!best || range.low > best.range.low)) best = { rate, range };
  }
  return best;
}
