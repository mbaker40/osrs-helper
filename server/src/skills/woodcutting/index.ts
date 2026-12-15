/**
 * Woodcutting's unique tabs: Axes, Forestry shop and Trees. All three come from the
 * `pnpm sync:woodcutting` snapshots; prices are joined per request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type { AxeRow, ForestryRewardRow, TreeRow } from '../../snapshots/types.js';

export type AxeGroupEnum = 'STANDARD' | 'FELLING' | 'OTHER';
export type AxeModel = Omit<AxeRow, 'group' | 'wikiPage'> & {
  group: AxeGroupEnum;
  wikiUrl: string;
};
export type ForestryRewardModel = Omit<ForestryRewardRow, 'wikiPage'> & {
  /** The Wiki item name (the shop's display name can differ). */
  item: string;
  wikiUrl: string;
};
export type TreeModel = Omit<TreeRow, 'wikiPage'> & { wikiUrl: string };

export interface WoodcuttingHubModel {
  axes: { syncedAt: string | null; sources: DataSource[]; axes: AxeModel[] };
  forestry: { syncedAt: string | null; sources: DataSource[]; rewards: ForestryRewardModel[] };
  trees: { syncedAt: string | null; sources: DataSource[]; trees: TreeModel[] };
}

const toAxe = ({ wikiPage, group, ...row }: AxeRow): AxeModel => ({
  ...row,
  group: group.toUpperCase() as AxeGroupEnum,
  wikiUrl: wikiUrl(wikiPage),
});
const toReward = ({ wikiPage, ...row }: ForestryRewardRow): ForestryRewardModel => ({
  ...row,
  item: wikiPage,
  wikiUrl: wikiUrl(wikiPage),
});
const toTree = ({ wikiPage, ...row }: TreeRow): TreeModel => ({
  ...row,
  wikiUrl: wikiUrl(wikiPage),
});

/** All three tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function woodcuttingHub(loaders: SnapshotLoaders): Promise<WoodcuttingHubModel> {
  const [axes, forestry, trees] = await Promise.all([
    loaders.loadWoodcuttingAxes(),
    loaders.loadWoodcuttingForestry(),
    loaders.loadWoodcuttingTrees(),
  ]);
  return {
    axes: {
      syncedAt: axes?.syncedAt ?? null,
      sources: axes?.sources ?? [],
      axes: (axes?.axes ?? []).map(toAxe),
    },
    forestry: {
      syncedAt: forestry?.syncedAt ?? null,
      sources: forestry?.sources ?? [],
      rewards: (forestry?.rewards ?? []).map(toReward),
    },
    trees: {
      syncedAt: trees?.syncedAt ?? null,
      sources: trees?.sources ?? [],
      trees: (trees?.trees ?? []).map(toTree),
    },
  };
}

/**
 * GP earned per XP from one cut: the item sold at its instant-sell price (`low`), divided by
 * the XP. Null when the item has no such price.
 */
export function treeGpPerXp(
  tree: { xp: number },
  price: { low?: number | null } | null | undefined,
): number | null {
  if (price?.low == null || !(tree.xp > 0)) return null;
  return price.low / tree.xp;
}

export const WOODCUTTING_DATA_INFO = {
  notes: [
    "Woodcutting's axes come from the tables on the Wiki's Axe page and Forestry rewards from the stock table on its Forestry Shop page. Trees are the Woodcutting actions that give XP and exactly one item, one row per item, level and XP.",
  ],
};
