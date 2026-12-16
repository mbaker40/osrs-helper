import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { PlannerQuery } from '../../graphql/planner';
import { isIronman } from '../../lib/quests';
import type { Player } from '../../lib/whatNext';
import { goalFor, type Profile } from '../../state/store';
import { knownLevels, skillViews } from '../player';

/** The planner query and the active profile as the ranking functions take it. */
export function usePlanner(profile: Profile) {
  const q = useQuery(PlannerQuery);
  const questNames = useMemo(
    () => new Set((q.data?.quests ?? []).map((x) => x.name)),
    [q.data?.quests],
  );
  const player = useMemo<Player>(
    () => ({
      skills: skillViews(profile).map((s) => ({
        id: s.id,
        name: s.name,
        level: s.known ? s.level : null,
        xp: s.xp,
        goal: goalFor(profile, s.id),
      })),
      levels: knownLevels(profile),
      questsDone: profile.quests,
      questNames,
      ironman: isIronman(profile.accountType),
      diariesDone: profile.diaries,
    }),
    [profile, questNames],
  );
  return {
    data: q.data,
    loading: q.loading,
    error: q.error,
    refetch: () => void q.refetch(),
    player,
  };
}

export type PlannerData = NonNullable<ReturnType<typeof usePlanner>['data']>;
