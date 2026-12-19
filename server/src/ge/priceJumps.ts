/**
 * Grand Exchange Price jumps: items whose price has moved sharply against the week before, when
 * the move started, and the clues to why.
 *
 * - Prices come live from the OSRS Wiki prices API as whole-market downloads: one per hour (the
 *   hour and 24-hour windows) or per day (the week window), cached and shared by every item,
 *   never one call per item.
 * - "Why" is read from what can be measured: volume against the baseline week, the buy limit,
 *   the spread, whether the item's NPC or activity is on the researched botted list, whether
 *   other items from the same source moved too, and dated events (Jagex news posts and the
 *   researched ban waves). These are readings, not proof; the page defines each one.
 */
import { GraphQLError } from 'graphql';
import type { DataSource, SnapshotLoaders } from '../hub/hub.js';
import type { BanWave } from '../snapshots/types.js';
import type { NewsPost, NewsSource } from '../sources/news.js';
import {
  DAY_SECONDS,
  HOUR_SECONDS,
  type MarketItem,
  type PriceAverage,
  type PricesSource,
} from '../sources/prices.js';
import {
  claimsFor,
  loadCatalog,
  mapLimited,
  PRICES_SOURCE,
  sourceModel,
  sourceRef,
  type BotWatchSourceModel,
  type Catalog,
  type SourceRefModel,
  type Supply,
} from './botWatch.js';

export type JumpWindow = 'HOUR' | 'DAY' | 'WEEK';
export type JumpDirection = 'UP' | 'DOWN';
export type JumpCause =
  'DEMAND_SURGE' | 'SUPPLY_CUT' | 'DUMP' | 'BUYERS_GONE' | 'THIN_MARKET' | 'REPRICED';
export type JumpSignal =
  | 'VOLUME_SURGE'
  | 'VOLUME_DRY'
  | 'THIN_MARKET'
  | 'WIDE_SPREAD'
  | 'SPIKY_TRADES'
  | 'BOTTED_SOURCE'
  | 'SOURCE_MOVE'
  | 'AFTER_BAN_WAVE'
  | 'AFTER_UPDATE';
export type JumpState = 'BUILDING' | 'HOLDING' | 'REVERTING';
export type JumpEventKind = 'GAME_UPDATE' | 'NEWS' | 'BAN_WAVE';

/** Volume surge: the recent daily rate is at least this many times the baseline week's. */
export const SURGE_RATIO = 1.5;
/** Volume dry: the recent daily rate is at most this share of the baseline week's. */
export const DRY_RATIO = 2 / 3;
/** Wide spread: instant buy at least this far above instant sell. */
export const WIDE_SPREAD = 0.05;
/** Spiky trades: an hour (or day) in the window priced at this many times its median, or below 1/x. */
export const SPIKE_RATIO = 2;
/** Thin market without a buy limit: the baseline week traded fewer than this many a day. */
export const THIN_FALLBACK = 25;
/** Moving together: at least this many items from one source moved... */
export const SOURCE_MOVE_MIN = 2;
/** ...and they are at least this share of the source's traded items. */
export const SOURCE_MOVE_SHARE = 0.25;
/** After a ban wave: the move started within this many days after a researched wave. */
export const BAN_WAVE_DAYS = 14;
/** After an update: the move started on the day of a Game Updates post or this many days after. */
export const UPDATE_DAYS = 1;
/** Holding: the current price keeps at least this share of the move to the peak. */
export const HOLD_SHARE = 0.6;
/** Rows returned, most gp traded a day first; the total says how many matched. */
export const MAX_ROWS = 250;
const MAX_ROW_SOURCES = 3;
const MAX_RELATED = 6;
/** News and ban waves listed for context: this many days before the timeline ends. */
export const NEWS_DAYS = 21;
export const BAN_WAVE_LIST_DAYS = 90;
const DOWNLOAD_CONCURRENCY = 3;
const BASELINE_DAYS = 7;

/* ---------- windows ---------- */

export interface WindowPlan {
  window: JumpWindow;
  /** Timeline bucket starts (unix seconds), oldest first. */
  buckets: number[];
  bucketSeconds: number;
  /** Index of the first bucket in the recent window; the recent window runs to the end. */
  recentIndex: number;
  /** Starts of the seven days before the recent window, oldest first. */
  baselineDays: number[];
  /** Length of the recent window in days, to turn its volume into a daily rate. */
  recentDays: number;
}

