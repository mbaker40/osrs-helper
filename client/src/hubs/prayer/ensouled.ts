/** Ensouled heads: cost per XP, and heads to a goal level. Pure: no React, no store. */
import { xpForLevel } from '../../lib/xp';

export interface HeadLike {
  magicLevel: number;
  prayerXp: number;
  /** The head and its runes. Null without every price. */
  costPerHead?: number | null;
}

/** GP for one Prayer XP. Null without every price. */
export const headGpPerXp = (h: HeadLike): number | null =>
  h.costPerHead == null ? null : h.costPerHead / h.prayerXp;

/** False when the Magic level is unknown: it is not treated as level 1. */
export const canReanimate = (h: HeadLike, magic: number | null): boolean =>
  magic != null && magic >= h.magicLevel;

/** The cheapest XP the player's Magic level allows; null without a level or any price. */
export function cheapestHead<T extends HeadLike>(
  heads: readonly T[],
  magic: number | null,
): T | null {
  return heads
    .filter((h) => canReanimate(h, magic) && headGpPerXp(h) != null)
    .reduce<T | null>(
      (best, h) => (best == null || headGpPerXp(h)! < headGpPerXp(best)! ? h : best),
      null,
    );
}

export interface HeadPlan {
  xpNeeded: number;
  heads: number;
  cost: number | null;
  hours: number | null;
}

export function planHeads(
  fromXp: number,
  goalLevel: number,
  head: HeadLike,
  headsPerHour: number | null | undefined,
): HeadPlan {
  const xpNeeded = Math.max(0, xpForLevel(goalLevel) - fromXp);
  const heads = Math.ceil(xpNeeded / head.prayerXp);
  return {
    xpNeeded,
    heads,
    cost: head.costPerHead == null ? null : heads * head.costPerHead,
    hours: headsPerHour ? heads / headsPerHour : null,
  };
}
