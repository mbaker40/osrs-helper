import { describe, expect, it } from 'vitest';
import { rewardSummary, rewardTickId, taskEffect, taskMasters, type RewardLike } from './rewards';

const REWARDS: RewardLike[] = [
  { id: 'watch-the-birdie', section: 'unlock', points: 80 },
  { id: 'malevolent-masquerade', section: 'unlock', points: 400 },
  { id: 'birds-of-a-feather', section: 'extend', points: 100 },
  { id: 'herb-sack', section: 'buy', points: 750 },
];

describe('Slayer rewards', () => {
  it('keeps the shipped tick ids', () => {
    expect(rewardTickId('watch-the-birdie')).toBe('rewards-watch-the-birdie');
  });

  it('adds up the points for unticked rows of one section', () => {
    expect(rewardSummary(REWARDS, 'unlock', { 'rewards-watch-the-birdie': true })).toEqual({
      owned: 1,
      total: 2,
      pointsNeeded: 400,
    });
    expect(rewardSummary(REWARDS, 'cosmetics', {})).toEqual({
      owned: 0,
      total: 0,
      pointsNeeded: 0,
    });
  });

  it('says which tasks and masters a reward changes', () => {
    const tasks = [
      { taskName: 'Jellies', effect: 'unlock' as const, masters: ['krystilia'] },
      { taskName: 'Dust devils', effect: 'unlock' as const, masters: ['krystilia', 'konar'] },
    ];
    expect(taskEffect(tasks)).toBe('Turns on: Jellies, Dust devils');
    expect(taskMasters(tasks)).toEqual(['krystilia', 'konar']);
    expect(taskEffect([])).toBeNull();
  });
});
