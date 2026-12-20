import { GraphQLError } from 'graphql';
import { MAX_KEYED_ENTRIES, TtlCache } from './cache.js';
import { asArray, asRecord, getJson, isRecord, numOrNull, strOrNull, type Fetch } from './http.js';

export const PRICES_API = 'https://prices.runescape.wiki/api/v2/osrs';

export interface MappingItem {
  id: number;
  name: string;
  examine: string | null;
  members: boolean;
  /** Grand Exchange buy limit per 4 hours. */
  limit: number | null;
  highAlch: number | null;
  /** Shop value in coins (high alchemy is 60% of it). Optional: older fixtures lack it. */
  value?: number | null;
  /** Wiki image file name. */
  icon: string | null;
}

export interface ItemPrice {
  itemId: number;
  name: string;
  /** Latest instant-buy price. */
  high: number | null;
  /** Latest instant-sell price. */
  low: number | null;
  highTime: number | null;
  lowTime: number | null;
}

export interface PriceAverage {
  avgHigh: number | null;
  avgLow: number | null;
  highVolume: number | null;
  lowVolume: number | null;
}

export interface PricePoint extends PriceAverage {
  /** Unix seconds. */
  timestamp: number;
}

/** One Grand Exchange item with its latest buy price and the last hour's trades. */
export interface MarketItem {
  item: MappingItem;
  /** Latest instant-buy price. */
  high: number | null;
  /** Unix seconds of that trade. */
  highTime: number | null;
  /** Bought plus sold in the last full hour; 0 when none were. Null when that is not known. */
  volume: number | null;
}

export const DAY_SECONDS = 86_400;
export const HOUR_SECONDS = 3_600;

export type Lookback = 'SIX_HOURS' | 'DAY' | 'WEEK' | 'MONTH' | 'YEAR';
export type Window = '5m' | '1h';

/** The v2 `lookback` values. The API also accepts 6m, which the schema does not expose. */
export const LOOKBACK_PARAM: Record<Lookback, string> = {
  SIX_HOURS: '6h',
  DAY: '24h',
  WEEK: '7d',
  MONTH: '30d',
  YEAR: '1y',
};

interface LatestEntry {
  high: number | null;
  low: number | null;
  highTime: number | null;
  lowTime: number | null;
}

interface Mapping {
  byId: Map<number, MappingItem>;
  byName: Map<string, MappingItem>;
  all: MappingItem[];
}

/** A consistent view of the mapping and latest prices for synchronous bulk lookups. */
export interface PriceBook {
  byId(id: number): ItemPrice | null;
  byName(name: string): ItemPrice | null;
  /** By id when one is given, else by name. */
  find(itemId: number | null | undefined, name: string): ItemPrice | null;
}

/** Used when the prices API is down: every lookup misses. */
export const EMPTY_BOOK: PriceBook = { byId: () => null, byName: () => null, find: () => null };

const norm = (s: string) => s.trim().toLowerCase();

export function parseMapping(raw: unknown): MappingItem[] {
  const out: MappingItem[] = [];
  for (const row of asArray(raw)) {
    if (!isRecord(row)) continue;
    const id = numOrNull(row.id);
    const name = strOrNull(row.name);
    if (id == null || !name) continue;
    out.push({
      id,
      name,
      examine: strOrNull(row.examine),
      members: row.members === true,
      limit: numOrNull(row.limit),
      highAlch: numOrNull(row.highalch),
      value: numOrNull(row.value),
      icon: strOrNull(row.icon),
    });
  }
  return out;
}

/** `{ data: { "<id>": { high, highTime, low, lowTime } } }` */
export function parseLatest(raw: unknown): Map<number, LatestEntry> {
  const out = new Map<number, LatestEntry>();
  for (const [id, v] of Object.entries(asRecord(asRecord(raw).data))) {
    if (!isRecord(v)) continue;
    out.set(Number(id), {
      high: numOrNull(v.high),
      low: numOrNull(v.low),
      highTime: numOrNull(v.highTime),
      lowTime: numOrNull(v.lowTime),
    });
  }
  return out;
}

const average = (v: Record<string, unknown>): PriceAverage => ({
  avgHigh: numOrNull(v.avgHighPrice),
  avgLow: numOrNull(v.avgLowPrice),
  highVolume: numOrNull(v.highPriceVolume),
  lowVolume: numOrNull(v.lowPriceVolume),
});

