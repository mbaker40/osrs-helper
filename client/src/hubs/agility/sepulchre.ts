/** Owned ticks and totals for the Sepulchre shop tab. Pure: no React, no store. */

export interface RewardLike {
  /** Slug of the Wiki item name. */
  id: string;
  cost: number;
}

/**
 * Tick id saved in `profile.done.agility`. Permanent once shipped: it comes from the Wiki item
 * name (the row id).
 */
export const sepulchreTickId = (rewardId: string) => `sepulchre-${rewardId}`;

export interface SepulchreSummary {
  owned: number;
  total: number;
  /** Hallowed marks for one of every row that is not ticked. */
  marksNeeded: number;
}

export function sepulchreSummary(
  rewards: readonly RewardLike[],
  ticks: Readonly<Record<string, true>>,
): SepulchreSummary {
  const left = rewards.filter((r) => !ticks[sepulchreTickId(r.id)]);
  return {
    owned: rewards.length - left.length,
    total: rewards.length,
    marksNeeded: left.reduce((n, r) => n + r.cost, 0),
  };
}
