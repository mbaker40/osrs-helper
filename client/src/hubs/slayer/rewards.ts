/** Ticks and totals for the Slayer Rewards tab. Pure: no React, no store. */

export type RewardSection = 'unlock' | 'extend' | 'buy' | 'tasks' | 'cosmetics';

export interface RewardLike {
  id: string;
  section: RewardSection;
  points: number;
}

/**
 * Tick id saved in `profile.done.slayer`. Permanent once shipped: it comes from the Wiki name of
 * the reward (the row id).
 */
export const rewardTickId = (rewardId: string) => `rewards-${rewardId}`;

/** Sections bought once. Buy and Tasks lines are paid for every time, so they have no tick. */
export const TICKED_SECTIONS: readonly RewardSection[] = ['unlock', 'extend', 'cosmetics'];

type Ticks = Readonly<Record<string, true>>;

export interface RewardSummary {
  owned: number;
  total: number;
  /** Points for every row that is not ticked. */
  pointsNeeded: number;
}

export function rewardSummary(
  rewards: readonly RewardLike[],
  section: RewardSection,
  ticks: Ticks,
): RewardSummary {
  const rows = rewards.filter((r) => r.section === section);
  const left = rows.filter((r) => !ticks[rewardTickId(r.id)]);
  return {
    owned: rows.length - left.length,
    total: rows.length,
    pointsNeeded: left.reduce((n, r) => n + r.points, 0),
  };
}

const EFFECT_WORDS = {
  unlock: 'Turns on',
  extend: 'Extends',
  weight: 'Makes more likely',
  remove: 'Takes off the list',
} as const;

export interface RewardTaskLike {
  taskName: string;
  effect: keyof typeof EFFECT_WORDS;
  masters: readonly string[];
}

/** "Turns on Aviansie" for the tasks a reward changes; null when it changes none. */
export function taskEffect(tasks: readonly RewardTaskLike[]): string | null {
  const first = tasks[0];
  return first ? `${EFFECT_WORDS[first.effect]}: ${tasks.map((t) => t.taskName).join(', ')}` : null;
}

/** Ids of every master that has one of the tasks, without repeats. */
export const taskMasters = (tasks: readonly RewardTaskLike[]): string[] => [
  ...new Set(tasks.flatMap((t) => t.masters)),
];
