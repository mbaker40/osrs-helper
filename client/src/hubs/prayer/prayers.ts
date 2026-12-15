/** Prayer drain, conflicts and unlocks. Pure: no React, no store. */

export interface PrayerLike {
  id: string;
  level: number;
  drainEffect: number;
  conflictsWith: readonly string[];
  unlock?: { replaces?: string | null } | null;
}
export interface DrainFormula {
  baseResistance: number;
  resistancePerBonus: number;
}

/** Seconds in a game tick. */
const TICK = 0.6;

/**
 * Tick id saved in `profile.done.prayer`. Permanent once shipped: it comes from the prayer's
 * name (the row id).
 */
export const prayerTickId = (prayerId: string) => `prayers-${prayerId}`;

/**
 * Seconds one Prayer point lasts: 0.6 × resistance / drain effect, where resistance is
 * 2 × prayer bonus + 60. Null when nothing drains, or the bonus is too low for the formula.
 */
export function secondsPerPoint(
  drainEffect: number,
  bonus: number,
  { baseResistance, resistancePerBonus }: DrainFormula,
): number | null {
  const resistance = baseResistance + resistancePerBonus * bonus;
  return drainEffect > 0 && resistance > 0 ? (TICK * resistance) / drainEffect : null;
}

/** Seconds a full pool lasts: one point for each Prayer level. */
export function poolSeconds(
  level: number | null,
  drainEffect: number,
  bonus: number,
  formula: DrainFormula,
): number | null {
  const each = secondsPerPoint(drainEffect, bonus, formula);
  return level == null || each == null ? null : level * each;
}

/** "3m 18s", "1h 02m". */
export function formatDuration(seconds: number): string {
  const total = Math.floor(seconds);
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h}h ${pad(m)}m`;
  return m > 0 ? `${m}m ${pad(total % 60)}s` : `${total}s`;
}

/** Turning a prayer on turns off what it conflicts with, as in the game. */
export function togglePrayer(active: readonly string[], prayer: PrayerLike): string[] {
  return active.includes(prayer.id)
    ? active.filter((id) => id !== prayer.id)
    : [...active.filter((id) => !prayer.conflictsWith.includes(id)), prayer.id];
}

export type PrayerStatus = 'ready' | 'level' | 'locked' | 'unknown';

/** `locked`: the level is met but the scroll, horn or activity is not ticked. */
export function prayerStatus(
  prayer: PrayerLike,
  level: number | null,
  ticks: Readonly<Record<string, true>>,
): PrayerStatus {
  if (level == null) return 'unknown';
  if (level < prayer.level) return 'level';
  return prayer.unlock && !ticks[prayerTickId(prayer.id)] ? 'locked' : 'ready';
}

/** The lowest-level prayer above the player's level. Null at the top or without a level. */
export function nextPrayer<T extends PrayerLike>(
  prayers: readonly T[],
  level: number | null,
): T | null {
  if (level == null) return null;
  return prayers
    .filter((p) => p.level > level)
    .reduce<T | null>((best, p) => (best == null || p.level < best.level ? p : best), null);
}
