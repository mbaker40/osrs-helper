/**
 * Magic's unique tabs: Spells and High alchemy. The spells and the facts about High Level Alchemy
 * come from the `pnpm sync:magic` snapshots; rune prices and the alchemy items are joined per
 * request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type { ItemQty, MagicSpellRow } from '../../snapshots/types.js';
import type { MarketItem } from '../../sources/prices.js';

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface MagicHubModel {
  spells: Synced & { spells: (Omit<MagicSpellRow, 'wikiPage'> & { wikiUrl: string })[] };
  alchemy: Synced & {
    level: number | null;
    xp: number | null;
    castsPerHour: number | null;
    wikiUrl: string | null;
    runes: ItemQty[];
  };
}

const synced = (s: Synced | null): Synced => ({
  syncedAt: s?.syncedAt ?? null,
  sources: s?.sources ?? [],
});

/** Both tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function magicHub(loaders: SnapshotLoaders): Promise<MagicHubModel> {
  const [spells, alchemy] = await Promise.all([
    loaders.loadMagicSpells(),
    loaders.loadMagicAlchemy(),
  ]);
  return {
    spells: {
      ...synced(spells),
      spells: (spells?.spells ?? []).map(({ wikiPage, ...s }) => ({
        ...s,
        wikiUrl: wikiUrl(wikiPage),
      })),
    },
    alchemy: {
      ...synced(alchemy),
      level: alchemy?.level ?? null,
      xp: alchemy?.xp ?? null,
      castsPerHour: alchemy?.castsPerHour ?? null,
      wikiUrl: alchemy ? wikiUrl(alchemy.wikiPage) : null,
      runes: alchemy?.runes ?? [],
    },
  };
}

export interface AlchemyItemModel {
  itemId: number;
  name: string;
  members: boolean;
  limit: number | null;
  highAlch: number;
  buyPrice: number | null;
  buyTime: number | null;
  volume: number | null;
}

/** The items worth something to High Level Alchemy, unpriced ones included. Null stays null. */
export function alchemyItems(market: readonly MarketItem[] | null): AlchemyItemModel[] | null {
  if (!market) return null;
  return market.flatMap(({ item, high, highTime, volume }) =>
    item.highAlch
      ? [
          {
            itemId: item.id,
            name: item.name,
            members: item.members,
            limit: item.limit,
            highAlch: item.highAlch,
            buyPrice: high,
            buyTime: highTime,
            volume,
          },
        ]
      : [],
  );
}

export const MAGIC_DATA_INFO = {
  notes: [
    "Magic's spells come from each spell's own Wiki page, listed by its List of spells page; where the Wiki's tables give another figure, the Spells tab says so. High alchemy values, prices and volumes are live.",
  ],
};
