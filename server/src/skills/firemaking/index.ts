/**
 * Firemaking's unique tabs: Wintertodt, Shades of Mort'ton and Log burning costs. All three come
 * from the `pnpm sync:firemaking` snapshots; prices are joined per request by field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type { PriceBook } from '../../sources/prices.js';
import type {
  BurnableLogRow,
  CremationRow,
  PyreLogRow,
  ShadeRemainsRow,
  WintertodtActionRow,
  WintertodtUniqueRow,
} from '../../snapshots/types.js';

type WithUrl<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };
interface Tab {
  syncedAt: string | null;
  sources: DataSource[];
}

export interface FiremakingHubModel {
  wintertodt: Tab & {
    level: number | null;
    thresholds: { points: number; rolls: number }[];
    actions: WintertodtActionRow[];
    uniques: WithUrl<WintertodtUniqueRow>[];
  };
  shades: Tab & {
    quest: string | null;
    coinChance: number | null;
    logs: WithUrl<PyreLogRow>[];
    remains: WithUrl<ShadeRemainsRow>[];
    cremations: CremationRow[];
  };
  logs: Tab & {
    campfireLogsPerHourLow: number | null;
    campfireLogsPerHourHigh: number | null;
    logs: WithUrl<BurnableLogRow>[];
  };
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
export async function firemakingHub(loaders: SnapshotLoaders): Promise<FiremakingHubModel> {
  const [wintertodt, shades, logs] = await Promise.all([
    loaders.loadFiremakingWintertodt(),
    loaders.loadFiremakingShades(),
    loaders.loadFiremakingLogs(),
  ]);
  return {
    wintertodt: {
      ...tab(wintertodt),
      level: wintertodt?.level ?? null,
      thresholds: wintertodt?.thresholds ?? [],
      actions: wintertodt?.actions ?? [],
      uniques: (wintertodt?.uniques ?? []).map((r) => withUrl(r)),
    },
    shades: {
      ...tab(shades),
      quest: shades?.quest ?? null,
      coinChance: shades?.coinChance ?? null,
      logs: (shades?.logs ?? []).map((r) => withUrl(r)),
      remains: (shades?.remains ?? []).map((r) => withUrl(r)),
      cremations: shades?.cremations ?? [],
    },
    logs: {
      ...tab(logs),
      campfireLogsPerHourLow: logs?.campfireLogsPerHourLow ?? null,
      campfireLogsPerHourHigh: logs?.campfireLogsPerHourHigh ?? null,
      logs: (logs?.logs ?? []).map((r) => withUrl(r)),
    },
  };
}

/** The plain log and the oil at instant-buy prices (`high`). Null when either has no price. */
export function pyreMaterialsCost(
  row: { logItemId?: number | null; oilItemId?: number | null },
  book: PriceBook,
): number | null {
  const log = row.logItemId == null ? null : book.byId(row.logItemId)?.high;
  const oil = row.oilItemId == null ? null : book.byId(row.oilItemId)?.high;
  return log == null || oil == null ? null : log + oil;
}

export const FIREMAKING_DATA_INFO = {
  notes: [
    "Firemaking's Wintertodt points and XP come from the tables on the Wiki's Wintertodt page and its rewards from the Reward Cart page. Pyre logs, shade remains and keys come from its Shades of Mort'ton (minigame) page, and burnable logs from its Firemaking and Forester's Campfire pages.",
  ],
};
