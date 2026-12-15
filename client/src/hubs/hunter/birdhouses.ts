/** Bird house tiers against the player's levels, and runs to a goal. Pure: no React, no store. */
import { MAX_LEVEL, xpForLevel } from '../../lib/xp';

export interface BirdhouseLike {
  hunterLevel: number;
  craftingLevel: number;
  hunterXpPerRun: number;
}

export interface BirdhouseStatus {
  usable: boolean;
  /** Levels still needed; null for a skill that is high enough. */
  needsHunter: number | null;
  needsCrafting: number | null;
}

/** Usable needs both levels. Null when either is unknown. */
export function birdhouseStatus(
  tier: BirdhouseLike,
  hunter: number | null,
  crafting: number | null,
): BirdhouseStatus | null {
  if (hunter == null || crafting == null) return null;
  const needsHunter = hunter < tier.hunterLevel ? tier.hunterLevel : null;
  const needsCrafting = crafting < tier.craftingLevel ? tier.craftingLevel : null;
  return { usable: needsHunter == null && needsCrafting == null, needsHunter, needsCrafting };
}

/** The highest tier the player can make and place; null when none, or a level is unknown. */
export function bestBirdhouse<T extends BirdhouseLike>(
  tiers: readonly T[],
  hunter: number | null,
  crafting: number | null,
): T | null {
  let best: T | null = null;
  for (const t of tiers)
    if (birdhouseStatus(t, hunter, crafting)?.usable && (!best || t.hunterLevel > best.hunterLevel))
      best = t;
  return best;
}

/** The goal to start from: one level up, or 99 at the top. */
export const defaultGoal = (level: number): number => Math.min(MAX_LEVEL, level + 1);

export interface RunPlan {
  xpNeeded: number;
  /** Whole runs at this tier; 0 when the goal is already reached. */
  runs: number;
  /** Logs for every run, in gp. Null without a price. */
  cost: number | null;
}

export function planRuns(
  fromXp: number,
  goalLevel: number,
  tier: { hunterXpPerRun: number; logCostPerRun?: number | null },
): RunPlan {
  const xpNeeded = Math.max(0, xpForLevel(goalLevel) - fromXp);
  const runs = Math.ceil(xpNeeded / tier.hunterXpPerRun);
  return { xpNeeded, runs, cost: tier.logCostPerRun == null ? null : runs * tier.logCostPerRun };
}
