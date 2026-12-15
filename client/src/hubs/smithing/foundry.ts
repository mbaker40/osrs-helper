/** Pure sums behind the Giants' Foundry tab. */

/** Saved progress depends on this id: never change it. */
export const foundryTickId = (id: string) => `foundry-${id}`;

export interface FoundrySummary {
  owned: number;
  total: number;
  /** Foundry Reputation for one of each unticked row. */
  reputation: number;
}

/** Counts rows that cost reputation; default moulds (no cost) are left out. */
export function foundrySummary(
  rows: readonly { id: string; cost?: number | null }[],
  ticks: Readonly<Record<string, true>>,
): FoundrySummary {
  const out = { owned: 0, total: 0, reputation: 0 };
  for (const r of rows) {
    if (r.cost == null) continue;
    out.total += 1;
    if (ticks[foundryTickId(r.id)]) out.owned += 1;
    else out.reputation += r.cost;
  }
  return out;
}

export type MouldStatus = 'usable' | 'locked' | 'buy' | 'owned' | 'unknown';

/**
 * Whether a mould can go in a sword now. A bought mould still needs its level, and with the
 * level unknown only "owned" can be said.
 */
export function mouldStatus(
  mould: { id: string; level: number; cost?: number | null },
  level: number | null,
  ticks: Readonly<Record<string, true>>,
): MouldStatus {
  const have = mould.cost == null || !!ticks[foundryTickId(mould.id)];
  if (level == null) return have && mould.cost != null ? 'owned' : 'unknown';
  if (level < mould.level) return 'locked';
  return have ? 'usable' : 'buy';
}
