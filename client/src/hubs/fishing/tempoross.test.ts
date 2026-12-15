import { describe, expect, it } from 'vitest';
import {
  chanceWithin,
  expectedPermits,
  permitsFor,
  rateText,
  rewardTick,
  rowAtLevel,
} from './tempoross';

const RULE = { firstPoints: 2000, stepPoints: 700, maxPoints: 32000 };

describe('rowAtLevel', () => {
  const rows = [35, 70, 80, 90, 99].map((level) => ({ level }));
  it('takes the nearest listed level at or below', () => {
    expect(rowAtLevel(rows, 34)).toBeNull();
    expect(rowAtLevel(rows, 35)?.level).toBe(35);
    expect(rowAtLevel(rows, 79)?.level).toBe(70);
    expect(rowAtLevel(rows, 99)?.level).toBe(99);
  });
});

describe('permitsFor', () => {
  it('follows the Wiki rule', () => {
    expect(permitsFor(1999, RULE)).toEqual({ sure: 0, chance: 0 });
    expect(permitsFor(2000, RULE)).toEqual({ sure: 1, chance: 0 });
    expect(permitsFor(2350, RULE)).toEqual({ sure: 1, chance: 0.5 });
    // The last row of the Wiki's table.
    expect(permitsFor(16000, RULE)).toEqual({ sure: 21, chance: 0 });
  });
  it('stops at the most points a game can give', () => {
    expect(permitsFor(50000, RULE)).toEqual(permitsFor(32000, RULE));
  });
});

describe('drop rates', () => {
  it('treats every permit as its own roll', () => {
    expect(expectedPermits({ num: 1, den: 400 })).toBe(400);
    expect(expectedPermits({ num: 40, den: 160 })).toBe(4);
    expect(chanceWithin({ num: 1, den: 2 }, 2)).toBe(0.75);
    expect(chanceWithin({ num: 1, den: 400 }, 400)).toBeCloseTo(0.633, 3);
  });
  it('writes rates as the Wiki does', () => {
    expect(rateText({ num: 1, den: 8000 })).toBe('1/8,000');
  });
  it('keeps the saved tick id', () => {
    expect(rewardTick('fish-barrel')).toBe('tempoross-fish-barrel');
  });
});
