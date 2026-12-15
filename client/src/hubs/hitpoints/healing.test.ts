import { describe, expect, it } from 'vitest';
import { filterKind, formatMinutes, healAt, regenPerMinute } from './healing';

const RATES = [
  { rapid: false, bracelet: false, dream: false, perMinute: 1 },
  { rapid: true, bracelet: true, dream: false, perMinute: 4 },
];

describe('regenPerMinute', () => {
  it('finds the rate for the effects that are on', () => {
    expect(regenPerMinute(RATES, { rapid: true, bracelet: true, dream: false })).toBe(4);
    expect(regenPerMinute(RATES, { rapid: false, bracelet: false, dream: true })).toBeNull();
  });
});

describe('formatMinutes', () => {
  it('reads as a duration', () => {
    expect(formatMinutes(98)).toBe('1 h 38 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(24.5)).toBe('25 min');
    expect(formatMinutes(0.5)).toBe('30 sec');
    expect(formatMinutes(0)).toBe('0 sec');
  });
});

describe('healAt', () => {
  it('rounds the share of the level down', () => {
    expect(healAt({ flat: 3, percent: 15 }, 99)).toBe(17);
    expect(healAt({ flat: 3, percent: 15 }, 20)).toBe(6);
    expect(healAt({ flat: 2, percent: 25 }, 99)).toBe(26);
  });
  it('needs a level only when the amount depends on one', () => {
    expect(healAt({ flat: 7, percent: 0 }, null)).toBe(7);
    expect(healAt({ flat: 3, percent: 15 }, null)).toBeNull();
    expect(healAt(null, 99)).toBeNull();
  });
});

describe('filterKind', () => {
  it('keeps one kind, or all', () => {
    const rows = [{ kind: 'LEECH' as const }, { kind: 'PLACE' as const }];
    expect(filterKind(rows, 'ALL')).toHaveLength(2);
    expect(filterKind(rows, 'PLACE')).toEqual([{ kind: 'PLACE' }]);
  });
});
