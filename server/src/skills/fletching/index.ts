/**
 * Fletching's unique tabs: Bows, Projectiles and Vale Totems. All three come from the
 * `pnpm sync:fletching` snapshots; prices are joined per request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  FletchingBowRow,
  FletchingProjectileRow,
  ItemQty,
  ValeTotemRewardRow,
  ValeTotemTierRow,
} from '../../snapshots/types.js';

type Linked<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };
export type FletchingItemModel = ItemQty;
export type ValeTotemModel = ValeTotemTierRow;

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface FletchingHubModel {
  bows: Synced & { bows: Linked<FletchingBowRow>[] };
  projectiles: Synced & {
    dartTipQuest: string | null;
    projectiles: Linked<FletchingProjectileRow>[];
  };
  valeTotems: Synced & {
    level: number | null;
    miniquest: string | null;
    offeringsPerRoll: number | null;
    decorationsPerTotem: number | null;
    tiers: ValeTotemModel[];
    rewards: Linked<ValeTotemRewardRow>[];
  };
}

const linked = <T extends { wikiPage: string }>({ wikiPage, ...row }: T): Linked<T> => ({
  ...row,
  wikiUrl: wikiUrl(wikiPage),
});
const synced = (s: Synced | null): Synced => ({
  syncedAt: s?.syncedAt ?? null,
  sources: s?.sources ?? [],
});

/** All three tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function fletchingHub(loaders: SnapshotLoaders): Promise<FletchingHubModel> {
  const [bows, projectiles, vale] = await Promise.all([
    loaders.loadFletchingBows(),
    loaders.loadFletchingProjectiles(),
    loaders.loadFletchingValeTotems(),
  ]);
  return {
    bows: { ...synced(bows), bows: (bows?.bows ?? []).map((b) => linked(b)) },
    projectiles: {
      ...synced(projectiles),
      dartTipQuest: projectiles?.dartTipQuest ?? null,
      projectiles: (projectiles?.projectiles ?? []).map((p) => linked(p)),
    },
    valeTotems: {
      ...synced(vale),
      level: vale?.level ?? null,
      miniquest: vale?.miniquest ?? null,
      offeringsPerRoll: vale?.offeringsPerRoll ?? null,
      decorationsPerTotem: vale?.decorationsPerTotem ?? null,
      tiers: vale?.tiers ?? [],
      rewards: (vale?.rewards ?? []).map((r) => linked(r)),
    },
  };
}

export const FLETCHING_DATA_INFO = {
  notes: [
    "Fletching's bows and projectiles come from the tables on the Wiki's Fletching page, with set sizes and materials from each item's recipe. Where a table and the recipe give different XP, the recipe is used. Vale Totems comes from the Wiki's Vale Totems and Vale offerings pages.",
  ],
};
