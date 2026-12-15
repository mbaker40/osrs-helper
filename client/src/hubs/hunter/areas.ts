/** Filters and totals for the Hunter areas tab. Pure: no React, no store. */

export interface AreaRowLike {
  guide: string;
  area: string;
  creature: string;
  level: number;
}

/** One area's value in the filter: the same place can be under two guide names. */
export const areaKey = (r: { guide: string; area: string }) => `${r.guide} / ${r.area}`;

/** Options for the area filter, grouped by the guide's name, in the rows' order. */
export function areaOptions(
  rows: readonly AreaRowLike[],
): { group: string; items: { value: string; label: string }[] }[] {
  const groups = new Map<string, Map<string, string>>();
  for (const r of rows) {
    const areas = groups.get(r.guide) ?? new Map<string, string>();
    groups.set(r.guide, areas.set(areaKey(r), r.area));
  }
  return [...groups].map(([group, areas]) => ({
    group,
    items: [...areas].map(([value, label]) => ({ value, label })),
  }));
}

export function filterAreas<R extends AreaRowLike>(
  rows: readonly R[],
  { area, maxLevel }: { area: string | null; maxLevel: number | null },
): R[] {
  return rows.filter(
    (r) => (area == null || areaKey(r) === area) && (maxLevel == null || r.level <= maxLevel),
  );
}

export interface CreatureProgress {
  /** Distinct creatures: one that lives in three areas counts once. */
  catchable: number;
  total: number;
  /** Lowest level above the player's and what it unlocks; null when nothing is left. */
  next: { level: number; creatures: string[] } | null;
}

export function creatureProgress(rows: readonly AreaRowLike[], level: number): CreatureProgress {
  const names = (list: readonly AreaRowLike[]) => [...new Set(list.map((r) => r.creature))];
  const locked = rows.filter((r) => r.level > level);
  const nextLevel = locked.length ? Math.min(...locked.map((r) => r.level)) : null;
  return {
    catchable: names(rows.filter((r) => r.level <= level)).length,
    total: names(rows).length,
    next:
      nextLevel == null
        ? null
        : { level: nextLevel, creatures: names(locked.filter((r) => r.level === nextLevel)) },
  };
}
