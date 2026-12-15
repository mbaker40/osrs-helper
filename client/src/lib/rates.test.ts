import { describe, expect, it } from 'vitest';
import { currentBand, hoursBetween, type RateBand } from './rates';

const band = (startXp: number, rate: number, description = `m${startXp}`): RateBand => ({
  startXp,
  startLevel: 1,
  rate,
  description,
});
const bands = [band(0, 10_000), band(100_000, 50_000), band(1_000_000, 100_000)];

describe('currentBand', () => {
  it('is null with no bands', () => {
    expect(currentBand([], 500)).toBeNull();
  });
  it('picks the last band starting at or below the xp', () => {
    expect(currentBand(bands, 0)?.description).toBe('m0');
    expect(currentBand(bands, 99_999)?.description).toBe('m0');
    expect(currentBand(bands, 100_000)?.description).toBe('m100000');
    expect(currentBand(bands, 50_000_000)?.description).toBe('m1000000');
  });
  it('does not depend on input order', () => {
    expect(currentBand([...bands].reverse(), 150_000)?.description).toBe('m100000');
  });
  it('falls back to the first band below its start', () => {
    expect(currentBand([band(5_000, 1_000)], 10)?.description).toBe('m5000');
  });
});

describe('hoursBetween', () => {
  it('is null with no bands', () => {
    expect(hoursBetween([], 0, 1000)).toBeNull();
  });
  it('is 0 when already there', () => {
    expect(hoursBetween(bands, 500, 500)).toBe(0);
    expect(hoursBetween(bands, 900, 500)).toBe(0);
  });
  it('uses one band inside it', () => {
    expect(hoursBetween(bands, 0, 50_000)).toBe(5);
  });
  it('walks across bands', () => {
    // 50k at 10k/h + 900k at 50k/h + 1m at 100k/h
    expect(hoursBetween(bands, 50_000, 2_000_000)).toBeCloseTo(5 + 18 + 10);
  });
  it('charges xp below the first band at the first rate', () => {
    expect(hoursBetween([band(1_000, 1_000)], 0, 2_000)).toBe(2);
  });
  it('is null when the span crosses a band with no rate', () => {
    expect(hoursBetween([band(0, 1_000), band(1_000, 0)], 0, 2_000)).toBeNull();
    expect(hoursBetween([band(0, 1_000), band(1_000, 0)], 0, 500)).toBe(0.5);
  });
});
