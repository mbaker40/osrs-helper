/** Mahogany Homes: contracts to a goal, and points for the reward shop. Pure: no React, no store. */
import { xpForLevel } from '../../lib/xp';

export interface ContractTierLike {
  level: number;
  points: number;
  avgXp: number;
  avgXpWithOutfit: number;
  costPerContract?: number | null;
}

/** The highest tier the player can take. Null when the level is unknown. */
export function bestTier<T extends { level: number }>(
  tiers: readonly T[],
  level: number | null,
): T | null {
  if (level == null) return null;
  return tiers.reduce<T | null>(
    (best, t) => (t.level <= level && (!best || t.level > best.level) ? t : best),
    null,
  );
}

const contractXp = (tier: ContractTierLike, outfit: boolean) =>
  outfit ? tier.avgXpWithOutfit : tier.avgXp;

/** GP spent per XP on an average contract. Null without prices. */
export function contractGpPerXp(tier: ContractTierLike, outfit: boolean): number | null {
  return tier.costPerContract == null ? null : tier.costPerContract / contractXp(tier, outfit);
}

export interface ContractPlan {
  xpNeeded: number;
  /** Whole average contracts; 0 when the goal is already reached. */
  contracts: number;
  points: number;
  /** Planks and bars for every contract, in gp. Null without prices. */
  cost: number | null;
}

export function planContracts(
  fromXp: number,
  goalLevel: number,
  tier: ContractTierLike,
  outfit: boolean,
): ContractPlan {
  const xpNeeded = Math.max(0, xpForLevel(goalLevel) - fromXp);
  const contracts = Math.ceil(xpNeeded / contractXp(tier, outfit));
  return {
    xpNeeded,
    contracts,
    points: contracts * tier.points,
    cost: tier.costPerContract == null ? null : contracts * tier.costPerContract,
  };
}

/**
 * Tick id saved in `profile.done.construction`. Permanent once shipped: it comes from the Wiki
 * item name (the row id).
 */
export const homesTickId = (rewardId: string) => `mahogany-homes-${rewardId}`;

export interface RewardSummary {
  owned: number;
  total: number;
  /** Carpenter points for one of every row that is not ticked. */
  pointsNeeded: number;
}

export function rewardSummary(
  rewards: readonly { id: string; cost: number }[],
  ticks: Readonly<Record<string, true>>,
): RewardSummary {
  const left = rewards.filter((r) => !ticks[homesTickId(r.id)]);
  return {
    owned: rewards.length - left.length,
    total: rewards.length,
    pointsNeeded: left.reduce((n, r) => n + r.cost, 0),
  };
}
