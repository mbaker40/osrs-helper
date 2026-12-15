/** OSRS experience table. Real levels stop at 99; "virtual" levels continue to 126. */

export const MAX_LEVEL = 99;
export const MAX_VIRTUAL_LEVEL = 126;
export const MAX_XP = 200_000_000;

/** XP_TABLE[level] is the XP needed to reach that level. Index 0 is unused. */
export const XP_TABLE: readonly number[] = (() => {
  const xp = [0, 0];
  let total = 0;
  for (let i = 1; i < MAX_VIRTUAL_LEVEL; i++) {
    total += Math.floor(i + 300 * 2 ** (i / 7));
    xp[i + 1] = Math.floor(total / 4);
  }
  return xp;
})();

/** XP needed to reach `level` (clamped to 1…126). */
export function xpForLevel(level: number): number {
  const l = Math.max(1, Math.min(MAX_VIRTUAL_LEVEL, Math.floor(level)));
  return XP_TABLE[l]!;
}

/** The level a given XP total is. Stops at 99 unless `virtual` is set (then up to 126). */
export function levelForXp(xp: number, opts: { virtual?: boolean } = {}): number {
  const cap = opts.virtual ? MAX_VIRTUAL_LEVEL : MAX_LEVEL;
  let lo = 1;
  let hi = cap;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (XP_TABLE[mid]! <= xp) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export interface LevelProgress {
  level: number;
  /** Null at the level cap. */
  nextLevel: number | null;
  /** XP at the start of the current level. */
  levelXp: number;
  /** XP needed for the next level; null at the cap. */
  nextLevelXp: number | null;
  /** XP still to gain to reach the next level; 0 at the cap. */
  remaining: number;
  /** 0…1 through the current level; 1 at the cap. */
  fraction: number;
}

export function progressToNext(xp: number, opts: { virtual?: boolean } = {}): LevelProgress {
  const cap = opts.virtual ? MAX_VIRTUAL_LEVEL : MAX_LEVEL;
  const level = levelForXp(xp, opts);
  const levelXp = xpForLevel(level);
  if (level >= cap) {
    return { level, nextLevel: null, levelXp, nextLevelXp: null, remaining: 0, fraction: 1 };
  }
  const nextLevelXp = xpForLevel(level + 1);
  const fraction = Math.max(0, Math.min(1, (xp - levelXp) / (nextLevelXp - levelXp)));
  return {
    level,
    nextLevel: level + 1,
    levelXp,
    nextLevelXp,
    remaining: Math.max(0, nextLevelXp - xp),
    fraction,
  };
}
