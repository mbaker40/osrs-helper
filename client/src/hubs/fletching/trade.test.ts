import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../../lib/xp';
import { bestBy, buyCost, materialList, planGoal, profitOf, saleValue } from './trade';

const item = (name: string, quantity: number, high: number | null, low: number | null = high) => ({
  item: name,
  quantity,
  price: high == null && low == null ? null : { high, low },
});

describe('materialList', () => {
  it('counts only what is needed more than once', () => {
    expect(materialList([item('Teak logs', 1, 1), item('Jerboa tail', 5, 1)])).toBe(
      'Teak logs, 5 × Jerboa tail',
    );
  });
});

describe('buyCost and saleValue', () => {
  it('adds up materials at the buy price, and is null when one has no price', () => {
    expect(buyCost([item('Adamant dart tip', 10, 185), item('Feather', 10, 3)])).toBe(1880);
    expect(buyCost([item('Wasp sting', 10, null), item('Feather', 10, 3)])).toBeNull();
  });

  it('takes the tax per item, rounded down, and none from exempt items', () => {
    // 2% of 180 is 3.6, so 3 coins from each.
    expect(saleValue(item('Adamant dart', 10, 190, 180))).toBe(1770);
    expect(saleValue(item('Steel arrow', 15, 100, 100))).toBe(1500);
    expect(saleValue(item('Broad arrows', 15, null))).toBeNull();
  });

  it('gives no profit without both sides', () => {
    expect(profitOf(100, 130)).toBe(-30);
    expect(profitOf(null, 130)).toBeNull();
    expect(profitOf(100, null)).toBeNull();
  });
});

describe('planGoal', () => {
  it('rounds actions up and multiplies cost and profit', () => {
    const plan = planGoal(xpForLevel(70), 71, { xp: 75, cost: 90, profit: 100 });
    expect(plan.xpNeeded).toBe(xpForLevel(71) - xpForLevel(70));
    expect(plan.actions).toBe(Math.ceil(plan.xpNeeded / 75));
    expect(plan.cost).toBe(plan.actions * 90);
    expect(plan.profit).toBe(plan.actions * 100);
  });

  it('is done at the goal and keeps a missing price missing', () => {
    expect(planGoal(xpForLevel(80), 80, { xp: 10, cost: 5, profit: 1 }).actions).toBe(0);
    expect(planGoal(0, 2, { xp: 5, cost: null, profit: null })).toMatchObject({
      cost: null,
      profit: null,
    });
  });
});

describe('bestBy', () => {
  it('skips rows without a figure and allows losses', () => {
    const rows = [{ n: null }, { n: -20 }, { n: -5 }, { n: undefined }];
    expect(bestBy(rows, (r) => r.n)).toBe(rows[2]);
    expect(bestBy([{ n: null }], (r) => r.n)).toBeNull();
  });
});
