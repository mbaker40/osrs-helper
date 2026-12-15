import { describe, expect, it } from 'vitest';
import {
  bestCoins,
  bestXp,
  bonusesFor,
  filterTargets,
  formatChance,
  neverFailsFrom,
  successChance,
  type TargetLike,
} from './pickpocketing';

// Figures from the Wiki's Knight of Ardougne and Paladin pages.
const knight: TargetLike & { coins: number } = {
  name: 'Knight of Ardougne',
  level: 55,
  xp: 84.3,
  coins: 50,
  neverFails: 'level',
  neverFailsLevel: 95,
  curves: [
    { bonus: 'none', low: 50, high: 240 },
    { bonus: 'diary', low: 55, high: 264 },
    { bonus: 'cape-diary', low: 60, high: 290 },
  ],
  locations: ['East Ardougne'],
  loot: [{ name: 'Coins' }],
};
const paladin: TargetLike & { coins: null } = {
  name: 'Paladin',
  level: 70,
  xp: 131.8,
  coins: null,
  neverFails: 'always-can-fail',
  neverFailsLevel: null,
  curves: [{ bonus: 'diary', low: 44, high: 187 }],
  locations: ['East Ardougne Castle'],
  loot: [{ name: 'Coins' }, { name: 'Chaos rune' }],
};
const villager: TargetLike = {
  ...knight,
  name: 'Villager',
  level: 30,
  curves: [],
  neverFails: 'unknown',
  neverFailsLevel: null,
};

describe('successChance', () => {
  it("follows the Wiki's chart", () => {
    expect(successChance(knight, 'none', 99)).toBeCloseTo(241 / 256);
    expect(successChance(knight, 'diary', 94)).toBeLessThan(1);
    expect(successChance(knight, 'diary', 95)).toBe(1);
  });
  it('gives nothing for an unknown level, a locked target or a missing chart', () => {
    expect(successChance(knight, 'diary', null)).toBeNull();
    expect(successChance(knight, 'diary', 54)).toBeNull();
    expect(successChance(villager, 'diary', 80)).toBeNull();
  });
  it('lets the stated level win over the chart', () => {
    const ham = {
      ...knight,
      neverFailsLevel: 91,
      curves: [{ bonus: 'diary', low: 148, high: 262 }],
    };
    expect(successChance(ham, 'diary', 91)).toBe(1);
    expect(successChance(ham, 'diary', 90)).toBeLessThan(1);
  });
  it('needs level 99 for the cape', () => {
    expect(successChance(knight, 'cape-diary', 98)).toBeNull();
    expect(successChance(knight, 'cape-diary', 99)).toBe(1);
    expect(bonusesFor(98).map((b) => b.value)).not.toContain('cape-diary');
    expect(bonusesFor(99).map((b) => b.value)).toContain('cape-diary');
  });
});

describe('neverFailsFrom', () => {
  it('uses the stated level for the diary and the chart for the rest', () => {
    expect(neverFailsFrom(knight, 'diary')).toBe(95);
    expect(neverFailsFrom(knight, 'none')).toBe('never');
    expect(neverFailsFrom(knight, 'cape-diary')).toBe(99);
    expect(neverFailsFrom(paladin, 'diary')).toBe('never');
    expect(neverFailsFrom(villager, 'diary')).toBe('unknown');
    expect(neverFailsFrom(villager, 'none')).toBe('unknown');
  });
});

describe('formatChance', () => {
  it('never rounds a possible failure up to 100%', () => {
    expect(formatChance(1)).toBe('100%');
    expect(formatChance(0.9999)).toBe('99.9%');
    expect(formatChance(0.625)).toBe('62.5%');
  });
});

describe('picking targets', () => {
  it('filters by level and by name, place or loot', () => {
    const all = [knight, paladin];
    const f = { search: '', level: 60, usableOnly: true };
    expect(filterTargets(all, f)).toEqual([knight]);
    expect(filterTargets(all, { ...f, level: null })).toEqual(all);
    expect(filterTargets(all, { ...f, usableOnly: false, search: 'chaos' })).toEqual([paladin]);
    expect(filterTargets(all, { ...f, usableOnly: false, search: 'castle' })).toEqual([paladin]);
  });
  it('finds the best XP and coins at a level', () => {
    expect(bestXp([knight, paladin], 99)).toBe(paladin);
    expect(bestXp([knight, paladin], 60)).toBe(knight);
    expect(bestXp([knight, paladin], null)).toBeNull();
    expect(bestXp([knight], 10)).toBeNull();
    expect(bestCoins([knight, paladin], 99)).toBe(knight);
  });
});
