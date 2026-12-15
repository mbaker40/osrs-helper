import { describe, expect, it } from 'vitest';
import { areaKey, areaOptions, creatureProgress, filterAreas } from './areas';

const ROWS = [
  { guide: 'Jungle', area: 'West of Musa Point', level: 1, creature: 'Crimson swift' },
  { guide: 'Jungle', area: 'Feldip Hunter area', level: 1, creature: 'Crimson swift' },
  { guide: 'Jungle', area: 'Feldip Hunter area', level: 7, creature: 'Feldip Weasel' },
  { guide: 'Woodland', area: 'Piscatoris Hunter area', level: 27, creature: 'Ferret' },
  { guide: 'Woodland', area: 'Piscatoris Hunter area', level: 27, creature: 'White rabbit' },
];

describe('areaOptions', () => {
  it('groups distinct areas by guide name in the given order', () => {
    expect(areaOptions(ROWS).map((g) => [g.group, g.items.map((i) => i.label)])).toEqual([
      ['Jungle', ['West of Musa Point', 'Feldip Hunter area']],
      ['Woodland', ['Piscatoris Hunter area']],
    ]);
  });
});

describe('filterAreas', () => {
  it('filters by area and by level', () => {
    const area = areaKey(ROWS[1]!);
    expect(filterAreas(ROWS, { area, maxLevel: null })).toHaveLength(2);
    expect(filterAreas(ROWS, { area, maxLevel: 1 })).toEqual([ROWS[1]]);
    expect(filterAreas(ROWS, { area: null, maxLevel: 7 })).toHaveLength(3);
    expect(filterAreas(ROWS, { area: null, maxLevel: null })).toHaveLength(5);
  });
});

describe('creatureProgress', () => {
  it('counts a creature once however many areas it lives in', () => {
    expect(creatureProgress(ROWS, 7)).toEqual({
      catchable: 2,
      total: 4,
      next: { level: 27, creatures: ['Ferret', 'White rabbit'] },
    });
    expect(creatureProgress(ROWS, 99).next).toBeNull();
  });
});
