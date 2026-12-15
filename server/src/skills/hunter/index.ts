/**
 * Hunter's unique tabs: Rumours, Bird houses and Hunter areas. All three come from the
 * `pnpm sync:hunter` snapshots; log prices are joined per request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  BirdhouseTierRow,
  GuildHunterRow,
  HunterAreaRow,
  RumourCreatureRow,
  RumourDropRateRow,
  RumourTierRow,
} from '../../snapshots/types.js';

type Linked<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };
export type BirdhouseTierModel = Linked<BirdhouseTierRow> & { housesPerRun: number };
export type HunterAreaModel = Omit<HunterAreaRow, 'areaPage' | 'creaturePage'> & {
  areaUrl: string;
  creatureUrl: string;
};

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface HunterHubModel {
  rumours: Synced & {
    tiers: RumourTierRow[];
    hunters: Linked<GuildHunterRow>[];
    creatures: Linked<RumourCreatureRow>[];
    dropRates: RumourDropRateRow[];
  };
  birdhouses: Synced & {
    housesPerRun: number | null;
    fillMinutes: number | null;
    runSeconds: number | null;
    tiers: BirdhouseTierModel[];
  };
  areas: Synced & { rows: HunterAreaModel[] };
}

const linked = <T extends { wikiPage: string }>({ wikiPage, ...row }: T): Linked<T> => ({
  ...row,
  wikiUrl: wikiUrl(wikiPage),
});
const synced = (s: { syncedAt: string; sources: DataSource[] } | null): Synced => ({
  syncedAt: s?.syncedAt ?? null,
  sources: s?.sources ?? [],
});

/** All three tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function hunterHub(loaders: SnapshotLoaders): Promise<HunterHubModel> {
  const [rumours, birdhouses, areas] = await Promise.all([
    loaders.loadHunterRumours(),
    loaders.loadHunterBirdhouses(),
    loaders.loadHunterAreas(),
  ]);
  return {
    rumours: {
      ...synced(rumours),
      tiers: rumours?.tiers ?? [],
      hunters: (rumours?.hunters ?? []).map(linked),
      creatures: (rumours?.creatures ?? []).map(linked),
      dropRates: rumours?.dropRates ?? [],
    },
    birdhouses: {
      ...synced(birdhouses),
      housesPerRun: birdhouses?.housesPerRun ?? null,
      fillMinutes: birdhouses?.fillMinutes ?? null,
      runSeconds: birdhouses?.runSeconds ?? null,
      tiers: birdhouses
        ? birdhouses.tiers.map((t) => ({ ...linked(t), housesPerRun: birdhouses.housesPerRun }))
        : [],
    },
    areas: {
      ...synced(areas),
      rows: (areas?.rows ?? []).map(({ areaPage, creaturePage, ...row }) => ({
        ...row,
        areaUrl: wikiUrl(areaPage),
        creatureUrl: wikiUrl(creaturePage),
      })),
    },
  };
}

/** One log per bird house at the instant-buy price (`high`). Null without a price. */
export function logCostPerRun(
  tier: { housesPerRun: number },
  price: { high?: number | null } | null | undefined,
): number | null {
  return price?.high == null ? null : price.high * tier.housesPerRun;
}

export const HUNTER_DATA_INFO = {
  notes: [
    "Hunter's rumours come from the tables on the Wiki's Hunters' Rumours page, bird houses from its Bird house trapping table (each tier's log from the bird house's recipe), and Hunter areas from the table on its Hunter page.",
  ],
};
