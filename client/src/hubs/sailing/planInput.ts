import { useMemo } from 'react';
import type { SailingPlanInput } from '../../gql/graphql';
import type { Profile } from '../../state/store';
import { planAccount } from './unlocks';

/**
 * False when nothing has told us the level: the Hiscores did not rank the skill (or were never
 * fetched) and nobody typed one. The store then holds a placeholder 1, which is not a level.
 */
export function levelKnown(profile: Profile, skill: string): boolean {
  const s = profile.skills[skill];
  return !!s && (s.level > 1 || s.xp != null || s.rank != null || !!s.manual);
}

export const levelOf = (profile: Profile, skill: string) => profile.skills[skill]?.level ?? 1;

/** The server input for the active profile. `done` is sorted so equal ticks share a cache entry. */
export function planInput(profile: Profile): SailingPlanInput {
  return {
    sailing: levelOf(profile, 'sailing'),
    construction: levelOf(profile, 'construction'),
    done: Object.keys(profile.done.sailing ?? {}).sort(),
    account: planAccount(profile),
    lookahead: profile.sailing.lookahead,
  };
}

export function usePlanInput(profile: Profile): SailingPlanInput {
  return useMemo(() => planInput(profile), [profile]);
}