const dayOf = (unix: number) => Math.floor(unix / DAY_SECONDS) * DAY_SECONDS;
const isoDay = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 10);

/**
 * HOUR: the last complete hour; DAY: the last 24 complete hours (both on a 24-hour timeline).
 * WEEK: the last seven complete UTC days, on a 14-day timeline whose first half is the baseline.
 * The baseline is always the seven whole days before the recent window's first day.
 */
export function planWindow(window: JumpWindow, nowMs: number): WindowPlan {
  const now = Math.floor(nowMs / 1000);
  if (window === 'WEEK') {
    const today = dayOf(now);
    const buckets = Array.from({ length: 14 }, (_, i) => today - (14 - i) * DAY_SECONDS);
    return {
      window,
      buckets,
      bucketSeconds: DAY_SECONDS,
      recentIndex: 7,
      baselineDays: buckets.slice(0, 7),
      recentDays: 7,
    };
  }
  const last = Math.floor(now / HOUR_SECONDS) * HOUR_SECONDS - HOUR_SECONDS;
  const buckets = Array.from({ length: 24 }, (_, i) => last - (23 - i) * HOUR_SECONDS);
  const recentIndex = window === 'HOUR' ? 23 : 0;
  const firstDay = dayOf(buckets[recentIndex]!);
  return {
    window,
    buckets,
    bucketSeconds: HOUR_SECONDS,
    recentIndex,
    baselineDays: Array.from(
      { length: BASELINE_DAYS },
      (_, i) => firstDay - (BASELINE_DAYS - i) * DAY_SECONDS,
    ),
    recentDays: window === 'HOUR' ? 1 / 24 : 1,
  };
}

/* ---------- per-item metrics ---------- */

type Bucket = Map<number, PriceAverage> | null;

/** Units of one item traded over some buckets. */
export function bucketVolume(itemId: number, buckets: Bucket[]): number {
  let volume = 0;
  for (const b of buckets) {
    const a = b?.get(itemId);
    if (a) volume += (a.highVolume ?? 0) + (a.lowVolume ?? 0);
  }
  return volume;
}

const midOf = (high: number | null | undefined, low: number | null | undefined) =>
  high != null && low != null ? (high + low) / 2 : (high ?? low ?? null);

/**
 * One bucket's price: the mid of its average instant-buy and instant-sell prices. Not weighted
 * by volume, so one side's extreme trades count for half.
 */
export const bucketPrice = (itemId: number, b: Bucket): number | null => {
  const a = b?.get(itemId);
  return a ? midOf(a.avgHigh, a.avgLow) : null;
};

