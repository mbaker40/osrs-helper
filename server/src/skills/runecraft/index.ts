/**
 * Runecraft's unique tabs: Runes, Pouches and Rift rewards. All three come from the
 * `pnpm sync:runecraft` snapshots; prices are joined per request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  EssencePouchRow,
  RiftRewardRow,
  RiftSection,
  RuneRow,
} from '../../snapshots/types.js';

export interface RuneEssenceModel {
  name: string;
  itemId: number | null;
}
export type RuneModel = RuneRow & { wikiUrl: string };
export type EssencePouchModel = EssencePouchRow & { wikiUrl: string };
export type RiftRewardModel = RiftRewardRow & { wikiUrl: string };

export interface RunecraftHubModel {
  runes: {
    syncedAt: string | null;
    sources: DataSource[];
    essences: RuneEssenceModel[];
    runes: RuneModel[];
  };
  pouches: { syncedAt: string | null; sources: DataSource[]; pouches: EssencePouchModel[] };
  rift: {
    syncedAt: string | null;
    sources: DataSource[];
    sections: RiftSection[];
    rewards: RiftRewardModel[];
  };
}

const withUrl = <T extends { name: string }>(row: T): T & { wikiUrl: string } => ({
  ...row,
  wikiUrl: wikiUrl(row.name),
});

/** All three tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function runecraftHub(loaders: SnapshotLoaders): Promise<RunecraftHubModel> {
  const [runes, pouches, rift] = await Promise.all([
    loaders.loadRunecraftRunes(),
    loaders.loadRunecraftPouches(),
    loaders.loadRunecraftRift(),
  ]);
  return {
    runes: {
      syncedAt: runes?.syncedAt ?? null,
      sources: runes?.sources ?? [],
      essences: runes?.essences ?? [],
      runes: (runes?.runes ?? []).map(withUrl),
    },
    pouches: {
      syncedAt: pouches?.syncedAt ?? null,
      sources: pouches?.sources ?? [],
      pouches: (pouches?.pouches ?? []).map(withUrl),
    },
    rift: {
      syncedAt: rift?.syncedAt ?? null,
      sources: rift?.sources ?? [],
      sections: rift?.sections ?? [],
      rewards: (rift?.rewards ?? []).map(withUrl),
    },
  };
}

export const RUNECRAFT_DATA_INFO = {
  notes: [
    "Runecraft's rune levels, multiple-rune levels and essence pouches come from the Wiki's Runecraft page, and Guardians of the Rift rewards from its Rewards Guardian page. Which rewards count as uniques follows the page's own headings (the rare reward table and the tertiary roll).",
  ],
};
