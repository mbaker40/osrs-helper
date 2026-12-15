import type { ArmourClass, ArmourSlot, DefenceArmourQuery } from '../../gql/graphql';

export type Piece = DefenceArmourQuery['defenceHub']['armour']['pieces'][number];

export const SLOTS: { value: ArmourSlot; label: string }[] = [
  { value: 'HEAD', label: 'Head' },
  { value: 'BODY', label: 'Body' },
  { value: 'LEGS', label: 'Legs' },
  { value: 'FEET', label: 'Feet' },
  { value: 'HANDS', label: 'Hands' },
  { value: 'SHIELD', label: 'Shield' },
];
export const CLASSES: { value: ArmourClass; label: string }[] = [
  { value: 'MELEE', label: 'Melee' },
  { value: 'RANGED', label: 'Ranged' },
  { value: 'MAGIC', label: 'Magic' },
];
export const slotLabel = (slot: ArmourSlot) => SLOTS.find((s) => s.value === slot)?.label ?? slot;
export const classLabel = (c: ArmourClass) => CLASSES.find((k) => k.value === c)?.label ?? c;

type Bonuses = Pick<Piece, 'stab' | 'slash' | 'crush' | 'ranged' | 'magic'>;

/**
 * The five defence bonuses added up. Not how the game rolls defence, only a single figure to
 * rank pieces by, as the wiki's own armour tables do.
 */
export const defenceTotal = (p: Bonuses) => p.stab + p.slash + p.crush + p.ranged + p.magic;

export interface ArmourFilter {
  armourClass: ArmourClass | null;
  slot: ArmourSlot | null;
  /** Keep only pieces at or below this Defence level. Null keeps every piece. */
  maxLevel: number | null;
}

type Filterable = Pick<Piece, 'classes' | 'slot' | 'defenceLevel'>;

export function filterArmour<T extends Filterable>(pieces: readonly T[], f: ArmourFilter): T[] {
  return pieces.filter(
    (p) =>
      (!f.armourClass || p.classes.includes(f.armourClass)) &&
      (!f.slot || p.slot === f.slot) &&
      (f.maxLevel == null || p.defenceLevel <= f.maxLevel),
  );
}

export interface ArmourSummary {
  /** Pieces at or below the level. */
  wearable: number;
  total: number;
  /** Highest Defence requirement the level meets, and what it unlocked. Null when none. */
  current: Tier | null;
  /** The next Defence requirement above the level. Null when everything is unlocked. */
  next: (Tier & { levelsAway: number }) | null;
}

export interface Tier {
  level: number;
  pieces: number;
  /** Set names first (largest set first), then single items by name. */
  names: string[];
}

type Summarised = Pick<Piece, 'defenceLevel' | 'set' | 'name'>;

function tier(pieces: readonly Summarised[], level: number): Tier {
  const at = pieces.filter((p) => p.defenceLevel === level);
  const size = new Map<string, number>();
  for (const p of at) if (p.set) size.set(p.set, (size.get(p.set) ?? 0) + 1);
  const sets = [...size.keys()].sort((a, b) => size.get(b)! - size.get(a)! || a.localeCompare(b));
  const singles = at
    .filter((p) => !p.set)
    .map((p) => p.name)
    .sort((a, b) => a.localeCompare(b));
  return { level, pieces: at.length, names: [...sets, ...singles] };
}

/** What a Defence level can wear from `pieces` (already filtered by class and slot), and what comes next. */
export function summariseArmour(pieces: readonly Summarised[], level: number): ArmourSummary {
  const levels = [...new Set(pieces.map((p) => p.defenceLevel))].sort((a, b) => a - b);
  const current = levels.filter((l) => l <= level).at(-1);
  const next = levels.find((l) => l > level);
  return {
    wearable: pieces.filter((p) => p.defenceLevel <= level).length,
    total: pieces.length,
    current: current == null ? null : tier(pieces, current),
    next: next == null ? null : { ...tier(pieces, next), levelsAway: next - level },
  };
}

/** "A, B and 3 more": at most `max` names spelled out. */
export function nameList(names: readonly string[], max = 2): string {
  if (names.length <= max) return names.join(', ');
  return `${names.slice(0, max).join(', ')} and ${names.length - max} more`;
}
