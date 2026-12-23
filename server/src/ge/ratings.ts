/**
 * Grand Exchange ratings: Strong buy to Strong sell for any item, with the reasons behind it.
 * The score is the Watchlist's (tailwinds minus headwinds), so an item reads the same on every
 * page. One pass rates the whole market and is shared for RATINGS_TTL_MS.
 */
import type { SnapshotLoaders } from '../hub/hub.js';
import type { SeasonalWindow } from '../snapshots/types.js';
import { TtlCache } from '../sources/cache.js';
import type { NewsSource } from '../sources/news.js';
import type { PricesSource } from '../sources/prices.js';
import type { RelatedMoverModel } from './priceJumps.js';
import {
  assess,
  loadReadings,
  marketReadings,
  ratingFor,
  steady,
  type Rating,
  type WatchlistInputs,
  type WatchReason,
} from './watchlist.js';

export const RATINGS_TTL_MS = 5 * 60_000;
/** Most items per request: about the whole market, as rating one is a map lookup. */
export const MAX_RATED_ITEMS = 5000;

/** Why an item has no rating: its price is not steady enough to read, or it did not trade. */
export type UnratedReason = 'NOT_TRADED' | 'THIN_MARKET' | 'SPIKY_TRADES';

export interface ItemRatingModel {
  itemId: number;
  /** Null when the item cannot be rated; see unrated. */
  rating: Rating | null;
  unrated: UnratedReason | null;
  score: number;
  reasons: WatchReason[];
  /** False: no three-year range, so only recent moves and related items were read. */
  hasRange: boolean;
  weekChange: number | null;
  dayChange: number | null;
  volumeVsNormal: number | null;
  relativePosition: number | null;
  related: RelatedMoverModel[];
  season: SeasonalWindow | null;
  seasonDays: number;
}

const unratedItem = (
  itemId: number,
  unrated: UnratedReason,
  seasonDays: number,
): ItemRatingModel => ({
  itemId,
  rating: null,
  unrated,
  score: 0,
  reasons: [],
  hasRange: false,
  weekChange: null,
  dayChange: null,
  volumeVsNormal: null,
  relativePosition: null,
  related: [],
  season: null,
  seasonDays,
});

export type RatingInputs = Omit<WatchlistInputs, 'args' | 'history'> & {
  history: WatchlistInputs['history'] | null;
};

/** Pure: a function that rates any item from one set of readings. */
export function rater(input: RatingInputs): (itemId: number) => ItemRatingModel {
  const { history } = input;
  const seasonDays = history?.seasonDays ?? 0;
  const items = new Map(history?.items.map((h) => [h.itemId, h]));
  const readings = marketReadings({
    ...input,
    history: history ?? ({ items: [] } as unknown as WatchlistInputs['history']),
  });
  return (itemId) => {
    const week = readings.weekById.get(itemId);
    if (!week) return unratedItem(itemId, 'NOT_TRADED', seasonDays);
    if (!steady(week))
      return unratedItem(
        itemId,
        week.signals.includes('THIN_MARKET') ? 'THIN_MARKET' : 'SPIKY_TRADES',
        seasonDays,
      );
    const a = assess(week, items.get(itemId), readings);
    return {
      itemId,
      rating: ratingFor(a.score),
      unrated: null,
      score: a.score,
      reasons: a.reasons,
      hasRange: a.relativePosition != null,
      weekChange: week.change,
      dayChange: a.dayChange,
      volumeVsNormal: a.volumeVsNormal,
      relativePosition: a.relativePosition,
      related: a.related,
      season: a.season,
      seasonDays,
    };
  };
}

/** One cache per prices source, so tests with their own sources never share ratings. */
const caches = new WeakMap<PricesSource, TtlCache<ReturnType<typeof rater>>>();

export async function itemRatings(
  itemIds: readonly number[],
  loaders: SnapshotLoaders,
  prices: PricesSource,
  news: NewsSource,
): Promise<ItemRatingModel[]> {
  const ids = [...new Set(itemIds)].slice(0, MAX_RATED_ITEMS);
  if (!ids.length) return [];
  let cache = caches.get(prices);
  if (!cache) caches.set(prices, (cache = new TtlCache(RATINGS_TTL_MS)));
  const rate = await cache.get('all', async () => {
    const nowMs = Date.now();
    const { history, week, day, links } = await loadReadings(loaders, prices, news, nowMs);
    return rater({ history, week: week.rows, day, links, nowMs });
  });
  return ids.map(rate);
}
