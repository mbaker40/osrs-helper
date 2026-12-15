import { describe, expect, it } from 'vitest';
import { cookingGain, filterFish, isUnlocked, type FishLike } from './fish';

const fish = (name: string, level: number, over: Partial<FishLike> = {}): FishLike => ({
  name,
  level,
  process: 'cooked',
  caughtWith: ['Net'],
  rawPrice: { low: 100 },
  cookedPrice: { low: 80 },
  ...over,
});

describe('cookingGain', () => {
  it('is cooked minus raw, and can be a loss', () => {
    expect(cookingGain(fish('Shark', 76))).toBe(-20);
  });
  it('is null when a price is missing or the fish is not cooked', () => {
    expect(cookingGain(fish('Shark', 76, { rawPrice: null }))).toBeNull();
    expect(cookingGain(fish('Shark', 76, { cookedPrice: { low: null } }))).toBeNull();
    expect(cookingGain(fish('Leaping trout', 48, { process: 'cut' }))).toBeNull();
  });
});

describe('filterFish', () => {
  const all = [fish('Shark', 76, { caughtWith: ['Harpoon'] }), fish('Tuna', 35), fish('Cod', 23)];
  const names = (search: string, unlockedOnly: boolean, level: number | null) =>
    filterFish(all, { search, unlockedOnly }, level).map((f) => f.name);

  it('sorts by level and filters by search and level', () => {
    expect(names('', false, null)).toEqual(['Cod', 'Tuna', 'Shark']);
    expect(names('', true, 35)).toEqual(['Cod', 'Tuna']);
    expect(names('harpoon', false, 1)).toEqual(['Shark']);
  });
  it('never calls a fish locked when the level is unknown', () => {
    expect(isUnlocked(76, null)).toBeNull();
    expect(isUnlocked(76, 75)).toBe(false);
  });
});
