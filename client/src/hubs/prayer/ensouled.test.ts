import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../../lib/xp';
import { canReanimate, cheapestHead, headGpPerXp, planHeads } from './ensouled';

const BEAR = { magicLevel: 16, prayerXp: 480, costPerHead: 960 };
const GOBLIN = { magicLevel: 16, prayerXp: 130, costPerHead: 650 };
const GIANT = { magicLevel: 41, prayerXp: 650, costPerHead: 650 };
const UNPRICED = { magicLevel: 16, prayerXp: 494, costPerHead: null };

describe('headGpPerXp', () => {
  it('is null without every price', () => {
    expect(headGpPerXp(BEAR)).toBe(2);
    expect(headGpPerXp(UNPRICED)).toBeNull();
  });
});

describe('cheapestHead', () => {
  it('takes the cheapest XP the Magic level allows', () => {
    const all = [GOBLIN, BEAR, UNPRICED, GIANT];
    expect(cheapestHead(all, 40)).toBe(BEAR);
    expect(cheapestHead(all, 41)).toBe(GIANT);
    expect(cheapestHead(all, 15)).toBeNull();
  });

  it('does not treat an unknown level as level 1', () => {
    expect(cheapestHead([BEAR], null)).toBeNull();
    expect(canReanimate({ ...BEAR, magicLevel: 1 }, null)).toBe(false);
  });
});

describe('planHeads', () => {
  it('rounds up to whole heads', () => {
    // Level 10 is 1,154 XP.
    expect(planHeads(0, 10, BEAR, 220)).toEqual({
      xpNeeded: 1154,
      heads: 3,
      cost: 2880,
      hours: 3 / 220,
    });
  });

  it('needs nothing past the goal, and has no cost or time without the figures', () => {
    expect(planHeads(xpForLevel(50), 40, BEAR, 220)).toMatchObject({ heads: 0, cost: 0 });
    expect(planHeads(0, 40, UNPRICED, null)).toMatchObject({ cost: null, hours: null });
  });
});
