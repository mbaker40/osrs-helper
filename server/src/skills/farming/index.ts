/**
 * Farming's unique tabs: Run setup, Crops, Patches, and Tithe Farm and contracts. All four come
 * from the `pnpm sync:farming` snapshots; prices are joined per request by the field resolvers.
 */
import { diaryTierId, wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  FarmingCarriedRow,
  FarmingContractTierRow,
  FarmingCropRow,
  FarmingPatchBonus,
  FarmingPatchRow,
  FarmingRequirements,
  FarmingRunRow,
  FarmingRunSetupSnapshot,
  FarmingSeedPackRow,
  FarmingSpellRow,
  FarmingTithePlantRow,
  FarmingTitheRewardRow,
  FarmingTransportRow,
} from '../../snapshots/types.js';

type Linked<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };
/** Diary tiers carry their name as well as the id that the profile's ticks use. */
type Named<T extends { requirements: FarmingRequirements }> = Omit<T, 'requirements'> & {
  requirements: Omit<FarmingRequirements, 'diaries'> & { diaries: { id: string; name: string }[] };
};
type PatchModel = Omit<Named<Linked<FarmingPatchRow>>, 'transport' | 'bonuses'> & {
  transport: Named<FarmingTransportRow>[];
  bonuses: Named<FarmingPatchBonus>[];
};

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
type Setup = Omit<
  FarmingRunSetupSnapshot,
  'skill' | 'syncedAt' | 'sources' | 'runs' | 'unlocks' | 'compost'
>;
export type FarmingCompostModel = FarmingRunSetupSnapshot['compost'];

export interface FarmingHubModel {
  runSetup: Synced & {
    runs: (Omit<FarmingRunRow, 'gear'> & { gear: Linked<FarmingRunRow['gear'][number]>[] })[];
    rules: (Setup & { compost: FarmingCompostModel }) | null;
    unlocks: Named<FarmingRunSetupSnapshot['unlocks'][number]>[];
  };
  crops: Synced & { crops: Linked<FarmingCropRow>[] };
  patches: Synced & {
    patches: PatchModel[];
    spells: FarmingSpellRow[];
    carried: Named<FarmingCarriedRow>[];
  };
  rewards: Synced & {
    plants: FarmingTithePlantRow[];
    rewards: Linked<FarmingTitheRewardRow>[];
    sackFruit: number | null;
    sackPoints: number | null;
    pointsPerHour: number | null;
    contracts: FarmingContractTierRow[];
    seedPacks: FarmingSeedPackRow[];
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

/** All four tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function farmingHub(loaders: SnapshotLoaders): Promise<FarmingHubModel> {
  const [setup, crops, patches, rewards, diaries] = await Promise.all([
    loaders.loadFarmingRunSetup(),
    loaders.loadFarmingCrops(),
    loaders.loadFarmingPatches(),
    loaders.loadFarmingRewards(),
    loaders.loadDiaries(),
  ]);
  const diaryNames = new Map(
    (diaries?.tiers ?? []).map((d) => [diaryTierId(d.area, d.tier), `${d.tier} ${d.area} Diary`]),
  );
  const named = <T extends { requirements: FarmingRequirements }>(row: T): Named<T> => ({
    ...row,
    requirements: {
      ...row.requirements,
      diaries: row.requirements.diaries.map((id) => ({ id, name: diaryNames.get(id) ?? id })),
    },
  });
  return {
    runSetup: {
      ...synced(setup),
      runs: (setup?.runs ?? []).map((r) => ({ ...r, gear: r.gear.map((g) => linked(g)) })),
      rules: setup,
      unlocks: (setup?.unlocks ?? []).map(named),
    },
    crops: { ...synced(crops), crops: (crops?.crops ?? []).map((c) => linked(c)) },
    patches: {
      ...synced(patches),
      patches: (patches?.patches ?? []).map((p) => ({
        ...named(linked(p)),
        transport: p.transport.map(named),
        bonuses: p.bonuses.map(named),
      })),
      spells: patches?.spells ?? [],
      carried: (patches?.carried ?? []).map(named),
    },
    rewards: {
      ...synced(rewards),
      plants: rewards?.plants ?? [],
      rewards: (rewards?.rewards ?? []).map((r) => linked(r)),
      sackFruit: rewards?.sackFruit ?? null,
      sackPoints: rewards?.sackPoints ?? null,
      pointsPerHour: rewards?.pointsPerHour ?? null,
      contracts: rewards?.contracts ?? [],
      seedPacks: rewards?.seedPacks ?? [],
    },
  };
}

export const FARMING_DATA_INFO = {
  notes: [
    "Farming's crops and patches come from the seed and patch tables on the Wiki's patch pages, patch requirements and run inventories also from its Farming training and Farming runs pages, and rewards from its Tithe Farm, Farming contracts and Seed pack pages.",
  ],
};
