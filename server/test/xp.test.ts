import { describe, expect, it } from 'vitest';
import { levelForXp, xpForLevel } from '../src/data/xp.js';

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
});
