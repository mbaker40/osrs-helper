/**
 * Weird Gloop's exchange history API: Jagex's daily Grand Exchange guide price for an item back
 * to 2015, the long run the Wiki's real-time prices API (one year at most) cannot show.
 * https://api.weirdgloop.org/#/exchange
 */
import { GraphQLError } from 'graphql';
import { MAX_KEYED_ENTRIES, TtlCache } from './cache.js';
import { asArray, asRecord, getJson, numOrNull, type Fetch } from './http.js';

export const EXCHANGE_API = 'https://api.weirdgloop.org/exchange/history/osrs';

export interface GuidePricePoint {
  /** Unix seconds. */
  timestamp: number;
  /** Jagex's guide price, in gp. */
  price: number;
  /** Units traded that day, as Jagex reports it. Null before Jagex published volumes. */
  volume: number | null;
}

/** Parses `{"<id>": [[ms, price, volume?], ...]}` (compress=true), oldest first. */
export function parseGuideHistory(raw: unknown, id: number): GuidePricePoint[] {
  return asArray(asRecord(raw)[String(id)])
    .flatMap((row) => {
      const [ms, price, volume] = asArray(row).map(numOrNull);
      return ms != null && price != null
        ? [{ timestamp: Math.round(ms / 1000), price, volume: volume ?? null }]
        : [];
    })
    .sort((a, b) => a.timestamp - b.timestamp);
}

export class ExchangeHistorySource {
  /** Guide prices change once a day. */
  private cache = new TtlCache<GuidePricePoint[]>(6 * 60 * 60_000, Date.now, MAX_KEYED_ENTRIES);

  constructor(private fetchImpl: Fetch = fetch) {}

  /** About weekly guide prices for the item's whole GE life (Weird Gloop's `sample`). */
  async history(id: number): Promise<GuidePricePoint[]> {
    if (!Number.isInteger(id) || id < 0)
      throw new GraphQLError('Item ids are non-negative whole numbers.', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    try {
      return await this.cache.get(String(id), async () =>
        parseGuideHistory(
          await getJson(this.fetchImpl, `${EXCHANGE_API}/sample?id=${id}&compress=true`),
          id,
        ),
      );
    } catch {
      throw new GraphQLError(
        'The Weird Gloop exchange API could not be reached. Try again shortly.',
        {
          extensions: { code: 'UPSTREAM_UNAVAILABLE' },
        },
      );
    }
  }
}
