import { describe, expect, it } from 'vitest';
import {
  bandProgress,
  bandStatus,
  currentBandIndex,
  formatHours,
  formatHoursRange,
  goalCalc,
  type CalcLine,
} from './calc';
import { xpForLevel } from './xp';

const bands = [
  { fromLevel: 1, toLevel: 19 },
  { fromLevel: 19, toLevel: 38 },
  { fromLevel: 38, toLevel: 99 },
];

describe('bandStatus', () => {
  it('treats the end level as the next band', () => {
    expect(bandStatus(bands[0]!, 18)).toBe('current');
    expect(bandStatus(bands[0]!, 19)).toBe('done');
    expect(bandStatus(bands[1]!, 19)).toBe('current');
    expect(bandStatus(bands[2]!, 19)).toBe('upcoming');
    expect(bandStatus(bands[2]!, 99)).toBe('done');
  });
});

describe('currentBandIndex', () => {
  it('finds the band containing the level', () => {
    expect(currentBandIndex(bands, 1)).toBe(0);
    expect(currentBandIndex(bands, 50)).toBe(2);
  });
  it('is -1 when everything is done or there are no bands', () => {
    expect(currentBandIndex(bands, 99)).toBe(-1);
    expect(currentBandIndex([], 5)).toBe(-1);
  });
  it('falls forward to the next band across a gap', () => {
    const gappy = [
      { fromLevel: 50, toLevel: 99 },
      { fromLevel: 1, toLevel: 10 },
      { fromLevel: 20, toLevel: 50 },
    ];
    expect(currentBandIndex(gappy, 15)).toBe(2);
  });
});

describe('bandProgress', () => {
  it('gives xp left and an hours range (fast rate first)', () => {
    const xp = xpForLevel(30);
    const p = bandProgress(bands[1]!, xp, 10_000, 20_000);
    expect(p.xpRemaining).toBe(xpForLevel(38) - xp);
    expect(p.hoursLow).toBeCloseTo(p.xpRemaining / 20_000);
    expect(p.hoursHigh).toBeCloseTo(p.xpRemaining / 10_000);
  });
  it('uses the one rate it has, and none when there is none', () => {
    const one = bandProgress(bands[1]!, xpForLevel(30), null, 20_000);
    expect(one.hoursLow).toBe(one.hoursHigh);
    const none = bandProgress(bands[1]!, xpForLevel(30), null, 0);
    expect(none.hoursLow).toBeNull();
    expect(none.hoursHigh).toBeNull();
  });
  it('never goes negative past the band', () => {
    expect(bandProgress(bands[0]!, xpForLevel(50), 1, 1).xpRemaining).toBe(0);
  });
});

describe('formatHours', () => {
  it('formats minutes, decimals and large values', () => {
    expect(formatHours(0)).toBe('0 min');
    expect(formatHours(0.4)).toBe('24 min');
    expect(formatHours(0.001)).toBe('1 min');
    expect(formatHours(12.34)).toBe('12.3 h');
    expect(formatHours(5)).toBe('5 h');
    expect(formatHours(1234.5)).toBe('1,235 h');
  });
  it('formats ranges', () => {
    expect(formatHoursRange(null, null)).toBeNull();
    expect(formatHoursRange(2, 2)).toBe('2 h');
    expect(formatHoursRange(1.5, 2)).toBe('1.5–2 h');
    expect(formatHoursRange(0.5, 2)).toBe('30 min – 2 h');
    expect(formatHoursRange(null, 3)).toBe('3 h');
  });
});

const line = (
  item: string,
  quantity: number,
  unitPrice: number | null,
  itemId: number | null = 1,
): CalcLine => ({
  item,
  itemId,
  quantity,
  unitPrice,
});

describe('goalCalc', () => {
  it('counts whole actions and totals inputs and outputs', () => {
    const r = goalCalc(
      {
        xp: 100,
        inputs: [line('Herb', 1, 500), line('Vial', 1, 5)],
        outputs: [line('Potion', 1, 700)],
      },
      0,
      1_050,
    );
    expect(r.xpNeeded).toBe(1_050);
    expect(r.actions).toBe(11);
    expect(r.totalXp).toBe(1_100);
    expect(r.inputs[0]!.totalQuantity).toBe(11);
    expect(r.inputCost).toBe(11 * 505);
    expect(r.outputValue).toBe(11 * 700);
    expect(r.net).toBe(11 * 195);
    expect(r.missingPrices).toEqual([]);
    expect(r.unknown).toBeNull();
  });
  it('needs nothing when the goal is already reached', () => {
    const r = goalCalc({ xp: 50, inputs: [line('Ore', 1, 10)], outputs: [] }, 5_000, 4_000);
    expect(r.xpNeeded).toBe(0);
    expect(r.actions).toBe(0);
    expect(r.net).toBe(-0 + 0);
  });
  it('says so when xp varies', () => {
    const r = goalCalc({ xp: null, inputs: [line('Ore', 2, 10)], outputs: [] }, 0, 1_000);
    expect(r.unknown).toBe('xp-varies');
    expect(r.actions).toBeNull();
    expect(r.totalXp).toBeNull();
    expect(r.inputs[0]!.totalQuantity).toBeNull();
    expect(r.net).toBeNull();
  });
  it('says so when the action gives no xp', () => {
    expect(goalCalc({ xp: 0, inputs: [], outputs: [] }, 0, 1_000).unknown).toBe('no-xp');
  });
  it('lists tradeable items with no price and leaves them out of the totals', () => {
    const r = goalCalc(
      {
        xp: 10,
        inputs: [line('Herb', 1, null), line('Vial', 1, 5), line('Herb', 1, null)],
        outputs: [line('Paste', 30, null, null)],
      },
      0,
      100,
    );
    expect(r.missingPrices).toEqual(['Herb']);
    expect(r.inputCost).toBe(50);
    // An untradeable output is worth nothing and is not "missing".
    expect(r.outputValue).toBe(0);
    expect(r.outputs[0]!.missingPrice).toBe(false);
    expect(r.net).toBe(-50);
  });
  it('handles fractional xp per action', () => {
    expect(goalCalc({ xp: 80.5, inputs: [], outputs: [] }, 0, 161).actions).toBe(2);
    expect(goalCalc({ xp: 80.5, inputs: [], outputs: [] }, 0, 162).actions).toBe(3);
  });
});
