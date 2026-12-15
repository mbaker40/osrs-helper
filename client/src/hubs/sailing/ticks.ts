import { updateProfile } from '../../state/store';

/**
 * Sailing tick ids live in `profile.done.sailing` and are saved in people's browsers, so they are
 * never renamed: a tiered part is `<boat>-<part>-<tier index>` (`skiff-helm-3`), a facility is
 * `<boat>-<facility>` (`skiff-keg`) and a recruited crewmate is `crew-<id>`.
 */
export type Ticks = Readonly<Record<string, true>>;

export const crewTickId = (crewId: string) => `crew-${crewId}`;

/** `skiff-helm-3` → `skiff-helm`; null when the id has no tier index. */
function partPrefix(tierId: string): string | null {
  const m = /^(.+)-\d+$/.exec(tierId);
  return m ? m[1]! : null;
}

/**
 * The tier a part counts as built at: the highest ticked id in `tierIds` (lowest tier first).
 * Old saves can have several tiers of one part ticked; the highest wins, as it does on the server.
 */
export function builtTierId(tierIds: readonly string[], done: Ticks): string | null {
  return tierIds.findLast((id) => done[id]) ?? null;
}

/**
 * Returns `done` with exactly one tier of a part ticked: `keep`, or none when `keep` is null.
 * Every other tier of the same part is unticked, including tiers above the ones in `tierIds`
 * (the server only lists tiers up to the best one for the current levels). Other ids are kept.
 */
export function withBuiltTier(
  done: Ticks,
  tierIds: readonly string[],
  keep: string | null,
): Record<string, true> {
  const prefixes = new Set(
    [...tierIds, ...(keep ? [keep] : [])].map(partPrefix).filter((p) => p != null),
  );
  const next: Record<string, true> = {};
  for (const id of Object.keys(done)) {
    const prefix = partPrefix(id);
    if (tierIds.includes(id) || (prefix != null && prefixes.has(prefix))) continue;
    next[id] = true;
  }
  if (keep) next[keep] = true;
  return next;
}

/** Saves the built tier of one part for the active profile (one write, so one re-render). */
export function setBuiltTier(tierIds: readonly string[], keep: string | null) {
  updateProfile((p) => ({
    done: { ...p.done, sailing: withBuiltTier(p.done.sailing ?? {}, tierIds, keep) },
  }));
}
