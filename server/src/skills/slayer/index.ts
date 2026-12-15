/**
 * Slayer's unique tabs: Masters and tasks, Rewards, and the Points planner. All three come from
 * the `pnpm sync:slayer` snapshots.
 */
import { diaryTierId, wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  SlayerMasterRow,
  SlayerPointMasterRow,
  SlayerPointMilestone,
  SlayerRewardRow,
  SlayerTaskRow,
} from '../../snapshots/types.js';

type Linked<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface SlayerHubModel {
  masters: Synced & {
    masters: (Omit<Linked<SlayerMasterRow>, 'tasks'> & { tasks: Linked<SlayerTaskRow>[] })[];
  };
  rewards: Synced & { rewards: SlayerRewardRow[] };
  points: Synced & {
    tasksWithoutPoints: number | null;
    milestones: SlayerPointMilestone[];
    masters: (Omit<SlayerPointMasterRow, 'diary'> & {
      diary: { id: string; name: string } | null;
    })[];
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
export async function slayerHub(loaders: SnapshotLoaders): Promise<SlayerHubModel> {
  const [masters, rewards, points] = await Promise.all([
    loaders.loadSlayerMasters(),
    loaders.loadSlayerRewards(),
    loaders.loadSlayerPoints(),
  ]);
  return {
    masters: {
      ...synced(masters),
      masters: (masters?.masters ?? []).map((m) => ({
        ...linked(m),
        tasks: m.tasks.map((t) => linked(t)),
      })),
    },
    rewards: { ...synced(rewards), rewards: rewards?.rewards ?? [] },
    points: {
      ...synced(points),
      tasksWithoutPoints: points?.tasksWithoutPoints ?? null,
      milestones: points?.milestones ?? [],
      masters: (points?.masters ?? []).map(({ diary, ...m }) => ({
        ...m,
        diary: diary && {
          id: diaryTierId(diary.area, diary.tier),
          name: `${diary.tier} ${diary.area} Diary`,
        },
      })),
    },
  };
}

export const SLAYER_DATA_INFO = {
  notes: [
    "Slayer task lists, weights and requirements come from the tables on each Slayer Master's Wiki page, rewards from its Slayer Rewards page, and points from its Slayer reward point page.",
  ],
};
