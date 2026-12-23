/**
 * Grand Exchange Watchlist: liquid items with reasons their price could move next, counted as
 * tailwinds and headwinds. It joins what the other GE pages read one at a time:
 * - where today's price sits in its three-year range (price-history snapshot);
 * - whether a move is building or fading over the last day and week (Price jumps);
 * - this week's volume against the item's typical day (price-history snapshot);
 * - items it is made from or made into, or made alongside, that have already moved (skill
 *   actions snapshots);
 * - calendar windows in which it has moved the same way in almost every recent year;
 * - a botted source (Bot watch's researched lists) with the price low in its range.
 * The score is tailwinds minus headwinds, one each: a list to look into, not a forecast.
 */
import type { DataSource, SnapshotLoaders } from '../hub/hub.js';
import {
  SKILL_IDS,
  type ActionsSnapshot,
  type PriceHistoryItem,
  type PriceHistorySnapshot,
  type SeasonalWindow,
} from '../snapshots/types.js';
import type { NewsSource } from '../sources/news.js';
import type { PricesSource } from '../sources/prices.js';
import { GLUT_RATIO, GONE_RATIO } from './history.js';
import {
  priceJumps,
  type PriceJumpRowModel,
  type PriceJumpsModel,
  type RelatedMoverModel,
} from './priceJumps.js';

export type WatchView = 'TAILWINDS' | 'HEADWINDS';

export type WatchReason =
  | 'LOW_IN_RANGE'
  | 'RISING'
  | 'SUPPLY_GONE'
  | 'RELATED_RISING'
  | 'SEASONAL_TAILWIND'
  | 'BOTTED_DIP'
  | 'HIGH_IN_RANGE'
  | 'FALLING'
  | 'ALREADY_JUMPED'
  | 'FADING'
  | 'VOLUME_GLUT'
  | 'RELATED_FALLING'
  | 'SEASONAL_HEADWIND';

export const TAILWINDS: ReadonlySet<WatchReason> = new Set([
  'LOW_IN_RANGE',
  'RISING',
  'SUPPLY_GONE',
  'RELATED_RISING',
  'SEASONAL_TAILWIND',
  'BOTTED_DIP',
]);

/** Low in range: at or below this share of the last three years, after the market's drift. */
export const LOW_SHARE = 0.15;
/** High in range: at or above this share. */
export const HIGH_SHARE = 0.9;
/** Botted dip: a botted source, the price falling this week and at or below this share. */
export const BOTTED_DIP_SHARE = 0.25;
/** A day or week move counts from this size. */
export const MOVE_MIN = 0.05;
/** Already jumped: up this much in a day, or JUMPED_WEEK in a week. */
export const JUMPED_DAY = 0.2;
export const JUMPED_WEEK = 0.3;
/** Related items count as moving from this week move... */
export const RELATED_MOVE = 0.1;
/** ...while this item has moved at most this much the same way. */
export const RELATED_LAG = 0.03;
/** A seasonal window counts when its start is at most this many days away. */
export const SEASON_NEAR_DAYS = 7;
/** An input shared by more outputs than this links nothing (feathers, runes). */
export const SIBLING_MAX = 6;
export const MAX_ROWS = 200;
const MAX_RELATED = 4;
const DAY_MS = 86_400_000;

/** Where `price` sits in the range the quantiles describe, 0 (lowest) to 1 (highest). */
export function rangePosition(quantiles: readonly number[], price: number): number {
  const n = quantiles.length - 1;
  if (price <= quantiles[0]!) return 0;
  if (price >= quantiles[n]!) return 1;
  for (let i = 0; i < n; i++) {
    const lo = quantiles[i]!;
    const hi = quantiles[i + 1]!;
    if (price <= hi) return (i + (hi > lo ? (price - lo) / (hi - lo) : 1)) / n;
  }
  return 1;
}

export type LinkKind = 'MADE_FROM' | 'MAKES' | 'SIBLING';

/** An input links to an output only when it is in at least this share of the output's recipes. */
export const ESSENTIAL_SHARE = 0.5;

/**
 * Item links from every skill's recipes: an output and the inputs it cannot do without (a dragon
 * dart needs a dragon dart tip whichever feather is used; an offering that takes any one of ten
 * herbs links to none of them), and outputs that share an uncommon essential input (charging any
 * orb takes an unpowered orb). Ids missing from a snapshot are found by name.
 */
