/**
 * The Gear tab shared by the Strength, Ranged and Magic hubs, from the `pnpm sync:gear` snapshot.
 * Prices are joined per request by a field resolver.
 */
import type { GearItem } from '../snapshots/types.js';
import { requireSkill, wikiUrl, type DataSource, type SnapshotLoaders } from './hub.js';

export interface GearTabModel {
  syncedAt: string | null;
  sources: DataSource[];
  perTier: number | null;
  perUnknownTier: number | null;
  items: (Omit<GearItem, 'wikiPage' | 'skills'> & { wikiUrl: string })[];
}

/** One skill's items. A skill without a Gear tab, or no snapshot yet, gives an empty list. */
export async function gearFor(skillId: string, loaders: SnapshotLoaders): Promise<GearTabModel> {
  const { id } = requireSkill(skillId);
  const s = await loaders.loadGear();
  return {
    syncedAt: s?.syncedAt ?? null,
    sources: s?.sources ?? [],
    perTier: s?.perTier ?? null,
    perUnknownTier: s?.perUnknownTier ?? null,
    items: (s?.items ?? [])
      .filter((i) => (i.skills as string[]).includes(id))
      .map(({ wikiPage, skills: _skills, ...item }) => ({ ...item, wikiUrl: wikiUrl(wikiPage) })),
  };
}

export const GEAR_DATA_INFO = {
  notes: [
    "Gear bonuses come from the Wiki's item infoboxes and requirements from its skill level up tables. An item no table lists has unknown requirements. Beta, discontinued, league, Deadman, Last Man Standing and Bounty Hunter gear is left out.",
  ],
};
