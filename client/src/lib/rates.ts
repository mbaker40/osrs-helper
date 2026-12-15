import { useMemo } from 'react';
import type { ErrorLike } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { EfficiencyRatesQuery } from '../graphql/rates';
import type { AccountType } from '../state/store';

/**
 * Wise Old Man efficiency rates: for each skill, the fastest known method per XP bracket. They
 * are what an efficient player gets, not what a casual one does, so label them as such.
 */
export interface RateBand {
  /** XP at which this band starts. */
  startXp: number;
  startLevel: number;
  /** XP per hour. */
  rate: number;
  description: string;
}

/** Apollo Client 4 has no ApolloError class; this is what `useQuery().error` is. */
export type ApolloError = ErrorLike;

const byStart = (bands: readonly RateBand[]) => [...bands].sort((a, b) => a.startXp - b.startXp);

/**
 * The band that applies at `xp`: the last one starting at or below it. Below the first band's
 * start the first band is returned (there is nothing better to say); null when there are none.
 */
export function currentBand(bands: readonly RateBand[], xp: number): RateBand | null {
  if (bands.length === 0) return null;
  const sorted = byStart(bands);
  let current = sorted[0]!;
  for (const b of sorted) {
    if (b.startXp <= xp) current = b;
    else break;
  }
  return current;
}

/**
 * Hours from fromXp to toXp walking the bands; null when there are no bands.
 * XP below the first band's start is charged at the first band's rate. Bands with a rate of 0 or
 * less cannot be walked: if the span crosses one the result is null (unknown), not Infinity.
 */
export function hoursBetween(
  bands: readonly RateBand[],
  fromXp: number,
  toXp: number,
): number | null {
  if (bands.length === 0) return null;
  if (toXp <= fromXp) return 0;
  const sorted = byStart(bands);
  let hours = 0;
  for (let i = 0; i < sorted.length; i++) {
    const band = sorted[i]!;
    const start = i === 0 ? Math.min(band.startXp, fromXp) : band.startXp;
    const end = sorted[i + 1]?.startXp ?? Infinity;
    const lo = Math.max(fromXp, start);
    const hi = Math.min(toXp, end);
    if (hi <= lo) continue;
    if (!(band.rate > 0)) return null;
    hours += (hi - lo) / band.rate;
  }
  return hours;
}

/** Every skill's rate bands for an account type, keyed by skill id. Cached by Apollo. */
export function useEfficiencyRates(accountType: AccountType): {
  bySkill: Record<string, RateBand[]>;
  loading: boolean;
  error: ApolloError | undefined;
} {
  const q = useQuery(EfficiencyRatesQuery, { variables: { accountType } });
  const bySkill = useMemo(() => {
    const out: Record<string, RateBand[]> = {};
    for (const s of q.data?.efficiencyRates ?? []) out[s.skill] = byStart(s.methods);
    return out;
  }, [q.data]);
  return { bySkill, loading: q.loading, error: q.error };
}
