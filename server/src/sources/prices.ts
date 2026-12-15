import { TtlCache } from './cache.js';
import { getJson, type Fetch } from './http.js';

const API = 'https://prices.runescape.wiki/api/v1/osrs';

interface MappingEntry {
  id: number;
  name: string;
}
interface LatestEntry {
  high: number | null;
  highTime: number | null;
  low: number | null;
  lowTime: number | null;
}

export interface ItemPrice {
  itemId: number;
  name: string;
  high: number | null;
  low: number | null;
  highTime: number | null;
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * OSRS Wiki real-time prices. The wiki asks tools to fetch /latest for all items in one call
 * rather than one call per item, so both lists are fetched whole and cached.
 */
export class PricesSource {
  private mapping = new TtlCache<Map<string, MappingEntry>>(24 * 60 * 60_000);
  private latest = new TtlCache<Record<string, LatestEntry>>(60_000);

  constructor(private fetchImpl: Fetch = fetch) {}

  private getMapping() {
    return this.mapping.get('all', async () => {
      const rows = await getJson<MappingEntry[]>(this.fetchImpl, `${API}/mapping`);
      return new Map(rows.map((r) => [norm(r.name), r]));
    });
  }

  private getLatest() {
    return this.latest.get('all', async () => {
      const body = await getJson<{ data: Record<string, LatestEntry> }>(
        this.fetchImpl,
        `${API}/latest`,
      );
      return body.data;
    });
  }

  /** Null when the item isn't tradeable on the GE, the name doesn't match, or the API is down. */
  async byName(name: string): Promise<ItemPrice | null> {
    try {
      const [mapping, latest] = await Promise.all([this.getMapping(), this.getLatest()]);
      const item = mapping.get(norm(name));
      if (!item) return null;
      const p = latest[String(item.id)];
      return {
        itemId: item.id,
        name: item.name,
        high: p?.high ?? null,
        low: p?.low ?? null,
        highTime: p?.highTime ?? null,
      };
    } catch {
      return null;
    }
  }

  async knownNames(): Promise<Set<string>> {
    return new Set((await this.getMapping()).keys());
  }
}
