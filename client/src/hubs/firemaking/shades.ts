/** Pyre log and remains pairs against the player's level and diaries. Pure: no React, no store. */

export interface PyreLogLike {
  id: string;
  level: number;
  xp: number;
  xpWithDiary: number;
  price?: { high?: number | null } | null;
}
export interface RemainsLike {
  id: string;
  price?: { high?: number | null } | null;
}
export interface CremationLike {
  logId: string;
  remainsId: string;
  prayerXp: number;
  prayerXpWithDiary: number;
}

/** Diary tier ids whose ticks raise the XP. */
export const FIREMAKING_DIARY = 'morytania-elite';
export const PRAYER_DIARY = 'morytania-hard';

export interface Pair<L, R> {
  id: string;
  log: L;
  remains: R;
  firemakingXp: number;
  prayerXp: number;
  /** Buying the pyre log and the remains. Null when either has no price. */
  cost: number | null;
  /** `cost` over the Firemaking XP. Coins and keys that come back are not taken off. */
  gpPerXp: number | null;
}

export function buildPairs<L extends PyreLogLike, R extends RemainsLike>(
  data: { logs: readonly L[]; remains: readonly R[]; cremations: readonly CremationLike[] },
  diaries: { firemaking: boolean; prayer: boolean },
): Pair<L, R>[] {
  const logs = new Map(data.logs.map((l) => [l.id, l]));
  const remains = new Map(data.remains.map((r) => [r.id, r]));
  return data.cremations.flatMap((c) => {
    const log = logs.get(c.logId);
    const body = remains.get(c.remainsId);
    if (!log || !body) return [];
    const firemakingXp = diaries.firemaking ? log.xpWithDiary : log.xp;
    const logPrice = log.price?.high;
    const bodyPrice = body.price?.high;
    const cost = logPrice == null || bodyPrice == null ? null : logPrice + bodyPrice;
    return [
      {
        id: `${c.logId}+${c.remainsId}`,
        log,
        remains: body,
        firemakingXp,
        prayerXp: diaries.prayer ? c.prayerXpWithDiary : c.prayerXp,
        cost,
        gpPerXp: cost == null ? null : cost / firemakingXp,
      },
    ];
  });
}

/** Null when the level is unknown. */
export const canBurn = (row: { level: number }, level: number | null): boolean | null =>
  level == null ? null : level >= row.level;

export function filterPairs<L extends PyreLogLike, R extends RemainsLike>(
  pairs: readonly Pair<L, R>[],
  { remainsId, maxLevel }: { remainsId: string | null; maxLevel: number | null },
): Pair<L, R>[] {
  return pairs.filter(
    (p) =>
      (remainsId == null || p.remains.id === remainsId) &&
      (maxLevel == null || p.log.level <= maxLevel),
  );
}

export interface BestPairs<P> {
  /** Most Firemaking XP; Prayer XP breaks a tie, because the remains do not change it. */
  firemaking: P | null;
  prayer: P | null;
  /** Least GP per Firemaking XP among the pairs with a price. */
  cheapest: P | null;
}

export function bestPairs<P extends Pair<PyreLogLike, RemainsLike>>(
  pairs: readonly P[],
): BestPairs<P> {
  const top = (better: (a: P, b: P) => boolean, from: readonly P[] = pairs) =>
    from.reduce<P | null>((best, p) => (best == null || better(p, best) ? p : best), null);
  return {
    firemaking: top(
      (a, b) =>
        a.firemakingXp > b.firemakingXp ||
        (a.firemakingXp === b.firemakingXp && a.prayerXp > b.prayerXp),
    ),
    prayer: top((a, b) => a.prayerXp > b.prayerXp),
    cheapest: top(
      (a, b) => a.gpPerXp! < b.gpPerXp!,
      pairs.filter((p) => p.gpPerXp != null),
    ),
  };
}
