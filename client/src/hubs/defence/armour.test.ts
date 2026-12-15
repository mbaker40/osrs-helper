import { describe, expect, it } from 'vitest';
import { defenceTotal, filterArmour, nameList, summariseArmour } from './armour';

const piece = (
  name: string,
  defenceLevel: number,
  set: string | null,
  slot: 'HEAD' | 'BODY' | 'SHIELD' = 'BODY',
  classes: ('MELEE' | 'RANGED' | 'MAGIC')[] = ['MELEE'],
) => ({ name, defenceLevel, set, slot, classes });

const PIECES = [
  piece('Bronze platebody', 1, 'Bronze armour'),
  piece('Rune full helm', 40, 'Rune armour', 'HEAD'),
  piece('Rune platebody', 40, 'Rune armour'),
  piece("Green d'hide body", 40, null, 'BODY', ['RANGED']),
  piece('Maple shield', 40, null, 'SHIELD', ['MELEE', 'RANGED', 'MAGIC']),
  piece('Void knight top', 42, 'Void Knight equipment', 'BODY', ['MELEE', 'RANGED', 'MAGIC']),
  piece('Dragon platebody', 60, 'Dragon armour'),
];

describe('defenceTotal', () => {
  it('adds the five defence bonuses, negatives included', () => {
    expect(defenceTotal({ stab: 82, slash: 80, crush: 72, ranged: 80, magic: -6 })).toBe(308);
  });
});

describe('filterArmour', () => {
  const names = (f: Parameters<typeof filterArmour>[1]) =>
    filterArmour(PIECES, f).map((p) => p.name);

  it('keeps everything with no filter', () => {
    expect(names({ armourClass: null, slot: null, maxLevel: null })).toHaveLength(PIECES.length);
  });

  it('matches a class on any of a piece’s classes', () => {
    expect(names({ armourClass: 'RANGED', slot: null, maxLevel: null })).toEqual([
      "Green d'hide body",
      'Maple shield',
      'Void knight top',
    ]);
  });

  it('combines class, slot and level', () => {
    expect(names({ armourClass: 'MELEE', slot: 'BODY', maxLevel: 41 })).toEqual([
      'Bronze platebody',
      'Rune platebody',
    ]);
    expect(names({ armourClass: 'MAGIC', slot: 'HEAD', maxLevel: 99 })).toEqual([]);
  });
});

describe('summariseArmour', () => {
  it('finds the tier in use and the next unlock', () => {
    const s = summariseArmour(PIECES, 40);
    expect(s.wearable).toBe(5);
    expect(s.total).toBe(7);
    // The largest set leads, then single items by name.
    expect(s.current).toEqual({
      level: 40,
      pieces: 4,
      names: ['Rune armour', "Green d'hide body", 'Maple shield'],
    });
    expect(s.next).toEqual({
      level: 42,
      pieces: 1,
      names: ['Void Knight equipment'],
      levelsAway: 2,
    });
  });

  it('uses the highest tier at or below a level between tiers', () => {
    const s = summariseArmour(PIECES, 59);
    expect(s.current?.level).toBe(42);
    expect(s.next).toMatchObject({ level: 60, levelsAway: 1 });
  });

  it('has no next unlock at the top and no current tier below the bottom', () => {
    expect(summariseArmour(PIECES, 99).next).toBeNull();
    const none = summariseArmour(PIECES.slice(1), 5);
    expect(none.current).toBeNull();
    expect(none.wearable).toBe(0);
    expect(none.next?.level).toBe(40);
  });

  it('copes with nothing to summarise', () => {
    expect(summariseArmour([], 50)).toEqual({ wearable: 0, total: 0, current: null, next: null });
  });
});

describe('nameList', () => {
  it('spells out a few names and counts the rest', () => {
    expect(nameList(['a', 'b'])).toBe('a, b');
    expect(nameList(['a', 'b', 'c', 'd'])).toBe('a, b and 2 more');
    expect(nameList([])).toBe('');
  });
});
