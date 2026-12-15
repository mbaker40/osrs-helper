/**
 * Combat level, as given on the OSRS Wiki's "Combat level" page
 * (https://oldschool.runescape.wiki/w/Combat_level):
 *
 *   base   = 0.25 × (Defence + Hitpoints + floor(Prayer / 2))
 *   melee  = 0.325 × (Attack + Strength)
 *   ranged = 0.325 × floor(3 × Ranged / 2)
 *   magic  = 0.325 × floor(3 × Magic / 2)
 *   combat = floor(base + max(melee, ranged, magic))
 *
 * A new account (all 1, Hitpoints 10) is level 3; all 99s is 126.
 */
export interface CombatLevels {
  attack: number;
  strength: number;
  defence: number;
  hitpoints: number;
  prayer: number;
  ranged: number;
  magic: number;
}

export const COMBAT_SKILLS = [
  'attack',
  'strength',
  'defence',
  'hitpoints',
  'prayer',
  'ranged',
  'magic',
] as const satisfies readonly (keyof CombatLevels)[];

/** The exact (unfloored) value, useful for "how far to the next combat level". */
export function combatLevelExact(l: CombatLevels): number {
  const base = 0.25 * (l.defence + l.hitpoints + Math.floor(l.prayer / 2));
  const melee = 0.325 * (l.attack + l.strength);
  const ranged = 0.325 * Math.floor((3 * l.ranged) / 2);
  const magic = 0.325 * Math.floor((3 * l.magic) / 2);
  return base + Math.max(melee, ranged, magic);
}

export function combatLevel(l: CombatLevels): number {
  // The products are multiples of 0.025; the epsilon keeps 125.99999… from flooring a level low.
  return Math.floor(combatLevelExact(l) + 1e-9);
}
