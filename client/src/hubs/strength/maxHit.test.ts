import { describe, expect, it } from 'vitest';
import {
  baseHit,
  battleaxeBoost,
  effectLabel,
  effectiveStrength,
  maxHit,
  nextBonus,
  nextLevel,
  potionBoost,
  type Setup,
} from './maxHit';

const STRENGTH_POTION = { flat: 3, percent: 10 };
const SUPER_STRENGTH = { flat: 5, percent: 15 };
const ULTIMATE = { percent: 115, minimumBoost: 0 };
const BURST = { percent: 105, minimumBoost: 1 };
const AGGRESSIVE = 3;
const BATTLEAXE = { flat: 10, drainPercent: 10, sharePercent: 25 };

const setup = (over: Partial<Setup> = {}): Setup => ({
  level: 99,
  boostAt: () => 0,
  prayer: null,
  styleBonus: 0,
  voidPercent: 100,
  strengthBonus: 0,
  effect: null,
  damageCap: 200,
  ...over,
});

/**
 * Rune 2h sword (+70), amulet of strength (+10), decorative boots (gold) (+1), Ultimate Strength
 * and the aggressive style at 99: the setup of both free-to-play examples on the Wiki's page.
 */
const f2p = (over: Partial<Setup> = {}) =>
  setup({
    boostAt: (l) => potionBoost(STRENGTH_POTION, l),
    prayer: ULTIMATE,
    styleBonus: AGGRESSIVE,
    strengthBonus: 70 + 10 + 1,
    ...over,
  });

describe("the Wiki's worked examples", () => {
  it('free-to-play maximum: 31 with a strength potion', () => {
    expect(effectiveStrength(f2p())).toBe(138);
    expect(maxHit(f2p())).toBe(31);
  });

  it('Castle Wars maximum: 39 with a Castlewars brew and the bracelet', () => {
    // The Castlewars brew page gives floor(level × 15/100) + 5.
    const s = f2p({
      boostAt: (l) => potionBoost(SUPER_STRENGTH, l),
      effect: { numerator: 6, denominator: 5 },
    });
    expect(baseHit(s)).toBe(33);
    expect(maxHit(s)).toBe(39);
  });

  it('Dragon battleaxe: +19 from four level 90s, and 120 Strength at best', () => {
    expect(battleaxeBoost(BATTLEAXE, [90, 90, 90, 90])).toBe(19);
    expect(99 + battleaxeBoost(BATTLEAXE, [118, 118, 112, 110])).toBe(120);
  });

  it('strength potion: +3 at level 1 to +12 at 99', () => {
    expect([1, 9, 10, 89, 90, 99].map((l) => potionBoost(STRENGTH_POTION, l))).toEqual([
      3, 3, 4, 11, 12, 12,
    ]);
  });
});

describe('maxHit', () => {
  it('hits 1 at level 1 with nothing on', () => {
    // 0.5 + 9 × 64 / 640 = 1.4
    expect(maxHit(setup({ level: 1 }))).toBe(1);
  });

  it('gives Burst of Strength at least one level', () => {
    const at = (level: number) => effectiveStrength(setup({ level, prayer: BURST }));
    expect(at(4)).toBe(4 + 1 + 8);
    expect(at(40)).toBe(42 + 8);
  });

  it('applies Void last, to the whole effective level', () => {
    expect(effectiveStrength(setup({ voidPercent: 110 }))).toBe(117); // 107 × 1.1 = 117.7
  });

  it('floors exactly where a float would fall short', () => {
    // 20 × 1.15 is 22.999… in floating point.
    expect(effectiveStrength(setup({ level: 20, prayer: ULTIMATE }))).toBe(23 + 8);
  });

  it('stops at the damage cap', () => {
    const s = setup({ strengthBonus: 390, effect: { numerator: 999, denominator: 1 } });
    expect(maxHit(s)).toBe(200);
    expect(nextBonus(s)).toBeNull();
    expect(nextLevel({ ...s, level: 98 })).toBeNull();
  });
});

describe('the next max hit', () => {
  it('finds the lowest level and bonus that hit higher, and nothing sooner', () => {
    const s = f2p({ level: 70 });
    const now = maxHit(s);
    const level = nextLevel(s)!;
    expect(level.hit).toBeGreaterThan(now);
    expect(maxHit({ ...s, level: level.level - 1 })).toBe(now);
    const bonus = nextBonus(s)!;
    expect(bonus.hit).toBeGreaterThan(now);
    expect(maxHit({ ...s, strengthBonus: bonus.bonus - 1 })).toBe(now);
  });

  it('F2P maximum needs +83 for 32', () => {
    // 0.5 + 138 × (83 + 64) / 640 = 32.2; +82 gives 31.98.
    expect(nextBonus(f2p())).toEqual({ bonus: 83, hit: 32 });
    expect(nextLevel(f2p())).toBeNull();
  });
});

it('labels multipliers as the Wiki writes them', () => {
  expect(effectLabel({ numerator: 11, denominator: 8, hits: 1 })).toBe('×1.375');
  expect(effectLabel({ numerator: 23, denominator: 20, hits: 2 })).toBe('×1.15 twice');
  expect(effectLabel({ numerator: 41, denominator: 40, hits: 1 })).toBe('×1.025');
  expect(effectLabel({ numerator: 7, denominator: 6, hits: 1 })).toBe('×7/6');
});
