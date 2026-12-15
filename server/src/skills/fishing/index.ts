/**
 * Fishing's unique tabs: Fishing spots, Tempoross and Fish. All three come from the
 * `pnpm sync:fishing` snapshots; prices are joined per request by field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  FishRow,
  FishingSpotRow,
  FishingTemporossSnapshot,
  TemporossRewardRow,
} from '../../snapshots/types.js';

type WithUrl<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };
interface Tab {
  syncedAt: string | null;
  sources: DataSource[];
}

export interface FishingHubModel {
  spots: Tab & { spots: WithUrl<FishingSpotRow>[] };
  tempoross: Tab &
    Pick<FishingTemporossSnapshot, 'points' | 'xpPerAction' | 'rates'> & {
      permits: FishingTemporossSnapshot['permits'] | null;
      rewards: WithUrl<TemporossRewardRow>[];
    };
  fish: Tab & { fish: WithUrl<FishRow>[] };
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
export async function fishingHub(loaders: SnapshotLoaders): Promise<FishingHubModel> {
  const [spots, tempoross, fish] = await Promise.all([
    loaders.loadFishingSpots(),
    loaders.loadFishingTempoross(),
    loaders.loadFishingFish(),
  ]);
  return {
    spots: { ...tab(spots), spots: (spots?.spots ?? []).map((r) => withUrl(r)) },
    tempoross: {
      ...tab(tempoross),
      points: tempoross?.points ?? [],
      xpPerAction: tempoross?.xpPerAction ?? [],
      rates: tempoross?.rates ?? [],
      permits: tempoross?.permits ?? null,
      rewards: (tempoross?.rewards ?? []).map((r) => withUrl(r)),
    },
    fish: { ...tab(fish), fish: (fish?.fish ?? []).map((r) => withUrl(r)) },
  };
}

export const FISHING_DATA_INFO = {
  notes: [
    "Fishing's spots come from the tables on the Wiki's Fishing spots page, with quests from each spot's own page and levels from the skill's action list. The Tempoross and Fish tabs come from the tables on those Wiki pages.",
  ],
};
