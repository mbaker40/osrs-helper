/**
 * Crafting's unique tabs: Jewellery, Hides and leather, and Gems. All three come from the
 * `pnpm sync:crafting` snapshots; prices are joined per request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  CraftingEnchant,
  CraftingGemRow,
  CraftingHideItemRow,
  CraftingHideSource,
  CraftingJewelleryRow,
  CraftingLeatherRow,
  CraftingTannerGroup,
  CraftingTanSpell,
} from '../../snapshots/types.js';

type Linked<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface CraftingHubModel {
  jewellery: Synced & {
    items: (Omit<Linked<CraftingJewelleryRow>, 'enchant'> & {
      enchant: Linked<CraftingEnchant> | null;
    })[];
  };
  hides: Synced & {
    tannerGroups: (Omit<CraftingTannerGroup, 'tanners'> & {
      tanners: Linked<CraftingTannerGroup['tanners'][number]>[];
    })[];
    spell: Linked<CraftingTanSpell> | null;
    leathers: (Omit<Linked<CraftingLeatherRow>, 'hides'> & {
      hides: Linked<CraftingHideSource>[];
    })[];
    items: Linked<CraftingHideItemRow>[];
  };
  gems: Synced & { gems: Linked<CraftingGemRow>[] };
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
export async function craftingHub(loaders: SnapshotLoaders): Promise<CraftingHubModel> {
  const [jewellery, hides, gems] = await Promise.all([
    loaders.loadCraftingJewellery(),
    loaders.loadCraftingHides(),
    loaders.loadCraftingGems(),
  ]);
  return {
    jewellery: {
      ...synced(jewellery),
      items: (jewellery?.items ?? []).map((r) => ({
        ...linked(r),
        enchant: r.enchant && linked(r.enchant),
      })),
    },
    hides: {
      ...synced(hides),
      tannerGroups: (hides?.tannerGroups ?? []).map((g) => ({
        ...g,
        tanners: g.tanners.map((t) => linked(t)),
      })),
      spell: hides ? linked(hides.spell) : null,
      leathers: (hides?.leathers ?? []).map((l) => ({
        ...linked(l),
        hides: l.hides.map((h) => linked(h)),
      })),
      items: (hides?.items ?? []).map((i) => linked(i)),
    },
    gems: { ...synced(gems), gems: (gems?.gems ?? []).map((g) => linked(g)) },
  };
}

export const CRAFTING_DATA_INFO = {
  notes: [
    "Crafting's jewellery comes from the grids on the Wiki's Jewellery page, its recipes and its enchanting spell pages. Hides and leather come from the Armour tables on its Crafting page, the prices on its Tanner page and its Tan Leather page. Gems come from its Crafting page, the cutting chart on Crushed gem, and each gem's Fletching table.",
  ],
};
