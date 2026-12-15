import { describe, expect, it } from 'vitest';
import { cheapest, hideCosts, hideItemMoney, leatherCost } from './hides';

const fees = [
  { groupId: 'standard', coinsLow: 20, coinsHigh: 20 },
  { groupId: 'eodan', coinsLow: 40, coinsHigh: 200 },
];
const GREEN = {
  id: 'green-dragon-leather',
  price: { high: 1700 },
  hides: [{ hide: 'Green dragonhide', price: { high: 1600 }, fees, spell: true }],
};
const HUEY = { id: 'hueycoatl-hide', price: { high: 9000 }, hides: [] };

describe('ways to get a leather', () => {
  it('adds the fee or the runes to the hide', () => {
    expect(hideCosts(GREEN, GREEN.hides[0]!, 45)).toEqual({
      cost: { buy: 1700, tan: 1620, spell: 1645 },
      tannerId: 'standard',
      byTanner: { standard: { low: 1620, high: 1620 }, eodan: { low: 1640, high: 1800 } },
    });
  });
  it('only buys a hide that is not tanned', () => {
    expect(hideCosts(HUEY, null, 45).cost).toEqual({ buy: 9000, tan: null, spell: null });
    expect(leatherCost(HUEY, 45, ['buy', 'tan'])).toBe(9000);
    expect(leatherCost(HUEY, 45, ['tan'])).toBeNull();
  });
  it('leaves out a way with a missing price', () => {
    const { cost } = hideCosts(GREEN, GREEN.hides[0]!, null);
    expect(cost.spell).toBeNull();
    expect(cheapest(cost, ['buy', 'spell'])).toBe('buy');
    expect(cheapest({ buy: null, tan: null, spell: null }, ['buy', 'tan'])).toBeNull();
  });
  it('takes the cheaper of two hides', () => {
    const snake = {
      id: 'snakeskin',
      price: { high: 900 },
      hides: [
        { hide: 'Snake hide', price: { high: 700 }, fees, spell: true },
        { hide: 'Snake hide (swamp)', price: { high: 500 }, fees, spell: true },
      ],
    };
    expect(leatherCost(snake, 45, ['buy', 'tan', 'spell'])).toBe(520);
  });
});

describe('items', () => {
  const body = {
    name: "Green d'hide body",
    leatherQuantity: 3,
    otherCost: 1,
    price: { low: 5000 },
  };
  it('takes leather, other materials and tax off the sale', () => {
    expect(hideItemMoney(body, 1620)).toEqual({ cost: 4861, value: 4900, profit: 39 });
  });
  it('is unknown without every input price', () => {
    expect(hideItemMoney(body, null)).toEqual({ cost: null, value: 4900, profit: null });
    expect(hideItemMoney({ ...body, otherCost: null }, 1620).profit).toBeNull();
  });
});
