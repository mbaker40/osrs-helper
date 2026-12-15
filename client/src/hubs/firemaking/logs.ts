/** What burning a log costs, and logs to a goal level. Pure: no React, no store. */
import { xpForLevel } from '../../lib/xp';

export interface LogLike {
  level: number;
  xp: number;
  price?: { high?: number | null } | null;
}

/** GP for one XP at the instant-buy price. Null without a price. */
export const logGpPerXp = (log: LogLike): number | null =>
  log.price?.high == null ? null : log.price.high / log.xp;

/** The most XP per log the player can burn; null when the level is unknown. */
export function bestLog<T extends LogLike>(logs: readonly T[], level: number | null): T | null {
  if (level == null) return null;
  return logs
    .filter((l) => l.level <= level)
    .reduce<T | null>((best, l) => (best == null || l.xp > best.xp ? l : best), null);
}

export interface LogPlan {
  xpNeeded: number;
  /** Whole logs; 0 when the goal is already reached. */
  logs: number;
  /** Every log at the latest price. Null without a price. */
  cost: number | null;
  /** Hours on a campfire: tended at once each time, and with little effort. Null without a rate. */
  campfireHoursLow: number | null;
  campfireHoursHigh: number | null;
}

export function planLogs(
  fromXp: number,
  goalLevel: number,
  log: LogLike & { campfireXpPerHourLow?: number | null; campfireXpPerHourHigh?: number | null },
): LogPlan {
  const xpNeeded = Math.max(0, xpForLevel(goalLevel) - fromXp);
  const logs = Math.ceil(xpNeeded / log.xp);
  const hours = (xpPerHour: number | null | undefined) =>
    xpPerHour ? (logs * log.xp) / xpPerHour : null;
  return {
    xpNeeded,
    logs,
    cost: log.price?.high == null ? null : logs * log.price.high,
    campfireHoursLow: hours(log.campfireXpPerHourHigh),
    campfireHoursHigh: hours(log.campfireXpPerHourLow),
  };
}
