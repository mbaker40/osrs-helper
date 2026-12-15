import { describe, expect, it } from 'vitest';
import { expectedSearches, probability, rateText } from './rift';

const solo = (den: number) => ({ p: 1 / den, group: null });

describe('rates', () => {
  it('turns a rate into a probability and back into text', () => {
    expect(probability({ num: 15, den: 140 })).toBeCloseTo(0.107143, 6);
    expect(rateText({ num: 1, den: 300 })).toBe('1/300');
    expect(rateText({ num: 48, den: 4900 })).toBe('48/4,900');
  });
});

describe('expectedSearches', () => {
  it('is 0 with nothing left and 1/p for one drop', () => {
    expect(expectedSearches([])).toBe(0);
    expect(expectedSearches([solo(300)])).toBeCloseTo(300, 9);
  });

  it('is less than the sum for independent drops', () => {
    // Two coins: the longer of two geometric(1/2) waits is 8/3, not 2 + 2.
    expect(expectedSearches([solo(2), solo(2)])).toBeCloseTo(8 / 3, 9);
    const both = expectedSearches([solo(300), solo(700)]);
    // 300 + 700 − 1 / (1 − (299/300)(699/700))
    expect(both).toBeCloseTo(1000 - 1 / (1 - (299 / 300) * (699 / 700)), 6);
    expect(both).toBeLessThan(1000);
    expect(both).toBeGreaterThan(700);
  });

  it('treats a group as one roll that gives at most one of its drops', () => {
    // A roll that always gives one of two things: the two-coupon collector, 3 searches.
    const a = { p: 0.5, group: 'g' };
    expect(expectedSearches([a, a])).toBeCloseTo(3, 9);
    // Three dyes at 1/1200 each on one roll: 1200 × (1 + 1/2 + 1/3) = 2,200.
    const dye = { p: 1 / 1200, group: 'dye' };
    expect(expectedSearches([dye, dye, dye])).toBeCloseTo((1200 * 11) / 6, 6);
  });

  it('mixes grouped and independent drops', () => {
    const dye = { p: 1 / 1200, group: 'dye' };
    const mixed = expectedSearches([dye, dye, solo(300)]);
    expect(mixed).toBeGreaterThan(expectedSearches([dye, dye]));
    expect(mixed).toBeLessThan(expectedSearches([dye, dye]) + 300);
  });
});
