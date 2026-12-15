import { describe, expect, it } from 'vitest';
import { filterSteals, lootSummary } from './stalls';

const rows = [
  {
    kind: 'stall',
    name: 'Bakery stall',
    level: 5,
    locations: ['Keldagrim'],
    loot: [{ name: 'Cake' }],
  },
  {
    kind: 'chest',
    name: 'Stone chest',
    level: 64,
    locations: ['Lizardman Temple'],
    loot: [{ name: 'Coins' }],
  },
  { kind: 'door', name: 'Grubby Door', level: 57, locations: ['Forthos Dungeon'], loot: [] },
];
const names = (f: Partial<Parameters<typeof filterSteals>[1]>) =>
  filterSteals(rows, { kind: 'all', search: '', level: null, usableOnly: false, ...f }).map(
    (r) => r.name,
  );

describe('filterSteals', () => {
  it('keeps the three kinds apart', () => {
    expect(names({})).toHaveLength(3);
    expect(names({ kind: 'chest' })).toEqual(['Stone chest']);
  });
  it('filters by level only when the level is known', () => {
    expect(names({ usableOnly: true, level: 57 })).toEqual(['Bakery stall', 'Grubby Door']);
    expect(names({ usableOnly: true, level: null })).toHaveLength(3);
  });
  it('searches names, places and loot', () => {
    expect(names({ search: ' cake ' })).toEqual(['Bakery stall']);
    expect(names({ search: 'forthos' })).toEqual(['Grubby Door']);
  });
});

describe('lootSummary', () => {
  it('lists a few items, then counts the rest', () => {
    const loot = ['A', 'B', 'C', 'D', 'E', 'A'].map((name) => ({ name }));
    expect(lootSummary(loot)).toBe('A, B, C and 2 more');
    expect(lootSummary(loot.slice(0, 4))).toBe('A, B, C, D');
    expect(lootSummary([])).toBe('');
  });
});
