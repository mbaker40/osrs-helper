import { describe, expect, it } from 'vitest';
import { AUTO_WEED_TICK, highestFor, rewardSummary, rewardTickId, tasksByPack } from './rewards';

describe('rewardTickId', () => {
  it('never changes: saved progress depends on it', () => {
    expect(rewardTickId('farmers-strawhat')).toBe('rewards-farmers-strawhat');
    expect(AUTO_WEED_TICK).toBe('rewards-auto-weed');
  });
});

describe('rewardSummary', () => {
  const rewards = [
    { id: 'seed-box', cost: 250, permanent: true },
    { id: 'auto-weed', cost: 50, permanent: true },
    { id: 'grape-seed', cost: 2, permanent: false },
  ];
  it('counts unticked permanent rewards and never the repeat buys', () => {
    expect(rewardSummary(rewards, {})).toEqual({ owned: 0, total: 2, pointsNeeded: 300 });
    expect(rewardSummary(rewards, { 'rewards-seed-box': true })).toEqual({
      owned: 1,
      total: 2,
      pointsNeeded: 50,
    });
  });
});

describe('tiers', () => {
  it('finds the highest tier a level reaches', () => {
    const tiers = [{ level: 45 }, { level: 65 }, { level: 85 }];
    expect(highestFor(tiers, 84)).toEqual({ level: 65 });
    expect(highestFor(tiers, 44)).toBeNull();
    expect(highestFor(tiers, null)).toBeNull();
  });

  it('counts tasks for each seed pack tier', () => {
    expect(tasksByPack([{ packTier: 1 }, { packTier: 3 }, { packTier: 3 }], [1, 2, 3])).toEqual([
      1, 0, 2,
    ]);
  });
});
