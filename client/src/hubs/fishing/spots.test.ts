import { describe, expect, it } from 'vitest';
import {
  catchStatus,
  filterSpots,
  fishLabel,
  fishOptions,
  lowestLevel,
  spotStatus,
  type LevelOf,
  type SpotFilter,
  type SpotLike,
} from './spots';

const fish = (name: string, level: number, hunter?: number) => ({
  name,
  note: '',
  fish: true,
  reqs: [
    { skill: 'fishing', level },
    ...(hunter == null ? [] : [{ skill: 'hunter', level: hunter }]),
  ],
});
const spot = (name: string, over: Partial<SpotLike>): SpotLike => ({
  name,
  kind: 'land',
  tools: ['Harpoon'],
  catches: [],
  locations: [{ name: 'Catherby' }],
  boats: [],
  quests: [],
  ...over,
});
const CAGE = spot('Cage/Harpoon', { catches: [fish('Raw lobster', 40), fish('Raw tuna', 35)] });
const BOAT = spot('Big net/Harpoon', {
  kind: 'boat',
  boats: ['Raft only'],
  locations: [{ name: 'Rimmington Strait' }],
  catches: [fish('Raw shark', 76)],
});
const AERIAL = spot('Catch (aerial fishing)', { catches: [fish('Bluegill', 43, 35)] });
const MOGRE = spot('Ominous Fishing Spot', {
  catches: [{ name: 'Nothing', note: '', fish: false, reqs: [] }],
});
const ALL = [CAGE, BOAT, AERIAL, MOGRE];
const levels =
  (l: Record<string, number>): LevelOf =>
  (skill) =>
    l[skill] ?? null;
const NONE: SpotFilter = { search: '', kind: 'all', fish: null, usableOnly: false };

describe('spot status', () => {
  it('needs every level of a catch', () => {
    const c = AERIAL.catches[0]!;
    expect(catchStatus(c, levels({ fishing: 43, hunter: 35 }))).toBe('usable');
    expect(catchStatus(c, levels({ fishing: 43, hunter: 34 }))).toBe('locked');
    expect(catchStatus(c, levels({ fishing: 43 }))).toBe('unknown');
  });

  it('is usable from the lowest catch, and never locked for an unknown level', () => {
    expect(spotStatus(CAGE, levels({ fishing: 35 }))).toBe('usable');
    expect(spotStatus(CAGE, levels({ fishing: 34 }))).toBe('locked');
    expect(spotStatus(CAGE, levels({}))).toBe('unknown');
    expect(lowestLevel(CAGE)).toBe(35);
    expect(lowestLevel(MOGRE)).toBeNull();
  });
});

describe('filterSpots', () => {
  const names = (f: Partial<SpotFilter>, l: LevelOf = levels({ fishing: 50, hunter: 1 })) =>
    filterSpots(ALL, { ...NONE, ...f }, l).map((s) => s.name);

  it('filters by kind, fish and search', () => {
    expect(names({})).toHaveLength(4);
    expect(names({ kind: 'boat' })).toEqual(['Big net/Harpoon']);
    expect(names({ fish: 'Lobster' })).toEqual(['Cage/Harpoon']);
    expect(names({ search: 'rimmington raft' })).toEqual(['Big net/Harpoon']);
  });

  it('checks the picked fish, not anything at the spot', () => {
    expect(names({ usableOnly: true })).toEqual(['Cage/Harpoon']);
    const at36 = levels({ fishing: 36 });
    expect(names({ usableOnly: true, fish: 'Tuna' }, at36)).toEqual(['Cage/Harpoon']);
    expect(names({ usableOnly: true, fish: 'Lobster' }, at36)).toEqual([]);
  });

  it('lists each fish once, without "Raw"', () => {
    expect(fishLabel('Raw slimy eel')).toBe('Slimy eel');
    expect(fishOptions([...ALL, CAGE])).toEqual(['Bluegill', 'Lobster', 'Shark', 'Tuna']);
  });
});
