import type { GearQuery } from '../../gql/graphql';
import { playerSkill } from '../tabs/shared';
import type { Profile } from '../../state/store';

/** Pure logic of the Gear tab shared by the Strength, Ranged and Magic hubs. */
export type Item = GearQuery['gear']['items'][number];
export type GearSkill = 'strength' | 'ranged' | 'magic';
export type MeleeStyle = 'stab' | 'slash' | 'crush';
/** Rank by the damage bonus or by the attack (accuracy) bonus. */
export type RankBy = 'damage' | 'attack';

export const SLOTS: { value: string; label: string }[] = [
  { value: 'weapon', label: 'One-handed weapon' },
  { value: '2h', label: 'Two-handed weapon' },
  { value: 'shield', label: 'Shield' },
  { value: 'ammo', label: 'Ammunition' },
  { value: 'head', label: 'Head' },
  { value: 'neck', label: 'Neck' },
  { value: 'cape', label: 'Cape' },
  { value: 'body', label: 'Body' },
  { value: 'legs', label: 'Legs' },
  { value: 'hands', label: 'Hands' },
  { value: 'feet', label: 'Feet' },
  { value: 'ring', label: 'Ring' },
];
export const slotLabel = (slot: string) => SLOTS.find((s) => s.value === slot)?.label ?? slot;
const slotIndex = (slot: string) => SLOTS.findIndex((s) => s.value === slot);

export const STYLES: { value: MeleeStyle; label: string }[] = [
  { value: 'stab', label: 'Stab' },
  { value: 'slash', label: 'Slash' },
  { value: 'crush', label: 'Crush' },
];

export const isGearSkill = (id: string): id is GearSkill =>
  id === 'strength' || id === 'ranged' || id === 'magic';
const isWeapon = (i: Pick<Item, 'slot'>) => i.slot === 'weapon' || i.slot === '2h';

/* ---------- bonuses ---------- */

export const damageBonus = (i: Item, skill: GearSkill): number =>
  skill === 'strength' ? i.strength : skill === 'ranged' ? i.rangedStrength : i.magicDamage;

/** Accuracy for the hub: the picked melee style's, else the item's best melee style. */
export const attackBonus = (i: Item, skill: GearSkill, style: MeleeStyle | null): number =>
  skill === 'ranged'
    ? i.ranged
    : skill === 'magic'
      ? i.magic
      : style
        ? i[style]
        : Math.max(i.stab, i.slash, i.crush);

/**
 * A weapon fits the melee style it is most accurate in; other gear fits when it adds Strength or
 * accuracy in the style.
 */
export function fitsStyle(i: Item, style: MeleeStyle | null): boolean {
  if (!style) return true;
  return isWeapon(i)
    ? i[style] > 0 && i[style] === Math.max(i.stab, i.slash, i.crush)
    : i.strength > 0 || i[style] > 0;
}

/** Best first by the chosen bonus, then by the other one, then by name. */
export const compareGear =
  (skill: GearSkill, rankBy: RankBy, style: MeleeStyle | null) =>
  (a: Item, b: Item): number => {
    const damage = damageBonus(b, skill) - damageBonus(a, skill);
    const attack = attackBonus(b, skill, style) - attackBonus(a, skill, style);
    return (
      (rankBy === 'damage' ? damage || attack : attack || damage) || a.name.localeCompare(b.name)
    );
  };

/* ---------- can the player wear it? ---------- */

export interface Wearer {
  /** Known levels only: a skill that was never fetched or typed is null, not 1. */
  level: (skill: string) => number | null;
  questsDone: Readonly<Record<string, true>>;
}

export const wearerOf = (profile: Profile): Wearer => ({
  level: (skill) => {
    const s = playerSkill(profile, skill);
    return s.known ? s.level : null;
  },
  questsDone: profile.quests,
});

export type Wear =
  /** The Wiki's tables do not say what the item needs. */
  | { status: 'unknown' }
  /** At least one known level is too low. */
  | { status: 'locked'; missing: { skill: string; level: number }[] }
  /** Nothing is known to be missing, but these cannot be confirmed. */
  | { status: 'check'; check: string[]; levelsUnknown: boolean }
  | { status: 'ready' };

const PARTIAL = ' (partial)';

export function wearStatus(i: Pick<Item, 'requirements'>, w: Wearer): Wear {
  const req = i.requirements;
  if (!req) return { status: 'unknown' };
  const missing = req.skills.filter((s) => {
    const have = w.level(s.skill);
    return have != null && have < s.level;
  });
  if (missing.length) return { status: 'locked', missing };
  const levelsUnknown = req.skills.some((s) => w.level(s.skill) == null);
  const quests = req.quests.filter(
    (q) => !w.questsDone[q.endsWith(PARTIAL) ? q.slice(0, -PARTIAL.length) : q],
  );
  const check = [...quests, ...req.other];
  return check.length || levelsUnknown
    ? { status: 'check', check, levelsUnknown }
    : { status: 'ready' };
}

/* ---------- filters and the best set ---------- */

export interface GearFilter {
  slot: string | null;
  style: MeleeStyle | null;
  /** Coins. Items not sold on the GE cost none, so they stay; unpriced GE items go. */
  maxPrice: number | null;
  tradeableOnly: boolean;
}

export const filterGear = (items: readonly Item[], f: GearFilter): Item[] =>
  items.filter(
    (i) =>
      (!f.slot || i.slot === f.slot) &&
      fitsStyle(i, f.style) &&
      (!f.tradeableOnly || i.itemId != null) &&
      (f.maxPrice == null ||
        i.itemId == null ||
        (i.price?.high != null && i.price.high <= f.maxPrice)),
  );

export interface SlotBest {
  slot: string;
  /** Best item the player is known to be able to wear. */
  ready: Item | null;
  /** A better-ranked item that is not ruled out, when there is one. */
  maybe: Item | null;
}

/** One row per slot that has any item, in the order of the equipment screen's list above. */
export function bestPerSlot(
  items: readonly Item[],
  wearer: Wearer,
  compare: (a: Item, b: Item) => number,
): SlotBest[] {
  const slots = [...new Set(items.map((i) => i.slot))].sort((a, b) => slotIndex(a) - slotIndex(b));
  return slots.map((slot) => {
    const mine = items.filter((i) => i.slot === slot).sort(compare);
    const open = mine.find((i) => wearStatus(i, wearer).status !== 'locked') ?? null;
    const ready = mine.find((i) => wearStatus(i, wearer).status === 'ready') ?? null;
    return { slot, ready, maybe: open === ready ? null : open };
  });
}

/** Table order: slot by slot, best first in each. */
export const sortGear = (items: readonly Item[], compare: (a: Item, b: Item) => number): Item[] =>
  [...items].sort((a, b) => slotIndex(a.slot) - slotIndex(b.slot) || compare(a, b));
