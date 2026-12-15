import { describe, expect, it } from 'vitest';
import { groupMilestones, levelsAwayText } from './milestones';

const ROWS = [
  { id: 'armour-40', level: 40 },
  { id: 'quests-40', level: 40 },
  { id: 'armour-42', level: 42 },
  { id: 'prayer-piety', level: 70 },
  { id: 'other-skill-mastery', level: 99 },
];

const states = (level: number | null) =>
  groupMilestones(ROWS, level).map((g) => [g.level, g.state, g.levelsAway]);

describe('groupMilestones', () => {
  it('groups rows by level in ascending order', () => {
    const groups = groupMilestones([...ROWS].reverse(), 1);
    expect(groups.map((g) => g.level)).toEqual([40, 42, 70, 99]);
    expect(groups[0]!.rows.map((r) => r.id).sort()).toEqual(['armour-40', 'quests-40']);
  });

  it('marks reached levels, exactly one next level, and the rest upcoming', () => {
    expect(states(40)).toEqual([
      [40, 'done', 0],
      [42, 'next', 2],
      [70, 'upcoming', 30],
      [99, 'upcoming', 59],
    ]);
    expect(states(1)[0]).toEqual([40, 'next', 39]);
  });

  it('has no next level once everything is reached', () => {
    expect(states(99).every(([, state]) => state === 'done')).toBe(true);
  });

  it('marks nothing when the level is unknown', () => {
    expect(states(null)).toEqual([
      [40, 'unknown', 0],
      [42, 'unknown', 0],
      [70, 'unknown', 0],
      [99, 'unknown', 0],
    ]);
  });
});

describe('levelsAwayText', () => {
  it('uses the singular for one level', () => {
    expect(levelsAwayText(1)).toBe('In 1 level');
    expect(levelsAwayText(12)).toBe('In 12 levels');
  });
});
