/** Drop-rate maths for the Rift rewards tab. Pure: no React, no store. */

export interface Rate {
  num: number;
  den: number;
}

export const probability = (r: Rate) => r.num / r.den;

/** "1/300"; rates with another numerator stay as the Wiki writes them ("15/140"). */
export const rateText = (r: Rate) =>
  `${r.num.toLocaleString('en-GB')}/${r.den.toLocaleString('en-GB')}`;

export interface Drop {
  /** Chance per search. */
  p: number;
  /** Drops with the same group share one roll: at most one of them per search. */
  group: string | null;
}

/**
 * Expected searches until every drop has been seen at least once.
 *
 * Each group (and each drop with no group) is its own independent roll per search. With
 * q(S) = the chance that one search gives nothing from the set S, inclusion–exclusion over the
 * non-empty subsets gives E = Σ (−1)^(|S|+1) / (1 − q(S)). For one drop that is 1/p. It is less
 * than the sum of the 1/p because one search can roll several drops.
 */
export function expectedSearches(drops: readonly Drop[]): number {
  const n = drops.length;
  if (n === 0) return 0;
  if (n > 16) throw new Error('expectedSearches: too many drops');
  let total = 0;
  for (let mask = 1; mask < 1 << n; mask++) {
    const grouped = new Map<string, number>();
    let size = 0;
    drops.forEach((d, i) => {
      if (!(mask & (1 << i))) return;
      size++;
      const key = d.group ?? `#${i}`;
      grouped.set(key, (grouped.get(key) ?? 0) + d.p);
    });
    let miss = 1;
    for (const p of grouped.values()) miss *= 1 - p;
    total += (size % 2 === 1 ? 1 : -1) / (1 - miss);
  }
  return total;
}
