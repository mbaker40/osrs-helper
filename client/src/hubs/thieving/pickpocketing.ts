/** Picking and judging pickpocket targets. Pure, so the rules are tested away from the table. */

export type Bonus = 'none' | 'gloves' | 'diary' | 'cape-diary';

export const BONUSES: { value: Bonus; label: string }[] = [
  { value: 'none', label: 'No bonus' },
  { value: 'gloves', label: 'Gloves of silence' },
  { value: 'diary', label: 'Ardougne Diary' },
  { value: 'cape-diary', label: 'Ardougne Diary and Thieving cape' },
];
/** The cape is for level 99, so below that its line of the chart does not apply. */
const CAPE_LEVEL = 99;
export const bonusesFor = (level: number | null) =>
  BONUSES.filter((b) => b.value !== 'cape-diary' || level == null || level >= CAPE_LEVEL);

export interface TargetLike {
  name: string;
  level: number;
  xp: number;
  neverFails: string;
  neverFailsLevel?: number | null;
  curves: readonly { bonus: string; low: number; high: number }[];
  locations: readonly string[];
  loot: readonly { name: string }[];
}

/** The Wiki's success chart formula: whole 256ths between the chances at levels 1 and 99. */
export function chanceAt(curve: { low: number; high: number }, level: number): number {
  const of256 =
    Math.floor((curve.low * (99 - level)) / 98 + (curve.high * (level - 1)) / 98 + 0.5) + 1;
  return Math.min(Math.max(of256 / 256, 0), 1);
}

/** Chance of success from 0 to 1. Null without a chart, or when the level is too low or unknown. */
export function successChance(t: TargetLike, bonus: Bonus, level: number | null): number | null {
  if (level == null || level < t.level || (bonus === 'cape-diary' && level < CAPE_LEVEL))
    return null;
  // The level the Wiki states wins over its chart, so the two columns never disagree.
  if (bonus === 'diary' && t.neverFailsLevel != null && level >= t.neverFailsLevel) return 1;
  const curve = t.curves.find((c) => c.bonus === bonus);
  return curve ? chanceAt(curve, level) : null;
}

/** The level from which a target never catches you: a level, "never" or "unknown". */
export function neverFailsFrom(t: TargetLike, bonus: Bonus): number | 'never' | 'unknown' {
  if (bonus === 'diary') {
    if (t.neverFailsLevel != null) return t.neverFailsLevel;
    return t.neverFails === 'always-can-fail' ? 'never' : 'unknown';
  }
  const curve = t.curves.find((c) => c.bonus === bonus);
  if (!curve) return 'unknown';
  for (let l = bonus === 'cape-diary' ? CAPE_LEVEL : t.level; l <= 99; l++)
    if (chanceAt(curve, l) >= 1) return l;
  return 'never';
}

/** "97.3%"; only a certain success reads 100%. */
export const formatChance = (chance: number): string =>
  chance >= 1 ? '100%' : `${Math.min(99.9, Math.round(chance * 1000) / 10)}%`;

export function filterTargets<T extends TargetLike>(
  targets: readonly T[],
  f: { search: string; level: number | null; usableOnly: boolean },
): T[] {
  const q = f.search.trim().toLowerCase();
  return targets.filter(
    (t) =>
      (!f.usableOnly || f.level == null || t.level <= f.level) &&
      (!q ||
        [t.name, ...t.locations, ...t.loot.map((l) => l.name)].some((s) =>
          s.toLowerCase().includes(q),
        )),
  );
}

/** The most XP per success at the level. Null when the level is unknown or too low for any. */
export function bestXp<T extends { level: number; xp: number }>(
  rows: readonly T[],
  level: number | null,
): T | null {
  if (level == null) return null;
  return rows
    .filter((r) => r.level <= level)
    .reduce<T | null>((best, r) => (!best || r.xp > best.xp ? r : best), null);
}

/** The most coins per success, among targets that give nothing but coins. */
export function bestCoins<T extends { level: number; coins?: number | null }>(
  rows: readonly T[],
  level: number | null,
): T | null {
  if (level == null) return null;
  return rows
    .filter((r) => r.level <= level && r.coins != null)
    .reduce<T | null>((best, r) => (!best || r.coins! > best.coins! ? r : best), null);
}
