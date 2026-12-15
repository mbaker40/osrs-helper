import { describe, expect, it } from 'vitest';
import {
  castCost,
  cheapestXp,
  conflictLines,
  costPerXp,
  filterSpells,
  maxHitText,
  mostXp,
} from './spells';

const rune = (item: string, quantity: number, high: number | null) => ({
  item,
  quantity,
  price: high == null ? null : { high },
});
const spell = (over: object = {}) => ({
  spellbook: 'standard',
  type: 'combat',
  level: 13,
  xp: 10,
  runes: [rune('Fire rune', 3, 5), rune('Mind rune', 1, 4)],
  ...over,
});

describe('spell costs', () => {
  it('adds the runes up and leaves out what a staff supplies', () => {
    expect(castCost(spell(), [])).toBe(19);
    expect(castCost(spell(), ['Fire rune'])).toBe(4);
    expect(costPerXp(spell(), ['Fire rune'])).toBe(0.4);
  });

  it('gives no total when a rune it must buy has no price', () => {
    const s = spell({ runes: [rune('Fire rune', 3, null), rune('Mind rune', 1, 4)] });
    expect(castCost(s, [])).toBeNull();
    expect(costPerXp(s, [])).toBeNull();
    expect(castCost(s, ['Fire rune'])).toBe(4);
  });

  it('gives no cost per XP for a spell without XP', () => {
    expect(costPerXp(spell({ xp: 0 }), [])).toBeNull();
  });
});

describe('spell choices', () => {
  const low = spell({ level: 1, xp: 5, runes: [rune('Mind rune', 1, 1)] });
  const mid = spell({ level: 50, xp: 60, spellbook: 'all', type: 'utility' });
  const top = spell({ level: 90, xp: 99, spellbook: 'lunar' });

  it('filters by book, type and level, keeping spells in every book', () => {
    const all = { book: null, type: null, castableAt: null };
    expect(filterSpells([low, mid, top], all)).toHaveLength(3);
    expect(filterSpells([low, mid, top], { ...all, book: 'lunar' })).toEqual([mid, top]);
    expect(filterSpells([low, mid, top], { ...all, type: 'utility' })).toEqual([mid]);
    expect(filterSpells([low, mid, top], { ...all, castableAt: 50 })).toEqual([low, mid]);
  });

  it('picks the most XP and the cheapest XP the level can cast', () => {
    expect(mostXp([low, mid, top], 60, [])).toBe(mid);
    expect(cheapestXp([low, mid, top], 60, [])).toBe(low);
    expect(mostXp([top], 60, [])).toBeNull();
  });

  it('picks nothing when the level is not known', () => {
    expect(mostXp([low], null, [])).toBeNull();
    expect(cheapestXp([low], null, [])).toBeNull();
  });
});

describe('spell text', () => {
  it('writes the max hit', () => {
    expect(maxHitText({ maxHit: 2, maxHitTop: 8 })).toBe('2 to 8');
    expect(maxHitText({ maxHit: 30, maxHitTop: 30 })).toBe('30');
    expect(maxHitText({ maxHit: null })).toBeNull();
  });

  it('joins pages that make the same claim', () => {
    expect(
      conflictLines([
        { page: 'List of spells', field: 'xp', says: '30' },
        { page: 'Standard spellbook', field: 'xp', says: '30' },
        { page: 'List of spells', field: 'runes', says: '2 earth' },
      ]),
    ).toEqual([
      'List of spells and Standard spellbook say XP is 30',
      'List of spells says runes are 2 earth',
    ]);
  });
});
