import type { PriceBook } from '../sources/prices.js';
import type { ItemQty } from '../snapshots/types.js';

/**
 * GP spent on inputs minus GP earned from outputs. Inputs are bought at the instant-buy price
 * (`high`), outputs sold at the instant-sell price (`low`): what it costs to do this right now
 * without waiting on offers. Items with no Grand Exchange id (untradeables) count as 0. Null
 * when any item that has an id lacks the price it needs.
 */
export function netCost(inputs: ItemQty[], outputs: ItemQty[], book: PriceBook): number | null {
  let total = 0;
  for (const i of inputs) {
    if (i.itemId == null) continue;
    const price = book.byId(i.itemId)?.high;
    if (price == null) return null;
    total += i.quantity * price;
  }
  for (const o of outputs) {
    if (o.itemId == null) continue;
    const price = book.byId(o.itemId)?.low;
    if (price == null) return null;
    total -= o.quantity * price;
  }
  return total;
}

/** netCost / xp: positive costs GP, negative makes GP. Null when XP is unknown or zero. */
export function gpPerXp(cost: number | null, xp: number | null): number | null {
  if (cost == null || xp == null || xp === 0) return null;
  return cost / xp;
}

export interface GpPerHour {
  gpPerHour: number | null;
  /** True when the figure came from live prices rather than the snapshot. */
  live: boolean;
}

/**
 * A money maker's profit per hour from its per-hour quantities at live prices. Falls back to
 * the wiki's figure from sync time when a price is missing or nothing in the guide is tradeable.
 */
export function moneyMakerGpPerHour(
  row: { inputs: ItemQty[]; outputs: ItemQty[]; wikiGpPerHour: number | null },
  book: PriceBook,
): GpPerHour {
  const priced = [...row.inputs, ...row.outputs].some((i) => i.itemId != null);
  const cost = priced ? netCost(row.inputs, row.outputs, book) : null;
  return cost == null
    ? { gpPerHour: row.wikiGpPerHour, live: false }
    : { gpPerHour: 0 - cost, live: true };
}
