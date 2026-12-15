import { describe, expect, it } from 'vitest';
import {
  agilityLevel,
  matchesSearch,
  nextShortcuts,
  shortcutStatus,
  type LevelOf,
  type ShortcutLike,
} from './shortcuts';

const simple = (name: string, level: number): ShortcutLike => ({
  name,
  location: 'Falador',
  note: '',
  requirements: [{ label: null, reqs: [{ skill: 'agility', level }] }],
});
const RAFT: ShortcutLike = {
  name: 'Broken Raft',
  location: 'Over the River Lum to Al Kharid',
  note: 'South of Lumbridge.',
  requirements: [
    {
      label: 'grapple',
      reqs: [
        { skill: 'agility', level: 8 },
        { skill: 'strength', level: 19 },
        { skill: 'ranged', level: 37 },
      ],
    },
    { label: 'barehanded', reqs: [{ skill: 'agility', level: 48 }] },
  ],
};
const levels =
  (known: Record<string, number>): LevelOf =>
  (skill) =>
    known[skill] ?? null;

describe('shortcutStatus', () => {
  it('needs every skill in a set', () => {
    expect(shortcutStatus(RAFT, levels({ agility: 10, strength: 19, ranged: 37 }))).toEqual({
      kind: 'usable',
    });
    expect(shortcutStatus(RAFT, levels({ agility: 10, strength: 15, ranged: 30 }))).toEqual({
      kind: 'locked',
      missing: [
        { skill: 'strength', level: 19 },
        { skill: 'ranged', level: 37 },
      ],
      gap: 11,
    });
  });

  it('accepts either way, and reports the closest one', () => {
    expect(shortcutStatus(RAFT, levels({ agility: 48, strength: 1, ranged: 1 })).kind).toBe(
      'usable',
    );
    expect(shortcutStatus(RAFT, levels({ agility: 46, strength: 1, ranged: 1 }))).toEqual({
      kind: 'locked',
      missing: [{ skill: 'agility', level: 48 }],
      gap: 2,
    });
  });

  it('says unknown only when an unknown level decides it', () => {
    expect(shortcutStatus(simple('Wall', 1), levels({})).kind).toBe('unknown');
    expect(shortcutStatus(RAFT, levels({ agility: 10 })).kind).toBe('unknown');
    expect(shortcutStatus(RAFT, levels({ agility: 48 })).kind).toBe('usable');
    expect(shortcutStatus(RAFT, levels({ agility: 5 })).kind).toBe('locked');
  });
});

describe('nextShortcuts', () => {
  it('lists the closest locked shortcuts and skips usable ones', () => {
    const list = [simple('A', 5), RAFT, simple('B', 60), simple('C', 47)];
    const me = levels({ agility: 45, strength: 1, ranged: 1 });
    expect(nextShortcuts(list, me, 2)).toEqual([
      { shortcut: list[3], missing: [{ skill: 'agility', level: 47 }] },
      { shortcut: RAFT, missing: [{ skill: 'agility', level: 48 }] },
    ]);
    expect(nextShortcuts(list, levels({}), 2)).toEqual([]);
  });
});

describe('agilityLevel', () => {
  it('takes the lowest way in', () => expect(agilityLevel(RAFT)).toBe(8));
});

describe('matchesSearch', () => {
  it('finds every word across name, location and notes, in any case', () => {
    expect(matchesSearch(RAFT, ' lumbridge RAFT ')).toBe(true);
    expect(matchesSearch(RAFT, 'raft varrock')).toBe(false);
    expect(matchesSearch(RAFT, '')).toBe(true);
  });
});
