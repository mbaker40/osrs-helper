import { describe, expect, it } from 'vitest';
import { levelForXp, progressToNext, xpForLevel } from './xp';

describe('xp table', () => {
  it('matches known values', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(83);
    expect(xpForLevel(10)).toBe(1154);
    expect(xpForLevel(50)).toBe(101_333);
    expect(xpForLevel(92)).toBe(6_517_253);
    expect(xpForLevel(99)).toBe(13_034_431);
    expect(xpForLevel(126)).toBe(188_884_740);
  });
  it('clamps out-of-range levels', () => {
    expect(xpForLevel(0)).toBe(0);
    expect(xpForLevel(200)).toBe(xpForLevel(126));
  });
});

describe('levelForXp', () => {
  it('finds the level on and around each boundary', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(82)).toBe(1);
    expect(levelForXp(83)).toBe(2);
    expect(levelForXp(13_034_430)).toBe(98);
    expect(levelForXp(13_034_431)).toBe(99);
    for (let l = 1; l <= 126; l++) expect(levelForXp(xpForLevel(l), { virtual: true })).toBe(l);
  });
  it('caps at 99 unless virtual levels are asked for', () => {
    expect(levelForXp(200_000_000)).toBe(99);
    expect(levelForXp(14_391_160, { virtual: true })).toBe(100);
    expect(levelForXp(200_000_000, { virtual: true })).toBe(126);
  });
});

describe('progressToNext', () => {
  it('reports the fraction through the current level', () => {
    const p = progressToNext(83 + (174 - 83) / 2);
    expect(p.level).toBe(2);
    expect(p.nextLevel).toBe(3);
    expect(p.nextLevelXp).toBe(174);
    expect(p.fraction).toBeCloseTo(0.5);
    expect(p.remaining).toBeCloseTo(45.5);
  });
  it('is complete at the cap', () => {
    expect(progressToNext(13_034_431)).toMatchObject({ level: 99, nextLevel: null, fraction: 1 });
    expect(progressToNext(13_034_431, { virtual: true })).toMatchObject({
      level: 99,
      nextLevel: 100,
    });
  });
});
