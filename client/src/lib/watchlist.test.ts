import { describe, expect, it } from 'vitest';
import {
  fromLog,
  percentileLabel,
  reasonDetail,
  REASONS,
  seasonSpan,
  seasonSummary,
  sortReasons,
  type WatchRow,
} from './watchlist';

const row = (extra: Partial<WatchRow> = {}): WatchRow =>
  ({
    itemId: 1,
    name: 'Thing',
    rangePosition: 0.02,
    relativePosition: 0.083,
    volumeVsNormal: 0.42,
    related: [{ itemId: 2, name: 'Other', change: 0.12 }],
    season: {
      start: '12-16',
      meanExcess: Math.log(1.08),
      agreeing: 9,
      years: 10,
      perYear: [],
    },
    ...extra,
  }) as WatchRow;

describe('watchlist helpers', () => {
  it('labels percentiles as ordinals', () => {
    expect(percentileLabel(0.083)).toBe('8th');
    expect(percentileLabel(0.01)).toBe('1st');
    expect(percentileLabel(0.22)).toBe('22nd');
    expect(percentileLabel(0.113)).toBe('11th');
    expect(percentileLabel(0.93)).toBe('93rd');
  });

  it('turns log moves into percentages and windows into dates', () => {
    expect(fromLog(Math.log(0.75))).toBeCloseTo(-0.25);
    const span = seasonSpan('12-16', 21);
    expect(span).toMatch(/Dec/);
    expect(span.split(' – ')[1]).toMatch(/Jan/);
    expect(span).toMatch(/\b16\b.*\b6\b/);
    expect(seasonSummary(row().season!)).toBe('+8.0% vs market, 9 of 10 years');
  });

  it('gives each reason its evidence', () => {
    expect(reasonDetail(row(), 'LOW_IN_RANGE', 21)).toBeNull();
    expect(reasonDetail(row(), 'BOTTED_DIP', 21)).toBe('a ban wave would cut supply');
    expect(reasonDetail(row(), 'SUPPLY_GONE', 21)).toBe("0.4× a typical day's volume");
    expect(reasonDetail(row(), 'RELATED_RISING', 21)).toBe('Other +12.0%');
    expect(reasonDetail(row(), 'SEASONAL_TAILWIND', 21)).toMatch(/: \+8\.0% vs market/);
    expect(reasonDetail(row(), 'RISING', 21)).toBeNull();
  });

  it('orders reasons tailwinds first', () => {
    expect(sortReasons(['FADING', 'LOW_IN_RANGE', 'HIGH_IN_RANGE', 'RISING'])).toEqual([
      'LOW_IN_RANGE',
      'RISING',
      'HIGH_IN_RANGE',
      'FADING',
    ]);
    const order = Object.values(REASONS).map((r) => r.tailwind);
    expect(order.indexOf(false)).toBe(order.lastIndexOf(true) + 1);
  });
});