/** `{ data: { "<id>": { avgHighPrice, highPriceVolume, avgLowPrice, lowPriceVolume } } }` */
export function parseAverages(raw: unknown): Map<number, PriceAverage> {
  const out = new Map<number, PriceAverage>();
  for (const [id, v] of Object.entries(asRecord(asRecord(raw).data)))
    if (isRecord(v)) out.set(Number(id), average(v));
  return out;
}

/** `{ data: [{ timestamp, avgHighPrice, avgLowPrice, highPriceVolume, lowPriceVolume }] }` */
export function parseSeries(raw: unknown): PricePoint[] {
  const out: PricePoint[] = [];
  for (const v of asArray(asRecord(raw).data)) {
    if (!isRecord(v)) continue;
    const timestamp = numOrNull(v.timestamp);
    if (timestamp != null) out.push({ timestamp, ...average(v) });
  }
  return out.sort((a, b) => a.timestamp - b.timestamp);
}

function makeBook(mapping: Mapping, latest: Map<number, LatestEntry>): PriceBook {
  const price = (item: MappingItem | undefined): ItemPrice | null => {
    if (!item) return null;
    const p = latest.get(item.id);
    return {
      itemId: item.id,
      name: item.name,
      high: p?.high ?? null,
      low: p?.low ?? null,
      highTime: p?.highTime ?? null,
      lowTime: p?.lowTime ?? null,
    };
  };
  const byId = (id: number) => price(mapping.byId.get(id));
  const byName = (name: string) => price(mapping.byName.get(norm(name)));
  return { byId, byName, find: (id, name) => (id != null ? byId(id) : null) ?? byName(name) };
}

const unavailable = () =>
  new GraphQLError('The OSRS Wiki prices API could not be reached. Try again shortly.', {
    extensions: { code: 'UPSTREAM_UNAVAILABLE' },
  });

/**
 * OSRS Wiki real-time prices (API v2). The wiki asks tools to fetch /latest, /5m and /1h for
 * all items in one call rather than one call per item, so those are fetched whole and cached;
 * only /timeseries is per item.
 */
export class PricesSource {
  private mapping = new TtlCache<Mapping>(24 * 60 * 60_000);
  private latest = new TtlCache<Map<number, LatestEntry>>(60_000);
  private averages = new TtlCache<Map<number, PriceAverage>>(60_000);
  private timeseries = new TtlCache<PricePoint[]>(5 * 60_000, Date.now, MAX_KEYED_ENTRIES);
  /** A year of daily points changes once a day; long-run signals read many of them. */
  private yearly = new TtlCache<PricePoint[]>(6 * 60 * 60_000, Date.now, MAX_KEYED_ENTRIES);
  private days = new TtlCache<Map<number, PriceAverage>>(30 * DAY_SECONDS * 1000, Date.now, 64);
  /** An hour that has ended never changes; two days of them cover every Price jumps window. */
  private hours = new TtlCache<Map<number, PriceAverage>>(2 * DAY_SECONDS * 1000, Date.now, 60);

  constructor(private fetchImpl: Fetch = fetch) {}

  private getMapping() {
    return this.mapping.get('all', async () => {
      const all = parseMapping(await getJson(this.fetchImpl, `${PRICES_API}/mapping`));
      return {
        all,
        byId: new Map(all.map((r) => [r.id, r])),
        byName: new Map(all.map((r) => [norm(r.name), r])),
      };
    });
  }

  private getLatest() {
    return this.latest.get('all', async () =>
      parseLatest(await getJson(this.fetchImpl, `${PRICES_API}/latest`)),
    );
  }

  /**
   * Mapping plus latest prices in at most two upstream calls, for pricing many items at once.
   * Never throws: when the API is down every lookup returns null.
   */
  async book(): Promise<PriceBook> {
    try {
      const [mapping, latest] = await Promise.all([this.getMapping(), this.getLatest()]);
      return makeBook(mapping, latest);
    } catch {
      return EMPTY_BOOK;
    }
  }

  /** Null when the item isn't tradeable on the GE, the name doesn't match, or the API is down. */
  async byName(name: string): Promise<ItemPrice | null> {
    return (await this.book()).byName(name);
  }

  async byId(id: number): Promise<ItemPrice | null> {
    return (await this.book()).byId(id);
  }

  /** Mapping details for one item. Null when the id is unknown. */
  async item(id: number): Promise<MappingItem | null> {
    try {
      return (await this.getMapping()).byId.get(id) ?? null;
    } catch {
      throw unavailable();
    }
  }

