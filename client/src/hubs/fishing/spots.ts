/** Fishing spots against the player's levels. Pure: no React, no store. */

export interface SkillLevel {
  skill: string;
  level: number;
}
export interface CatchLike {
  name: string;
  note: string;
  fish: boolean;
  /** Every level is needed. Empty when the Wiki gives none. */
  reqs: readonly SkillLevel[];
}
export interface SpotLike {
  name: string;
  kind: string;
  tools: readonly string[];
  catches: readonly CatchLike[];
  locations: readonly { name: string }[];
  boats: readonly string[];
  quests: readonly string[];
}
/** The player's level in a skill, or null when it is not known (never level 1). */
export type LevelOf = (skill: string) => number | null;

export type CatchStatus =
  'usable' | 'locked' /** A level is not known, or the Wiki gives none. */ | 'unknown';

export function catchStatus(c: CatchLike, levelOf: LevelOf): CatchStatus {
  if (c.reqs.length === 0) return 'unknown';
  let unknown = false;
  for (const r of c.reqs) {
    const mine = levelOf(r.skill);
    if (mine == null) unknown = true;
    else if (mine < r.level) return 'locked';
  }
  return unknown ? 'unknown' : 'usable';
}

const fishingLevel = (c: CatchLike) => c.reqs.find((r) => r.skill === 'fishing')?.level ?? null;

/** The lowest Fishing level of anything the spot gives. Null when the Wiki gives none. */
export function lowestLevel(spot: SpotLike): number | null {
  const levels = spot.catches.map(fishingLevel).filter((l) => l != null);
  return levels.length ? Math.min(...levels) : null;
}

/** Usable when at least one catch is; unknown beats locked, because the answer may be yes. */
export function spotStatus(spot: SpotLike, levelOf: LevelOf): CatchStatus {
  const all = spot.catches.map((c) => catchStatus(c, levelOf));
  if (all.includes('usable')) return 'usable';
  return all.includes('unknown') ? 'unknown' : 'locked';
}

/** "Raw shark" and "Shark" are the same fish to someone looking for it. */
export function fishLabel(name: string): string {
  const bare = name.replace(/^Raw /, '');
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}

/** Every fish in the list once, in name order. */
export const fishOptions = (spots: readonly SpotLike[]): string[] =>
  [
    ...new Set(spots.flatMap((s) => s.catches.filter((c) => c.fish).map((c) => fishLabel(c.name)))),
  ].sort((a, b) => a.localeCompare(b, 'en'));

export interface SpotFilter {
  search: string;
  kind: 'all' | 'land' | 'boat';
  /** A label from `fishOptions`. */
  fish: string | null;
  usableOnly: boolean;
}

/** With a fish picked, "usable" means that fish, not anything else at the spot. */
export function filterSpots<S extends SpotLike>(
  spots: readonly S[],
  { search, kind, fish, usableOnly }: SpotFilter,
  levelOf: LevelOf,
): S[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return spots.filter((s) => {
    if (kind !== 'all' && s.kind !== kind) return false;
    const picked = fish ? s.catches.filter((c) => c.fish && fishLabel(c.name) === fish) : s.catches;
    if (picked.length === 0) return false;
    if (usableOnly && !picked.some((c) => catchStatus(c, levelOf) === 'usable')) return false;
    const text = [
      s.name,
      ...s.tools,
      ...s.boats,
      ...s.quests,
      ...s.catches.map((c) => c.name),
      ...s.locations.map((l) => l.name),
    ]
      .join(' ')
      .toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
