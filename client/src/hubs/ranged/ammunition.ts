/** Filters and labels for the Ammunition tab. Pure: no React, no store. */
import type { RangedAmmoKind, RangedWeaponType } from '../../gql/graphql';

export const KIND_LABELS: Readonly<Record<RangedAmmoKind, string>> = {
  ARROW: 'Arrows',
  BOLT: 'Bolts',
  DART: 'Darts',
  JAVELIN: 'Javelins',
  TAR: 'Herb tar',
  CANNONBALL: 'Cannonballs',
};

const WEAPON_WORDS: Readonly<Record<RangedWeaponType, string>> = {
  BOW: 'bows',
  CROSSBOW: 'crossbows',
  BLOWPIPE: 'blowpipes',
  SALAMANDER: 'salamanders',
};

export interface WeaponLike {
  name: string;
  type: RangedWeaponType;
  level: number;
}
export interface AmmoLike {
  kind: RangedAmmoKind;
  level?: number | null;
  skillReqs: readonly { skill: string; level: number }[];
  weapons: readonly string[];
  thrown: boolean;
}

/** Looks up the player's level in a skill; null when it is not known. */
export type LevelLookup = (skill: string) => number | null;

/**
 * Whether the player's levels are enough. False as soon as one known level is too low, null when
 * a level it needs is not known (by the Wiki or for this player).
 */
export function canUse(ammo: AmmoLike, levelOf: LevelLookup): boolean | null {
  const needs = [...ammo.skillReqs];
  if (ammo.level != null) needs.push({ skill: 'ranged', level: ammo.level });
  let known = needs.length > 0;
  for (const n of needs) {
    const mine = levelOf(n.skill);
    if (mine == null) known = false;
    else if (mine < n.level) return false;
  }
  return known ? true : null;
}

/** Filter value for ammunition that is thrown by hand. */
export const THROWN = 'thrown';

export interface AmmoFilter {
  kind: RangedAmmoKind | null;
  /** A weapon's name, THROWN, or null for any. */
  weapon: string | null;
  /** Hides only what a known level rules out. */
  usableOnly: boolean;
  levelOf: LevelLookup;
}

export function filterAmmo<A extends AmmoLike>(
  rows: readonly A[],
  { kind, weapon, usableOnly, levelOf }: AmmoFilter,
): A[] {
  return rows.filter(
    (a) =>
      (kind == null || a.kind === kind) &&
      (weapon == null || (weapon === THROWN ? a.thrown : a.weapons.includes(weapon))) &&
      (!usableOnly || canUse(a, levelOf) !== false),
  );
}

/** Weapons named in full up to this many; above it they are counted. */
const NAMED = 2;

/** "Light ballista, Heavy ballista", or "28 bows, level 1 and up". Thrown comes first. */
export function firedByText(ammo: AmmoLike, weapons: ReadonlyMap<string, WeaponLike>): string {
  const parts = ammo.thrown ? ['Thrown'] : [];
  if (ammo.weapons.length <= NAMED) parts.push(...ammo.weapons);
  else {
    const found = ammo.weapons.flatMap((name) => weapons.get(name) ?? []);
    const types = new Set(found.map((w) => w.type));
    const word = types.size === 1 ? WEAPON_WORDS[[...types][0]!] : 'weapons';
    const from = found.length ? Math.min(...found.map((w) => w.level)) : null;
    parts.push(`${ammo.weapons.length} ${word}${from == null ? '' : `, level ${from} and up`}`);
  }
  return parts.join(' or ');
}

/** Weapon choices by type, lowest level first. */
export function weaponOptions(weapons: readonly WeaponLike[]) {
  const groups: { type: RangedWeaponType; group: string }[] = [
    { type: 'BOW', group: 'Bows' },
    { type: 'CROSSBOW', group: 'Crossbows and ballistae' },
    { type: 'BLOWPIPE', group: 'Blowpipes' },
    { type: 'SALAMANDER', group: 'Salamanders' },
  ];
  return [
    { group: 'By hand', items: [{ value: THROWN, label: 'Thrown' }] },
    ...groups.map(({ type, group }) => ({
      group,
      items: weapons
        .filter((w) => w.type === type)
        .sort((a, b) => a.level - b.level)
        .map((w) => ({ value: w.name, label: `${w.name} (${w.level})` })),
    })),
  ].filter((g) => g.items.length > 0);
}

/** The plain and the dragon version of an enchanted bolt. */
export function boltPair<B extends { name: string }>(bolts: readonly B[]) {
  const dragon = bolts.find((b) => / dragon bolts\b/i.test(b.name)) ?? null;
  return { plain: bolts.find((b) => b !== dragon) ?? null, dragon };
}
