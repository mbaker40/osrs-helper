/**
 * Slayer reward points over a streak of tasks. Pure: no React, no store.
 *
 * The Wiki's rules ("Slayer reward point"): no points for the first four tasks of a streak, then
 * the master's points for each task, multiplied on every 10th, 50th, 100th, 250th and 1,000th.
 * Only the biggest bonus counts, and it belongs to the master who gave that task.
 */
export interface MilestoneLike {
  every: number;
  multiplier: number;
}
export interface PointRules {
  tasksWithoutPoints: number;
  milestones: readonly MilestoneLike[];
}
export interface PointMasterLike {
  id: string;
  name: string;
  points: number;
  diaryPoints?: number | null;
  streak: 'shared' | 'own' | 'none';
}

export const basePoints = (master: PointMasterLike, diaryDone: boolean) =>
  diaryDone && master.diaryPoints != null ? master.diaryPoints : master.points;

export function multiplierAt(task: number, milestones: readonly MilestoneLike[]): number {
  return milestones.reduce(
    (best, m) => (task % m.every === 0 ? Math.max(best, m.multiplier) : best),
    1,
  );
}

/** Points for the `task`th task of a streak, from a master who gives `base` a task. */
export function pointsForTask(task: number, base: number, rules: PointRules): number {
  return task <= rules.tasksWithoutPoints ? 0 : base * multiplierAt(task, rules.milestones);
}

/** Who to take each task from: the first step whose `every` divides the task number. */
export interface Strategy {
  id: string;
  label: string;
  steps: readonly { every: number; master: string; base: number }[];
}

const stepFor = (strategy: Strategy, task: number) =>
  strategy.steps.find((s) => task % s.every === 0)!;

/**
 * The Wiki's ways to collect points with this master: every task, or only the bonus tasks with
 * quicker tasks from Turael or Mazchna in between. A master with their own streak (Krystilia)
 * cannot be mixed with the others.
 */
export function strategiesFor(
  best: PointMasterLike,
  base: number,
  masters: readonly PointMasterLike[],
): Strategy[] {
  const every = (n: number, m: PointMasterLike, points = m.points) => ({
    every: n,
    master: m.name,
    base: points,
  });
  const out: Strategy[] = [
    { id: 'all', label: `Every task from ${best.name}`, steps: [every(1, best, base)] },
  ];
  if (best.streak !== 'shared') return out;
  const turael = masters.find((m) => m.id === 'turael');
  const mazchna = masters.find((m) => m.id === 'mazchna');
  if (turael && best.id !== turael.id)
    out.push({
      id: 'turael-10',
      label: `${turael.name}, every 10th from ${best.name}`,
      steps: [every(10, best, base), every(1, turael)],
    });
  if (mazchna && base > mazchna.points) {
    out.push({
      id: 'mazchna-10',
      label: `${mazchna.name}, every 10th from ${best.name}`,
      steps: [every(10, best, base), every(1, mazchna)],
    });
    if (turael)
      out.push({
        id: 'turael-mazchna-50',
        label: `${turael.name}, every 10th from ${mazchna.name}, every 50th from ${best.name}`,
        steps: [every(50, best, base), every(10, mazchna), every(1, turael)],
      });
    out.push({
      id: 'mazchna-50',
      label: `${mazchna.name}, every 50th from ${best.name}`,
      steps: [every(50, best, base), every(1, mazchna)],
    });
  }
  return out;
}

export interface PointPlan {
  tasks: number;
  earned: number;
  /** Tasks taken from each master, in the strategy's order. */
  byMaster: { master: string; tasks: number }[];
}

/** Plans stop here: no goal a player can set needs more. */
export const MAX_TASKS = 100_000;

/** Points from `tasks` more tasks after a streak of `streak`. */
export function runTasks(
  strategy: Strategy,
  streak: number,
  tasks: number,
  rules: PointRules,
): PointPlan {
  return run(strategy, streak, rules, (done) => done >= tasks)!;
}

/** The fewest tasks that take `points` to `goal`. Null when they never do. */
export function tasksToGoal(
  strategy: Strategy,
  streak: number,
  points: number,
  goal: number,
  rules: PointRules,
): PointPlan | null {
  if (points < goal && strategy.steps.every((s) => s.base === 0)) return null;
  return run(strategy, streak, rules, (_done, earned) => points + earned >= goal);
}

function run(
  strategy: Strategy,
  streak: number,
  rules: PointRules,
  finished: (done: number, earned: number) => boolean,
): PointPlan | null {
  const counts = new Map<string, number>();
  let earned = 0;
  let done = 0;
  while (!finished(done, earned)) {
    if (done >= MAX_TASKS) return null;
    done++;
    const step = stepFor(strategy, streak + done);
    earned += pointsForTask(streak + done, step.base, rules);
    counts.set(step.master, (counts.get(step.master) ?? 0) + 1);
  }
  return {
    tasks: done,
    earned,
    byMaster: strategy.steps
      .filter((s) => counts.has(s.master))
      .map((s) => ({ master: s.master, tasks: counts.get(s.master)! })),
  };
}
