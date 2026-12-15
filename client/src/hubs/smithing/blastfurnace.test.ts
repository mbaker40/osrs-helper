import { describe, expect, it } from 'vitest';
import {
  bestRate,
  feesPerHour,
  profitOf,
  profitRange,
  xpRange,
  type FurnaceRate,
} from './blastfurnace';

const FEES = { cofferPerHour: 72000, foremanFee: 2500, foremanMinutes: 10, foremanFreeLevel: 60 };
const same = (low: number, high: number) => ({ low, high });

const steel: FurnaceRate = {
  id: 'steel',
  level: 30,
  coalBagRequired: false,
  products: [{ barId: 'steel-bar', perHour: same(2900, 3400), perHourCoalBag: same(4650, 5450) }],
  xpPerHour: same(50800, 59500),
  xpPerHourCoalBag: same(81400, 95400),
};
const hybrid: FurnaceRate = {
  id: 'mithril-hybrid',
  level: 50,
  coalBagRequired: true,
  products: [
    { barId: 'mithril-bar', perHour: null, perHourCoalBag: same(2225, 2625) },
    { barId: 'gold-bar', perHour: null, perHourCoalBag: same(2225, 2625) },
  ],
  xpPerHour: null,
  xpPerHourCoalBag: same(191800, 226300),
};
const bars = new Map(
  [
    { id: 'steel-bar', materialCost: 300, value: 500 },
    { id: 'mithril-bar', materialCost: 500, value: 600 },
    { id: 'gold-bar', materialCost: 150, value: 100 },
  ].map((b) => [b.id, b]),
);

describe('profitOf', () => {
  it('is null when either side has no price', () => {
    expect(profitOf({ materialCost: 300, value: 500 })).toBe(200);
    expect(profitOf({ materialCost: null, value: 500 })).toBeNull();
    expect(profitOf({ materialCost: 300, value: null })).toBeNull();
  });
});

describe('feesPerHour', () => {
  it('adds the foreman below level 60 only', () => {
    expect(feesPerHour(FEES, 30, 59)).toBe(87000);
    expect(feesPerHour(FEES, 30, 60)).toBe(72000);
  });
  it('leaves the foreman out of rows that need level 60 anyway', () => {
    expect(feesPerHour(FEES, 70, 50)).toBe(72000);
    expect(feesPerHour(FEES, 70, null)).toBe(72000);
  });
  it("goes by the row's level when the player's is unknown", () => {
    expect(feesPerHour(FEES, 30, null)).toBe(87000);
  });
});

describe('profitRange', () => {
  it('uses the coal bag rate when there is one', () => {
    expect(profitRange(steel, bars, FEES, true, 70)).toEqual(same(858000, 1018000));
    expect(profitRange(steel, bars, FEES, false, 70)).toEqual(same(508000, 608000));
  });
  it('adds up both bars of a hybrid, which needs the coal bag', () => {
    expect(profitRange(hybrid, bars, FEES, true, 70)).toEqual(same(39250, 59250));
    expect(profitRange(hybrid, bars, FEES, false, 70)).toBeNull();
    expect(xpRange(hybrid, false)).toBeNull();
  });
  it('puts the bigger loss first', () => {
    const loss = new Map([['steel-bar', { id: 'steel-bar', materialCost: 500, value: 400 }]]);
    expect(profitRange(steel, loss, FEES, true, 70)).toEqual(same(-617000, -537000));
  });
  it('is null when a price is missing', () => {
    expect(profitRange(steel, new Map(), FEES, true, 70)).toBeNull();
  });
});

describe('bestRate', () => {
  const xp = (r: FurnaceRate) => xpRange(r, true);
  it('only ranks rows the level allows', () => {
    expect(bestRate([steel, hybrid], 49, xp)?.rate.id).toBe('steel');
    expect(bestRate([steel, hybrid], 50, xp)?.rate.id).toBe('mithril-hybrid');
    expect(bestRate([steel, hybrid], 10, xp)).toBeNull();
  });
  it('says nothing when the level is unknown', () => {
    expect(bestRate([steel, hybrid], null, xp)).toBeNull();
  });
});
