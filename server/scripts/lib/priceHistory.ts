/**
 * Pure functions behind `pnpm sync:history`: each item's three-year price range, its typical daily
 * volume, and the calendar windows in which it has moved the same way against the market in
 * almost every year. Nothing here touches the network.
 */
import type {
  PriceHistoryItem,
  PriceHistorySnapshot,
  SeasonalWindow,
} from '../../src/snapshots/types.js';

/** Items kept: the most gp traded a day, from the Wiki's last 24 hours. */
export const UNIVERSE_SIZE = 500;
/** The price range covers this many years... */
export const RANGE_YEARS = 3;
/** ...and needs at least this much history, or "low for three years" means nothing. */
export const MIN_RANGE_YEARS = 2;
/** Quantile steps: 0%, 5%, ..., 100%. */
export const QUANTILE_STEPS = 20;
/** Days in a seasonal window. Windows start on the 1st and 16th of each month. */
export const SEASON_DAYS = 21;
/** Most recent years tested per window. */
export const SEASON_YEARS = 10;
/** A window is kept with at least this many years of prices... */
export const SEASON_MIN_YEARS = 8;
/** ...at most this many years moving against the rest... */
export const SEASON_MAX_AGAINST = 1;
/** ...the most recent this many all agreeing... */
export const SEASON_RECENT_YEARS = 3;
/** ...and a mean excess move at least this large (log, about 5%). */
export const SEASON_MIN_MOVE = 0.05;
/** A price on a window's first or last day may be this many days older (guide prices have gaps). */
export const PRICE_LOOKBACK_DAYS = 14;
/** The market median needs at least this many items in a window. */
const MIN_MARKET_ITEMS = 20;
/** Days at the end of the volume series left out of the median (the week being judged). */
const VOLUME_SKIP_DAYS = 7;
const MIN_VOLUME_DAYS = 60;

const DAY_MS = 86_400_000;
const YEAR_MS = 365 * DAY_MS;

