import { describe, expect, it } from 'vitest';
import { formatScore, ratingLines, ratingSummary, type ItemRating } from './ratings';

const rating = (extra: Partial<ItemRating> = {}): ItemRating => ({
  itemId: 1,
  rating: 'HOLD',
  unrated: null,
  score: 0,
  reasons: [],
  hasRange: true,
  weekChange: -0.08,
  dayChange: 0.01,
  volumeVsNormal: 2.5,
  relativePosition: 0.08,
  related: [],
  season: null,
  seasonDays: 21,
  ...extra,
});

describe('ratings', () => {
  it('explains each band', () => {
    expect(ratingSummary(rating())).toBe('Nothing points either way.');
    expect(ratingSummary(rating({ reasons: ['LOW_IN_RANGE', 'FALLING'] }))).toBe(
      '1 reason to rise, 1 to fall: they cancel out.',
    );
    expect(ratingSummary(rating({ reasons: ['RISING'] }))).toMatch(/lead of one is not enough/);
    expect(ratingSummary(rating({ rating: 'BUY', reasons: ['RISING', 'LOW_IN_RANGE'] }))).toBe(
      '2 reasons to rise, 0 to fall.',
    );
    expect(ratingSummary(rating({ rating: null, unrated: 'THIN_MARKET' }))).toMatch(/Thin market/);
  });

  it('gives each reason its measurement, reasons to rise first', () => {
    const lines = ratingLines(rating({ reasons: ['VOLUME_GLUT', 'FALLING', 'LOW_IN_RANGE'] }));
    expect(lines.map((l) => [l.label, l.tailwind])).toEqual([
      ['Low in range', true],
      ['Falling', false],
      ['Volume glut', false],
    ]);
    expect(lines[0]!.evidence).toMatch(/^8th percentile/);
    expect(lines[1]!.evidence).toMatch(/24 hours, .*7 days/);
    expect(lines[2]!.evidence).toMatch(/^2\.5×/);
  });

  it('signs scores', () => {
    expect([2, 0, -3].map(formatScore)).toEqual(['+2', '0', '−3']);
  });
});
