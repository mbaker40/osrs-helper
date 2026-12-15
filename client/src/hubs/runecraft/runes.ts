/** Rune multiplier and profit maths for the Runes tab. Pure: no React, no store. */

export const PURE_ESSENCE = 'Pure essence';
export const RUNE_ESSENCE = 'Rune essence';
export const MAX_LEVEL = 99;

export interface RuneLike {
  level: number;
  /** Entry i is the level for i + 1 runes per essence; entry 0 equals `level`. */
  multipleLevels: readonly number[];
  essence: readonly string[];
  alsoUses: readonly string[];
  price?: { low?: number | null } | null;
}

/** Runes per essence at a level: how many of the rune's levels are reached. 0 below its level. */
export function runesPerEssence(rune: Pick<RuneLike, 'multipleLevels'>, level: number): number {
  return rune.multipleLevels.filter((l) => l <= level).length;
}

export interface NextRune {
  level: number;
  /** Runes per essence from that level. */
  runes: number;
  /** True when the level is above 99 and so needs a boost. */
  boost: boolean;
}

/** The next level that adds a rune per essence (or unlocks the rune). Null when there is none. */
export function nextExtraRune(
  rune: Pick<RuneLike, 'multipleLevels'>,
  level: number,
): NextRune | null {
  const i = rune.multipleLevels.findIndex((l) => l > level);
  if (i < 0) return null;
  const next = rune.multipleLevels[i]!;
  return { level: next, runes: i + 1, boost: next > MAX_LEVEL };
}

export interface EssenceProfit {
  /** GP per essence: runes sold minus, when the essence has a price, the essence bought. */
  gp: number;
  /** False when the essence has no Grand Exchange price and nothing was subtracted. */
  netted: boolean;
}

/**
 * Profit from one essence at a level: runes per essence × the rune's instant-sell price, minus
 * the essence's instant-buy price. Null when the rune cannot be crafted at the level, is not
 * made from this essence, or has no price. Other inputs (`alsoUses`) are never subtracted.
 */
export function profitPerEssence(
  rune: RuneLike,
  level: number,
  essence: string,
  essencePrice: number | null | undefined,
): EssenceProfit | null {
  const runes = runesPerEssence(rune, level);
  const sell = rune.price?.low;
  if (runes === 0 || sell == null || !rune.essence.includes(essence)) return null;
  return essencePrice == null
    ? { gp: runes * sell, netted: false }
    : { gp: runes * sell - essencePrice, netted: true };
}

/**
 * True when a whole inventory or trip can be multiplied out from the per-essence figure: the
 * craft uses nothing but tradeable essence. Combination runes need other runes and a talisman
 * in the inventory, and dark essence is not carried as one essence per slot.
 */
export const scalesByInventory = (rune: RuneLike, profit: EssenceProfit | null) =>
  profit != null && profit.netted && rune.alsoUses.length === 0;
