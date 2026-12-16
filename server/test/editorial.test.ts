import { describe, expect, it } from 'vitest';
import { validateGuide } from '../scripts/lib/editorial.js';
import type { GuideSnapshot, GuideStep } from '../src/snapshots/types.js';

const step = (fromLevel: number, toLevel: number, over: Partial<GuideStep> = {}): GuideStep => ({
  fromLevel,
  toLevel,
  method: 'Cook karambwan',
  requirements: [],
  xpPerHourLow: 100_000,
  xpPerHourHigh: 100_000,
  gpPerHour: null,
  notes: '',
  estimated: false,
  sourceUrl: 'https://oldschool.runescape.wiki/w/Pay-to-play_Cooking_training',
  ...over,
});

const guide = (tick?: GuideStep[]): GuideSnapshot => ({
  skill: 'cooking',
  writtenAt: '2026-12-16',
  tracks: { fast: [step(1, 99)], afk: [step(1, 99)], profit: [step(1, 99)], tick },
});

describe('validateGuide: tick track', () => {
  it('is optional', () => {
    expect(validateGuide(guide(), 'cooking')).toEqual([]);
    expect(validateGuide(guide([]), 'cooking')).toEqual([]);
  });

  it('allows gaps between bands', () => {
    expect(validateGuide(guide([step(1, 30), step(55, 70), step(80, 99)]), 'cooking')).toEqual(
      [],
    );
  });

  it('rejects overlapping or out-of-order bands', () => {
    const errors = validateGuide(guide([step(30, 60), step(50, 99)]), 'cooking');
    expect(errors).toEqual([expect.stringMatching(/^tick\[1\]: starts at 50, before 60/)]);
  });

  it('rejects a band past 99', () => {
    expect(validateGuide(guide([step(90, 100)]), 'cooking')).toEqual([
      expect.stringMatching(/^tick\[0\]: ends at 100/),
    ]);
  });

  it('needs a stated XP/hr on every band', () => {
    const errors = validateGuide(
      guide([step(30, 99, { xpPerHourLow: null, xpPerHourHigh: null, estimated: false })]),
      'cooking',
    );
    expect(errors).toEqual([expect.stringMatching(/needs a stated XP\/hr/)]);
  });
});