export function median(xs: readonly number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/**
 * A window's typical price: the median of its traded buckets' prices. A few trades at absurd
 * offers (a 235k gp sale of a 3.7k gp item) move a volume-weighted mean, not the median.
 */
export const windowPrice = (prices: readonly (number | null)[]) =>
  median(prices.filter((p): p is number => p != null));

export interface Onset {
  /** Index of the first bucket of the latest run past the halfway line. */
  start: number;
  /** True when the run reaches back to the first traded bucket: it began earlier still. */
  before: boolean;
  /** Index of the most extreme bucket from `start` on. */
  peak: number;
}

/**
 * When the move started: the latest run of buckets whose price is past halfway between the
 * baseline and the recent price, in the move's direction. Untraded buckets do not break a run.
 */
export function findOnset(
  series: (number | null)[],
  baseline: number,
  recent: number,
): Onset | null {
  const up = recent >= baseline;
  const half = baseline + (recent - baseline) / 2;
  const past = (p: number) => (up ? p >= half : p <= half);
  let end = -1;
  for (let i = series.length - 1; i >= 0; i--) {
    const p = series[i];
    if (p != null && past(p)) {
      end = i;
      break;
    }
  }
  if (end < 0) return null;
  let start = end;
  let before = true;
  for (let i = end - 1; i >= 0; i--) {
    const p = series[i];
    if (p == null) continue;
    if (past(p)) start = i;
    else {
      before = false;
      break;
    }
  }
  let peak = start;
  for (let i = start; i < series.length; i++) {
    const p = series[i];
    const best = series[peak]!;
    if (p != null && (up ? p > best : p < best)) peak = i;
  }
  return { start, before, peak };
}

/** Where the current price sits between the baseline and the peak. */
export function jumpState(
  baseline: number,
  peak: number,
  current: number | null,
): { kept: number | null; state: JumpState | null } {
  if (current == null || peak === baseline) return { kept: null, state: null };
  const kept = (current - baseline) / (peak - baseline);
  return { kept, state: kept >= 1 ? 'BUILDING' : kept >= HOLD_SHARE ? 'HOLDING' : 'REVERTING' };
}

/** The single most likely reading of a move from its signals. */
export function jumpCause(direction: JumpDirection, signals: readonly JumpSignal[]): JumpCause {
  if (signals.includes('THIN_MARKET')) return 'THIN_MARKET';
  if (signals.includes('VOLUME_SURGE')) return direction === 'UP' ? 'DEMAND_SURGE' : 'DUMP';
  if (signals.includes('VOLUME_DRY')) return direction === 'UP' ? 'SUPPLY_CUT' : 'BUYERS_GONE';
  return 'REPRICED';
}

/* ---------- output models (mirror schema.graphql) ---------- */

export interface JumpEventModel {
  kind: JumpEventKind;
  /** YYYY-MM-DD. */
  date: string;
  title: string;
  url: string;
  /** Jagex's category for a news post; null for a ban wave. */
  category: string | null;
  /** True when a ban wave rests on community reports rather than a Jagex statement. */
  estimated: boolean;
}

export interface RelatedMoverModel {
  itemId: number;
  name: string;
  change: number;
}

export interface SourceMoveModel {
  source: SourceRefModel;
  /** Other items from the source that moved the same way, biggest move first. */
  movers: RelatedMoverModel[];
  /** Items from the source that moved, this one included. */
  moved: number;
  /** Items from the source that traded in both windows. */
  traded: number;
}

export interface PriceJumpRowModel {
  itemId: number;
  name: string;
  members: boolean;
  limit: number | null;
  /** Median of the recent window's hourly (or daily) mid prices. */
  price: number;
  /** Median of the baseline week's daily mid prices. */
  baselinePrice: number;
  change: number;
  /** Mid of the latest 5-minute average, else of the latest instant prices. */
  current: number | null;
  latestHigh: number | null;
  latestLow: number | null;
  /** latestHigh / latestLow - 1. */
  spread: number | null;
  /** Units a day over the recent window. */
  dailyVolume: number;
  baselineDailyVolume: number;
  /** dailyVolume / baselineDailyVolume. Null when the baseline did not trade. */
  volumeRatio: number | null;
  /** Start of the bucket the move started in (unix seconds). */
  startedAt: number | null;
  /** The move was already under way when the timeline starts. */
  startedBefore: boolean;
  peakPrice: number | null;
  peakAt: number | null;
  /** Share of the move to the peak the current price keeps (1 = at the peak). */
  kept: number | null;
  state: JumpState | null;
  cause: JumpCause;
  signals: JumpSignal[];
  /** Price per timeline bucket; null where it did not trade. */
  sparkline: (number | null)[];
  sources: BotWatchSourceModel[];
  sourceCount: number;
  sourceMove: SourceMoveModel | null;
  /** The dated events behind AFTER_UPDATE and AFTER_BAN_WAVE. */
  events: JumpEventModel[];
}

export interface PriceJumpsArgs {
  window: JumpWindow;
  direction: JumpDirection;
  /** Minimum move against the baseline, as a fraction (0.1 = 10%). */
  minChange: number;
  /** Minimum units traded a day over the recent window. */
  minDailyVolume: number;
  /** Minimum price over the recent window, in gp. */
  minPrice: number;
}

export interface PriceJumpsModel extends PriceJumpsArgs {
  buckets: number[];
  bucketSeconds: number;
  recentStart: number;
  baselineFrom: string;
  baselineTo: string;
  /** Items that matched; rows holds the first MAX_ROWS. */
  total: number;
  rows: PriceJumpRowModel[];
  /** News posts and researched ban waves around the timeline, newest first. */
  events: JumpEventModel[];
  newsAvailable: boolean;
  /** When the drops and skilling snapshots were synced; null before sync:drops. */
  sourcesSyncedAt: string | null;
  sources: DataSource[];
}

/* ---------- building ---------- */

export interface PriceJumpsInputs {
  args: PriceJumpsArgs;
  plan: WindowPlan;
  market: MarketItem[];
  buckets: Bucket[];
  baseline: Bucket[];
  /** Latest 5-minute averages; null when that download failed. */
  fiveMinute: Map<number, PriceAverage> | null;
  latest: Map<number, { high: number | null; low: number | null }>;
  catalogs: Catalog[];
  banWaves: BanWave[];
  news: NewsPost[];
  /** Most rows returned (default MAX_ROWS). */
  maxRows?: number;
}

interface Measured {
  item: MarketItem['item'];
  price: number;
  baselinePrice: number;
  change: number;
  dailyVolume: number;
  baselineDailyVolume: number;
  volumeRatio: number | null;
  sparkline: (number | null)[];
}

const dateMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

function eventsFor(
  startedAt: number | null,
  banWaves: BanWave[],
  news: NewsPost[],
): JumpEventModel[] {
  if (startedAt == null) return [];
  const onsetDay = dayOf(startedAt) * 1000;
  const out: JumpEventModel[] = [];
  for (const p of news) {
    if (p.category !== 'Game Updates') continue;
    const d = dateMs(p.date);
    if (onsetDay >= d && onsetDay <= d + UPDATE_DAYS * DAY_SECONDS * 1000)
      out.push({ ...newsEvent(p) });
  }
  for (const w of banWaves) {
    const d = dateMs(w.date);
    if (onsetDay >= d && onsetDay <= d + BAN_WAVE_DAYS * DAY_SECONDS * 1000) out.push(banEvent(w));
  }
  return out;
}

const newsEvent = (p: NewsPost): JumpEventModel => ({
  kind: p.category === 'Game Updates' ? 'GAME_UPDATE' : 'NEWS',
  date: p.date,
  title: p.title,
  url: p.url,
  category: p.category || null,
  estimated: false,
});

const banEvent = (w: BanWave): JumpEventModel => ({
  kind: 'BAN_WAVE',
  date: w.date,
  title: w.title,
  url: w.sourceUrl,
  category: null,
  estimated: w.estimated,
});

/** Sources whose traded items moved together, keyed by item: the strongest source per item. */
export function sourceMoves(
  catalogs: Catalog[],
  measured: Map<number, Measured>,
  movers: Set<number>,
): Map<number, SourceMoveModel> {
  const best = new Map<number, SourceMoveModel>();
  for (const catalog of catalogs) {
    for (const [page, supplies] of catalog.bySource) {
      const traded = [...new Set(supplies.map((s) => s.itemId))].filter((id) => measured.has(id));
      const moved = traded.filter((id) => movers.has(id));
      if (moved.length < SOURCE_MOVE_MIN || moved.length / traded.length < SOURCE_MOVE_SHARE)
        continue;
      const src = catalog.sources.get(page);
      if (!src) continue;
      const share = moved.length / traded.length;
      for (const id of moved) {
        const prev = best.get(id);
        if (prev && (prev.moved / prev.traded > share || prev.moved >= moved.length)) continue;
        best.set(id, {
          source: sourceRef(src),
          movers: moved
            .filter((m) => m !== id)
            .map((m) => {
              const x = measured.get(m)!;
              return { itemId: m, name: x.item.name, change: x.change };
            })
            .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
            .slice(0, MAX_RELATED),
          moved: moved.length,
          traded: traded.length,
        });
      }
    }
  }
  return best;
}

/** Pure: measures every item, keeps the moves that pass the filters, and reads each one. */
export function buildJumps(input: PriceJumpsInputs): {
  total: number;
  rows: PriceJumpRowModel[];
} {
  const { args, plan, market, buckets, baseline, catalogs } = input;
  const up = args.direction === 'UP';
  const recentBuckets = buckets.slice(plan.recentIndex);

  const measured = new Map<number, Measured>();
  for (const { item } of market) {
    const sparkline = buckets.map((b) => bucketPrice(item.id, b));
    const price = windowPrice(sparkline.slice(plan.recentIndex));
    const baselinePrice = windowPrice(baseline.map((b) => bucketPrice(item.id, b)));
    if (price == null || baselinePrice == null || baselinePrice <= 0) continue;
    const baselineDailyVolume = bucketVolume(item.id, baseline) / baseline.length;
    const dailyVolume = bucketVolume(item.id, recentBuckets) / plan.recentDays;
    measured.set(item.id, {
      item,
      price,
      baselinePrice,
      change: price / baselinePrice - 1,
      dailyVolume,
      baselineDailyVolume,
      volumeRatio: baselineDailyVolume > 0 ? dailyVolume / baselineDailyVolume : null,
      sparkline,
    });
  }

  const moves = (m: Measured) => (up ? m.change >= args.minChange : m.change <= -args.minChange);
  // Co-movement counts every item that moved, whatever its volume or price.
  const movers = new Set([...measured.values()].filter(moves).map((m) => m.item.id));
  const together = sourceMoves(catalogs, measured, movers);

  const rows: PriceJumpRowModel[] = [];
  for (const m of measured.values()) {
    if (!moves(m) || m.dailyVolume < args.minDailyVolume || m.price < args.minPrice) continue;
    const id = m.item.id;
    const latest = input.latest.get(id);
    const five = input.fiveMinute?.get(id);
    const current =
      midOf(five?.avgHigh, five?.avgLow) ?? midOf(latest?.high ?? null, latest?.low ?? null);
    const spread =
      latest?.high != null && latest.low != null && latest.low > 0
        ? latest.high / latest.low - 1
        : null;

    const onset = findOnset(m.sparkline, m.baselinePrice, m.price);
    const peakPrice = onset ? m.sparkline[onset.peak]! : null;
    const { kept, state } =
      peakPrice != null
        ? jumpState(m.baselinePrice, peakPrice, current)
        : { kept: null, state: null };
    const startedAt = onset ? plan.buckets[onset.start]! : null;
    const events = onset && !onset.before ? eventsFor(startedAt, input.banWaves, input.news) : [];

    const supplies: { catalog: Catalog; s: Supply }[] = catalogs.flatMap((catalog) =>
      (catalog.byItem.get(id) ?? []).map((s) => ({ catalog, s })),
    );
    const botted = supplies.filter(({ catalog, s }) => claimsFor(catalog, s).length > 0);
    const thin = m.baselineDailyVolume < (m.item.limit ?? THIN_FALLBACK);

    const signals: JumpSignal[] = [];
    if (m.volumeRatio != null && m.volumeRatio >= SURGE_RATIO) signals.push('VOLUME_SURGE');
    if (m.volumeRatio != null && m.volumeRatio <= DRY_RATIO) signals.push('VOLUME_DRY');
    if (thin) signals.push('THIN_MARKET');
    if (spread != null && spread >= WIDE_SPREAD) signals.push('WIDE_SPREAD');
    const spiky = m.sparkline
      .slice(plan.recentIndex)
      .some((p) => p != null && (p >= m.price * SPIKE_RATIO || p <= m.price / SPIKE_RATIO));
    if (spiky) signals.push('SPIKY_TRADES');
    if (botted.length) signals.push('BOTTED_SOURCE');
    if (together.has(id)) signals.push('SOURCE_MOVE');
    if (events.some((e) => e.kind === 'BAN_WAVE')) signals.push('AFTER_BAN_WAVE');
    if (events.some((e) => e.kind === 'GAME_UPDATE')) signals.push('AFTER_UPDATE');

    rows.push({
      itemId: id,
      name: m.item.name,
      members: m.item.members,
      limit: m.item.limit,
      price: m.price,
      baselinePrice: m.baselinePrice,
      change: m.change,
      current,
      latestHigh: latest?.high ?? null,
      latestLow: latest?.low ?? null,
      spread,
      dailyVolume: m.dailyVolume,
      baselineDailyVolume: m.baselineDailyVolume,
      volumeRatio: m.volumeRatio,
      startedAt,
      startedBefore: onset?.before ?? false,
      peakPrice,
      peakAt: onset ? plan.buckets[onset.peak]! : null,
      kept,
      state,
      cause: jumpCause(args.direction, signals),
      signals,
      sparkline: m.sparkline,
      sources: supplies
        .map(({ catalog, s }) => sourceModel(catalog, s))
        .sort(
          (a, b) =>
            Number(b.botted) - Number(a.botted) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
        )
        .slice(0, MAX_ROW_SOURCES),
      sourceCount: supplies.length,
      sourceMove: together.get(id) ?? null,
      events,
    });
  }
  // Biggest markets first: a 10% move in something traded for 50m gp a day matters more than
  // a 500% move in a 100 gp item that traded twice. The page re-sorts on request.
  const gpPerDay = (r: PriceJumpRowModel) => r.price * r.dailyVolume;
  rows.sort((a, b) => gpPerDay(b) - gpPerDay(a) || a.itemId - b.itemId);
  return { total: rows.length, rows: rows.slice(0, input.maxRows ?? MAX_ROWS) };
}

/** News from the last NEWS_DAYS and ban waves from the last BAN_WAVE_LIST_DAYS, newest first. */
export function contextEvents(
  timelineEnd: number,
  banWaves: BanWave[],
  news: NewsPost[],
): JumpEventModel[] {
  const end = (dayOf(timelineEnd) + DAY_SECONDS) * 1000;
  const inRange = (date: string, days: number) => {
    const t = dateMs(date);
    return t <= end && t >= end - days * DAY_SECONDS * 1000;
  };
  return [
    ...news.filter((p) => inRange(p.date, NEWS_DAYS)).map(newsEvent),
    ...banWaves.filter((w) => inRange(w.date, BAN_WAVE_LIST_DAYS)).map(banEvent),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

/* ---------- loading ---------- */

const unavailable = () =>
  new GraphQLError('The OSRS Wiki prices API could not be reached. Try again shortly.', {
    extensions: { code: 'UPSTREAM_UNAVAILABLE' },
  });

export const NEWS_SOURCE: DataSource = {
  label: 'Jagex Old School news feed',
  url: 'https://secure.runescape.com/m=news/archive?oldschool=1',
};

async function loadBuckets(plan: WindowPlan, prices: PricesSource): Promise<Bucket[]> {
  const load =
    plan.bucketSeconds === DAY_SECONDS ? prices.daily.bind(prices) : prices.hourly.bind(prices);
  return mapLimited(plan.buckets, DOWNLOAD_CONCURRENCY, (t) => load(t).catch(() => null));
}

export async function priceJumps(
  args: PriceJumpsArgs,
  loaders: SnapshotLoaders,
  prices: PricesSource,
  news: NewsSource,
  nowMs: number = Date.now(),
  /** Most rows returned; MAX_ROWS for the page, more for callers that read every mover. */
  maxRows: number = MAX_ROWS,
): Promise<PriceJumpsModel> {
  const market = await prices.market();
  if (!market) throw unavailable();
  const [latest, fiveMinute, npc, activity, history, posts] = await Promise.all([
    prices.latestAll().catch(() => new Map<number, { high: number | null; low: number | null }>()),
    prices.averagesAll('5m').catch(() => null),
    loadCatalog('NPC', loaders, nowMs),
    loadCatalog('ACTIVITY', loaders, nowMs),
    loaders.loadBotMarketHistory(),
    news.recent(),
  ]);

  let plan = planWindow(args.window, nowMs);
  let buckets = await loadBuckets(plan, prices);
  // The last hour is published a few minutes after it ends: until then, step back an hour.
  if (plan.bucketSeconds === HOUR_SECONDS && buckets[buckets.length - 1] == null) {
    plan = planWindow(args.window, nowMs - HOUR_SECONDS * 1000);
    buckets = await loadBuckets(plan, prices);
  }
  if (buckets.slice(plan.recentIndex).every((b) => b == null)) throw unavailable();
  let baseline: Bucket[];
  try {
    baseline = await mapLimited(plan.baselineDays, DOWNLOAD_CONCURRENCY, (d) => prices.daily(d));
  } catch {
    throw unavailable();
  }

  const banWaves = history?.banWaves ?? [];
  const { total, rows } = buildJumps({
    args,
    plan,
    market,
    buckets,
    baseline,
    fiveMinute,
    latest,
    catalogs: [npc.catalog, activity.catalog],
    banWaves,
    news: posts ?? [],
    maxRows,
  });
  const lastBucket = plan.buckets[plan.buckets.length - 1]!;
  return {
    ...args,
    buckets: plan.buckets,
    bucketSeconds: plan.bucketSeconds,
    recentStart: plan.buckets[plan.recentIndex]!,
    baselineFrom: isoDay(plan.baselineDays[0]!),
    baselineTo: isoDay(plan.baselineDays[plan.baselineDays.length - 1]!),
    total,
    rows,
    events: contextEvents(lastBucket, banWaves, posts ?? []),
    newsAvailable: posts != null,
    sourcesSyncedAt: npc.syncedAt ?? activity.syncedAt,
    // The drops and skilling snapshots share some sources (the item mapping): list each once.
    sources: [
      { ...PRICES_SOURCE, label: 'OSRS Wiki real-time prices API (hourly and daily averages)' },
      NEWS_SOURCE,
      ...npc.sources,
      ...activity.sources,
    ].filter((s, i, all) => all.findIndex((x) => x.url === s.url) === i),
  };
}

export const PRICE_JUMPS_DATA_INFO = {
  notes: [
    'Price jumps compares each item’s median hourly or daily mid price from the OSRS Wiki prices API with the week before, and reads each move from its volume, spread and buy limit, the researched botted lists, other items from the same NPC or activity, and dated events from Jagex’s news feed and the researched ban waves. These readings are hints, not proof.',
  ],
};