/** Daily guide prices for one item, keyed by YYYY-MM-DD. */
export type DayPrices = Map<string, number>;

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Weird Gloop `/all?compress=true`: `{"<id>": [[ms, price, volume?], ...]}`. */
export function parseGuideRows(raw: unknown, id: number): DayPrices {
  const rows = (raw as Record<string, unknown> | null)?.[String(id)];
  const out: DayPrices = new Map();
  if (!Array.isArray(rows)) return out;
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const [ms, price] = row as unknown[];
    if (typeof ms === 'number' && typeof price === 'number' && price > 0)
      out.set(isoDay(ms), price);
  }
  return new Map([...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** The price on `day`, or the latest within PRICE_LOOKBACK_DAYS before it. */
export function priceOn(prices: DayPrices, dayMs: number): number | null {
  for (let k = 0; k <= PRICE_LOOKBACK_DAYS; k++) {
    const p = prices.get(isoDay(dayMs - k * DAY_MS));
    if (p != null) return p;
  }
  return null;
}

/** Linear-interpolated quantiles of `xs` at 0, 1/steps, ..., 1. */
export function quantiles(xs: readonly number[], steps = QUANTILE_STEPS): number[] {
  const s = [...xs].sort((a, b) => a - b);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const pos = (i / steps) * (s.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
  });
}

/** Quantiles of the last RANGE_YEARS of guide prices; null with under MIN_RANGE_YEARS of history. */
export function rangeQuantiles(prices: DayPrices, nowMs: number): number[] | null {
  const first = prices.keys().next().value;
  if (first == null || Date.parse(`${first}T00:00:00Z`) > nowMs - MIN_RANGE_YEARS * YEAR_MS)
    return null;
  const from = isoDay(nowMs - RANGE_YEARS * YEAR_MS);
  const window = [...prices].filter(([d]) => d >= from).map(([, p]) => p);
  return window.length ? quantiles(window) : null;
}

/**
 * The market's level each day over the last RANGE_YEARS: the median, across items with a range,
 * of the item's price that day over its own three-year median. 0.8 means the typical item trades
 * at 80% of its usual price. Keyed by YYYY-MM-DD.
 */
export function marketIndex(
  histories: ReadonlyMap<number, DayPrices>,
  nowMs: number,
): Map<string, number> {
  const medians = new Map<number, number>();
  for (const [id, prices] of histories) {
    const q = rangeQuantiles(prices, nowMs);
    if (q) medians.set(id, q[QUANTILE_STEPS / 2]!);
  }
  const out = new Map<string, number>();
  const start = Math.floor((nowMs - RANGE_YEARS * YEAR_MS) / DAY_MS) * DAY_MS;
  for (let t = start; t <= nowMs; t += DAY_MS) {
    const ratios: number[] = [];
    for (const [id, m] of medians) {
      const p = priceOn(histories.get(id)!, t);
      if (p != null) ratios.push(p / m);
    }
    if (ratios.length >= MIN_MARKET_ITEMS) out.set(isoDay(t), median(ratios));
  }
  return out;
}

/**
 * Quantiles of the item's price over the market index, last RANGE_YEARS: where it sits against
 * its own history once the whole market's drift is taken out. Null without a range.
 */
export function relativeQuantiles(
  prices: DayPrices,
  index: ReadonlyMap<string, number>,
  nowMs: number,
): number[] | null {
  if (!rangeQuantiles(prices, nowMs)) return null;
  const from = isoDay(nowMs - RANGE_YEARS * YEAR_MS);
  const rel = [...prices].flatMap(([d, p]) => {
    const i = d >= from ? index.get(d) : undefined;
    return i ? [p / i] : [];
  });
  return rel.length ? quantiles(rel) : null;
}

/** The Wiki's `/timeseries?timestep=24h` rows. */
export interface WikiDayRow {
  timestamp: number;
  highPriceVolume?: number | null;
  lowPriceVolume?: number | null;
}

/** Median daily volume over the series, leaving out its last week. */
export function medianDailyVolume(rows: readonly WikiDayRow[]): number | null {
  const vols = rows
    .slice(0, -VOLUME_SKIP_DAYS)
    .map((r) => (r.highPriceVolume ?? 0) + (r.lowPriceVolume ?? 0));
  if (vols.length < MIN_VOLUME_DAYS) return null;
  const s = vols.sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Window starts: "01-01", "01-16", ..., "12-16". */
export const SEASON_STARTS: readonly string[] = Array.from({ length: 24 }, (_, i) => {
  const month = String((i >> 1) + 1).padStart(2, '0');
  return `${month}-${i % 2 ? '16' : '01'}`;
});

/** Keeps a window only when it passes every threshold. */
export function keepWindow(perYear: SeasonalWindow['perYear']): boolean {
  if (perYear.length < SEASON_MIN_YEARS) return false;
  const mean = perYear.reduce((a, y) => a + y.excess, 0) / perYear.length;
  if (Math.abs(mean) < SEASON_MIN_MOVE) return false;
  const against = perYear.filter((y) => y.excess > 0 !== mean > 0).length;
  if (against > SEASON_MAX_AGAINST) return false;
  return perYear.slice(-SEASON_RECENT_YEARS).every((y) => y.excess > 0 === mean > 0);
}

/**
 * Each item's move over every window in each of the last SEASON_YEARS years, less the median
 * move of all items over the same days (so general inflation or a market-wide crash is not a
 * pattern). Returns only the windows that pass keepWindow, per item.
 */
export function seasonalWindows(
  histories: ReadonlyMap<number, DayPrices>,
  nowMs: number,
): Map<number, SeasonalWindow[]> {
  const out = new Map<number, SeasonalWindow[]>();
  const nowYear = new Date(nowMs).getUTCFullYear();
  for (const start of SEASON_STARTS) {
    const perItem = new Map<number, SeasonalWindow['perYear']>();
    for (let year = nowYear - SEASON_YEARS; year <= nowYear; year++) {
      const from = Date.parse(`${year}-${start}T00:00:00Z`);
      const to = from + SEASON_DAYS * DAY_MS;
      if (to > nowMs) continue;
      const moves = new Map<number, number>();
      for (const [id, prices] of histories) {
        const a = priceOn(prices, from);
        const b = priceOn(prices, to);
        if (a != null && b != null) moves.set(id, Math.log(b / a));
      }
      if (moves.size < MIN_MARKET_ITEMS) continue;
      const market = median([...moves.values()]);
      for (const [id, move] of moves) {
        const list = perItem.get(id) ?? [];
        list.push({ year, excess: move - market });
        perItem.set(id, list);
      }
    }
    for (const [id, all] of perItem) {
      const perYear = all.slice(-SEASON_YEARS);
      if (!keepWindow(perYear)) continue;
      const meanExcess = perYear.reduce((a, y) => a + y.excess, 0) / perYear.length;
      const window: SeasonalWindow = {
        start,
        meanExcess,
        agreeing: perYear.filter((y) => y.excess > 0 === meanExcess > 0).length,
        years: perYear.length,
        perYear,
      };
      out.set(id, [...(out.get(id) ?? []), window]);
    }
  }
  return out;
}

/** Ids with the most gp traded in the last 24 hours, most first. */
export function pickUniverse(
  day: Readonly<
    Record<
      string,
      {
        avgHighPrice?: number | null;
        avgLowPrice?: number | null;
        highPriceVolume?: number | null;
        lowPriceVolume?: number | null;
      }
    >
  >,
  tradeable: ReadonlySet<number>,
  size = UNIVERSE_SIZE,
): number[] {
  return Object.entries(day)
    .flatMap(([k, v]) => {
      const id = Number(k);
      const price = v.avgHighPrice ?? v.avgLowPrice;
      const volume = (v.highPriceVolume ?? 0) + (v.lowPriceVolume ?? 0);
      return tradeable.has(id) && price && volume ? [{ id, gp: price * volume }] : [];
    })
    .sort((a, b) => b.gp - a.gp || a.id - b.id)
    .slice(0, size)
    .map((r) => r.id);
}

export function buildPriceHistoryItem(
  itemId: number,
  name: string,
  prices: DayPrices,
  volumes: readonly WikiDayRow[],
  seasons: SeasonalWindow[],
  index: ReadonlyMap<string, number>,
  nowMs: number,
): PriceHistoryItem | null {
  const firstDate = prices.keys().next().value;
  if (firstDate == null) return null;
  const round = (x: number) => Math.round(x * 10_000) / 10_000;
  return {
    itemId,
    name,
    firstDate,
    quantiles: rangeQuantiles(prices, nowMs)?.map((q) => Math.round(q * 100) / 100) ?? null,
    relativeQuantiles:
      relativeQuantiles(prices, index, nowMs)?.map((q) => Math.round(q * 100) / 100) ?? null,
    medianDailyVolume: medianDailyVolume(volumes),
    seasons: seasons.map((s) => ({
      ...s,
      meanExcess: round(s.meanExcess),
      perYear: s.perYear.map((y) => ({ year: y.year, excess: round(y.excess) })),
    })),
  };
}

export function validatePriceHistory(snap: PriceHistorySnapshot): string[] {
  const errors: string[] = [];
  if (snap.items.length < 100) errors.push(`only ${snap.items.length} items`);
  const seen = new Set<number>();
  for (const it of snap.items) {
    if (seen.has(it.itemId)) errors.push(`${it.name}: duplicate id ${it.itemId}`);
    seen.add(it.itemId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(it.firstDate)) errors.push(`${it.name}: bad firstDate`);
    for (const [label, q] of [
      ['quantiles', it.quantiles],
      ['relativeQuantiles', it.relativeQuantiles],
    ] as const)
      if (q && (q.length !== QUANTILE_STEPS + 1 || q.some((x, i) => i > 0 && x < q[i - 1]!)))
        errors.push(`${it.name}: ${label} not ${QUANTILE_STEPS + 1} rising values`);
    if (it.quantiles && !it.relativeQuantiles)
      errors.push(`${it.name}: a range without a market-adjusted range`);
    if (it.medianDailyVolume != null && !(it.medianDailyVolume >= 0))
      errors.push(`${it.name}: bad medianDailyVolume`);
    for (const s of it.seasons) {
      if (!SEASON_STARTS.includes(s.start)) errors.push(`${it.name}: bad season start ${s.start}`);
      if (s.years !== s.perYear.length || s.agreeing > s.years)
        errors.push(`${it.name}: season ${s.start} counts do not add up`);
    }
  }
  return errors;
}
