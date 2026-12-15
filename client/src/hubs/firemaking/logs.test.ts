import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../../lib/xp';
import { bestLog, logGpPerXp, planLogs } from './logs';

const MAGIC = {
  level: 75,
  xp: 303.8,
  price: { high: 1000 },
  campfireXpPerHourLow: 202027,
  campfireXpPerHourHigh: 296205,
};
const IRONWOOD = { level: 80, xp: 220.5, price: null };
const JATOBA = { level: 40, xp: 120, price: null };

describe('logGpPerXp', () => {
  it('divides the price by the XP, and is null without a price', () => {
    expect(logGpPerXp(MAGIC)).toBeCloseTo(3.29, 2);
    expect(logGpPerXp(JATOBA)).toBeNull();
  });
});

describe('bestLog', () => {
  it('takes the most XP the level allows, not the highest level', () => {
    expect(bestLog([JATOBA, MAGIC, IRONWOOD], 85)).toBe(MAGIC);
    expect(bestLog([JATOBA, MAGIC, IRONWOOD], 74)).toBe(JATOBA);
    expect(bestLog([MAGIC], 10)).toBeNull();
    expect(bestLog([MAGIC], null)).toBeNull();
  });
});

describe('planLogs', () => {
  it('rounds up to whole logs and prices all of them', () => {
    // Level 2 is 83 XP.
    const plan = planLogs(0, 2, { level: 1, xp: 40, price: { high: 50 } });
    expect(plan).toMatchObject({ xpNeeded: 83, logs: 3, cost: 150, campfireHoursLow: null });
  });

  it('gives campfire hours at both rates', () => {
    const plan = planLogs(xpForLevel(98), 99, MAGIC);
    expect(plan.campfireHoursHigh! / plan.campfireHoursLow!).toBeCloseTo(975 / 665, 4);
    expect(plan.logs / plan.campfireHoursHigh!).toBeCloseTo(665, 1);
  });

  it('needs nothing past the goal, and has no cost without a price', () => {
    expect(planLogs(xpForLevel(50), 40, MAGIC)).toMatchObject({ xpNeeded: 0, logs: 0, cost: 0 });
    expect(planLogs(0, 50, JATOBA).cost).toBeNull();
  });
});
