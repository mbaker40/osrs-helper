import { describe, expect, it } from 'vitest';
import {
  OLD_AFTER_SECONDS,
  filterAlch,
  priceCheck,
  profitPerCast,
  profitPerLimit,
  runeCost,
} from './alchemy';

const RUNES = [
  { item: 'Fire rune', quantity: 5, price: { high: 5 } },
  { item: 'Nature rune', quantity: 1, price: { high: 140 } },
];
const NOW = 1_800_000_000;
const item = (over: object = {}) => ({
  members: true,
  limit: 70,
  highAlch: 1000,
  buyPrice: 700,
  buyTime: NOW - 60,
  volume: 100,
  ...over,
});
const check = (over: object = {}) => priceCheck(item(over), 1200, NOW * 1000);

describe('alchemy sums', () => {
  it('counts fire runes only without a fire staff', () => {
    expect(runeCost(RUNES, true)).toBe(140);
    expect(runeCost(RUNES, false)).toBe(165);
    expect(runeCost([{ item: 'Nature rune', quantity: 1, price: null }], true)).toBeNull();
    expect(runeCost([], true)).toBeNull();
  });

  it('gives the profit per cast and per limit, or null', () => {
    expect(profitPerCast(item(), 140)).toBe(160);
    expect(profitPerLimit(item(), 140)).toBe(11200);
    expect(profitPerCast(item({ buyPrice: null }), 140)).toBeNull();
    expect(profitPerCast(item(), null)).toBeNull();
    expect(profitPerLimit(item({ limit: null }), 140)).toBeNull();
  });
});

describe('priceCheck', () => {
  it('marks a price with no purchase in a day as old', () => {
    expect(check()).toBe('recent');
    expect(check({ buyTime: NOW - OLD_AFTER_SECONDS - 1 })).toBe('old');
    expect(check({ buyTime: null })).toBe('old');
  });

  it("marks trade below an hour's share of the limit as thin", () => {
    expect(check({ volume: 17 })).toBe('thin');
    expect(check({ volume: 18 })).toBe('recent');
    expect(check({ limit: null, volume: 1199 })).toBe('thin');
    expect(check({ limit: 100_000, volume: 1200 })).toBe('recent');
  });

  it('does not guess without a price or volumes', () => {
    expect(check({ buyPrice: null })).toBe('unknown');
    expect(check({ volume: null })).toBe('unknown');
  });
});

describe('filterAlch', () => {
  const all = { members: 'all' as const, minLimit: null, maxPrice: null };
  const free = item({ members: false, limit: null, buyPrice: null });

  it('filters by members, limit and price', () => {
    expect(filterAlch([item(), free], all)).toHaveLength(2);
    expect(filterAlch([item(), free], { ...all, members: 'free' })).toEqual([free]);
    expect(filterAlch([item()], { ...all, minLimit: 71 })).toEqual([]);
    expect(filterAlch([item()], { ...all, maxPrice: 700 })).toHaveLength(1);
  });

  it('leaves out unknown limits and prices only when filtering on them', () => {
    expect(filterAlch([free], { ...all, minLimit: 1 })).toEqual([]);
    expect(filterAlch([free], { ...all, maxPrice: 1 })).toEqual([]);
  });
});
