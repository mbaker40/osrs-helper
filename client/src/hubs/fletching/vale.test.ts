import { describe, expect, it } from 'vitest';
import {
  bestTier,
  offeringsForReward,
  offeringsFrom,
  usableDecorations,
  valeTotemsTickId,
} from './vale';

const TIERS = [{ level: 20 }, { level: 35 }, { level: 50 }];

describe('valeTotemsTickId', () => {
  it('never changes: saved progress depends on it', () => {
    expect(['bow-string-spool', 'fletching-knife', 'greenman-mask'].map(valeTotemsTickId)).toEqual([
      'vale-totems-bow-string-spool',
      'vale-totems-fletching-knife',
      'vale-totems-greenman-mask',
    ]);
  });
});

describe('bestTier', () => {
  it('takes the highest wood the level allows', () => {
    expect(bestTier(TIERS, 49)).toBe(TIERS[1]);
    expect(bestTier(TIERS, 19)).toBeNull();
    expect(bestTier(TIERS, null)).toBeNull();
  });
});

describe('usableDecorations', () => {
  it('filters by level, and shows all when the level is unknown', () => {
    const decorations = [{ level: 35 }, { level: 40 }];
    expect(usableDecorations(decorations, 35)).toEqual([{ level: 35 }]);
    expect(usableDecorations(decorations, null)).toHaveLength(2);
  });
});

describe('offerings', () => {
  it('counts only full rummages', () => {
    expect(offeringsFrom(7, 65, 100)).toEqual({ offerings: 455, rolls: 4 });
  });

  it('compares the average with buying it', () => {
    expect(offeringsForReward({ chance: 0.005, cost: 250 }, 100)).toEqual({
      average: 20000,
      toBuy: 25000,
    });
    expect(offeringsForReward({ chance: 0.2 }, 100).toBuy).toBeNull();
  });
});
