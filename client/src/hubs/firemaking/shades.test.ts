import { describe, expect, it } from 'vitest';
import { bestPairs, buildPairs, canBurn, filterPairs } from './shades';

const DATA = {
  logs: [
    { id: 'pyre-logs', level: 5, xp: 50, xpWithDiary: 75, price: { high: 500 } },
    { id: 'yew-pyre-logs', level: 65, xp: 255, xpWithDiary: 377.5, price: null },
  ],
  remains: [
    { id: 'loar-remains', price: { high: 1000 } },
    { id: 'phrin-remains', price: { high: 750 } },
  ],
  cremations: [
    { logId: 'pyre-logs', remainsId: 'loar-remains', prayerXp: 25, prayerXpWithDiary: 37.5 },
    { logId: 'pyre-logs', remainsId: 'phrin-remains', prayerXp: 37.5, prayerXpWithDiary: 56.2 },
    { logId: 'yew-pyre-logs', remainsId: 'loar-remains', prayerXp: 34.5, prayerXpWithDiary: 51.7 },
    { logId: 'yew-pyre-logs', remainsId: 'phrin-remains', prayerXp: 47, prayerXpWithDiary: 70.5 },
  ],
};
const pairs = buildPairs(DATA, { firemaking: false, prayer: false });

describe('buildPairs', () => {
  it('adds the two prices, and leaves the cost null when one is missing', () => {
    expect(pairs).toHaveLength(4);
    expect(pairs[0]).toMatchObject({ firemakingXp: 50, prayerXp: 25, cost: 1500, gpPerXp: 30 });
    expect(pairs[2]).toMatchObject({ cost: null, gpPerXp: null });
  });

  it("uses each diary's own figures", () => {
    const [, , elite] = buildPairs(DATA, { firemaking: true, prayer: false });
    expect(elite).toMatchObject({ firemakingXp: 377.5, prayerXp: 34.5 });
    const [hard] = buildPairs(DATA, { firemaking: false, prayer: true });
    expect(hard).toMatchObject({ firemakingXp: 50, prayerXp: 37.5 });
  });
});

describe('filterPairs and canBurn', () => {
  it('filters by remains and level', () => {
    expect(filterPairs(pairs, { remainsId: 'loar-remains', maxLevel: null })).toHaveLength(2);
    expect(filterPairs(pairs, { remainsId: null, maxLevel: 64 })).toHaveLength(2);
    expect(filterPairs(pairs, { remainsId: null, maxLevel: null })).toHaveLength(4);
  });

  it('does not guess at an unknown level', () => {
    expect(canBurn({ level: 5 }, null)).toBeNull();
    expect(canBurn({ level: 5 }, 5)).toBe(true);
    expect(canBurn({ level: 5 }, 4)).toBe(false);
  });
});

describe('bestPairs', () => {
  it('breaks a Firemaking tie on Prayer XP and prices only what it can', () => {
    const best = bestPairs(pairs);
    expect(best.firemaking?.id).toBe('yew-pyre-logs+phrin-remains');
    expect(best.prayer?.id).toBe('yew-pyre-logs+phrin-remains');
    expect(best.cheapest?.id).toBe('pyre-logs+phrin-remains');
    expect(bestPairs([])).toEqual({ firemaking: null, prayer: null, cheapest: null });
  });
});
