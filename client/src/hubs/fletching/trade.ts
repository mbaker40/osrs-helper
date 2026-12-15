/** Buying materials, selling what they make, and how many to a goal. Pure: no React, no store. */
import { geTax } from '../../lib/ge';
import { xpForLevel } from '../../lib/xp';

export interface TradeItem {
  item: string;
  quantity: number;
  price?: { high?: number | null; low?: number | null } | null;
}

/** "Yew logs", "10 × Adamant dart tip, 10 × Feather". */
export const materialList = (inputs: readonly TradeItem[]): string =>
  inputs.map((i) => (i.quantity === 1 ? i.item : `${i.quantity} × ${i.item}`)).join(', ');

/** Every material at the latest buy price. Null when any of them has no price. */
export function buyCost(inputs: readonly TradeItem[]): number | null {
  let total = 0;
  for (const i of inputs) {
    if (i.price?.high == null) return null;
    total += i.quantity * i.price.high;
  }
  return total;
}

/** What selling the items brings in: the latest sell price less tax, which is taken per item. */
export function saleValue(output: TradeItem): number | null {
  const sell = output.price?.low;
  return sell == null ? null : output.quantity * (sell - geTax(sell, output.item));
}

export const profitOf = (value: number | null, cost: number | null): number | null =>
  value == null || cost == null ? null : value - cost;

export interface GoalPlan {
  xpNeeded: number;
  /** Whole actions; 0 when the goal is already reached. */
  actions: number;
  cost: number | null;
  profit: number | null;
}

/** Actions from `fromXp` to a level, with their cost and profit. */
export function planGoal(
  fromXp: number,
  goalLevel: number,
  action: { xp: number; cost: number | null; profit: number | null },
): GoalPlan {
  const xpNeeded = Math.max(0, xpForLevel(goalLevel) - fromXp);
  // The rounding keeps float noise (0.1 steps) from adding an action.
  const actions = Math.ceil(Number((xpNeeded / action.xp).toFixed(6)));
  const times = (n: number | null) => (n == null ? null : actions * n);
  return { xpNeeded, actions, cost: times(action.cost), profit: times(action.profit) };
}

/** The row with the highest figure. Rows without one are skipped; the first wins a tie. */
export function bestBy<T>(
  rows: readonly T[],
  figure: (row: T) => number | null | undefined,
): T | null {
  let best: T | null = null;
  let top = -Infinity;
  for (const row of rows) {
    const n = figure(row);
    if (n != null && n > top) {
      best = row;
      top = n;
    }
  }
  return best;
}
