import { describe, expect, it } from 'vitest';
import {
  PURE_ESSENCE,
  RUNE_ESSENCE,
  nextExtraRune,
  profitPerEssence,
  runesPerEssence,
  scalesByInventory,
  type RuneLike,
} from './runes';

const rune = (multipleLevels: number[], over: Partial<RuneLike> = {}): RuneLike => ({
  level: multipleLevels[0]!,
  multipleLevels,
  essence: [PURE_ESSENCE],
  alsoUses: [],
  price: { low: 100 },
  ...over,
});
const AIR = rune([1, 11, 22, 33, 44, 55, 66, 77, 88, 99], {
  essence: [RUNE_ESSENCE, PURE_ESSENCE],
});
const EARTH = rune([9, 26, 52, 78, 104]);
const NATURE = rune([44, 91]);
const BLOOD = rune([77]);

describe('runesPerEssence', () => {
  it('counts the levels reached', () => {
    expect([1, 10, 11, 21, 22, 98, 99].map((l) => runesPerEssence(AIR, l))).toEqual([
      1, 1, 2, 2, 3, 9, 10,
    ]);
    expect([90, 91].map((l) => runesPerEssence(NATURE, l))).toEqual([1, 2]);
    expect(runesPerEssence(BLOOD, 99)).toBe(1);
  });

  it('is 0 below the level to craft', () => {
    expect(runesPerEssence(NATURE, 43)).toBe(0);
  });

  it('does not count a level above 99', () => {
    expect(runesPerEssence(EARTH, 99)).toBe(4);
  });
});

describe('nextExtraRune', () => {
  it('names the next level and what it gives', () => {
    expect(nextExtraRune(AIR, 10)).toEqual({ level: 11, runes: 2, boost: false });
    expect(nextExtraRune(NATURE, 20)).toEqual({ level: 44, runes: 1, boost: false });
    expect(nextExtraRune(NATURE, 60)).toEqual({ level: 91, runes: 2, boost: false });
  });

  it('flags a level that needs a boost, and is null when there is none', () => {
    expect(nextExtraRune(EARTH, 99)).toEqual({ level: 104, runes: 5, boost: true });
    expect(nextExtraRune(BLOOD, 77)).toBeNull();
    expect(nextExtraRune(AIR, 99)).toBeNull();
  });
});

describe('profitPerEssence', () => {
  it('is runes × sell price − essence price', () => {
    expect(profitPerEssence(NATURE, 91, PURE_ESSENCE, 4)).toEqual({ gp: 196, netted: true });
    expect(profitPerEssence(NATURE, 90, PURE_ESSENCE, 4)).toEqual({ gp: 96, netted: true });
    expect(profitPerEssence(AIR, 22, RUNE_ESSENCE, 350)).toEqual({ gp: -50, netted: true });
  });

  it('subtracts nothing for an essence with no price, and says so', () => {
    const soul = rune([90], { essence: ['Dark essence block'] });
    expect(profitPerEssence(soul, 90, 'Dark essence block', null)).toEqual({
      gp: 100,
      netted: false,
    });
  });

  it('is null when not craftable, not made from that essence, or unpriced', () => {
    expect(profitPerEssence(NATURE, 43, PURE_ESSENCE, 4)).toBeNull();
    expect(profitPerEssence(NATURE, 91, RUNE_ESSENCE, 4)).toBeNull();
    expect(profitPerEssence(rune([1], { price: null }), 50, PURE_ESSENCE, 4)).toBeNull();
  });
});

describe('scalesByInventory', () => {
  it('holds only for runes made from priced essence alone', () => {
    expect(scalesByInventory(NATURE, { gp: 96, netted: true })).toBe(true);
    expect(scalesByInventory(NATURE, { gp: 96, netted: false })).toBe(false);
    expect(scalesByInventory(NATURE, null)).toBe(false);
    const lava = rune([23], { alsoUses: ['Earth rune', 'Earth talisman'] });
    expect(scalesByInventory(lava, { gp: 5, netted: true })).toBe(false);
  });
});
