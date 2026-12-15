/** Guild hunters and their creatures against a Hunter level. Pure: no React, no store. */

export interface TierLike {
  id: string;
  level: number;
  /** Quest the tier also needs. */
  quest?: string | null;
}
export interface GuildHunterLike {
  id: string;
  tier: string;
}
export interface CreatureLike {
  level: number;
  assignedBy: readonly string[];
}

export type TierStatus =
  | { kind: 'open' }
  | { kind: 'level'; level: number }
  /** The level is high enough but the quest is not ticked. */
  | { kind: 'quest'; quest: string };

/** Null when the level is unknown: no status is better than a wrong one. */
export function tierStatus(
  tier: TierLike,
  level: number | null,
  questsDone: Readonly<Record<string, true>>,
): TierStatus | null {
  if (level == null) return null;
  if (level < tier.level) return { kind: 'level', level: tier.level };
  if (tier.quest && !questsDone[tier.quest]) return { kind: 'quest', quest: tier.quest };
  return { kind: 'open' };
}

/** The creatures one guild hunter can assign, in the given order. */
export const creaturesOf = <C extends CreatureLike>(
  creatures: readonly C[],
  hunterId: string,
): C[] => creatures.filter((c) => c.assignedBy.includes(hunterId));

/** Whether the level is enough to catch something; null when the level is unknown. */
export const canCatch = (creature: { level: number }, level: number | null): boolean | null =>
  level == null ? null : level >= creature.level;

/** The highest-tier guild hunter open to the player; the first listed when none is. */
export function defaultHunter<H extends GuildHunterLike>(
  hunters: readonly H[],
  tiers: readonly TierLike[],
  level: number | null,
  questsDone: Readonly<Record<string, true>>,
): H | null {
  const tierOf = new Map(tiers.map((t) => [t.id, t]));
  let best: H | null = null;
  for (const h of hunters) {
    const tier = tierOf.get(h.tier);
    if (!tier || tierStatus(tier, level, questsDone)?.kind !== 'open') continue;
    if (!best || tier.level > tierOf.get(best.tier)!.level) best = h;
  }
  return best ?? hunters[0] ?? null;
}
