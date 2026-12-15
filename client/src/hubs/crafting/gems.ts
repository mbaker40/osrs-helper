/** Gem cutting: crush chance, XP, profit and gems to a goal. Pure: no React, no store. */
import { MAX_LEVEL, xpForLevel } from '../../lib/xp';
import { minus, received } from './money';

export interface GemLike {
  name: string;
  level: number;
  xp: number;
  price?: { low?: number | null } | null;
  uncutPrice?: { high?: number | null } | null;
  crush?: { xp: number; low: number; high: number } | null;
  boltTips?: { item: string; quantity: number; price?: { low?: number | null } | null } | null;
}

/**
 * Chance to cut the gem whole with an ordinary chisel, 0 to 1. The game scales the two chart
 * values linearly from level 1 to 99 and rolls out of 256. A level below the gem's counts as
 * the gem's own.
 */
export function cutChance(gem: GemLike, level: number | null): number {
  if (!gem.crush) return 1;
  const l = Math.min(MAX_LEVEL, Math.max(gem.level, level ?? 0));
  const { low, high } = gem.crush;
  const scaled = Math.floor((low * (99 - l)) / 98 + (high * (l - 1)) / 98 + 0.5);
  return Math.min(1, (scaled + 1) / 256);
}

export interface GemMoney {
  /** Chance that a gem is crushed. */
  crushChance: number;
  /** Average XP per uncut gem, crushed ones included. */
  xp: number;
  /** The cut gem's sale after tax. */
  value: number | null;
  /** Average profit per uncut gem. A crushed gem cannot be sold on the Grand Exchange. */
  profit: number | null;
  /** What one cut gem earns as bolt tips, after tax. */
  tipsValue: number | null;
}

export function gemMoney(gem: GemLike, level: number | null): GemMoney {
  const chance = cutChance(gem, level);
  const value = received(gem.price, gem.name);
  const tip = gem.boltTips ? received(gem.boltTips.price, gem.boltTips.item) : null;
  return {
    crushChance: 1 - chance,
    xp: chance * gem.xp + (1 - chance) * (gem.crush?.xp ?? 0),
    value,
    profit: minus(value == null ? null : chance * value, gem.uncutPrice?.high),
    tipsValue: tip == null ? null : tip * gem.boltTips!.quantity,
  };
}

export interface GemPlan {
  xpNeeded: number;
  /** Uncut gems; 0 when the goal is reached. */
  gems: number;
  /** Buying every uncut gem. */
  outlay: number | null;
  /** After selling the cut gems: negative is a loss. */
  profit: number | null;
}

/** Uses the crush chance at the current level throughout, so it slightly overstates the count. */
export function planGems(
  fromXp: number,
  goalLevel: number,
  gem: GemLike,
  level: number | null,
): GemPlan {
  const money = gemMoney(gem, level);
  const xpNeeded = Math.max(0, xpForLevel(goalLevel) - fromXp);
  const gems = Math.ceil(xpNeeded / money.xp);
  const each = gem.uncutPrice?.high;
  return {
    xpNeeded,
    gems,
    outlay: each == null ? null : gems * each,
    profit: money.profit == null ? null : gems * money.profit,
  };
}
