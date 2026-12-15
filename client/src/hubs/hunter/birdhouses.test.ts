import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../../lib/xp';
import { bestBirdhouse, birdhouseStatus, defaultGoal, planRuns } from './birdhouses';

const TIERS = [
  { id: 'regular', hunterLevel: 5, craftingLevel: 5, hunterXpPerRun: 448 },
  { id: 'oak', hunterLevel: 14, craftingLevel: 15, hunterXpPerRun: 672 },
  { id: 'redwood', hunterLevel: 89, craftingLevel: 90, hunterXpPerRun: 4800 },
];

describe('birdhouseStatus', () => {
  it('needs both levels', () => {
    expect(birdhouseStatus(TIERS[1]!, 14, 15)).toEqual({
      usable: true,
      needsHunter: null,
      needsCrafting: null,
    });
    expect(birdhouseStatus(TIERS[1]!, 14, 14)).toEqual({
      usable: false,
      needsHunter: null,
      needsCrafting: 15,
    });
    expect(birdhouseStatus(TIERS[1]!, 13, 14)).toMatchObject({
      needsHunter: 14,
      needsCrafting: 15,
    });
  });

  it('has no status when either level is unknown', () => {
    expect(birdhouseStatus(TIERS[0]!, null, 99)).toBeNull();
    expect(birdhouseStatus(TIERS[0]!, 99, null)).toBeNull();
  });
});

describe('bestBirdhouse', () => {
  it('is the highest tier both levels allow', () => {
    expect(bestBirdhouse(TIERS, 99, 99)?.id).toBe('redwood');
    expect(bestBirdhouse(TIERS, 99, 15)?.id).toBe('oak');
    expect(bestBirdhouse(TIERS, 4, 99)).toBeNull();
    expect(bestBirdhouse(TIERS, null, 99)).toBeNull();
  });
});

describe('planRuns', () => {
  it('rounds up to whole runs and prices them', () => {
    // Level 89 to 99 is 8,192,136 XP: 1,706.7 redwood runs.
    const plan = planRuns(xpForLevel(89), 99, { hunterXpPerRun: 4800, logCostPerRun: 1000 });
    expect(plan.runs).toBe(1707);
    expect(plan.cost).toBe(1_707_000);
  });

  it('needs nothing once the goal is reached, and has no cost without a price', () => {
    expect(planRuns(xpForLevel(50), 50, { hunterXpPerRun: 672, logCostPerRun: 10 })).toEqual({
      xpNeeded: 0,
      runs: 0,
      cost: 0,
    });
    expect(planRuns(0, 2, { hunterXpPerRun: 448, logCostPerRun: null })).toEqual({
      xpNeeded: 83,
      runs: 1,
      cost: null,
    });
  });

  it('starts from the next level and stops at 99', () => {
    expect(defaultGoal(58)).toBe(59);
    expect(defaultGoal(99)).toBe(99);
  });
});
