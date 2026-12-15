/** Fish table maths. Pure: no React, no store. */

export interface FishLike {
  name: string;
  level: number;
  process?: string | null;
  caughtWith: readonly string[];
  rawPrice?: { low?: number | null } | null;
  cookedPrice?: { low?: number | null } | null;
}

/**
 * What cooking one fish adds to what it sells for: cooked minus raw, both at the instant-sell
 * price. Null when it is not cooked or either price is missing. Burning and tax are left out.
 */
export function cookingGain(f: FishLike): number | null {
  const raw = f.rawPrice?.low;
  const cooked = f.cookedPrice?.low;
  return f.process !== 'cooked' || raw == null || cooked == null ? null : cooked - raw;
}

/** Null when the player's level is not known: that is never "locked". */
export const isUnlocked = (required: number, level: number | null): boolean | null =>
  level == null ? null : level >= required;

export interface FishFilter {
  search: string;
  unlockedOnly: boolean;
}

/** Matches on name and how it is caught, lowest Fishing level first. */
export function filterFish<F extends FishLike>(
  fish: readonly F[],
  { search, unlockedOnly }: FishFilter,
  level: number | null,
): F[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return fish
    .filter((f) => {
      const text = `${f.name} ${f.caughtWith.join(' ')}`.toLowerCase();
      return (
        words.every((w) => text.includes(w)) && (!unlockedOnly || !!isUnlocked(f.level, level))
      );
    })
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'en'));
}
