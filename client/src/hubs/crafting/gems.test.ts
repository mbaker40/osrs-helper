import { describe, expect, it } from 'vitest';
import { cutChance, gemMoney, planGems } from './gems';

const JADE = {
  name: 'Jade',
  level: 13,
  xp: 20,
  price: { low: 100 },
  uncutPrice: { high: 60 },
  crush: { xp: 5, low: 100, high: 245 },
  boltTips: { item: 'Jade bolt tips', quantity: 12, price: { low: 10 } },
};
const RUBY = {
  name: 'Ruby',
  level: 34,
  xp: 85,
  price: { low: 1000 },
  uncutPrice: { high: 1100 },
  crush: null,
};

describe('cutting chance', () => {
  it('follows the Wiki chart between levels 1 and 99', () => {
    expect(cutChance(JADE, 99)).toBeCloseTo(246 / 256);
    // 100 × 39/98 + 245 × 59/98 = 187.3, plus one, out of 256.
    expect(cutChance(JADE, 60)).toBeCloseTo(188 / 256);
  });
  it("uses the gem's own level when yours is lower or unknown", () => {
    expect(cutChance(JADE, 1)).toBe(cutChance(JADE, 13));
    expect(cutChance(JADE, null)).toBe(cutChance(JADE, 13));
  });
  it('never crushes a sapphire or better', () => {
    expect(cutChance(RUBY, 34)).toBe(1);
  });
  it("matches the levels the Wiki gives for a jeweller's chisel (20% better)", () => {
    const gem = (level: number, low: number, high: number) => ({
      name: 'x',
      level,
      xp: 1,
      crush: { xp: 1, low, high },
    });
    for (const [g, sure] of [
      [gem(1, 128, 250), 62],
      [gem(13, 100, 245), 71],
      [gem(16, 90, 240), 76],
    ] as const) {
      expect(cutChance(g, sure) + 0.2).toBeGreaterThanOrEqual(1);
      expect(cutChance(g, sure - 1) + 0.2).toBeLessThan(1);
    }
  });
});

describe('gem money', () => {
  it('averages crushed gems into XP and profit', () => {
    const m = gemMoney(JADE, 60);
    const p = 188 / 256;
    expect(m.xp).toBeCloseTo(p * 20 + (1 - p) * 5);
    expect(m.profit).toBeCloseTo(p * 98 - 60);
    expect(m.tipsValue).toBe(120);
  });
  it('is unknown without a price', () => {
    expect(gemMoney({ ...RUBY, uncutPrice: null }, 50).profit).toBeNull();
    expect(gemMoney({ ...RUBY, price: null }, 50)).toMatchObject({ value: null, profit: null });
    expect(gemMoney(RUBY, 50).tipsValue).toBeNull();
  });
});

describe('gems to a goal', () => {
  it('counts whole gems with the outlay and the result', () => {
    // Level 2 is 83 XP.
    expect(planGems(0, 2, RUBY, 34)).toEqual({ xpNeeded: 83, gems: 1, outlay: 1100, profit: -120 });
    expect(planGems(83, 2, RUBY, 34).gems).toBe(0);
  });
});
