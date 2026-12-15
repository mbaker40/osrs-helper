import { describe, expect, it } from 'vitest';
import { combatLevel } from './combat';

const all = (n: number, hitpoints = n) => ({
  attack: n,
  strength: n,
  defence: n,
  hitpoints,
  prayer: n,
  ranged: n,
  magic: n,
});

describe('combatLevel', () => {
  it('is 3 for a new account and 126 when maxed', () => {
    expect(combatLevel(all(1, 10))).toBe(3);
    expect(combatLevel(all(99))).toBe(126);
  });
  it('uses the best of melee, ranged and magic', () => {
    const pure = { ...all(1, 10), ranged: 99 };
    // base 2.75 + 0.325 × floor(148.5) = 2.75 + 48.1 = 50.85
    expect(combatLevel(pure)).toBe(50);
    expect(combatLevel({ ...all(1, 10), magic: 99 })).toBe(50);
    // base 2.75 + 0.325 × (99 + 99) = 67.1
    expect(combatLevel({ ...all(1, 10), attack: 99, strength: 99 })).toBe(67);
  });
  it('halves Prayer rounding down', () => {
    // 60 Attack/Strength, 1 Defence, 60 Hitpoints: base 0.25 × (1 + 60 + floor(p / 2)) + 39
    const base = { ...all(1), attack: 60, strength: 60, hitpoints: 60 };
    expect(combatLevel({ ...base, prayer: 43 })).toBe(59); // 0.25 × 82 + 39 = 59.5
    expect(combatLevel({ ...base, prayer: 45 })).toBe(59); // 0.25 × 83 + 39 = 59.75
    expect(combatLevel({ ...base, prayer: 46 })).toBe(60); // 0.25 × 84 + 39 = 60
  });
  it('matches a typical mid-level account', () => {
    // 70/70/70, 70 HP, 52 Prayer: 0.25 × (70 + 70 + 26) + 0.325 × 140 = 41.5 + 45.5 = 87
    expect(
      combatLevel({ ...all(1), attack: 70, strength: 70, defence: 70, hitpoints: 70, prayer: 52 }),
    ).toBe(87);
  });
});
