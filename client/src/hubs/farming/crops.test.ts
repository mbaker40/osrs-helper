import { describe, expect, it } from 'vitest';
import {
  costPerXp,
  formatGrowth,
  growthHours,
  patchCost,
  patchXp,
  paymentCost,
  planted,
  plantedPrice,
  totalXp,
} from './crops';
import { APPLE, crop, GUAM } from './fixtures';

describe('crop XP', () => {
  it('matches the totals in the Wiki’s tables', () => {
    expect(totalXp(crop())).toBeCloseTo(481.3);
    expect(totalXp(APPLE)).toBeCloseTo(1272.5);
    expect(totalXp(GUAM)).toBe(111);
  });

  it('uses the player’s own herb count', () => {
    expect(patchXp(GUAM, 10)).toEqual({ plant: 11, check: 0, harvest: 125 });
  });

  it('has no total for a crop whose harvest is not stated, unless checking gives most of it', () => {
    const potato = crop({ checkXp: null, harvestXp: 9, harvestCount: null, plantXp: 8 });
    expect(totalXp(potato)).toBeNull();
    expect(costPerXp(potato, false)).toBeNull();
    const redberry = crop({ checkXp: 64, harvestXp: 4.5, harvestCount: null, plantXp: 11.5 });
    expect(totalXp(redberry)).toBe(75.5);
    expect(patchXp(redberry).harvest).toBeNull();
  });
});

describe('crop cost', () => {
  it('prices the sapling, or its seed when no sapling has a price', () => {
    expect(planted(crop())).toBe('Oak sapling');
    expect(plantedPrice(crop())).toBe(300);
    expect(plantedPrice(crop({ saplingPrice: null }))).toBe(50);
  });

  it('adds the payment when asked, and is unknown without every price', () => {
    expect(patchCost(crop(), false)).toBe(300);
    expect(patchCost(crop(), true)).toBe(400);
    const unpriced = crop({ payment: [{ item: 'Ground tooth', quantity: 1, price: null }] });
    expect(paymentCost(unpriced)).toBeNull();
    expect(patchCost(unpriced, true)).toBeNull();
    expect(patchCost(crop({ seedsPerPatch: null }), false)).toBeNull();
    expect(costPerXp(crop(), false)).toBeCloseTo(300 / 481.3);
  });
});

describe('growth time', () => {
  it('multiplies stages by minutes and reads well', () => {
    expect(growthHours(APPLE)).toBe(16);
    expect(formatGrowth(16)).toBe('16 h');
    expect(formatGrowth(growthHours(crop()))).toBe('2 h 40 min');
    expect(formatGrowth(8 * (640 / 60))).toBe('3 d 13 h 20 min');
  });
});
