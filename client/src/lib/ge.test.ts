import { describe, expect, it } from 'vitest';
import { geTax, margins, summarizeSeries, timeAgo } from './ge';

describe('geTax', () => {
  it('is 2% rounded down', () => {
    expect(geTax(100)).toBe(2);
    expect(geTax(149)).toBe(2);
    expect(geTax(150)).toBe(3);
    expect(geTax(769_999)).toBe(15_399);
  });
  it('is nothing under 50 coins', () => {
    expect(geTax(49)).toBe(0);
    expect(geTax(50)).toBe(1);
    expect(geTax(0)).toBe(0);
  });
  it('is capped at 5m per item', () => {
    expect(geTax(250_000_000)).toBe(5_000_000);
    expect(geTax(1_500_000_000)).toBe(5_000_000);
    expect(geTax(249_999_999)).toBe(4_999_999);
  });
  it('is nothing for exempt items', () => {
    expect(geTax(14_000_000, 'Old school bond')).toBe(0);
    expect(geTax(200, 'Lobster')).toBe(0);
    expect(geTax(200, 'Raw lobster')).toBe(4);
  });
});

describe('margins', () => {
  it('taxes the sale at the high price', () => {
    expect(margins(769_999, 760_427, 'Abyssal whip')).toEqual({
      margin: 9_572,
      tax: 15_399,
      afterTax: -5_827,
    });
  });
  it('is null when a price is missing', () => {
    expect(margins(null, 5)).toBeNull();
    expect(margins(5, undefined)).toBeNull();
  });
});

describe('summarizeSeries', () => {
  it('finds the period high, low, change and volume, skipping gaps', () => {
    const s = summarizeSeries([
      { timestamp: 1, avgHigh: null, avgLow: null, highVolume: 0, lowVolume: 0 },
      { timestamp: 2, avgHigh: 110, avgLow: 90, highVolume: 5, lowVolume: 1 },
      { timestamp: 3, avgHigh: 150, avgLow: null, highVolume: 2, lowVolume: 0 },
      { timestamp: 4, avgHigh: null, avgLow: 80, highVolume: 0, lowVolume: 3 },
      { timestamp: 5, avgHigh: 130, avgLow: 110, highVolume: 1, lowVolume: 1 },
    ]);
    expect(s.high).toEqual({ price: 150, timestamp: 3 });
    expect(s.low).toEqual({ price: 80, timestamp: 4 });
    expect(s.first).toBe(100);
    expect(s.last).toBe(120);
    expect(s.change).toBeCloseTo(0.2);
    expect(s.volume).toBe(13);
  });
  it('has no change with fewer than two priced points', () => {
    expect(summarizeSeries([]).change).toBeNull();
    expect(summarizeSeries([{ timestamp: 1, avgHigh: 5, avgLow: 5 }]).change).toBeNull();
  });
});

describe('timeAgo', () => {
  const now = 1_000_000_000_000;
  const at = (secondsAgo: number) => now / 1000 - secondsAgo;
  it('picks a sensible unit', () => {
    expect(timeAgo(at(10), now)).toBe('just now');
    expect(timeAgo(at(60), now)).toBe('1 minute ago');
    expect(timeAgo(at(59 * 60), now)).toBe('59 minutes ago');
    expect(timeAgo(at(2 * 3600), now)).toBe('2 hours ago');
    expect(timeAgo(at(3 * 86_400), now)).toBe('3 days ago');
    expect(timeAgo(null, now)).toBe('');
    expect(timeAgo(at(-30), now)).toBe('just now');
  });
});
