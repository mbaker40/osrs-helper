import { describe, expect, it } from 'vitest';
import { bestXpItem, defaultMetal } from './smithables';

const item = (id: string, level: number, xp: number, facility = 'Anvil', note = '') => ({
  id,
  level,
  xp,
  facility,
  note,
});
const metals = [
  {
    id: 'bronze',
    items: [
      item('bronze-dagger', 1, 12.5),
      item('bronze-keel-parts', 8, 62.5, 'Anvil', 'Requires completion of Pandemonium.'),
      item('bronze-platebody', 18, 62.5),
    ],
  },
  {
    id: 'iron',
    items: [item('iron-dagger', 15, 25), item('iron-spear', 20, 500, 'Barbarian anvil')],
  },
];

describe('bestXpItem', () => {
  it('takes the most XP the level allows', () => {
    expect(bestXpItem(metals[0]!.items, 1)?.id).toBe('bronze-dagger');
    expect(bestXpItem(metals[0]!.items, 10)?.id).toBe('bronze-keel-parts');
  });
  it('prefers the item with no quest between equals', () => {
    expect(bestXpItem(metals[0]!.items, 18)?.id).toBe('bronze-platebody');
  });
  it('only looks at ordinary anvils', () => {
    expect(bestXpItem(metals[1]!.items, 99)?.id).toBe('iron-dagger');
  });
  it('is null with no level or nothing in reach', () => {
    expect(bestXpItem(metals[0]!.items, null)).toBeNull();
    expect(bestXpItem(metals[1]!.items, 14)).toBeNull();
  });
});

describe('defaultMetal', () => {
  it('opens on the metal of the best item, or the first', () => {
    expect(defaultMetal(metals, 15)?.id).toBe('bronze');
    expect(defaultMetal([metals[1]!, metals[0]!], 18)?.id).toBe('bronze');
    expect(defaultMetal(metals, null)?.id).toBe('bronze');
    expect(defaultMetal([], 50)).toBeNull();
  });
});
