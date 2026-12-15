import { describe, expect, it } from 'vitest';
import { bestLoadout, capacityAt, loadoutSum, nextPouchUnlock, type PouchLike } from './pouches';

const fixed = (id: string, level: number, capacity: number): PouchLike => ({
  id: `pouch-${id}`,
  name: `${id} pouch`,
  level,
  replacesPrevious: false,
  capacityByLevel: [{ level, capacity }],
});
const COLOSSAL: PouchLike = {
  id: 'pouch-colossal',
  name: 'colossal pouch',
  level: 25,
  replacesPrevious: true,
  capacityByLevel: [
    { level: 25, capacity: 8 },
    { level: 50, capacity: 16 },
    { level: 75, capacity: 27 },
    { level: 85, capacity: 40 },
  ],
};
const POUCHES = [
  fixed('small', 1, 3),
  fixed('medium', 25, 6),
  fixed('large', 50, 9),
  fixed('giant', 75, 12),
  COLOSSAL,
];
const ids = (l: ReturnType<typeof bestLoadout>) => l.carried.map((c) => c.pouch.id);

describe('capacityAt', () => {
  it('is null below the level and steps up with it', () => {
    expect(capacityAt(POUCHES[1]!, 24)).toBeNull();
    expect(capacityAt(POUCHES[1]!, 25)).toBe(6);
    expect([24, 25, 49, 50, 84, 85, 99].map((l) => capacityAt(COLOSSAL, l))).toEqual([
      null,
      8,
      8,
      16,
      27,
      40,
      40,
    ]);
  });
});

describe('bestLoadout', () => {
  it('counts every pouch the level can use when none is ticked', () => {
    const l = bestLoadout(POUCHES, 60, {});
    expect(l.basis).toBe('level');
    // Small, medium and large together (28 − 3 + 18) tie with the colossal alone (28 − 1 + 16).
    expect(ids(l)).toEqual(['pouch-small', 'pouch-medium', 'pouch-large']);
    expect(l).toMatchObject({ capacity: 18, essence: 43 });
    expect(loadoutSum(l)).toBe('28 − 3 + 18 = 43');
  });

  it('carries the colossal pouch alone once it holds more', () => {
    const l = bestLoadout(POUCHES, 85, {});
    expect(ids(l)).toEqual(['pouch-colossal']);
    expect(l.essence).toBe(67);
    // The four ordinary pouches give 28 − 4 + 30 = 54.
    expect(bestLoadout(POUCHES.slice(0, 4), 85, {}).essence).toBe(54);
  });

  it('counts only ticked pouches once any is ticked', () => {
    const l = bestLoadout(POUCHES, 85, { 'pouch-small': true, 'pouch-giant': true });
    expect(l.basis).toBe('owned');
    expect(ids(l)).toEqual(['pouch-small', 'pouch-giant']);
    expect(l.essence).toBe(28 - 2 + 15);
  });

  it('leaves out a ticked pouch the level cannot use yet', () => {
    const l = bestLoadout(POUCHES, 30, { 'pouch-small': true, 'pouch-giant': true });
    expect(ids(l)).toEqual(['pouch-small']);
    expect(l.essence).toBe(30);
  });

  it('is a bare inventory with no usable pouch', () => {
    expect(bestLoadout(POUCHES, 60, { 'pouch-giant': true })).toMatchObject({
      basis: 'owned',
      carried: [],
      essence: 28,
    });
    expect(bestLoadout([], 60, {}).essence).toBe(28);
  });
});

describe('nextPouchUnlock', () => {
  it('lists every change at the next level', () => {
    expect(nextPouchUnlock(POUCHES, 60)).toEqual({
      level: 75,
      changes: [
        { name: 'giant pouch', capacity: 12, from: null },
        { name: 'colossal pouch', capacity: 27, from: 16 },
      ],
    });
    expect(nextPouchUnlock(POUCHES, 75)?.level).toBe(85);
  });

  it('is null when nothing is left', () => {
    expect(nextPouchUnlock(POUCHES, 85)).toBeNull();
  });
});
