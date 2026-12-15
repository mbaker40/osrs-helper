import { describe, expect, it } from 'vitest';
import type { CookingMethod } from '../../gql/graphql';
import {
  canCook,
  filterBurnFoods,
  stillBurnsEverywhere,
  visibleMethods,
  type BurnFoodLike,
  type BurnPointLike,
} from './burnLevels';

const stops = (method: CookingMethod, level: number): BurnPointLike => ({
  method,
  status: 'STOPS',
  level,
});
const other = (method: CookingMethod, status: 'NEVER' | 'NA' | 'UNKNOWN'): BurnPointLike => ({
  method,
  status,
  level: null,
});
const food = (name: string, cookingLevel: number | null, burn: BurnPointLike[]): BurnFoodLike => ({
  name,
  cookingLevel,
  burn,
});

const lobster = food('Lobster', 40, [
  stops('FIRE', 74),
  stops('RANGE', 74),
  other('HOSIDIUS_10', 'NA'),
  stops('GAUNTLETS', 64),
]);
const shark = food('Shark', 80, [
  other('FIRE', 'NEVER'),
  stops('HOSIDIUS_10', 98),
  stops('GAUNTLETS_HOSIDIUS_10', 84),
]);
const turtle = food('Sea turtle', 82, [other('FIRE', 'NEVER'), other('RANGE', 'NEVER')]);
const bread = food('Bread', 1, [other('FIRE', 'NA'), stops('RANGE', 38)]);
const bat = food('Guanic bat', 1, [other('FIRE', 'UNKNOWN')]);
const all = [lobster, shark, turtle, bread, bat];
const names = (rows: readonly BurnFoodLike[]) => rows.map((f) => f.name);

describe('canCook', () => {
  it('is unknown without a level on either side', () => {
    expect(canCook(lobster, null)).toBeNull();
    expect(canCook(food('Odd', null, []), 99)).toBeNull();
    expect(canCook(lobster, 39)).toBe(false);
    expect(canCook(lobster, 40)).toBe(true);
  });
});

describe('filterBurnFoods', () => {
  it('filters by level only when the level is known', () => {
    const base = { cookableOnly: true, method: null };
    expect(names(filterBurnFoods(all, { ...base, level: 40 }))).toEqual([
      'Lobster',
      'Bread',
      'Guanic bat',
    ]);
    expect(filterBurnFoods(all, { ...base, level: null })).toHaveLength(all.length);
  });

  it('keeps foods with a level or "never" for the method, not N/A or unknown', () => {
    const f = { level: 99, cookableOnly: false, method: 'FIRE' as const };
    expect(names(filterBurnFoods(all, f))).toEqual(['Lobster', 'Shark', 'Sea turtle']);
  });
});

describe('visibleMethods', () => {
  it('drops columns that would be empty, and keeps only a chosen one', () => {
    expect(visibleMethods([lobster], null).map((m) => m.method)).toEqual([
      'FIRE',
      'RANGE',
      'GAUNTLETS',
    ]);
    expect(visibleMethods([], 'RANGE').map((m) => m.method)).toEqual(['RANGE']);
  });
});

describe('stillBurnsEverywhere', () => {
  it('lists foods below every stop-burn level, soonest first, and never unknown ones', () => {
    expect(stillBurnsEverywhere(all, 83)).toEqual([
      { food: shark, next: { level: 84, methods: ['GAUNTLETS_HOSIDIUS_10'] } },
      { food: turtle, next: null },
    ]);
    expect(stillBurnsEverywhere(all, 20).map((r) => r.food.name)).toEqual(['Bread']);
  });

  it('drops a food once one method is safe', () => {
    expect(stillBurnsEverywhere([lobster], 63)).toHaveLength(1);
    expect(stillBurnsEverywhere([lobster], 64)).toEqual([]);
  });
});
