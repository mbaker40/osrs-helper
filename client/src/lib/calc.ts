import { xpForLevel } from './xp';

/** Pure maths for the hub tabs: guide bands and the Actions goal calculator. */

/* ---------- guide bands ---------- */

export interface LevelBand {
  fromLevel: number;
  toLevel: number;
}

export type BandStatus = 'done' | 'current' | 'upcoming';

/** A band covers fromLevel up to (not including) toLevel: at toLevel you have moved on. */
export function bandStatus(band: LevelBand, level: number): BandStatus {
  if (level >= band.toLevel) return 'done';
  return level >= band.fromLevel ? 'current' : 'upcoming';
}

/**
 * Index of the band to do now: the first one containing `level`, else the first upcoming one
 * (a gap in the guide). -1 when there are no bands or every band is done.
 */
export function currentBandIndex(bands: readonly LevelBand[], level: number): number {
  const current = bands.findIndex((b) => bandStatus(b, level) === 'current');
  if (current >= 0) return current;
  let next = -1;
  bands.forEach((b, i) => {
    if (bandStatus(b, level) === 'upcoming' && (next < 0 || b.fromLevel < bands[next]!.fromLevel)) {
      next = i;
    }
  });
  return next;
}

export interface BandProgress {
  /** XP from `xp` to the band's end level; 0 when already past it. */
  xpRemaining: number;
  /** Hours at the high rate (the quickest); null without a rate. */
  hoursLow: number | null;
  /** Hours at the low rate (the slowest); null without a rate. */
  hoursHigh: number | null;
}

/** What is left of a band from `xp`, and how long that takes at the band's XP/hr range. */
export function bandProgress(
  band: LevelBand,
  xp: number,
  xpPerHourLow: number | null | undefined,
  xpPerHourHigh: number | null | undefined,
): BandProgress {
  const xpRemaining = Math.max(0, xpForLevel(band.toLevel) - xp);
  const lo = xpPerHourLow && xpPerHourLow > 0 ? xpPerHourLow : null;
  const hi = xpPerHourHigh && xpPerHourHigh > 0 ? xpPerHourHigh : null;
  const fast = hi ?? lo;
  const slow = lo ?? hi;
  return {
    xpRemaining,
    hoursLow: fast ? xpRemaining / fast : null,
    hoursHigh: slow ? xpRemaining / slow : null,
  };
}

/** 0.4 → "24 min", 12.34 → "12.3 h", 1234.5 → "1,235 h". */
export function formatHours(hours: number): string {
  if (!Number.isFinite(hours)) return '—';
  if (hours <= 0) return '0 min';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 100) return `${hours.toFixed(1).replace(/\.0$/, '')} h`;
  return `${Math.round(hours).toLocaleString('en-GB')} h`;
}

/** "1.5–2 h", or one figure when both ends format the same. Null when neither is known. */
export function formatHoursRange(low: number | null, high: number | null): string | null {
  if (low == null && high == null) return null;
  const a = formatHours((low ?? high)!);
  const b = formatHours((high ?? low)!);
  if (a === b) return a;
  // Share the unit when both ends have the same one: "1.5–2 h".
  const [an, au] = a.split(' ');
  const [, bu] = b.split(' ');
  return au === bu ? `${an}–${b}` : `${a} – ${b}`;
}

/* ---------- goal calculator ---------- */

export interface CalcLine {
  item: string;
  /** Null for something that cannot be traded (it has no price and is valued at nothing). */
  itemId: number | null;
  /** Quantity per action. */
  quantity: number;
  /** GP each. Null when no price is known. */
  unitPrice: number | null;
}

export interface CalcAction {
  /** XP per action. Null when it varies. */
  xp: number | null;
  inputs: readonly CalcLine[];
  outputs: readonly CalcLine[];
}

export interface CalcTotalLine extends CalcLine {
  /** Quantity over all the actions; null when the number of actions is unknown. */
  totalQuantity: number | null;
  /** totalQuantity × unitPrice; null when either is unknown. */
  total: number | null;
  /** A tradeable item with no price: its value is missing from the totals. */
  missingPrice: boolean;
}

export interface GoalCalc {
  /** XP between the starting XP and the goal; 0 when already there. */
  xpNeeded: number;
  /** Null when XP per action varies ("xp-varies") or the action gives none ("no-xp"). */
  actions: number | null;
  unknown: 'xp-varies' | 'no-xp' | null;
  /** XP actually gained by doing `actions` whole actions (at least xpNeeded). */
  totalXp: number | null;
  inputs: CalcTotalLine[];
  outputs: CalcTotalLine[];
  /** Sum of the priced input lines. */
  inputCost: number | null;
  /** Sum of the priced output lines. */
  outputValue: number | null;
  /** outputValue − inputCost: positive is profit, negative is cost. Excludes missing prices. */
  net: number | null;
  /** Names of tradeable items with no price. When not empty, the GP totals are incomplete. */
  missingPrices: string[];
}

function totals(lines: readonly CalcLine[], actions: number | null): CalcTotalLine[] {
  return lines.map((l) => {
    const totalQuantity = actions == null ? null : l.quantity * actions;
    return {
      ...l,
      totalQuantity,
      total: totalQuantity == null || l.unitPrice == null ? null : totalQuantity * l.unitPrice,
      missingPrice: l.itemId != null && l.unitPrice == null,
    };
  });
}

const sum = (lines: CalcTotalLine[]): number | null =>
  lines.some((l) => l.totalQuantity == null) ? null : lines.reduce((n, l) => n + (l.total ?? 0), 0);

/** What it takes to get from `fromXp` to `toXp` by repeating one action. */
export function goalCalc(action: CalcAction, fromXp: number, toXp: number): GoalCalc {
  const xpNeeded = Math.max(0, toXp - fromXp);
  const unknown = action.xp == null ? 'xp-varies' : action.xp <= 0 ? 'no-xp' : null;
  const actions = unknown ? null : Math.ceil(xpNeeded / action.xp!);
  const inputs = totals(action.inputs, actions);
  const outputs = totals(action.outputs, actions);
  const inputCost = sum(inputs);
  const outputValue = sum(outputs);
  return {
    xpNeeded,
    actions,
    unknown,
    totalXp: actions == null ? null : actions * action.xp!,
    inputs,
    outputs,
    inputCost,
    outputValue,
    net: inputCost == null || outputValue == null ? null : outputValue - inputCost,
    missingPrices: [
      ...new Set([...inputs, ...outputs].filter((l) => l.missingPrice).map((l) => l.item)),
    ],
  };
}
