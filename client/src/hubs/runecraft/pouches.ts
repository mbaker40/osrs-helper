/** Essence pouch maths shared by the Pouches and Runes tabs. Pure: no React, no store. */

/** Inventory slots a player has. A pouch takes one and gives back its capacity. */
export const INVENTORY_SLOTS = 28;

export interface PouchLike {
  id: string;
  name: string;
  level: number;
  /** True when the pouch is carried instead of the smaller pouches (colossal). */
  replacesPrevious: boolean;
  /** Ascending by level. */
  capacityByLevel: readonly { level: number; capacity: number }[];
}

/** What the pouch holds at a level; null below the level to use it. */
export function capacityAt(pouch: PouchLike, level: number): number | null {
  let out: number | null = null;
  for (const step of pouch.capacityByLevel) if (step.level <= level) out = step.capacity;
  return out;
}

export interface Loadout<P extends PouchLike = PouchLike> {
  /** `owned`: only ticked pouches were considered. `level`: every pouch the level can use. */
  basis: 'owned' | 'level';
  carried: { pouch: P; capacity: number }[];
  /** Sum of the carried pouches' capacities. */
  capacity: number;
  /** INVENTORY_SLOTS − pouches carried + capacity. */
  essence: number;
}

/**
 * The pouches to carry for the most essence per trip at a level. Ordinary pouches are carried
 * together; a pouch that replaces the others (colossal) is carried alone, and wins only when
 * it holds more after counting the slots saved. When any pouch is ticked as owned, only owned
 * pouches count; with none ticked, every pouch the level can use does.
 */
export function bestLoadout<P extends PouchLike>(
  pouches: readonly P[],
  level: number,
  owned: Readonly<Record<string, true>>,
): Loadout<P> {
  const anyOwned = pouches.some((p) => owned[p.id]);
  const usable = pouches
    .filter((p) => !anyOwned || owned[p.id])
    .flatMap((pouch) => {
      const capacity = capacityAt(pouch, level);
      return capacity == null ? [] : [{ pouch, capacity }];
    });
  const options = [
    usable.filter((u) => !u.pouch.replacesPrevious),
    ...usable.filter((u) => u.pouch.replacesPrevious).map((u) => [u]),
  ];
  const essenceOf = (carried: { capacity: number }[]) =>
    INVENTORY_SLOTS - carried.length + carried.reduce((n, c) => n + c.capacity, 0);
  let carried = options[0]!;
  for (const option of options) if (essenceOf(option) > essenceOf(carried)) carried = option;
  return {
    basis: anyOwned ? 'owned' : 'level',
    carried,
    capacity: carried.reduce((n, c) => n + c.capacity, 0),
    essence: essenceOf(carried),
  };
}

/** "28 − 3 + 18 = 43": the formula with this loadout's numbers. */
export const loadoutSum = (l: Loadout) =>
  `${INVENTORY_SLOTS} − ${l.carried.length} + ${l.capacity} = ${l.essence}`;

export interface PouchUnlock {
  level: number;
  /** What changes at that level: a pouch becomes usable, or holds more. */
  changes: { name: string; capacity: number; from: number | null }[];
}

/** The next level above `level` at which any pouch becomes usable or grows. Null when none. */
export function nextPouchUnlock(pouches: readonly PouchLike[], level: number): PouchUnlock | null {
  const levels = pouches.flatMap((p) => p.capacityByLevel.map((s) => s.level));
  const next = Math.min(...levels.filter((l) => l > level));
  if (!Number.isFinite(next)) return null;
  return {
    level: next,
    changes: pouches.flatMap((p) => {
      const step = p.capacityByLevel.find((s) => s.level === next);
      return step ? [{ name: p.name, capacity: step.capacity, from: capacityAt(p, level) }] : [];
    }),
  };
}