export function recipeLinks(
  actions: readonly ActionsSnapshot[],
  idByName: ReadonlyMap<string, number>,
): Map<number, Map<number, LinkKind>> {
  const idOf = (q: { item: string; itemId: number | null }) =>
    q.itemId ?? idByName.get(q.item.toLowerCase()) ?? null;
  // Distinct input sets per output: the same recipe listed by two skills counts once.
  const recipes = new Map<number, Map<string, Set<number>>>();
  for (const snap of actions) {
    for (const a of snap.actions) {
      const inputs = new Set(a.inputs.flatMap((q) => idOf(q) ?? []));
      if (!inputs.size) continue;
      const key = [...inputs].sort((x, y) => x - y).join(',');
      for (const o of a.outputs) {
        const out = idOf(o);
        if (out == null) continue;
        const sets = recipes.get(out) ?? new Map<string, Set<number>>();
        sets.set(key, inputs);
        recipes.set(out, sets);
      }
    }
  }

  const links = new Map<number, Map<number, LinkKind>>();
  const link = (a: number, b: number, kind: LinkKind) => {
    if (a === b) return;
    const m = links.get(a) ?? new Map<number, LinkKind>();
    if (!m.has(b) || kind !== 'SIBLING') m.set(b, kind);
    links.set(a, m);
  };
  const outputsOf = new Map<number, Set<number>>();
  for (const [out, sets] of recipes) {
    const uses = new Map<number, number>();
    for (const inputs of sets.values()) for (const i of inputs) uses.set(i, (uses.get(i) ?? 0) + 1);
    for (const [i, n] of uses) {
      if (n / sets.size < ESSENTIAL_SHARE) continue;
      link(i, out, 'MAKES');
      link(out, i, 'MADE_FROM');
      outputsOf.set(i, (outputsOf.get(i) ?? new Set()).add(out));
    }
  }
  for (const outs of outputsOf.values()) {
    if (outs.size < 2 || outs.size > SIBLING_MAX) continue;
    for (const a of outs) for (const b of outs) link(a, b, 'SIBLING');
  }
  return links;
}

/** The stored window whose start is nearest `nowMs`, within SEASON_NEAR_DAYS either side. */
export function nearSeason(
  seasons: readonly SeasonalWindow[],
  nowMs: number,
): SeasonalWindow | null {
  const year = new Date(nowMs).getUTCFullYear();
  let best: { s: SeasonalWindow; d: number } | null = null;
  for (const s of seasons) {
    for (const y of [year - 1, year, year + 1]) {
      const d = Math.abs(Date.parse(`${y}-${s.start}T00:00:00Z`) - nowMs) / DAY_MS;
      if (d <= SEASON_NEAR_DAYS && (!best || d < best.d)) best = { s, d };
    }
  }
  return best?.s ?? null;
}

export interface WatchArgs {
  view: WatchView;
  minDailyVolume: number;
  minPrice: number;
}

export interface WatchRowModel {
  itemId: number;
  name: string;
  members: boolean;
  limit: number | null;
  /** Latest mid price (5-minute average, else latest trades), else this week's median, in gp. */
  price: number;
  /** This week's median daily price against the week before. */
  weekChange: number;
  /** The last 24 hours against the week before; null when the hourly data is missing. */
  dayChange: number | null;
  /** Units traded a day this week. */
  dailyVolume: number;
  /** Median units traded a day over the year to the history sync. */
  normalDailyVolume: number | null;
  /** dailyVolume / normalDailyVolume. */
  volumeVsNormal: number | null;
  /** 0 (three-year low) to 1 (three-year high) in gp; null without two years of history. */
  rangePosition: number | null;
  /**
   * The same once the whole market's drift is taken out: the price over the market level against
   * the item's market-adjusted range. The reasons use this one.
   */
  relativePosition: number | null;
  rangeLow: number | null;
  rangeHigh: number | null;
  latestHigh: number | null;
  latestLow: number | null;
  spread: number | null;
  score: number;
  rating: Rating;
  reasons: WatchReason[];
  /** Linked items that moved at least RELATED_MOVE this week, biggest move first. */
  related: RelatedMoverModel[];
  season: SeasonalWindow | null;
  /** Daily median prices over the last two weeks, oldest first. */
  sparkline: (number | null)[];
  /** The week before the last, in gp. */
  baselinePrice: number;
  /** A source on the researched botted lists. */
  botted: boolean;
}

