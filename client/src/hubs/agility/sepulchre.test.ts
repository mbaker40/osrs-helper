import { describe, expect, it } from 'vitest';
import { sepulchreSummary, sepulchreTickId } from './sepulchre';

const REWARDS = [
  { id: 'hallowed-token', cost: 10 },
  { id: 'hallowed-ring', cost: 250 },
  { id: 'dark-acorn', cost: 3000 },
];

describe('sepulchreTickId', () => {
  it('prefixes the row id, which comes from the Wiki item name', () => {
    expect(sepulchreTickId('hallowed-ring')).toBe('sepulchre-hallowed-ring');
  });
});

describe('sepulchreSummary', () => {
  it('adds up the rows that are not ticked', () => {
    expect(sepulchreSummary(REWARDS, {})).toEqual({ owned: 0, total: 3, marksNeeded: 3260 });
    expect(sepulchreSummary(REWARDS, { 'sepulchre-dark-acorn': true })).toEqual({
      owned: 1,
      total: 3,
      marksNeeded: 260,
    });
  });

  it('ignores ticks that belong to something else, and copes with no rows', () => {
    expect(sepulchreSummary(REWARDS, { 'dark-acorn': true }).owned).toBe(0);
    expect(sepulchreSummary([], {})).toEqual({ owned: 0, total: 0, marksNeeded: 0 });
  });
});
