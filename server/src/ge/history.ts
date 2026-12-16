/**
 * Long-run Bot watch signals for a handful of items at a time, from each item's own history:
 * - Multi-year low: Jagex's guide price (Weird Gloop) against its last three years.
 * - Volume glut / Supply gone: this week's daily volume against the item's one-year median, from
 *   the Wiki's daily series. Weird Gloop's volumes are not used: from October 2026 they drop
 *   for every item at once, a reporting change rather than a market one.
 *
 * Each item costs two requests (both cached for hours), so callers ask for the rows on screen,
 * never the whole market.
 */
import type { BotSignal } from './botWatch.js';
import type { ExchangeHistorySource, GuidePricePoint } from '../sources/exchange.js';
import { DAY_SECONDS, type PricePoint, type PricesSource } from '../sources/prices.js';

/** Most items per request. */
export const MAX_HISTORY_ITEMS = 60;
const HISTORY_CONCURRENCY = 4;

/** Multi-year low: the price is at or below this share of the last three years' prices. */
export const LOW_PERCENTILE = 0.1;
export const LOW_YEARS = 3;
/** ...and the history must go back at least this far, or "multi-year" means nothing. */
export const LOW_MIN_HISTORY_YEARS = 2;
/** Volume glut: this week's daily volume is at least this many times the year's median. */
export const GLUT_RATIO = 2;
/** Supply gone: this week's daily volume is at most this share of the year's median. */
export const GONE_RATIO = 0.5;
/** Days of daily volume needed for a meaningful median. */
const MIN_MEDIAN_DAYS = 60;
const WEEK = 7;
const YEAR_SECONDS = 365 * DAY_SECONDS;

export interface HistorySignalsModel {
  itemId: number;
  /** Share of the last three years' guide prices at or below the latest one (0-1). */
  percentile: number | null;
  /** Lowest guide price in the last three years, in gp. */
  low: number | null;
  /** Highest guide price in the last three years, in gp. */
  high: number | null;
  /** This week's average daily volume / the median daily volume over the year before it. */
  volumeRatio: number | null;
  /** This week's average price against the week a month earlier (negative: falling). */
  trend: number | null;
  signals: BotSignal[];
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const volumeOf = (p: PricePoint) => (p.highVolume ?? 0) + (p.lowVolume ?? 0);
const midOf = (p: PricePoint) =>
  p.avgHigh != null && p.avgLow != null ? (p.avgHigh + p.avgLow) / 2 : (p.avgHigh ?? p.avgLow);
const meanMid = (pts: PricePoint[]) => {
  const xs = pts.flatMap((p) => midOf(p) ?? []);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
};

/** Pure: the signals for one item from its daily series (oldest first) and guide history. */
export function historySignals(
  itemId: number,
  daily: PricePoint[],
  guide: GuidePricePoint[],
  nowMs: number,
): HistorySignalsModel {
  const now = nowMs / 1000;

  // Multi-year low, from guide prices.
  const window = guide.filter((g) => g.timestamp >= now - LOW_YEARS * YEAR_SECONDS);
  const latest = guide[guide.length - 1];
  const longEnough =
    guide.length > 0 && guide[0]!.timestamp <= now - LOW_MIN_HISTORY_YEARS * YEAR_SECONDS;
  const percentile =
    latest && window.length && longEnough
      ? window.filter((g) => g.price <= latest.price).length / window.length
      : null;
  const prices = window.map((g) => g.price);

  // Volume against the year, from the Wiki's daily series.
  const recent = daily.slice(-WEEK);
  const before = daily.slice(0, -WEEK);
  const baseVolume = before.length >= MIN_MEDIAN_DAYS ? median(before.map(volumeOf)) : null;
  const volumeRatio =
    baseVolume && recent.length
      ? recent.reduce((a, p) => a + volumeOf(p), 0) / recent.length / baseVolume
      : null;
  const monthAgo = daily.slice(-(30 + WEEK), -30);
  const nowMid = meanMid(recent);
  const thenMid = meanMid(monthAgo);
  const trend = nowMid != null && thenMid ? nowMid / thenMid - 1 : null;

  const signals: BotSignal[] = [];
  if (percentile != null && percentile <= LOW_PERCENTILE) signals.push('MULTI_YEAR_LOW');
  if (volumeRatio != null && trend != null) {
    if (volumeRatio >= GLUT_RATIO && trend < 0) signals.push('VOLUME_GLUT');
    if (volumeRatio <= GONE_RATIO && trend > 0) signals.push('SUPPLY_GONE');
  }
  return {
    itemId,
    percentile,
    low: prices.length ? Math.min(...prices) : null,
    high: prices.length ? Math.max(...prices) : null,
    volumeRatio,
    trend,
    signals,
  };
}

/** Signals for up to MAX_HISTORY_ITEMS items. An item whose history fails comes back empty. */
export async function botWatchHistory(
  itemIds: number[],
  prices: PricesSource,
  exchange: ExchangeHistorySource,
  nowMs: number = Date.now(),
): Promise<HistorySignalsModel[]> {
  const ids = [...new Set(itemIds.filter((id) => Number.isInteger(id) && id >= 0))].slice(
    0,
    MAX_HISTORY_ITEMS,
  );
  const out: HistorySignalsModel[] = new Array(ids.length);
  let next = 0;
  const worker = async () => {
    while (next < ids.length) {
      const i = next++;
      const id = ids[i]!;
      const [daily, guide] = await Promise.all([
        prices.series(id, 'YEAR').catch(() => []),
        exchange.history(id).catch(() => []),
      ]);
      out[i] = historySignals(id, daily, guide, nowMs);
    }
  };
  await Promise.all(Array.from({ length: Math.min(HISTORY_CONCURRENCY, ids.length) }, worker));
  return out;
}
