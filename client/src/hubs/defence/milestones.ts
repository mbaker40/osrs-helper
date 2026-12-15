import type { DefenceMilestoneKind, DefenceMilestonesQuery } from '../../gql/graphql';

export type Milestone = DefenceMilestonesQuery['defenceHub']['milestones'][number];

export const KIND_LABEL: Record<DefenceMilestoneKind, string> = {
  ARMOUR: 'Armour',
  PRAYER: 'Prayer',
  QUEST: 'Quest',
  DIARY: 'Diary',
  OTHER: 'Unlock',
};

/** `unknown` when the player's level is not known: nothing is marked reached or next. */
export type GroupState = 'done' | 'next' | 'upcoming' | 'unknown';

export interface MilestoneGroup<T> {
  level: number;
  state: GroupState;
  /** Levels still to gain. 0 when reached or when the level is unknown. */
  levelsAway: number;
  rows: T[];
}

/**
 * Milestones grouped by level, ascending. The first level above the player's is `next`.
 * Pass null for an unknown level; it is never treated as level 1.
 */
export function groupMilestones<T extends Pick<Milestone, 'level'>>(
  rows: readonly T[],
  level: number | null,
): MilestoneGroup<T>[] {
  const byLevel = new Map<number, T[]>();
  for (const r of rows) byLevel.set(r.level, [...(byLevel.get(r.level) ?? []), r]);
  const levels = [...byLevel.keys()].sort((a, b) => a - b);
  const next = level == null ? undefined : levels.find((l) => l > level);
  return levels.map((l) => ({
    level: l,
    state: level == null ? 'unknown' : l <= level ? 'done' : l === next ? 'next' : 'upcoming',
    levelsAway: level == null || l <= level ? 0 : l - level,
    rows: byLevel.get(l)!,
  }));
}

export const levelsAwayText = (n: number) => `In ${n} level${n === 1 ? '' : 's'}`;
