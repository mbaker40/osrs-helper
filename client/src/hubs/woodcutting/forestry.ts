/** Owned ticks and totals for the Forestry shop tab. Pure: no React, no store. */

export interface RewardLike {
  /** Slug of the Wiki item name. */
  id: string;
  barkCost: number;
  logs: readonly { item: string; quantity: number }[];
}

/**
 * Tick id saved in `profile.done.woodcutting`. Permanent once shipped: it comes from the Wiki
 * item name (the row id), never from the shop's display name.
 */
export const forestryTickId = (rewardId: string) => `forestry-${rewardId}`;

export interface ForestrySummary {
  owned: number;
  total: number;
  /** Anima-infused bark for every row that is not ticked. */
  barkNeeded: number;
  /** Logs for every row that is not ticked, in first-seen order. */
  logsNeeded: { item: string; quantity: number }[];
}

export function forestrySummary(
  rewards: readonly RewardLike[],
  ticks: Readonly<Record<string, true>>,
): ForestrySummary {
  const left = rewards.filter((r) => !ticks[forestryTickId(r.id)]);
  const logs = new Map<string, number>();
  for (const r of left)
    for (const l of r.logs) logs.set(l.item, (logs.get(l.item) ?? 0) + l.quantity);
  return {
    owned: rewards.length - left.length,
    total: rewards.length,
    barkNeeded: left.reduce((n, r) => n + r.barkCost, 0),
    logsNeeded: [...logs].map(([item, quantity]) => ({ item, quantity })),
  };
}
