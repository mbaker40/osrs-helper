/**
 * pnpm sync:history
 * Writes server/data/shared/price-history.json, the long-run summary behind the Grand Exchange
 * Watchlist page, for the UNIVERSE_SIZE items with the most gp traded in the last 24 hours:
 * - each item's guide-price range over three years (Weird Gloop's daily history of Jagex's guide
 *   price), as quantiles, so the server can place today's price in it without a request per item;
 * - its median daily volume over the last year (the Wiki's daily series);
 * - the calendar windows in which it has moved the same way against the market in almost every
 *   one of the last ten years.
 * About two requests per item, one at a time. Validated first; on failure nothing is written.
 */
import { join } from 'node:path';
import type { PriceHistoryItem, PriceHistorySnapshot } from '../src/snapshots/types.js';
import {
  SEASON_DAYS,
  SEASON_MAX_AGAINST,
  SEASON_MIN_MOVE,
  SEASON_MIN_YEARS,
  SEASON_RECENT_YEARS,
  UNIVERSE_SIZE,
  buildPriceHistoryItem,
  marketIndex,
  parseGuideRows,
  pickUniverse,
  seasonalWindows,
  validatePriceHistory,
  type DayPrices,
  type WikiDayRow,
} from './lib/priceHistory.js';
import { DATA_DIR, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchJson, fetchMapping } from './lib/wiki.js';

const PRICES = 'https://prices.runescape.wiki/api/v2/osrs';
const EXCHANGE = 'https://api.weirdgloop.org/exchange/history/osrs';

async function main(): Promise<void> {
  const nowMs = Date.now();
  const mapping = await fetchMapping();
  const names = new Map(mapping.map((m) => [m.id, m.name]));
  const day = await fetchJson<{ data: Record<string, Record<string, number | null>> }>(
    `${PRICES}/24h`,
  );
  const ids = pickUniverse(day.data, new Set(names.keys()));

  const histories = new Map<number, DayPrices>();
  const volumes = new Map<number, WikiDayRow[]>();
  let failed = 0;
  for (const [n, id] of ids.entries()) {
    try {
      histories.set(
        id,
        parseGuideRows(await fetchJson(`${EXCHANGE}/all?id=${id}&compress=true`), id),
      );
      const series = await fetchJson<{ data?: WikiDayRow[] }>(
        `${PRICES}/timeseries?lookback=1y&id=${id}`,
      );
      volumes.set(id, series.data ?? []);
    } catch (err) {
      failed++;
      console.error(`  ✗ ${names.get(id)} (${id}): ${(err as Error).message}`);
    }
    if ((n + 1) % 50 === 0) console.log(`  ${n + 1}/${ids.length} items`);
  }

  const seasons = seasonalWindows(histories, nowMs);
  const index = marketIndex(histories, nowMs);
  const items = ids.flatMap((id): PriceHistoryItem[] => {
    const prices = histories.get(id);
    if (!prices) return [];
    const item = buildPriceHistoryItem(
      id,
      names.get(id)!,
      prices,
      volumes.get(id) ?? [],
      seasons.get(id) ?? [],
      index,
      nowMs,
    );
    return item ? [item] : [];
  });

  const snap: PriceHistorySnapshot = {
    syncedAt: new Date(nowMs).toISOString(),
    sources: [
      {
        label: "Weird Gloop exchange history (Jagex's daily guide price)",
        url: 'https://api.weirdgloop.org/#/exchange',
      },
      { label: 'OSRS Wiki real-time prices API (24h and daily series)', url: `${PRICES}/24h` },
      { label: 'GE item mapping', url: MAPPING_URL },
    ],
    seasonDays: SEASON_DAYS,
    seasonMinYears: SEASON_MIN_YEARS,
    seasonMaxAgainst: SEASON_MAX_AGAINST,
    seasonRecentYears: SEASON_RECENT_YEARS,
    seasonMinMove: SEASON_MIN_MOVE,
    items,
  };
  const errors = validatePriceHistory(snap);
  if (failed > ids.length / 10) errors.push(`${failed} of ${ids.length} items failed to download`);
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`history: ${errors.length} validation error(s); nothing written`);
  }
  const changed = writeSnapshot(join(DATA_DIR, 'shared', 'price-history.json'), snap);
  const seasonal = items.filter((i) => i.seasons.length).length;
  console.log(
    `history: ${items.length} of ${UNIVERSE_SIZE} items (${items.filter((i) => i.quantiles).length} with a ` +
      `three-year range, ${seasonal} with a seasonal window), price-history.json ${changed ? 'written' : 'unchanged'}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
