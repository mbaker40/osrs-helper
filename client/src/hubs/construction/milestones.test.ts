import { describe, expect, it } from 'vitest';
import {
  builtCount,
  milestoneStatus,
  milestoneTickId,
  nextUnlocks,
  type MilestoneLike,
} from './milestones';

const row = (id: string, level: number, otherReqs: MilestoneLike['otherReqs'] = []) => ({
  id,
  level,
  otherReqs,
});
const levels = (known: Record<string, number>) => (skill: string) => known[skill] ?? null;

const SPIRIT_TREE = row('spirit-tree-construction', 75, [{ skill: 'farming', level: 83 }]);

describe('house milestones', () => {
  it('needs every level, and lists the ones that are too low', () => {
    expect(milestoneStatus(SPIRIT_TREE, levels({ construction: 75, farming: 83 }))).toEqual({
      state: 'usable',
      needs: [],
    });
    expect(milestoneStatus(SPIRIT_TREE, levels({ construction: 80, farming: 70 }))).toEqual({
      state: 'locked',
      needs: [{ skill: 'farming', level: 83 }],
    });
  });

  it('never treats an unknown level as level 1', () => {
    expect(milestoneStatus(SPIRIT_TREE, levels({})).state).toBe('unknown');
    expect(milestoneStatus(SPIRIT_TREE, levels({ construction: 80 })).state).toBe('unknown');
    // A known level that is too low still locks it.
    expect(milestoneStatus(SPIRIT_TREE, levels({ construction: 50 })).state).toBe('locked');
    expect(nextUnlocks([SPIRIT_TREE], null, {})).toEqual([]);
  });

  it('lists the next unticked unlocks above the level, lowest first', () => {
    const rows = [row('a', 72), row('b', 47), row('c', 42), row('d', 47), row('e', 50)];
    const next = nextUnlocks(rows, 42, { [milestoneTickId('d')]: true }, 2);
    expect(next.map((r) => r.id)).toEqual(['b', 'e']);
  });

  it('counts built milestones by their permanent tick id', () => {
    expect(milestoneTickId('portal-nexus')).toBe('milestones-portal-nexus');
    expect(builtCount([row('a', 1), row('b', 2)], { 'milestones-a': true, b: true })).toBe(1);
  });
});
