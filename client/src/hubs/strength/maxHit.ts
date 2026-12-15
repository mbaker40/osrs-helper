import type { StrengthMaxHitQuery } from '../../gql/graphql';
import { MAX_LEVEL } from '../../lib/xp';

/**
 * The maximum melee hit, as given on the OSRS Wiki's "Maximum melee hit" page
 * (https://oldschool.runescape.wiki/w/Maximum_melee_hit):
 *
 *   effective = floor((floor((level + boost) × prayer) + style + 8) × void)
 *   base      = floor(0.5 + effective × (strength bonus + 64) / 640)
 *   max hit   = floor(base × special bonus), at most the damage cap
 *
 * Every multiplier is a whole percentage or a fraction, so the floors are exact: 1.15 × 20 is 23,
 * not 22.999….
 */
export type MaxHitData = NonNullable<StrengthMaxHitQuery['strengthHub']['maxHit']['data']>;
export type Boost = Pick<MaxHitData['boosts'][number], 'flat' | 'percent'>;
export type Prayer = Pick<MaxHitData['prayers'][number], 'percent' | 'minimumBoost'>;
export type Effect = Pick<MaxHitData['effects'][number], 'numerator' | 'denominator'>;

export interface Setup {
  level: number;
  /** Levels the boost adds at a given unboosted Strength level. */
  boostAt: (level: number) => number;
  prayer: Prayer | null;
  styleBonus: number;
  /** 110 in full Void melee, 100 without. */
  voidPercent: number;
  strengthBonus: number;
  effect: Effect | null;
  damageCap: number;
}

const percentOf = (n: number, percent: number) => Math.floor((n * percent) / 100);

/** A potion or drink: worked out from the unboosted level. */
export const potionBoost = (b: Boost, level: number): number =>
  b.flat + percentOf(level, b.percent);

/** Dragon battleaxe special, from the levels it drains. They are visible levels in game. */
export const battleaxeBoost = (
  b: Pick<MaxHitData['battleaxe'], 'flat' | 'drainPercent' | 'sharePercent'>,
  drained: readonly number[],
): number =>
  b.flat +
  percentOf(
    drained.reduce((sum, level) => sum + percentOf(level, b.drainPercent), 0),
    b.sharePercent,
  );

export function effectiveStrength(s: Setup): number {
  const boosted = s.level + s.boostAt(s.level);
  const prayed = s.prayer
    ? Math.max(percentOf(boosted, s.prayer.percent), boosted + s.prayer.minimumBoost)
    : boosted;
  return percentOf(prayed + s.styleBonus + 8, s.voidPercent);
}

/** Max hit before a special attack or effect. */
export const baseHit = (s: Setup): number =>
  Math.floor((320 + effectiveStrength(s) * (s.strengthBonus + 64)) / 640);

export function maxHit(s: Setup): number {
  const base = baseHit(s);
  const hit = s.effect ? Math.floor((base * s.effect.numerator) / s.effect.denominator) : base;
  return Math.max(0, Math.min(hit, s.damageCap));
}

/** Highest Strength bonus the calculator accepts and searches: well past the best gear. */
export const MAX_BONUS = 400;

/** Lowest Strength level that hits higher than now with the same setup. Null when 99 does not. */
export function nextLevel(s: Setup): { level: number; hit: number } | null {
  const now = maxHit(s);
  for (let level = s.level + 1; level <= MAX_LEVEL; level++) {
    const hit = maxHit({ ...s, level });
    if (hit > now) return { level, hit };
  }
  return null;
}

/** Lowest Strength bonus that hits higher than now. Null at the damage cap. */
export function nextBonus(s: Setup): { bonus: number; hit: number } | null {
  const now = maxHit(s);
  for (let strengthBonus = s.strengthBonus + 1; strengthBonus <= MAX_BONUS; strengthBonus++) {
    const hit = maxHit({ ...s, strengthBonus });
    if (hit > now) return { bonus: strengthBonus, hit };
  }
  return null;
}

/** "×1.375", "×1.15 twice", "×7/6". */
export function effectLabel(e: Effect & { hits: number }): string {
  const decimal = e.numerator / e.denominator;
  const exact = Number.isInteger(Math.round(decimal * 1e6) / 1e3);
  const factor = exact ? String(Number(decimal.toFixed(3))) : `${e.numerator}/${e.denominator}`;
  return `×${factor}${e.hits === 2 ? ' twice' : ''}`;
}
