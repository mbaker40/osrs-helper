/** Filtering stalls, chests and doors. Pure, so the rules are tested away from the table. */

export type Kind = 'stall' | 'chest' | 'door';
export const KIND_LABEL: Record<Kind, string> = { stall: 'Stall', chest: 'Chest', door: 'Door' };
export const KIND_FILTERS: { value: Kind | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'stall', label: 'Stalls' },
  { value: 'chest', label: 'Chests' },
  { value: 'door', label: 'Doors' },
];

export interface StealLike {
  kind: string;
  name: string;
  level: number;
  locations: readonly string[];
  loot: readonly { name: string }[];
}

export function filterSteals<T extends StealLike>(
  rows: readonly T[],
  f: { kind: Kind | 'all'; search: string; level: number | null; usableOnly: boolean },
): T[] {
  const q = f.search.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (f.kind === 'all' || r.kind === f.kind) &&
      (!f.usableOnly || f.level == null || r.level <= f.level) &&
      (!q ||
        [r.name, ...r.locations, ...r.loot.map((l) => l.name)].some((s) =>
          s.toLowerCase().includes(q),
        )),
  );
}

/** "Cake, Bread, Chocolate slice" or, past the limit, "Coins, Gold bar, Silver bar and 17 more". */
export function lootSummary(loot: readonly { name: string }[], limit = 3): string {
  const names = [...new Set(loot.map((l) => l.name))];
  if (names.length <= limit + 1) return names.join(', ');
  return `${names.slice(0, limit).join(', ')} and ${names.length - limit} more`;
}
