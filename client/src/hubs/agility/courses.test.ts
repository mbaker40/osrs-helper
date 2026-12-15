import { describe, expect, it } from 'vitest';
import { courseProgress, formatRange, marksReduced, type CourseLike } from './courses';

const rate = (low: number, high: number, constant = false, variant: string | null = null) => ({
  low,
  high,
  constant,
  variant,
});
const DRAYNOR = { name: 'Draynor', level: 1, xpPerHourHigh: 10000, marks: [rate(10, 13.8)] };
const PYRAMID = { name: 'Pyramid', level: 30, xpPerHourHigh: 44750, marks: [] };
const CANIFIS = { name: 'Canifis', level: 40, xpPerHourHigh: 19200, marks: [rate(16, 18, true)] };
const SEERS = {
  name: 'Seers',
  level: 60,
  xpPerHourHigh: 45600,
  marks: [rate(11, 13.8), rate(14, 16.6, false, 'hard diary')],
};
const WYRM = { name: 'Wyrm', level: 62, xpPerHourHigh: null, marks: [rate(17, 18, true)] };
const COURSES: CourseLike[] = [DRAYNOR, PYRAMID, CANIFIS, SEERS, WYRM];

describe('marksReduced', () => {
  it('starts exactly 20 levels above the requirement', () => {
    expect(marksReduced(DRAYNOR, 20)).toBe(false);
    expect(marksReduced(DRAYNOR, 21)).toBe(true);
  });

  it('never applies to a constant rate, a course without marks or an unknown level', () => {
    expect(marksReduced(CANIFIS, 99)).toBe(false);
    expect(marksReduced(PYRAMID, 99)).toBe(false);
    expect(marksReduced(DRAYNOR, null)).toBe(false);
  });
});

describe('courseProgress', () => {
  it('finds the best open courses and the next one', () => {
    expect(courseProgress(COURSES, 1)).toEqual({
      open: 1,
      bestXp: DRAYNOR,
      bestMarks: DRAYNOR,
      next: [PYRAMID],
    });
    expect(courseProgress(COURSES, 60)).toEqual({
      open: 4,
      bestXp: SEERS,
      bestMarks: CANIFIS,
      next: [WYRM],
    });
  });

  it('leaves dropped rates out of the best marks', () => {
    expect(courseProgress(COURSES, 35).bestMarks).toBeNull();
  });

  it('breaks a tie on the top rate by the lower end', () => {
    expect(courseProgress(COURSES, 62).bestMarks).toBe(WYRM);
  });

  it('ignores courses with no XP figure, and has no next course at the top', () => {
    expect(courseProgress(COURSES, 99)).toMatchObject({ open: 5, bestXp: SEERS, next: [] });
    expect(courseProgress([], 50)).toEqual({ open: 0, bestXp: null, bestMarks: null, next: [] });
  });
});

describe('formatRange', () => {
  it('writes one figure or a range', () => {
    expect(formatRange(45600, 45600)).toBe('45,600');
    expect(formatRange(10, 13.8)).toBe('10–13.8');
    expect(formatRange(null, 8)).toBe('8');
    expect(formatRange(null, null)).toBeNull();
  });
});
