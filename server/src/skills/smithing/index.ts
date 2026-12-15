/**
 * Smithing's unique tabs: Blast Furnace, Giants' Foundry and Smithing table. All three come from
 * the `pnpm sync:smithing` snapshots; costs and values are joined to live prices per request by
 * field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  SmithingBlastFurnaceSnapshot,
  SmithingFoundryRewardRow,
  SmithingFurnaceBarRow,
  SmithingFurnaceRateRow,
  SmithingItemRow,
  SmithingMetalRow,
  SmithingMouldRow,
} from '../../snapshots/types.js';
import type { PriceBook } from '../../sources/prices.js';

type WithUrl<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };
interface Tab {
  syncedAt: string | null;
  sources: DataSource[];
}

export interface SmithingHubModel {
  blastFurnace: Tab & {
    fees: SmithingBlastFurnaceSnapshot['fees'] | null;
    bars: WithUrl<SmithingFurnaceBarRow>[];
    rates: SmithingFurnaceRateRow[];
  };
  foundry: Tab & { moulds: SmithingMouldRow[]; rewards: WithUrl<SmithingFoundryRewardRow>[] };
  smithables: Tab & {
    metals: (Omit<SmithingMetalRow, 'items'> & { items: WithUrl<SmithingItemRow>[] })[];
  };
}

const withUrl = <T extends { wikiPage: string }>({ wikiPage, ...row }: T): WithUrl<T> => ({
  ...row,
  wikiUrl: wikiUrl(wikiPage),
});
const tab = (snapshot: Tab | null): Tab => ({
  syncedAt: snapshot?.syncedAt ?? null,
  sources: snapshot?.sources ?? [],
});

/** All three tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function smithingHub(loaders: SnapshotLoaders): Promise<SmithingHubModel> {
  const [furnace, foundry, smithables] = await Promise.all([
    loaders.loadSmithingBlastFurnace(),
    loaders.loadSmithingFoundry(),
    loaders.loadSmithingSmithables(),
  ]);
  return {
    blastFurnace: {
      ...tab(furnace),
      fees: furnace?.fees ?? null,
      bars: (furnace?.bars ?? []).map((r) => withUrl(r)),
      rates: furnace?.rates ?? [],
    },
    foundry: {
      ...tab(foundry),
      moulds: foundry?.moulds ?? [],
      rewards: (foundry?.rewards ?? []).map((r) => withUrl(r)),
    },
    smithables: {
      ...tab(smithables),
      metals: (smithables?.metals ?? []).map((m) => ({
        ...m,
        items: m.items.map((r) => withUrl(r)),
      })),
    },
  };
}

/**
 * Coins to buy the items at the instant-buy price. Unlike `netCost`, an item with no Grand
 * Exchange id makes the total unknown instead of free.
 */
export function materialCost(
  inputs: readonly { itemId?: number | null; quantity: number }[],
  book: PriceBook,
): number | null {
  let total = 0;
  for (const i of inputs) {
    const price = i.itemId == null ? null : book.byId(i.itemId)?.high;
    if (price == null) return null;
    total += i.quantity * price;
  }
  return total;
}

/** Coins from selling `quantity` at the instant-sell price, before Grand Exchange tax. */
export function saleValue(
  itemId: number | null | undefined,
  quantity: number,
  book: PriceBook,
): number | null {
  const price = itemId == null ? null : book.byId(itemId)?.low;
  return price == null ? null : price * quantity;
}

export const SMITHING_DATA_INFO = {
  notes: [
    "Smithing's Blast Furnace rates and fees come from the Wiki's Blast Furnace page, and its ore per bar from the Wiki's recipes. Giants' Foundry moulds and rewards come from the tables on that page. The Smithing table tab uses the per-metal tables on the Wiki's Smithing page, joined to the same recipes. Profits there ignore Grand Exchange tax.",
  ],
};
