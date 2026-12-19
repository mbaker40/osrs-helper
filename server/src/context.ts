import type { SnapshotLoaders } from './hub/hub.js';
import { SailingWikiSource } from './skills/sailing/index.js';
import { ExchangeHistorySource } from './sources/exchange.js';
import { HiscoresSource } from './sources/hiscores.js';
import { NewsSource } from './sources/news.js';
import type { Fetch } from './sources/http.js';
import { PricesSource } from './sources/prices.js';
import { WomSource } from './sources/wom.js';

export interface Sources {
  hiscores: HiscoresSource;
  prices: PricesSource;
  exchange: ExchangeHistorySource;
  wom: WomSource;
  news: NewsSource;
  sailingWiki: SailingWikiSource;
}

export interface Context {
  sources: Sources;
  /** Committed snapshots under server/data. Injected so tests can use fixtures. */
  snapshots: SnapshotLoaders;
}

/** Sources live for the life of the server so their caches are shared across requests. */
export function createSources(fetchImpl: Fetch = fetch): Sources {
  return {
    hiscores: new HiscoresSource(fetchImpl),
    prices: new PricesSource(fetchImpl),
    exchange: new ExchangeHistorySource(fetchImpl),
    wom: new WomSource(fetchImpl),
    news: new NewsSource(fetchImpl),
    sailingWiki: new SailingWikiSource(fetchImpl),
  };
}
