import { describe, expect, it } from 'vitest';
import { ALL, NO_GEM, filterJewellery, jewelleryMoney } from './jewellery';

const RING = {
  name: 'Emerald ring',
  metal: 'Gold',
  gem: 'Emerald',
  type: 'ring',
  level: 27,
  materialCost: 600,
  price: { low: 700 },
  enchant: {
    item: 'Ring of dueling(8)',
    magicLevel: 27,
    runeCost: 120,
    price: { low: 900 },
  },
};
const TIARA = { name: 'Tiara', metal: 'Silver', gem: null, type: 'tiara', level: 23 };

describe('jewellery money', () => {
  it('works out plain and enchanted profit after tax', () => {
    // 700 less 14 tax; a ring of dueling(8) is tax free.
    expect(jewelleryMoney(RING)).toEqual({
      value: 686,
      profit: 86,
      enchantedValue: 900,
      enchantedProfit: 180,
    });
  });
  it('is unknown when any price is missing', () => {
    expect(jewelleryMoney({ ...RING, materialCost: null })).toMatchObject({
      value: 686,
      profit: null,
      enchantedProfit: null,
    });
    const noRunes = { ...RING, enchant: { ...RING.enchant, runeCost: null } };
    expect(jewelleryMoney(noRunes)).toMatchObject({ profit: 86, enchantedProfit: null });
    expect(jewelleryMoney(TIARA).enchantedProfit).toBeNull();
  });
});

describe('jewellery filter', () => {
  const all = { metal: ALL, gem: ALL, type: ALL, level: null };
  it('filters by metal, gem, type and level', () => {
    const items = [RING, TIARA];
    expect(filterJewellery(items, all)).toEqual(items);
    expect(filterJewellery(items, { ...all, metal: 'Gold' })).toEqual([RING]);
    expect(filterJewellery(items, { ...all, gem: NO_GEM })).toEqual([TIARA]);
    expect(filterJewellery(items, { ...all, gem: 'Emerald', type: 'tiara' })).toEqual([]);
    expect(filterJewellery(items, { ...all, level: 25 })).toEqual([TIARA]);
  });
});