export interface WatchlistInputs {
  args: WatchArgs;
  history: PriceHistorySnapshot;
  /** Week readings, both directions, every item. */
  week: readonly PriceJumpRowModel[];
  /** Day readings, both directions, every item. */
  day: readonly PriceJumpRowModel[];
  links: ReadonlyMap<number, ReadonlyMap<number, LinkKind>>;
  nowMs: number;
}

export const steady = (r: PriceJumpRowModel) =>
  !r.signals.includes('THIN_MARKET') && !r.signals.includes('SPIKY_TRADES');

const isUp = (r: PriceJumpRowModel | undefined) =>
  r != null && r.change >= MOVE_MIN && r.state === 'BUILDING';
const isDown = (r: PriceJumpRowModel | undefined) =>
  r != null && r.change <= -MOVE_MIN && r.state === 'BUILDING';
const isFading = (r: PriceJumpRowModel | undefined) =>
  r != null && r.change >= MOVE_MIN && r.state === 'REVERTING';

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2) : null;
};

/**
 * Today's market level: the median, across items with a range, of the price over the item's
 * three-year median. The same measure as the snapshot's market index.
 */
export function marketLevel(
  history: PriceHistorySnapshot,
  priceOf: (itemId: number) => number | null,
): number | null {
  return median(
    history.items.flatMap((h) => {
      const p = priceOf(h.itemId);
      const mid = h.quantiles?.[(h.quantiles.length - 1) / 2];
      return p != null && mid ? [p / mid] : [];
    }),
  );
}

/** Everything the reasons for one item are read from. */
export interface MarketReadings {
  weekById: ReadonlyMap<number, PriceJumpRowModel>;
  dayById: ReadonlyMap<number, PriceJumpRowModel>;
  links: ReadonlyMap<number, ReadonlyMap<number, LinkKind>>;
  /** Today's market level (see marketLevel). */
  level: number | null;
  nowMs: number;
}

export function marketReadings(input: Omit<WatchlistInputs, 'args'>): MarketReadings {
  const weekById = new Map(input.week.map((r) => [r.itemId, r]));
  const priceOf = (id: number) => {
    const r = weekById.get(id);
    return r ? (r.current ?? r.price) : null;
  };
  return {
    weekById,
    dayById: new Map(input.day.map((r) => [r.itemId, r])),
    links: input.links,
    level: marketLevel(input.history, priceOf),
    nowMs: input.nowMs,
  };
}

export interface Assessment {
  price: number;
  dayChange: number | null;
  volumeVsNormal: number | null;
  rangePosition: number | null;
  relativePosition: number | null;
  related: RelatedMoverModel[];
  season: SeasonalWindow | null;
  reasons: WatchReason[];
  /** Tailwinds minus headwinds. */
  score: number;
}

/**
 * Pure: one item's reasons and score. Without history the range, volume and seasonal reasons
 * cannot fire: only moves over the last day and week and related items count.
 */
