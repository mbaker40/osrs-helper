import { describe, expect, it } from 'vitest';
import {
  bestTier,
  contractGpPerXp,
  homesTickId,
  planContracts,
  rewardSummary,
  type ContractTierLike,
} from './homes';

const tier = (over: Partial<ContractTierLike> = {}): ContractTierLike => ({
  level: 20,
  points: 3,
  avgXp: 1894.1,
  avgXpWithOutfit: 1941.5,
  costPerContract: 4800,
  ...over,
});

describe('Mahogany Homes contracts', () => {
  it('picks the highest tier the level allows, and none when the level is unknown', () => {
    const tiers = [1, 20, 50, 70].map((level) => ({ level }));
    expect(bestTier(tiers, 69)?.level).toBe(50);
    expect(bestTier(tiers, 70)?.level).toBe(70);
    expect(bestTier(tiers, null)).toBeNull();
  });

  it('counts whole contracts to a goal, with their points and cost', () => {
    // Level 20 is 4,470 XP and level 30 is 13,363: 8,893 XP, or 4.7 contracts.
    expect(planContracts(4470, 30, tier(), false)).toEqual({
      xpNeeded: 8893,
      contracts: 5,
      points: 15,
      cost: 24_000,
    });
  });

  it('uses the outfit average when it is worn', () => {
    const t = tier({ avgXp: 1000, avgXpWithOutfit: 2000 });
    expect(planContracts(4470, 30, t, false).contracts).toBe(9);
    expect(planContracts(4470, 30, t, true).contracts).toBe(5);
    expect(contractGpPerXp(t, true)).toBe(2.4);
  });

  it('needs nothing for a goal already reached, and no cost without prices', () => {
    expect(planContracts(20_000, 30, tier(), false)).toMatchObject({ xpNeeded: 0, contracts: 0 });
    const unpriced = tier({ costPerContract: null });
    expect(planContracts(0, 30, unpriced, false).cost).toBeNull();
    expect(contractGpPerXp(unpriced, false)).toBeNull();
  });
});

describe('Mahogany Homes rewards', () => {
  it('builds the permanent tick id', () => {
    expect(homesTickId('plank-sack')).toBe('mahogany-homes-plank-sack');
  });

  it('adds up the points for the unticked rewards', () => {
    const rewards = [
      { id: 'plank-sack', cost: 350 },
      { id: 'amys-saw', cost: 500 },
    ];
    expect(rewardSummary(rewards, { 'mahogany-homes-plank-sack': true, other: true })).toEqual({
      owned: 1,
      total: 2,
      pointsNeeded: 500,
    });
  });
});
