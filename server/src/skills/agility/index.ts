/**
 * Agility's unique tabs: Courses, Shortcuts and Sepulchre shop. All three come from the
 * `pnpm sync:agility` snapshots; reward prices are joined per request by a field resolver.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type { CourseRow, SepulchreRewardRow, ShortcutRow } from '../../snapshots/types.js';

type WithUrl<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };
interface Tab {
  syncedAt: string | null;
  sources: DataSource[];
}

export interface AgilityHubModel {
  courses: Tab & { courses: WithUrl<CourseRow>[] };
  shortcuts: Tab & { shortcuts: WithUrl<ShortcutRow>[] };
  sepulchre: Tab & { rewards: WithUrl<SepulchreRewardRow>[] };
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
export async function agilityHub(loaders: SnapshotLoaders): Promise<AgilityHubModel> {
  const [courses, shortcuts, sepulchre] = await Promise.all([
    loaders.loadAgilityCourses(),
    loaders.loadAgilityShortcuts(),
    loaders.loadAgilitySepulchre(),
  ]);
  return {
    courses: { ...tab(courses), courses: (courses?.courses ?? []).map((r) => withUrl(r)) },
    shortcuts: {
      ...tab(shortcuts),
      shortcuts: (shortcuts?.shortcuts ?? []).map((r) => withUrl(r)),
    },
    sepulchre: { ...tab(sepulchre), rewards: (sepulchre?.rewards ?? []).map((r) => withUrl(r)) },
  };
}

export const AGILITY_DATA_INFO = {
  notes: [
    "Agility's courses come from the full list on the Wiki's Agility page, joined to the marks per hour table on its Mark of Grace page. Shortcuts come from the list on its Shortcuts page and Sepulchre rewards from the reward shop table on its Hallowed Sepulchre page.",
  ],
};
