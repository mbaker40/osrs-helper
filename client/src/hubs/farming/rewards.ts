/** Tithe Farm points and contract tiers. Pure: no React, no store. */

/** Saved in people's browsers as done.farming[id]: never rename. */
export const rewardTickId = (rewardId: string) => `rewards-${rewardId}`;
/** The run planner leaves the rake behind once this is ticked. */
export const AUTO_WEED_TICK = rewardTickId('auto-weed');

interface RewardLike {
  id: string;
  cost: number;
  permanent: boolean;
}

/** Progress through the permanent rewards; repeat buys never count. */
export function rewardSummary(
  rewards: readonly RewardLike[],
  ticks: Readonly<Record<string, true>>,
): { owned: number; total: number; pointsNeeded: number } {
  const permanent = rewards.filter((r) => r.permanent);
  const left = permanent.filter((r) => !ticks[rewardTickId(r.id)]);
  return {
    owned: permanent.length - left.length,
    total: permanent.length,
    pointsNeeded: left.reduce((n, r) => n + r.cost, 0),
  };
}

/** The highest row a level reaches, from rows in level order. Null when the level is not known. */
export const highestFor = <T extends { level: number }>(
  rows: readonly T[],
  level: number | null,
): T | null =>
  level == null ? null : rows.reduce<T | null>((b, r) => (r.level <= level ? r : b), null);

/** How many of a tier's contracts pay each seed pack tier. */
export const tasksByPack = (
  tasks: readonly { packTier: number }[],
  tiers: readonly number[],
): number[] => tiers.map((t) => tasks.filter((x) => x.packTier === t).length);
