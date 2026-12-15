import { describe, expect, it } from 'vitest';
import { levelForXp, MAX_XP, xpForLevel } from '../src/xp.js';

describe('xp table', () => {
  it('matches known OSRS values', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(83);
    expect(xpForLevel(50)).toBe(101333);
    expect(xpForLevel(92)).toBe(6517253);
    expect(xpForLevel(99)).toBe(13034431);
  });

  it('round-trips', () => {
    for (const l of [1, 34, 70, 99]) expect(levelForXp(xpForLevel(l))).toBe(l);
    expect(levelForXp(xpForLevel(35) - 1)).toBe(34);
  });

  it('stops at 99 unless virtual levels are asked for', () => {
    expect(levelForXp(MAX_XP)).toBe(99);
    expect(levelForXp(14_391_160)).toBe(99);
    expect(xpForLevel(120)).toBe(xpForLevel(99));
  });

  it('supports virtual levels up to 126', () => {
    expect(xpForLevel(100, { virtual: true })).toBe(14_391_160);
    expect(xpForLevel(120, { virtual: true })).toBe(104_273_167);
    expect(xpForLevel(126, { virtual: true })).toBe(188_884_740);
    expect(levelForXp(14_391_159, { virtual: true })).toBe(99);
    expect(levelForXp(14_391_160, { virtual: true })).toBe(100);
    expect(levelForXp(104_273_167, { virtual: true })).toBe(120);
    expect(levelForXp(MAX_XP, { virtual: true })).toBe(126);
    expect(levelForXp(MAX_XP * 2, { virtual: true })).toBe(126);
    expect(xpForLevel(200, { virtual: true })).toBe(188_884_740);
  });
});