export function assess(
  week: PriceJumpRowModel,
  h: PriceHistoryItem | undefined,
  { weekById, dayById, links, level, nowMs }: MarketReadings,
): Assessment {
  const day = dayById.get(week.itemId);
  const price = week.current ?? week.price;
  const rawPosition = h?.quantiles ? rangePosition(h.quantiles, price) : null;
  const position =
    h?.relativeQuantiles && level ? rangePosition(h.relativeQuantiles, price / level) : null;
  const volumeVsNormal = h?.medianDailyVolume ? week.dailyVolume / h.medianDailyVolume : null;
  const related = [...(links.get(week.itemId)?.keys() ?? [])]
    .flatMap((id) => {
      const r = weekById.get(id);
      return r && steady(r) && Math.abs(r.change) >= RELATED_MOVE
        ? [{ itemId: id, name: r.name, change: r.change }]
        : [];
    })
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || a.itemId - b.itemId);
  const relatedUp = related.filter((r) => r.change > 0).length;
  const relatedDown = related.length - relatedUp;
  const season = nearSeason(h?.seasons ?? [], nowMs);
  const dayReading = day && steady(day) ? day : undefined;

  const reasons: WatchReason[] = [];
  if (position != null && position <= LOW_SHARE) reasons.push('LOW_IN_RANGE');
  if (isUp(week) || isUp(dayReading)) reasons.push('RISING');
  if (volumeVsNormal != null && volumeVsNormal <= GONE_RATIO && week.change >= 0)
    reasons.push('SUPPLY_GONE');
  if (relatedUp > relatedDown && week.change <= RELATED_LAG) reasons.push('RELATED_RISING');
  if (season && season.meanExcess > 0) reasons.push('SEASONAL_TAILWIND');
  if (
    week.signals.includes('BOTTED_SOURCE') &&
    position != null &&
    position <= BOTTED_DIP_SHARE &&
    week.change <= 0
  )
    reasons.push('BOTTED_DIP');
  if (position != null && position >= HIGH_SHARE) reasons.push('HIGH_IN_RANGE');
  if (isDown(week) || isDown(dayReading)) reasons.push('FALLING');
  if ((dayReading?.change ?? 0) >= JUMPED_DAY || week.change >= JUMPED_WEEK)
    reasons.push('ALREADY_JUMPED');
  if (!reasons.includes('RISING') && (isFading(week) || isFading(dayReading)))
    reasons.push('FADING');
  if (volumeVsNormal != null && volumeVsNormal >= GLUT_RATIO && week.change < 0)
    reasons.push('VOLUME_GLUT');
  if (relatedDown > relatedUp && week.change >= -RELATED_LAG) reasons.push('RELATED_FALLING');
  if (season && season.meanExcess < 0) reasons.push('SEASONAL_HEADWIND');

  const tail = reasons.filter((r) => TAILWINDS.has(r)).length;
  return {
    price,
    dayChange: day?.change ?? null,
    volumeVsNormal,
    rangePosition: rawPosition,
    relativePosition: position,
    related: related.slice(0, MAX_RELATED),
    season,
    reasons,
    score: tail - (reasons.length - tail),
  };
}

export type Rating = 'STRONG_BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG_SELL';

/** Buy or Sell from this score either way: one reason alone is a Hold. */
export const RATING_MIN = 2;
/** Strong buy or Strong sell from this score either way. */
export const RATING_STRONG = 3;

export function ratingFor(score: number): Rating {
  if (score >= RATING_STRONG) return 'STRONG_BUY';
  if (score >= RATING_MIN) return 'BUY';
  if (score <= -RATING_STRONG) return 'STRONG_SELL';
  if (score <= -RATING_MIN) return 'SELL';
  return 'HOLD';
}

/** Pure: every item's reasons and score, filtered and sorted for the view. */
export function buildWatchlist(input: WatchlistInputs): {
  total: number;
  rows: WatchRowModel[];
  marketLevel: number | null;
} {
  const { args, history } = input;
  const readings = marketReadings(input);

  const rows: WatchRowModel[] = [];
  for (const h of history.items) {
    const week = readings.weekById.get(h.itemId);
    if (!week || !steady(week)) continue;
    const a = assess(week, h, readings);
    if (week.dailyVolume < args.minDailyVolume || a.price < args.minPrice) continue;
    if (args.view === 'TAILWINDS' ? a.score <= 0 : a.score >= 0) continue;
    rows.push({
      ...a,
      itemId: h.itemId,
      name: week.name,
      members: week.members,
      limit: week.limit,
      weekChange: week.change,
      dailyVolume: week.dailyVolume,
      normalDailyVolume: h.medianDailyVolume,
      rangeLow: h.quantiles?.[0] ?? null,
      rangeHigh: h.quantiles?.[h.quantiles.length - 1] ?? null,
      latestHigh: week.latestHigh,
      latestLow: week.latestLow,
      spread: week.spread,
      rating: ratingFor(a.score),
      sparkline: week.sparkline,
      baselinePrice: week.baselinePrice,
      botted: week.signals.includes('BOTTED_SOURCE'),
    });
  }
  const gpPerDay = (r: WatchRowModel) => r.price * r.dailyVolume;
  const sign = args.view === 'TAILWINDS' ? -1 : 1;
  rows.sort(
    (a, b) => sign * (a.score - b.score) || gpPerDay(b) - gpPerDay(a) || a.itemId - b.itemId,
  );
  return { total: rows.length, rows: rows.slice(0, MAX_ROWS), marketLevel: readings.level };
}

