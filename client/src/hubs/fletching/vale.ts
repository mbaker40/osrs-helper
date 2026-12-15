/** Vale Totems: offerings, odds and ticks. Pure: no React, no store. */

/**
 * Tick id for owning a unique reward. Saved in players' browsers (`profile.done.fletching`),
 * so it must never change.
 */
export const valeTotemsTickId = (rewardId: string) => `vale-totems-${rewardId}`;

/** The best wood the level allows; tiers come lowest first. Null when none, or level unknown. */
export function bestTier<T extends { level: number }>(
  tiers: readonly T[],
  level: number | null,
): T | null {
  if (level == null) return null;
  return tiers.filter((t) => t.level <= level).at(-1) ?? null;
}

/** Decorations the player can make for a totem. All of them when the level is unknown. */
export const usableDecorations = <T extends { level: number }>(
  decorations: readonly T[],
  level: number | null,
): T[] => decorations.filter((d) => level == null || d.level <= level);

/** Offerings from a number of totems, and the full rummages (one research point each) they allow. */
export function offeringsFrom(
  totems: number,
  offeringsPerTotem: number,
  offeringsPerRoll: number,
): { offerings: number; rolls: number } {
  const offerings = totems * offeringsPerTotem;
  return { offerings, rolls: Math.floor(offerings / offeringsPerRoll) };
}

/** Average offerings to rummage for one, and offerings to buy it with research points. */
export function offeringsForReward(
  reward: { chance: number; cost?: number | null },
  offeringsPerRoll: number,
): { average: number; toBuy: number | null } {
  return {
    average: offeringsPerRoll / reward.chance,
    toBuy: reward.cost == null ? null : reward.cost * offeringsPerRoll,
  };
}
