/** The ways to make a bow, crossbow or shield, and what each is worth. Pure. */
import { buyCost, profitOf, saleValue, type TradeItem } from './trade';

export type StepKind = 'cut' | 'limbs' | 'string';
/** One stage on its own, or every stage from the log. */
export type Way = StepKind | 'all';

export const WAY_LABEL: Record<Way, string> = {
  cut: 'Cut only',
  limbs: 'Add limbs only',
  string: 'String only',
  all: 'Every step',
};

export interface BowStep {
  kind: StepKind;
  xp: number;
  inputs: readonly TradeItem[];
  output: TradeItem;
}

/** What has to be bought for one stage: its inputs less what the other stages make. */
export function stepMaterials(steps: readonly BowStep[], kind: StepKind): TradeItem[] | null {
  const made = new Set(steps.map((s) => s.output.item));
  const step = steps.find((s) => s.kind === kind);
  return step ? step.inputs.filter((i) => !made.has(i.item)) : null;
}

export interface WayFigures {
  way: Way;
  /** XP for one item. */
  xp: number;
  /** What has to be bought for one; stages made along the way are not. */
  inputs: TradeItem[];
  cost: number | null;
  value: number | null;
  profit: number | null;
}

/** XP, cost, value and profit for one item made each way. "Every step" needs two stages. */
export function waysToMake(steps: readonly BowStep[]): Partial<Record<Way, WayFigures>> {
  const figures = (way: Way, used: readonly BowStep[]): WayFigures => {
    const made = new Set(used.map((s) => s.output.item));
    const inputs = used.flatMap((s) => s.inputs).filter((i) => !made.has(i.item));
    const cost = buyCost(inputs);
    const value = saleValue(used[used.length - 1]!.output);
    return {
      way,
      xp: Number(used.reduce((n, s) => n + s.xp, 0).toFixed(1)),
      inputs,
      cost,
      value,
      profit: profitOf(value, cost),
    };
  };
  const ways: Partial<Record<Way, WayFigures>> = {};
  for (const s of steps) ways[s.kind] = figures(s.kind, [s]);
  if (steps.length > 1) ways.all = figures('all', steps);
  return ways;
}

/** The way that does the most: every step, or the cut for something made in one stage. */
export const fullWay = (ways: Partial<Record<Way, WayFigures>>): WayFigures | null =>
  ways.all ?? ways.cut ?? null;
