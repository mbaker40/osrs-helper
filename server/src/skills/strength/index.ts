/**
 * Strength's Max hit tab. The numbers come from the `pnpm sync:strength` snapshot; the client
 * does the sums (src/hubs/strength/maxHit.ts), because they depend on what the player picks.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  StrengthBoostRow,
  StrengthMaxHitSnapshot,
  StrengthPrayerRow,
} from '../../snapshots/types.js';

type WithUrl<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };

export interface StrengthHubModel {
  maxHit: {
    syncedAt: string | null;
    sources: DataSource[];
    /** Null until the snapshot exists: the formula is useless without its numbers. */
    data:
      | (Pick<
          StrengthMaxHitSnapshot,
          'damageCap' | 'voidPercent' | 'battleaxe' | 'styles' | 'effects' | 'variableEffects'
        > & { boosts: WithUrl<StrengthBoostRow>[]; prayers: WithUrl<StrengthPrayerRow>[] })
      | null;
  };
}

const withUrl = <T extends { wikiPage: string }>({ wikiPage, ...row }: T): WithUrl<T> => ({
  ...row,
  wikiUrl: wikiUrl(wikiPage),
});

export async function strengthHub(loaders: SnapshotLoaders): Promise<StrengthHubModel> {
  const s = await loaders.loadStrengthMaxHit();
  return {
    maxHit: {
      syncedAt: s?.syncedAt ?? null,
      sources: s?.sources ?? [],
      data: s && {
        damageCap: s.damageCap,
        voidPercent: s.voidPercent,
        battleaxe: s.battleaxe,
        styles: s.styles,
        effects: s.effects,
        variableEffects: s.variableEffects,
        boosts: s.boosts.map((b) => withUrl(b)),
        prayers: s.prayers.map((p) => withUrl(p)),
      },
    },
  };
}

export const STRENGTH_DATA_INFO = {
  notes: [
    "Strength's Max hit tab uses the formula and multipliers on the Wiki's Maximum melee hit page, the boosts on its Temporary skill boost page and the prayer levels on its Prayer page.",
  ],
};
