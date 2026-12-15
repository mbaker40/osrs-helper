/** Tempoross rates, permits and drop maths. Pure: no React, no store. */

export interface Rate {
  num: number;
  den: number;
}
export interface PermitRule {
  firstPoints: number;
  stepPoints: number;
  maxPoints: number;
}

/** The tick for owning a reward. Saved in localStorage: never change the format. */
export const rewardTick = (id: string) => `tempoross-${id}`;

/** The row with the highest listed level at or below the player's. Null below the first. */
export function rowAtLevel<R extends { level: number }>(
  rows: readonly R[],
  level: number,
): R | null {
  return rows.reduce<R | null>(
    (best, r) => (r.level <= level && (!best || r.level > best.level) ? r : best),
    null,
  );
}

/**
 * Permits for one game: the guaranteed ones, and the chance of one more. The Wiki says points
 * beyond a permit "count towards a linearly scaling chance" of the next. It says nothing like
 * that for a score below the first permit, so that gives none.
 */
export function permitsFor(points: number, rule: PermitRule): { sure: number; chance: number } {
  const p = Math.min(points, rule.maxPoints);
  if (p < rule.firstPoints) return { sure: 0, chance: 0 };
  const over = p - rule.firstPoints;
  return {
    sure: 1 + Math.floor(over / rule.stepPoints),
    chance: (over % rule.stepPoints) / rule.stepPoints,
  };
}

/** Average permits until the first drop, when every permit is its own roll. */
export const expectedPermits = (r: Rate) => r.den / r.num;

/** The chance of at least one drop in this many permits. */
export const chanceWithin = (r: Rate, permits: number) => 1 - (1 - r.num / r.den) ** permits;

/** "1/400", as the Wiki writes it. */
export const rateText = (r: Rate) =>
  `${r.num.toLocaleString('en-GB')}/${r.den.toLocaleString('en-GB')}`;
