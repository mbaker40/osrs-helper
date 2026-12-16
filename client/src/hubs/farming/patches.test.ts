import { describe, expect, it } from 'vitest';
import { NO_REQS } from './access';
import { patch, playerAt } from './fixtures';
import { countPatches, filterPatches, patchTypes, withAccess } from './patches';

const rows = withAccess(
  [
    patch('falador', 'allotment', { typeName: 'Allotment', count: 2, plantLevel: 1 }),
    patch('weiss', 'herb', {
      typeName: 'Herb',
      requirements: { ...NO_REQS, other: ['The fire must be built'] },
    }),
    patch('etceteria', 'spirit-tree', { typeName: 'Spirit tree', plantLevel: 83 }),
  ],
  playerAt(50),
);
const ids = (r: typeof rows) => r.map((p) => p.id);

describe('patch filters', () => {
  it('filters by type and by reach', () => {
    expect(ids(filterPatches(rows, 'herb', 'all'))).toEqual(['weiss']);
    expect(ids(filterPatches(rows, null, 'usable'))).toEqual(['falador']);
    expect(ids(filterPatches(rows, null, 'not-locked'))).toEqual(['falador', 'weiss']);
    expect(ids(filterPatches(rows, null, 'locked'))).toEqual(['etceteria']);
  });

  it('counts beds, not rows, and lists each type once', () => {
    expect(countPatches(rows)).toBe(4);
    expect(patchTypes([...rows, rows[0]!])).toHaveLength(3);
  });
});
