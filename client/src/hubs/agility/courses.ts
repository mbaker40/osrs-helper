/** Courses against an Agility level for the Courses tab. Pure: no React, no store. */

export interface MarksLike {
  variant?: string | null;
  low: number;
  high: number;
  constant: boolean;
}
export interface CourseLike {
  name: string;
  level: number;
  xpPerHourHigh?: number | null;
  /** The ordinary rate first, then the diary rates. */
  marks: readonly MarksLike[];
}

/** At this many levels above a course's requirement its marks drop to 20% of the normal rate. */
export const MARKS_DROP_LEVELS = 20;

/**
 * True when the course's listed marks rate no longer holds at this level. Courses the Wiki
 * says keep their rate at every level (Canifis) never drop.
 */
export const marksReduced = (course: CourseLike, level: number | null): boolean =>
  level != null &&
  level >= course.level + MARKS_DROP_LEVELS &&
  course.marks.some((m) => !m.constant);

export interface CourseProgress<C extends CourseLike> {
  open: number;
  /** Open course with the highest XP per hour. */
  bestXp: C | null;
  /**
   * Open course with the highest marks per hour, by its first listed rate: diary rates need a
   * diary. Courses whose rate has dropped are left out, since the Wiki gives no reduced rate.
   */
  bestMarks: C | null;
  /** Every course at the lowest level above the player's. Empty when all are open. */
  next: C[];
}

export function courseProgress<C extends CourseLike>(
  courses: readonly C[],
  level: number,
): CourseProgress<C> {
  const open = courses.filter((c) => c.level <= level);
  const locked = courses.filter((c) => c.level > level);
  const nextLevel = Math.min(...locked.map((c) => c.level));
  let bestXp: C | null = null;
  let bestMarks: C | null = null;
  for (const c of open) {
    if (c.xpPerHourHigh != null && c.xpPerHourHigh > (bestXp?.xpPerHourHigh ?? 0)) bestXp = c;
    const rate = c.marks[0];
    if (!rate || marksReduced(c, level)) continue;
    const best = bestMarks?.marks[0];
    if (!best || rate.high > best.high || (rate.high === best.high && rate.low > best.low))
      bestMarks = c;
  }
  return {
    open: open.length,
    bestXp,
    bestMarks,
    next: locked.filter((c) => c.level === nextLevel),
  };
}

/** "45,600", or "10–13.8" for a range. Null when there is no figure. */
export function formatRange(
  low: number | null | undefined,
  high: number | null | undefined,
): string | null {
  const a = low ?? high;
  const b = high ?? low;
  if (a == null || b == null) return null;
  const text = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });
  return a === b ? text(a) : `${text(a)}–${text(b)}`;
}
