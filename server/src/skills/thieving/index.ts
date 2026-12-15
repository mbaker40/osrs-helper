/**
 * Thieving's unique tabs: Pickpocketing, Stalls and chests, and Pyramid Plunder. All three come
 * from the `pnpm sync:thieving` snapshots; prices are joined per request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  ThievingArtefactRow,
  ThievingHelpRow,
  ThievingPlunderRoom,
  ThievingPlunderSnapshot,
  ThievingSceptreRun,
  ThievingStealRow,
  ThievingTargetRow,
} from '../../snapshots/types.js';

type Linked<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface ThievingHubModel {
  pickpocketing: Synced & { targets: Linked<ThievingTargetRow>[]; help: Linked<ThievingHelpRow>[] };
  stalls: Synced & { rows: Linked<ThievingStealRow>[] };
  pyramidPlunder: Synced & {
    minutesPerRun: number | null;
    spearTrapXp: number | null;
    chestsFromRoom: number | null;
    lastRoomSeconds: number | null;
    rates: ThievingPlunderSnapshot['rates'];
    rooms: ThievingPlunderRoom[];
    sceptreRuns: ThievingSceptreRun[];
    artefacts: Linked<ThievingArtefactRow>[];
    unique: Linked<ThievingPlunderSnapshot['unique']> | null;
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
export async function thievingHub(loaders: SnapshotLoaders): Promise<ThievingHubModel> {
  const [pickpocketing, stalls, plunder] = await Promise.all([
    loaders.loadThievingPickpocketing(),
    loaders.loadThievingStalls(),
    loaders.loadThievingPlunder(),
  ]);
  return {
    pickpocketing: {
      ...synced(pickpocketing),
      targets: (pickpocketing?.targets ?? []).map((t) => linked(t)),
      help: (pickpocketing?.help ?? []).map((h) => linked(h)),
    },
    stalls: { ...synced(stalls), rows: (stalls?.rows ?? []).map((r) => linked(r)) },
    pyramidPlunder: {
      ...synced(plunder),
      minutesPerRun: plunder?.minutesPerRun ?? null,
      spearTrapXp: plunder?.spearTrapXp ?? null,
      chestsFromRoom: plunder?.chestsFromRoom ?? null,
      lastRoomSeconds: plunder?.lastRoomSeconds ?? null,
      rates: plunder?.rates ?? [],
      rooms: plunder?.rooms ?? [],
      sceptreRuns: plunder?.sceptreRuns ?? [],
      artefacts: (plunder?.artefacts ?? []).map((a) => linked(a)),
      unique: plunder ? linked(plunder.unique) : null,
    },
  };
}

export const THIEVING_DATA_INFO = {
  notes: [
    "Thieving's pickpocket targets, chests and doors come from the tables on the Wiki's Thieving page and stalls from its Stall page, with stun times, success charts and loot from each target's own page; Pyramid Plunder's rooms, odds and artefacts come from its Wiki page.",
  ],
};
