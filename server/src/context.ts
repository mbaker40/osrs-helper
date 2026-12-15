import { HiscoresSource } from './sources/hiscores.js';
import { PricesSource } from './sources/prices.js';
import { WikiSource } from './sources/wiki.js';

export interface Sources {
  hiscores: HiscoresSource;
  prices: PricesSource;
  wiki: WikiSource;
}

export interface Context {
  sources: Sources;
}

/** Sources live for the life of the server so their caches are shared across requests. */
export function createSources(fetchImpl: typeof fetch = fetch): Sources {
  return {
    hiscores: new HiscoresSource(fetchImpl),
    prices: new PricesSource(fetchImpl),
    wiki: new WikiSource(fetchImpl),
  };
}
