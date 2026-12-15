/** Sums shared by Crafting's tabs. Pure: no React, no store. */
import { geTax } from '../../lib/ge';

type Price = { low?: number | null } | null | undefined;

/** Coins from selling one at the latest sell price, after tax. Null without a price. */
export const received = (price: Price, name: string): number | null =>
  price?.low == null ? null : price.low - geTax(price.low, name);

/** a − b, unknown when either is. */
export const minus = (a: number | null | undefined, b: number | null | undefined): number | null =>
  a == null || b == null ? null : a - b;

/** The row with the highest figure that the level allows; null when there is none. */
export function best<T extends { level: number }>(
  rows: readonly T[],
  level: number | null,
  figure: (row: T) => number | null,
): T | null {
  if (level == null) return null;
  let top: { row: T; value: number } | null = null;
  for (const row of rows) {
    const value = row.level <= level ? figure(row) : null;
    if (value != null && (top == null || value > top.value)) top = { row, value };
  }
  return top?.row ?? null;
}
