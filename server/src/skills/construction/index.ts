/**
 * Construction's unique tabs: Mahogany Homes, House milestones, and Planks and servants. All
 * three come from the `pnpm sync:construction` snapshots; prices are joined per request by the
 * field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  ConstructionContractRewardRow,
  ConstructionContractTierRow,
  ConstructionMilestoneRow,
  ConstructionMilestoneSection,
  ConstructionPlankMake,
  ConstructionPlankRow,
  ConstructionServantRow,
} from '../../snapshots/types.js';

type Linked<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };
export type ContractTierModel = ConstructionContractTierRow & {
  bar: string;
  barItemId: number | null;
};

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface ConstructionHubModel {
  mahoganyHomes: Synced & {
    tiers: ContractTierModel[];
    rewards: Linked<ConstructionContractRewardRow>[];
  };
  milestones: Synced & {
    sections: (Omit<ConstructionMilestoneSection, 'rows'> & {
      rows: Linked<ConstructionMilestoneRow>[];
    })[];
  };
  planks: Synced & {
    planks: Linked<ConstructionPlankRow>[];
    plankMake: ConstructionPlankMake | null;
    tripsPerPayment: number | null;
    servants: Linked<ConstructionServantRow>[];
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
export async function constructionHub(loaders: SnapshotLoaders): Promise<ConstructionHubModel> {
  const [homes, milestones, planks] = await Promise.all([
    loaders.loadConstructionHomes(),
    loaders.loadConstructionMilestones(),
    loaders.loadConstructionPlanks(),
  ]);
  return {
    mahoganyHomes: {
      ...synced(homes),
      tiers: homes
        ? homes.tiers.map((t) => ({ ...t, bar: homes.bar, barItemId: homes.barItemId }))
        : [],
      rewards: (homes?.rewards ?? []).map((r) => linked(r)),
    },
    milestones: {
      ...synced(milestones),
      sections: (milestones?.sections ?? []).map((s) => ({
        ...s,
        rows: s.rows.map((r) => linked(r)),
      })),
    },
    planks: {
      ...synced(planks),
      planks: (planks?.planks ?? []).map((p) => linked(p)),
      plankMake: planks?.plankMake ?? null,
      tripsPerPayment: planks?.tripsPerPayment ?? null,
      servants: (planks?.servants ?? []).map((s) => linked(s)),
    },
  };
}

type Price = { high?: number | null } | null | undefined;

/** An average contract's planks and bars at the instant-buy price. Null without both prices. */
export function contractCost(
  tier: { avgPlanks: number; avgBars: number },
  plank: Price,
  bar: Price,
): number | null {
  if (plank?.high == null || bar?.high == null) return null;
  return tier.avgPlanks * plank.high + tier.avgBars * bar.high;
}

export const CONSTRUCTION_DATA_INFO = {
  notes: [
    "Construction's contract tiers and rewards come from the tables on the Wiki's Mahogany Homes page, house milestones from the notable milestones on its Construction page, plank fees from its Sawmill and Plank Make pages, and servants from its Servant page.",
  ],
};
