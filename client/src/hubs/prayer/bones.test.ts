import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../../lib/xp';
import { byMethod, gpPerXp, methodFor, planBones } from './bones';

const GILDED = { id: 'gilded-altar', bonesPerHour: 2550, unnoteFee: 5 };
const BURY = { id: 'bury', bonesPerHour: null, unnoteFee: null };
const DEMONIC = { id: 'demonic-offering', bonesPerHour: 1800, unnoteFee: null };
const METHODS = [BURY, GILDED, DEMONIC];

const DRAGON = {
  id: 'dragon-bones',
  methods: [
    { method: 'bury', xp: 72, costPerBone: 4000 },
    { method: 'gilded-altar', xp: 252, costPerBone: 4000 },
  ],
};
const ASHES = {
  id: 'infernal-ashes',
  methods: [
    { method: 'bury', xp: 110, costPerBone: null },
    { method: 'demonic-offering', xp: 330, costPerBone: null },
  ],
};

describe('gpPerXp', () => {
  it('divides the cost of one bone by its XP, and is null without a price', () => {
    expect(gpPerXp(byMethod(DRAGON, 'gilded-altar'))).toBeCloseTo(15.87, 2);
    expect(gpPerXp(byMethod(ASHES, 'bury'))).toBeNull();
    expect(gpPerXp(byMethod(ASHES, 'gilded-altar'))).toBeNull();
  });
});

describe('methodFor', () => {
  it('keeps the picked method when the bone can be used there', () => {
    expect(methodFor(DRAGON, METHODS, 'gilded-altar')).toBe(GILDED);
    expect(methodFor(DRAGON, METHODS, 'bury')).toBe(BURY);
  });

  it('moves ashes off an altar that does not take them', () => {
    expect(methodFor(ASHES, METHODS, 'gilded-altar')).toBe(DEMONIC);
    expect(methodFor({ id: 'x', methods: [] }, METHODS, 'bury')).toBeNull();
  });
});

describe('planBones', () => {
  it('rounds up to whole bones and prices all of them', () => {
    // Level 2 is 83 XP.
    expect(planBones(0, 2, { method: 'bury', xp: 4.5, costPerBone: 100 }, BURY)).toEqual({
      xpNeeded: 83,
      bones: 19,
      cost: 1900,
      unnoteCost: null,
      hours: null,
    });
  });

  it('gives hours and the unnoting fee where the Wiki does', () => {
    const plan = planBones(xpForLevel(98), 99, DRAGON.methods[1]!, GILDED);
    expect(plan.hours).toBeCloseTo(plan.bones / 2550, 6);
    expect(plan.unnoteCost).toBe(plan.bones * 5);
  });

  it('needs nothing past the goal, and has no cost without a price', () => {
    expect(planBones(xpForLevel(50), 40, DRAGON.methods[0]!, BURY)).toMatchObject({
      bones: 0,
      cost: 0,
    });
    expect(planBones(0, 50, ASHES.methods[1]!, DEMONIC).cost).toBeNull();
  });
});
