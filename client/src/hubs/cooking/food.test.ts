import { describe, expect, it } from 'vitest';
import { cheapestFoods, filterFoods, healsTotal, type FoodLike } from './food';

const food = (name: string, over: Partial<FoodLike> = {}): FoodLike => ({
  name,
  group: 'POPULAR',
  healsLow: 12,
  healsHigh: 12,
  cookingLevel: 40,
  gpPerHitpointHigh: 10,
  ...over,
});
const lobster = food('Lobster');
const angler = food('Anglerfish', {
  healsLow: 3,
  healsHigh: 22,
  cookingLevel: 84,
  gpPerHitpointHigh: 400,
});
const wine = food('Ixcoztic white', { healsLow: 16, healsHigh: 16, cookingLevel: null });
const onions = food('Onions(10)', { healsLow: null, healsHigh: null, gpPerHitpointHigh: null });
const blighted = food('Blighted manta ray', { group: 'BLIGHTED', gpPerHitpointHigh: 1 });
const all = [angler, lobster, wine, onions, blighted];
const names = (rows: readonly FoodLike[]) => rows.map((f) => f.name);

describe('filterFoods', () => {
  it('judges a range by its lowest and drops amounts nobody can read', () => {
    const f = { level: null, cookableOnly: false, minHeal: 10 };
    expect(names(filterFoods(all, f))).toEqual(['Lobster', 'Ixcoztic white', 'Blighted manta ray']);
    expect(filterFoods(all, { ...f, minHeal: 0 })).toHaveLength(all.length);
  });

  it('needs a Cooking level for "can cook", and ignores the filter when mine is unknown', () => {
    const f = { cookableOnly: true, minHeal: 0 };
    expect(names(filterFoods([angler, lobster, wine], { ...f, level: 40 }))).toEqual(['Lobster']);
    expect(filterFoods(all, { ...f, level: null })).toHaveLength(all.length);
  });
});

describe('cheapestFoods', () => {
  it('sorts by the worst case, without blighted or unpriced food', () => {
    const cheap = food('Tuna', { gpPerHitpointHigh: 3 });
    expect(names(cheapestFoods([...all, cheap], 3))).toEqual(['Tuna', 'Lobster', 'Ixcoztic white']);
  });
});

describe('healsTotal', () => {
  it('shows one figure, a range, or nothing', () => {
    expect([lobster, angler, onions].map(healsTotal)).toEqual(['12', '3–22', null]);
  });
});
