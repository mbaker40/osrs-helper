import { describe, expect, it } from 'vitest';
import {
  THROWN,
  boltPair,
  canUse,
  filterAmmo,
  firedByText,
  weaponOptions,
  type AmmoLike,
  type WeaponLike,
} from './ammunition';

const ammo = (over: Partial<AmmoLike>): AmmoLike => ({
  kind: 'ARROW',
  level: 1,
  skillReqs: [],
  weapons: [],
  thrown: false,
  ...over,
});
const levels =
  (known: Record<string, number>) =>
  (skill: string): number | null =>
    known[skill] ?? null;

const broad = ammo({ kind: 'BOLT', level: 61, skillReqs: [{ skill: 'slayer', level: 55 }] });

describe('canUse', () => {
  it('needs every level', () => {
    expect(canUse(broad, levels({ ranged: 61, slayer: 55 }))).toBe(true);
    expect(canUse(broad, levels({ ranged: 61, slayer: 54 }))).toBe(false);
    expect(canUse(broad, levels({ ranged: 60, slayer: 99 }))).toBe(false);
  });

  it('is unknown, not locked, when a level is not known', () => {
    expect(canUse(broad, levels({}))).toBeNull();
    expect(canUse(broad, levels({ ranged: 99 }))).toBeNull();
    // One level that is too low settles it.
    expect(canUse(broad, levels({ ranged: 1 }))).toBe(false);
    expect(canUse(ammo({ level: null }), levels({ ranged: 99 }))).toBeNull();
  });
});

describe('filterAmmo', () => {
  const rune = ammo({ level: 40, weapons: ['Yew shortbow', 'Magic shortbow'] });
  const dart = ammo({ kind: 'DART', level: 40, weapons: ['Toxic blowpipe'], thrown: true });
  const rows = [rune, dart, broad];
  const none = { kind: null, weapon: null, usableOnly: false, levelOf: levels({}) };

  it('filters by type, weapon and thrown', () => {
    expect(filterAmmo(rows, none)).toEqual(rows);
    expect(filterAmmo(rows, { ...none, kind: 'DART' })).toEqual([dart]);
    expect(filterAmmo(rows, { ...none, weapon: 'Magic shortbow' })).toEqual([rune]);
    expect(filterAmmo(rows, { ...none, weapon: THROWN })).toEqual([dart]);
  });

  it('hides only what a known level rules out', () => {
    const at = (known: Record<string, number>) =>
      filterAmmo(rows, { ...none, usableOnly: true, levelOf: levels(known) });
    expect(at({})).toEqual(rows);
    expect(at({ ranged: 40 })).toEqual([rune, dart]);
    expect(at({ ranged: 61 })).toEqual(rows);
    expect(at({ ranged: 61, slayer: 1 })).toEqual([rune, dart]);
  });
});

describe('labels', () => {
  const list: WeaponLike[] = [
    { name: 'Toxic blowpipe', type: 'BLOWPIPE', level: 75 },
    { name: 'Oak shortbow', type: 'BOW', level: 5 },
    { name: 'Shortbow', type: 'BOW', level: 1 },
    { name: 'Dark bow', type: 'BOW', level: 60 },
  ];
  const byName = new Map(list.map((w) => [w.name, w]));

  it('names a few weapons and counts many', () => {
    expect(firedByText(ammo({ weapons: ['Dark bow'] }), byName)).toBe('Dark bow');
    expect(firedByText(ammo({ weapons: ['Oak shortbow', 'Shortbow', 'Dark bow'] }), byName)).toBe(
      '3 bows, level 1 and up',
    );
    expect(firedByText(ammo({ weapons: ['Toxic blowpipe'], thrown: true }), byName)).toBe(
      'Thrown or Toxic blowpipe',
    );
    expect(firedByText(ammo({}), byName)).toBe('');
  });

  it('groups the weapon choices by type and level', () => {
    const options = weaponOptions(list);
    expect(options.map((g) => g.group)).toEqual(['By hand', 'Bows', 'Blowpipes']);
    expect(options[1]!.items.map((i) => i.label)).toEqual([
      'Shortbow (1)',
      'Oak shortbow (5)',
      'Dark bow (60)',
    ]);
  });

  it('tells dragon bolts from dragonstone bolts', () => {
    const plain = { name: 'Dragonstone bolts (e)' };
    const dragon = { name: 'Dragonstone dragon bolts (e)' };
    expect(boltPair([plain, dragon])).toEqual({ plain, dragon });
    expect(boltPair([plain])).toEqual({ plain, dragon: null });
  });
});
