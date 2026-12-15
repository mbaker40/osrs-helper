import { describe, expect, it } from 'vitest';
import {
  basePoints,
  pointsForTask,
  runTasks,
  strategiesFor,
  tasksToGoal,
  type PointMasterLike,
  type PointRules,
} from './points';

// Figures from the tables and examples on the Wiki's "Slayer reward point" page.
const RULES: PointRules = {
  tasksWithoutPoints: 4,
  milestones: [
    { every: 10, multiplier: 5 },
    { every: 50, multiplier: 15 },
    { every: 100, multiplier: 25 },
    { every: 250, multiplier: 35 },
    { every: 1000, multiplier: 50 },
  ],
};
const NO_WAIT: PointRules = { ...RULES, tasksWithoutPoints: 0 };
const m = (id: string, points: number, over: Partial<PointMasterLike> = {}): PointMasterLike => ({
  id,
  name: id,
  points,
  streak: 'shared',
  ...over,
});
const konar = m('konar', 18, { diaryPoints: 20 });
const krystilia = m('krystilia', 25, { streak: 'own' });
const MASTERS = [m('turael', 0), m('mazchna', 6), konar, krystilia];
const strategy = (best: PointMasterLike, id: string, base = best.points) =>
  strategiesFor(best, base, MASTERS).find((s) => s.id === id)!;

describe('points per task', () => {
  it("match the Wiki's table, with only the biggest bonus on a shared milestone", () => {
    const row = (base: number) =>
      [7, 10, 50, 100, 250, 1000].map((n) => pointsForTask(n, base, RULES));
    expect(row(6)).toEqual([6, 30, 90, 150, 210, 300]);
    expect(row(12)).toEqual([12, 60, 180, 300, 420, 600]);
    expect(row(15)).toEqual([15, 75, 225, 375, 525, 750]);
    expect(row(18)).toEqual([18, 90, 270, 450, 630, 900]);
    expect(row(25)).toEqual([25, 125, 375, 625, 875, 1250]);
    expect(pointsForTask(500, 18, RULES)).toBe(630);
  });

  it('are none for the first four tasks', () => {
    expect([1, 4, 5].map((n) => pointsForTask(n, 15, RULES))).toEqual([0, 0, 15]);
  });

  it('use the diary figure only when the diary is done', () => {
    expect(basePoints(konar, true)).toBe(20);
    expect(basePoints(konar, false)).toBe(18);
    expect(basePoints(krystilia, true)).toBe(25);
  });
});

describe('strategies', () => {
  it("give the Wiki's 44,375 points for 1,000 tasks from Krystilia", () => {
    // The page leaves the first tasks' rule out of this figure.
    expect(runTasks(strategy(krystilia, 'all'), 0, 1000, NO_WAIT).earned).toBe(44375);
    expect(runTasks(strategy(krystilia, 'all'), 0, 1000, RULES).earned).toBe(44275);
  });

  it('cannot mix Krystilia with other masters', () => {
    expect(strategiesFor(krystilia, 25, MASTERS).map((s) => s.id)).toEqual(['all']);
  });

  it("take six tasks from Turael and the 60th from Konar after a streak of 53, as the Wiki's example", () => {
    const plan = tasksToGoal(strategy(konar, 'turael-10'), 53, 0, 90, RULES);
    expect(plan).toEqual({
      tasks: 7,
      earned: 90,
      byMaster: [
        { master: 'konar', tasks: 1 },
        { master: 'turael', tasks: 6 },
      ],
    });
  });

  it('give 120 more points per 50 when Mazchna does the 10th to 40th', () => {
    const using = runTasks(strategy(konar, 'turael-mazchna-50'), 50, 50, RULES);
    expect(using.byMaster).toEqual([
      { master: 'konar', tasks: 1 },
      { master: 'mazchna', tasks: 4 },
      { master: 'turael', tasks: 45 },
    ]);
    expect(using.earned - pointsForTask(100, 18, RULES)).toBe(120);
  });

  it("give the Wiki's 660 points for 49 tasks from Mazchna and the 50th from Konar", () => {
    expect(runTasks(strategy(konar, 'mazchna-50'), 0, 50, NO_WAIT).earned).toBe(660);
  });

  it('reach a goal in the fewest tasks', () => {
    const all = strategy(konar, 'all');
    expect(tasksToGoal(all, 0, 0, 100, RULES)!.tasks).toBe(10);
    expect(tasksToGoal(all, 0, 100, 100, RULES)).toEqual({ tasks: 0, earned: 0, byMaster: [] });
    const turael = strategiesFor(MASTERS[0]!, 0, MASTERS)[0]!;
    expect(tasksToGoal(turael, 0, 0, 100, RULES)).toBeNull();
  });
});
