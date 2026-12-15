/** House milestones against the player's levels and ticks. Pure: no React, no store. */

export interface MilestoneReq {
  skill: string;
  level: number;
}
export interface MilestoneLike {
  id: string;
  level: number;
  otherReqs: readonly MilestoneReq[];
}

/** The player's level in a skill, or null when it is not known. */
export type LevelLookup = (skill: string) => number | null;

/**
 * Tick id saved in `profile.done.construction`. Permanent once shipped: it comes from the Wiki
 * page name (the row id).
 */
export const milestoneTickId = (rowId: string) => `milestones-${rowId}`;

export interface MilestoneStatus {
  /** `unknown` when no known level is too low but some needed level is not known. */
  state: 'usable' | 'locked' | 'unknown';
  /** Levels that are known to be too low. */
  needs: MilestoneReq[];
}

export function milestoneStatus(row: MilestoneLike, levelOf: LevelLookup): MilestoneStatus {
  const reqs = [{ skill: 'construction', level: row.level }, ...row.otherReqs];
  const needs = reqs.filter((r) => {
    const mine = levelOf(r.skill);
    return mine != null && mine < r.level;
  });
  if (needs.length) return { state: 'locked', needs };
  return { state: reqs.some((r) => levelOf(r.skill) == null) ? 'unknown' : 'usable', needs };
}

/**
 * The next `count` milestones above the player's Construction level that are not ticked, lowest
 * level first and in page order within a level. Empty when the level is unknown.
 */
export function nextUnlocks<T extends MilestoneLike>(
  rows: readonly T[],
  construction: number | null,
  ticks: Readonly<Record<string, true>>,
  count = 4,
): T[] {
  if (construction == null) return [];
  return rows
    .filter((r) => r.level > construction && !ticks[milestoneTickId(r.id)])
    .sort((a, b) => a.level - b.level)
    .slice(0, count);
}

export const builtCount = (
  rows: readonly { id: string }[],
  ticks: Readonly<Record<string, true>>,
): number => rows.filter((r) => ticks[milestoneTickId(r.id)]).length;
