import { describe, expect, it } from 'vitest';
import { emptyProfile } from '../../state/store';
import {
  attackBonus,
  bestPerSlot,
  compareGear,
  filterGear,
  fitsStyle,
  sortGear,
  wearerOf,
  wearStatus,
  type Item,
  type Wearer,
} from './gear';

const item = (name: string, over: Partial<Item> = {}): Item => ({
  id: name.toLowerCase().replaceAll(' ', '-'),
  name,
  version: null,
  slot: 'weapon',
  members: true,
  stab: 0,
  slash: 0,
  crush: 0,
  ranged: 0,
  magic: 0,
  strength: 0,
  rangedStrength: 0,
  magicDamage: 0,
  speed: null,
  requirements: { skills: [], quests: [], other: [] },
  itemId: 1,
  itemName: name,
  price: { itemId: 1, high: 1000 },
  variants: [],
  wikiUrl: '',
  ...over,
});
const needs = (skill: string, level: number, quests: string[] = [], other: string[] = []) => ({
  skills: [{ skill, level }],
  quests,
  other,
});

const whip = item('Abyssal whip', {
  slash: 82,
  strength: 82,
  requirements: needs('attack', 70),
  price: { itemId: 1, high: 1_500_000 },
});
const scimitar = item('Dragon scimitar', {
  stab: 8,
  slash: 67,
  crush: -2,
  strength: 66,
  requirements: needs('attack', 60, ['Monkey Madness I']),
  price: { itemId: 1, high: 60_000 },
});
const glory = item('Amulet of glory', {
  slot: 'neck',
  stab: 10,
  slash: 10,
  crush: 10,
  strength: 6,
  requirements: null,
});
const strengthAmulet = item('Amulet of strength', { slot: 'neck', strength: 10 });
const fireCape = item('Fire cape', {
  slot: 'cape',
  strength: 4,
  itemId: null,
  itemName: null,
  price: null,
});
const all = [fireCape, glory, strengthAmulet, scimitar, whip];

const wearer = (levels: Record<string, number>, quests: string[] = []): Wearer => ({
  level: (s) => levels[s] ?? null,
  questsDone: Object.fromEntries(quests.map((q) => [q, true as const])),
});

describe('wearStatus', () => {
  it('locks only on a level that is known to be too low', () => {
    expect(wearStatus(whip, wearer({ attack: 69 }))).toEqual({
      status: 'locked',
      missing: [{ skill: 'attack', level: 70 }],
    });
    expect(wearStatus(whip, wearer({ attack: 70 }))).toEqual({ status: 'ready' });
    // Never fetched is not level 1.
    expect(wearStatus(whip, wearer({}))).toEqual({
      status: 'check',
      check: [],
      levelsUnknown: true,
    });
    expect(wearerOf(emptyProfile('p')).level('attack')).toBeNull();
  });

  it('asks to check an unticked quest or a condition the app cannot see', () => {
    expect(wearStatus(scimitar, wearer({ attack: 99 }))).toMatchObject({
      status: 'check',
      check: ['Monkey Madness I'],
    });
    expect(wearStatus(scimitar, wearer({ attack: 99 }, ['Monkey Madness I'])).status).toBe('ready');
    const hat = item('Fighter hat', { requirements: needs('defence', 45, [], ['Honour points']) });
    expect(wearStatus(hat, wearer({ defence: 99 }))).toMatchObject({ check: ['Honour points'] });
  });

  it('counts a finished quest for its partial completion', () => {
    const gloves = item('Gloves', { requirements: needs('defence', 1, ['Regicide (partial)']) });
    expect(wearStatus(gloves, wearer({ defence: 1 }, ['Regicide'])).status).toBe('ready');
    expect(wearStatus(gloves, wearer({ defence: 1 })).status).toBe('check');
  });

  it('says unknown when the Wiki tables do not list the item', () => {
    expect(wearStatus(glory, wearer({ attack: 99 }))).toEqual({ status: 'unknown' });
  });
});

describe('filters', () => {
  const filter = (over: Partial<Parameters<typeof filterGear>[1]>) =>
    filterGear(all, {
      slot: null,
      style: null,
      maxPrice: null,
      tradeableOnly: false,
      ...over,
    }).map((i) => i.name);

  it('filters by slot, price and tradeability', () => {
    expect(filter({ slot: 'neck' })).toEqual(['Amulet of glory', 'Amulet of strength']);
    // The cape is not sold, so it costs nothing to a budget.
    expect(filter({ maxPrice: 100_000 })).not.toContain('Abyssal whip');
    expect(filter({ maxPrice: 100_000 })).toContain('Fire cape');
    expect(filter({ tradeableOnly: true })).not.toContain('Fire cape');
    const unpriced = item('Rare', { price: null });
    const f = { slot: null, style: null, maxPrice: 1, tradeableOnly: false };
    expect(filterGear([unpriced], f)).toEqual([]);
  });

  it('puts a weapon under the style it is most accurate in', () => {
    expect(fitsStyle(scimitar, 'slash')).toBe(true);
    expect(fitsStyle(scimitar, 'stab')).toBe(false);
    expect(fitsStyle(strengthAmulet, 'stab')).toBe(true);
    expect(attackBonus(scimitar, 'strength', null)).toBe(67);
    expect(attackBonus(scimitar, 'strength', 'stab')).toBe(8);
  });
});

describe('ranking', () => {
  const byDamage = compareGear('strength', 'damage', null);

  it('ranks by the chosen bonus, with the other as tie-break', () => {
    const neck = (rank: 'damage' | 'attack') =>
      [glory, strengthAmulet].sort(compareGear('strength', rank, null))[0]!.name;
    expect(neck('damage')).toBe('Amulet of strength');
    expect(neck('attack')).toBe('Amulet of glory');
  });

  it('gives the best confirmed item per slot and a better one to check', () => {
    expect(
      bestPerSlot(all, wearer({ attack: 60 }), byDamage).map((b) => [
        b.slot,
        b.ready?.name ?? null,
        b.maybe?.name ?? null,
      ]),
    ).toEqual([
      ['weapon', null, 'Dragon scimitar'],
      ['neck', 'Amulet of strength', null],
      ['cape', 'Fire cape', null],
    ]);
    expect(bestPerSlot(all, wearer({ attack: 70 }), byDamage)[0]).toMatchObject({
      ready: { name: 'Abyssal whip' },
      maybe: null,
    });
  });

  it('sorts the table by slot, then best first', () => {
    expect(sortGear(all, byDamage).map((i) => i.name)).toEqual([
      'Abyssal whip',
      'Dragon scimitar',
      'Amulet of strength',
      'Amulet of glory',
      'Fire cape',
    ]);
  });
});
