/**
 * Hitpoints' unique tabs: Combat XP planner, and Healing and regeneration. Both come from the
 * `pnpm sync:hitpoints` snapshots; prices are joined per request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  HitpointsHealingKind,
  HitpointsHealingRow,
  HitpointsRegenRate,
  HitpointsStyleGroup,
  HitpointsStyleRow,
} from '../../snapshots/types.js';

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface HitpointsHubModel {
  planner: Synced & {
    hitpointsXpPerDamage: number | null;
    slayerXpPerHitpoint: number | null;
    styles: (Omit<HitpointsStyleRow, 'group' | 'wikiPage'> & {
      group: Uppercase<HitpointsStyleGroup>;
      wikiUrl: string;
    })[];
  };
  healing: Synced & {
    regenRates: HitpointsRegenRate[];
    overhealDecayPerMinute: number | null;
    rows: (Omit<HitpointsHealingRow, 'kind' | 'wikiPage'> & {
      kind: Uppercase<HitpointsHealingKind>;
      wikiUrl: string;
    })[];
  };
}

const upper = <T extends string>(s: T) => s.toUpperCase() as Uppercase<T>;
const synced = (s: Synced | null): Synced => ({
  syncedAt: s?.syncedAt ?? null,
  sources: s?.sources ?? [],
});

/** Both tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function hitpointsHub(loaders: SnapshotLoaders): Promise<HitpointsHubModel> {
  const [planner, healing] = await Promise.all([
    loaders.loadHitpointsPlanner(),
    loaders.loadHitpointsHealing(),
  ]);
  return {
    planner: {
      ...synced(planner),
      hitpointsXpPerDamage: planner?.hitpointsXpPerDamage ?? null,
      slayerXpPerHitpoint: planner?.slayerXpPerHitpoint ?? null,
      styles: (planner?.styles ?? []).map(({ wikiPage, group, ...s }) => ({
        ...s,
        group: upper(group),
        wikiUrl: wikiUrl(wikiPage),
      })),
    },
    healing: {
      ...synced(healing),
      regenRates: healing?.regenRates ?? [],
      overhealDecayPerMinute: healing?.overhealDecayPerMinute ?? null,
      rows: (healing?.rows ?? []).map(({ wikiPage, kind, ...r }) => ({
        ...r,
        kind: upper(kind),
        wikiUrl: wikiUrl(wikiPage),
      })),
    },
  };
}

interface Priced {
  byId(id: number): { high?: number | null } | null | undefined;
}

/** Everything a row needs at the instant-buy price. Null with nothing to buy or a price missing. */
export function healingCost(
  items: readonly { itemId?: number | null; quantity: number }[],
  book: Priced,
): number | null {
  if (items.length === 0) return null;
  let total = 0;
  for (const i of items) {
    const high = i.itemId == null ? null : book.byId(i.itemId)?.high;
    if (high == null) return null;
    total += high * i.quantity;
  }
  return total;
}

export const HITPOINTS_DATA_INFO = {
  notes: [
    "Hitpoints' XP per damage comes from the Wiki's Combat Options, Powered staff and Dwarf multicannon pages, and its healing and regeneration from the Hitpoints and Dream pages and the tables they include. What each source needs is what its own page states; a dash means the page states nothing.",
  ],
};
