/** XP and reward rolls for a Wintertodt game, and games to a goal. Pure: no React, no store. */
import { MAX_LEVEL, levelForXp, xpForLevel } from '../../lib/xp';

export interface ActionLike {
  id: string;
  skill?: string | null;
  multiplier?: number | null;
  points?: number | null;
}
export interface Threshold {
  points: number;
  rolls: number;
}
/** What goes into the brazier. */
export type Fuel = 'feed-root' | 'feed-kindling';

/**
 * Tick id saved in `profile.done.firemaking`. Permanent once shipped: it comes from the Wiki item
 * name (the row id).
 */
export const wintertodtTickId = (uniqueId: string) => `wintertodt-${uniqueId}`;

/** XP for one action. Null when the action gives none or the level is unknown. */
export const actionXp = (action: ActionLike, level: number | null): number | null =>
  action.multiplier == null || level == null ? null : action.multiplier * level;

export interface GameShape {
  /** Roots or kindling needed to reach the points after lighting one brazier. */
  feeds: number;
  /** Firemaking XP for the game is this times the level. */
  multiplier: number;
}

/**
 * The plainest game that reaches `points`: light one brazier, then feed one kind of fuel. Null
 * when the tables lack a figure it needs.
 */
export function gameShape(
  actions: readonly ActionLike[],
  points: number,
  fuel: Fuel,
): GameShape | null {
  const find = (id: string) => actions.find((a) => a.id === id);
  const light = find('light-brazier');
  const feed = find(fuel);
  const win = find('win');
  if (
    light?.multiplier == null ||
    light.points == null ||
    feed?.multiplier == null ||
    !feed.points ||
    win?.multiplier == null
  )
    return null;
  const feeds = Math.max(0, Math.ceil((points - light.points) / feed.points));
  return { feeds, multiplier: light.multiplier + feeds * feed.multiplier + win.multiplier };
}

/** Reward rolls on average: points between two thresholds give that share of the next roll. */
export function averageRolls(thresholds: readonly Threshold[], points: number): number | null {
  const [a, b] = thresholds;
  if (!a || !b) return null;
  if (points < a.points) return 0;
  return a.rolls + ((points - a.points) * (b.rolls - a.rolls)) / (b.points - a.points);
}

/**
 * Whole games from an XP total to a goal level, at the XP of the level each game starts on. Null
 * below the level the fight needs.
 */
export function gamesToGoal(
  fromXp: number,
  goalLevel: number,
  multiplier: number,
  requiredLevel: number,
): number | null {
  if (levelForXp(fromXp) < requiredLevel || !(multiplier > 0)) return null;
  const target = xpForLevel(Math.min(MAX_LEVEL, goalLevel));
  let xp = fromXp;
  let games = 0;
  while (xp < target) {
    xp += multiplier * levelForXp(xp);
    games++;
  }
  return games;
}