export interface WatchlistModel extends WatchArgs {
  total: number;
  rows: WatchRowModel[];
  /** Today's typical price against each item's three-year median (0.8: 20% below). */
  marketLevel: number | null;
  /** When the price-history snapshot was synced; null before the first `pnpm sync:history`. */
  historySyncedAt: string | null;
  /** Items the history covers. */
  historyItems: number;
  seasonDays: number;
  /** First and last day (YYYY-MM-DD) of the week judged. */
  weekFrom: string;
  weekTo: string;
  sources: DataSource[];
}

/** Every reading, both directions, no volume or price floor. */
async function readings(
  window: 'DAY' | 'WEEK',
  loaders: SnapshotLoaders,
  prices: PricesSource,
  news: NewsSource,
  nowMs: number,
): Promise<{ rows: PriceJumpRowModel[]; model: PriceJumpsModel }> {
  const base = { window, minChange: 0, minDailyVolume: 0, minPrice: 0 } as const;
  const [up, down] = await Promise.all(
    (['UP', 'DOWN'] as const).map((direction) =>
      priceJumps({ ...base, direction }, loaders, prices, news, nowMs, Infinity),
    ),
  );
  const seen = new Set(up!.rows.map((r) => r.itemId));
  return { rows: [...up!.rows, ...down!.rows.filter((r) => !seen.has(r.itemId))], model: up! };
}

/** The history snapshot, the week and day readings of every item, and the recipe links. */
export async function loadReadings(
  loaders: SnapshotLoaders,
  prices: PricesSource,
  news: NewsSource,
  nowMs: number,
) {
  const history = await loaders.loadPriceHistory();
  const week = await readings('WEEK', loaders, prices, news, nowMs);
  const day = await readings('DAY', loaders, prices, news, nowMs).catch(() => null);
  const market = (await prices.market()) ?? [];
  const idByName = new Map(market.map((m) => [m.item.name.toLowerCase(), m.item.id]));
  const actions = (await Promise.all(SKILL_IDS.map((s) => loaders.loadActions(s)))).flatMap((a) =>
    a ? [a] : [],
  );
  return { history, week, day: day?.rows ?? [], links: recipeLinks(actions, idByName) };
}

export async function watchlist(
  args: WatchArgs,
  loaders: SnapshotLoaders,
  prices: PricesSource,
  news: NewsSource,
  nowMs: number = Date.now(),
): Promise<WatchlistModel> {
  const { history, week, day, links } = await loadReadings(loaders, prices, news, nowMs);
  const built: ReturnType<typeof buildWatchlist> = history
    ? buildWatchlist({ args, history, week: week.rows, day, links, nowMs })
    : { total: 0, rows: [], marketLevel: null };
  const weekTo = new Date(week.model.buckets[week.model.buckets.length - 1]! * 1000)
    .toISOString()
    .slice(0, 10);
  const weekFrom = new Date(week.model.recentStart * 1000).toISOString().slice(0, 10);
  return {
    ...args,
    ...built,
    historySyncedAt: history?.syncedAt ?? null,
    historyItems: history?.items.length ?? 0,
    seasonDays: history?.seasonDays ?? 0,
    weekFrom,
    weekTo,
    sources: [...(history?.sources ?? []), ...week.model.sources].filter(
      (s, i, all) => all.findIndex((x) => x.url === s.url) === i,
    ),
  };
}

export const WATCHLIST_DATA_INFO = {
  notes: [
    'Watchlist counts reasons an item could rise or fall next: its place in a three-year range of Jagex guide prices (Weird Gloop), moves building or fading on the Wiki prices API, volume against its typical day, related items from skill recipes, seasonal windows from ten years of guide prices, and botted sources from Bot watch. The score is tailwinds minus headwinds, not a forecast. The Strong buy to Strong sell ratings on the Grand Exchange pages are that score in five bands.',
  ],
};
