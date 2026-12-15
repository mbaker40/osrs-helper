/** Pure choices behind the Smithing table tab. */

export interface Smithable {
  id: string;
  level: number;
  xp: number;
  facility: string;
  note: string;
}

/**
 * The item worth the most XP at an ordinary anvil for this level. Between equals, one that needs
 * no quest, then the lower level. Null when the level is unknown or too low for anything.
 */
export function bestXpItem<T extends Smithable>(
  items: readonly T[],
  level: number | null,
): T | null {
  if (level == null) return null;
  const usable = items.filter((i) => i.facility === 'Anvil' && i.level <= level);
  return (
    usable.sort(
      (a, b) => b.xp - a.xp || Number(!!a.note) - Number(!!b.note) || a.level - b.level,
    )[0] ?? null
  );
}

/** The metal that holds the best XP item, or the first one when the level is unknown. */
export function defaultMetal<T extends Smithable, M extends { items: readonly T[] }>(
  metals: readonly M[],
  level: number | null,
): M | null {
  const best = bestXpItem(
    metals.flatMap((m) => m.items),
    level,
  );
  return metals.find((m) => best && m.items.includes(best)) ?? metals[0] ?? null;
}
