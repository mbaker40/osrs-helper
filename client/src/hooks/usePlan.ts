import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import type { PlanInput } from '../gql/graphql';
import { PlanQuery } from '../graphql/operations';
import { useStore } from '../state/store';

/** The server input for the saved account, optionally at a different Sailing level. */
export function usePlanInput(sailingOverride?: number): PlanInput {
  const s = useStore();
  return useMemo(
    () => ({
      sailing: sailingOverride ?? s.levels.sailing,
      construction: s.levels.construction,
      fishing: s.levels.fishing,
      magic: s.levels.magic,
      sailingXp: sailingOverride == null ? s.sailingXp : null,
      goalLevel: sailingOverride == null ? s.goalLevel : null,
      lookahead: s.lookahead,
      done: Object.keys(s.done).sort(),
      account: s.account,
    }),
    [s, sailingOverride],
  );
}

export function usePlan(sailingOverride?: number) {
  const input = usePlanInput(sailingOverride);
  const q = useQuery(PlanQuery, { variables: { input }, fetchPolicy: 'cache-and-network' });
  // Keep showing the previous plan while a tick or level change refetches, so nothing flickers.
  const plan = (q.data ?? q.previousData)?.plan;
  return { plan, loading: q.loading, error: q.error };
}