  /** Items whose name contains the query: exact match first, then prefix, then the rest. */
  async search(query: string, limit = 20): Promise<MappingItem[]> {
    const q = norm(query);
    if (!q) return [];
    let all: MappingItem[];
    try {
      all = (await this.getMapping()).all;
    } catch {
      throw unavailable();
    }
    const rank = (name: string) => (name === q ? 0 : name.startsWith(q) ? 1 : 2);
    return all
      .filter((i) => norm(i.name).includes(q))
      .sort((a, b) => rank(norm(a.name)) - rank(norm(b.name)) || a.name.localeCompare(b.name, 'en'))
      .slice(0, Math.max(1, Math.min(100, Math.floor(limit) || 20)));
  }

  private getAverages(window: Window) {
    return this.averages.get(window, async () =>
      parseAverages(await getJson(this.fetchImpl, `${PRICES_API}/${window}`)),
    );
  }

  /** Every item's latest instant prices, by id. Throws when the API is down. */
  async latestAll(): Promise<Map<number, LatestEntry>> {
    return this.getLatest();
  }

  /** Every item's latest 5-minute or 1-hour average. Throws when the API is down. */
  async averagesAll(window: Window): Promise<Map<number, PriceAverage>> {
    return this.getAverages(window);
  }

  /**
   * Every item's average over the hour starting at `hourStart` (unix seconds, a multiple of
   * 3600). Throws when the API is down or has nothing for that hour yet, so an hour that is not
   * published is fetched again next time rather than cached empty.
   */
  async hourly(hourStart: number): Promise<Map<number, PriceAverage>> {
    if (!Number.isInteger(hourStart) || hourStart % HOUR_SECONDS !== 0)
      throw new Error(`hourly(): ${hourStart} is not the start of an hour`);
    return this.hours.get(String(hourStart), async () => {
      const out = parseAverages(
        await getJson(this.fetchImpl, `${PRICES_API}/1h?timestamp=${hourStart}`),
      );
      if (!out.size) throw new Error(`No hourly prices for ${hourStart} yet`);
      return out;
    });
  }

  /** The 5-minute or 1-hour average for one item. Null when it did not trade or the API is down. */
  async average(id: number, window: Window): Promise<PriceAverage | null> {
    try {
      return (await this.getAverages(window)).get(id) ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Every item at once, from the same three cached downloads the other lookups share. Null when
   * the API is down; a missing hourly average only leaves the volumes null.
   */
  async market(): Promise<MarketItem[] | null> {
    try {
      const [mapping, latest, hour] = await Promise.all([
        this.getMapping(),
        this.getLatest(),
        this.getAverages('1h').catch(() => null),
      ]);
      return mapping.all.map((item) => {
        const price = latest.get(item.id);
        const traded = hour?.get(item.id);
        return {
          item,
          high: price?.high ?? null,
          highTime: price?.highTime ?? null,
          volume: hour && (traded?.highVolume ?? 0) + (traded?.lowVolume ?? 0),
        };
      });
    } catch {
      return null;
    }
  }

  /**
   * Every item's average over the 24 hours starting at `dayStart` (unix seconds, a multiple of
   * 86400). A day that has ended never changes, so it is kept for a month. Items that did not
   * trade that day are missing. Throws when the API is down.
   */
  async daily(dayStart: number): Promise<Map<number, PriceAverage>> {
    if (!Number.isInteger(dayStart) || dayStart % DAY_SECONDS !== 0)
      throw new Error(`daily(): ${dayStart} is not the start of a UTC day`);
    return this.days.get(String(dayStart), async () =>
      parseAverages(await getJson(this.fetchImpl, `${PRICES_API}/24h?timestamp=${dayStart}`)),
    );
  }

  /** Price history for one item, oldest first. */
  async series(id: number, lookback: Lookback = 'DAY'): Promise<PricePoint[]> {
    if (!Number.isInteger(id) || id < 0) {
      throw new GraphQLError('Item ids are non-negative whole numbers.', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    const param = LOOKBACK_PARAM[lookback];
    const cache = lookback === 'YEAR' ? this.yearly : this.timeseries;
    try {
      return await cache.get(`${id}:${param}`, async () =>
        parseSeries(
          await getJson(this.fetchImpl, `${PRICES_API}/timeseries?lookback=${param}&id=${id}`),
        ),
      );
    } catch {
      throw unavailable();
    }
  }

  async knownNames(): Promise<Set<string>> {
    return new Set((await this.getMapping()).byName.keys());
  }
}
