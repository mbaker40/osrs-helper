/** Shortcut requirements against the player's levels. Pure: no React, no store. */

export interface SkillLevel {
  skill: string;
  level: number;
}
export interface ShortcutLike {
  name: string;
  location: string;
  note: string;
  /** Any one set is enough; every level in a set is needed. */
  requirements: readonly { label?: string | null; reqs: readonly SkillLevel[] }[];
}
/** The player's level in a skill, or null when it is not known (never level 1). */
export type LevelOf = (skill: string) => number | null;

export type ShortcutStatus =
  | { kind: 'usable' }
  /** `missing` is what the closest way still needs; `gap` is the levels left to train for it. */
  | { kind: 'locked'; missing: SkillLevel[]; gap: number }
  /** The answer depends on a level that is not known. */
  | { kind: 'unknown' };

function setStatus(reqs: readonly SkillLevel[], levelOf: LevelOf): ShortcutStatus {
  const missing: SkillLevel[] = [];
  let gap = 0;
  let unknown = false;
  for (const r of reqs) {
    const mine = levelOf(r.skill);
    if (mine == null) unknown = true;
    else if (mine < r.level) {
      missing.push({ skill: r.skill, level: r.level });
      gap += r.level - mine;
    }
  }
  if (missing.length) return { kind: 'locked', missing, gap };
  return { kind: unknown ? 'unknown' : 'usable' };
}

export function shortcutStatus(shortcut: ShortcutLike, levelOf: LevelOf): ShortcutStatus {
  let closest: ShortcutStatus | null = null;
  let unknown = false;
  for (const { reqs } of shortcut.requirements) {
    const s = setStatus(reqs, levelOf);
    if (s.kind === 'usable') return s;
    if (s.kind === 'unknown') unknown = true;
    else if (closest?.kind !== 'locked' || s.gap < closest.gap) closest = s;
  }
  return unknown || !closest ? { kind: 'unknown' } : closest;
}

/** The lowest Agility level of any way to use the shortcut, for sorting. */
export const agilityLevel = (shortcut: ShortcutLike): number =>
  Math.min(
    ...shortcut.requirements.flatMap((s) =>
      s.reqs.filter((r) => r.skill === 'agility').map((r) => r.level),
    ),
  );

/** The locked shortcuts with the fewest levels left to train, closest first. */
export function nextShortcuts<S extends ShortcutLike>(
  shortcuts: readonly S[],
  levelOf: LevelOf,
  count: number,
): { shortcut: S; missing: SkillLevel[] }[] {
  return shortcuts
    .flatMap((shortcut) => {
      const s = shortcutStatus(shortcut, levelOf);
      return s.kind === 'locked' ? [{ shortcut, missing: s.missing, gap: s.gap }] : [];
    })
    .sort((a, b) => a.gap - b.gap)
    .slice(0, count)
    .map(({ shortcut, missing }) => ({ shortcut, missing }));
}

/** True when every word of the search is in the name, location or notes. */
export function matchesSearch(shortcut: ShortcutLike, search: string): boolean {
  const text = `${shortcut.name} ${shortcut.location} ${shortcut.note}`.toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
