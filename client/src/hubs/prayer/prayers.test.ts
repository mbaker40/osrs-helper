import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  nextPrayer,
  poolSeconds,
  prayerStatus,
  prayerTickId,
  secondsPerPoint,
  togglePrayer,
} from './prayers';

const FORMULA = { baseResistance: 60, resistancePerBonus: 2 };
const prayer = (id: string, level: number, drainEffect: number, conflictsWith: string[] = []) => ({
  id,
  level,
  drainEffect,
  conflictsWith,
  unlock: null,
});
const MELEE = prayer('protect-from-melee', 43, 12, ['smite']);
const SMITE = prayer('smite', 52, 18, ['protect-from-melee']);
const PRESERVE = { ...prayer('preserve', 55, 2), unlock: { replaces: null } };

describe('secondsPerPoint', () => {
  // The worked examples under "Prayer drain mechanics" on the Wiki's Prayer page.
  it("matches the Wiki's examples", () => {
    const base = secondsPerPoint(12, 0, FORMULA)!;
    expect(base).toBeCloseTo(3, 6);
    expect(secondsPerPoint(12, 15, FORMULA)).toBeCloseTo(4.5, 6);
    expect(secondsPerPoint(12, 30, FORMULA)).toBeCloseTo(base * 2, 6);
    expect(secondsPerPoint(12, -20, FORMULA)).toBeCloseTo(base / 3, 6);
  });

  it('is null with nothing on, or a bonus the formula cannot take', () => {
    expect(secondsPerPoint(0, 0, FORMULA)).toBeNull();
    expect(secondsPerPoint(12, -30, FORMULA)).toBeNull();
  });
});

describe('poolSeconds', () => {
  it('is one point for each level, and unknown without a level', () => {
    expect(poolSeconds(70, 24, 0, FORMULA)).toBeCloseTo(105, 6);
    expect(poolSeconds(null, 24, 0, FORMULA)).toBeNull();
  });
});

describe('formatDuration', () => {
  it('uses the two largest units', () => {
    expect(formatDuration(45.9)).toBe('45s');
    expect(formatDuration(105)).toBe('1m 45s');
    expect(formatDuration(3725)).toBe('1h 02m');
  });
});

describe('togglePrayer', () => {
  it('turns off what conflicts and keeps the rest', () => {
    const on = togglePrayer(togglePrayer([], PRESERVE), MELEE);
    expect(on).toEqual(['preserve', 'protect-from-melee']);
    expect(togglePrayer(on, SMITE)).toEqual(['preserve', 'smite']);
    expect(togglePrayer(on, MELEE)).toEqual(['preserve']);
  });
});

describe('prayerStatus', () => {
  it('needs the level, then the tick', () => {
    expect(prayerStatus(MELEE, null, {})).toBe('unknown');
    expect(prayerStatus(MELEE, 42, {})).toBe('level');
    expect(prayerStatus(MELEE, 43, {})).toBe('ready');
    expect(prayerStatus(PRESERVE, 60, {})).toBe('locked');
    expect(prayerStatus(PRESERVE, 60, { 'prayers-preserve': true })).toBe('ready');
  });

  it('never changes the tick id', () => {
    expect(prayerTickId('mystic-vigour')).toBe('prayers-mystic-vigour');
  });
});

describe('nextPrayer', () => {
  it('is the next level up, or null', () => {
    const all = [SMITE, MELEE, PRESERVE];
    expect(nextPrayer(all, 43)).toBe(SMITE);
    expect(nextPrayer(all, 55)).toBeNull();
    expect(nextPrayer(all, null)).toBeNull();
  });
});
