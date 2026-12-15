/**
 * Ranged's Ammunition tab. It comes from the `pnpm sync:ranged` snapshot; prices are joined per
 * request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  RangedAmmoKind,
  RangedAmmoRow,
  RangedBoltEffectRow,
  RangedRecoveryRow,
  RangedWeaponRow,
} from '../../snapshots/types.js';

type Linked<T> = Omit<T, 'wikiPage'> & { wikiUrl: string };

export type RangedAmmoModel = Omit<Linked<RangedAmmoRow>, 'kind'> & {
  kind: Uppercase<RangedAmmoKind>;
};
export type RangedWeaponModel = Omit<Linked<RangedWeaponRow>, 'type'> & {
  type: Uppercase<RangedWeaponRow['type']>;
};
export type RangedEnchantedBoltModel = Linked<RangedBoltEffectRow['bolts'][number]>;
export type RangedBoltEffectModel = Omit<RangedBoltEffectRow, 'bolts'> & {
  bolts: RangedEnchantedBoltModel[];
};

export interface RangedHubModel {
  ammunition: {
    syncedAt: string | null;
    sources: DataSource[];
    ammunition: RangedAmmoModel[];
    weapons: RangedWeaponModel[];
    enchantedBolts: RangedBoltEffectModel[];
    recovery: Linked<RangedRecoveryRow>[];
  };
}

const upper = <S extends string>(s: S) => s.toUpperCase() as Uppercase<S>;
const linked = <T extends { wikiPage: string }>({ wikiPage, ...row }: T): Linked<T> => ({
  ...row,
  wikiUrl: wikiUrl(wikiPage),
});

/** A snapshot that has not been generated yet gives empty lists, not an error. */
export async function rangedHub(loaders: SnapshotLoaders): Promise<RangedHubModel> {
  const s = await loaders.loadRangedAmmunition();
  return {
    ammunition: {
      syncedAt: s?.syncedAt ?? null,
      sources: s?.sources ?? [],
      ammunition: (s?.ammunition ?? []).map((a) => ({ ...linked(a), kind: upper(a.kind) })),
      weapons: (s?.weapons ?? []).map((w) => ({ ...linked(w), type: upper(w.type) })),
      enchantedBolts: (s?.enchantedBolts ?? []).map((e) => ({
        ...e,
        bolts: e.bolts.map((b) => linked(b)),
      })),
      recovery: (s?.recovery ?? []).map((r) => linked(r)),
    },
  };
}

/**
 * GP for one point of Ranged strength: the instant-buy price (`high`) over the bonus. Buying pays
 * no Grand Exchange tax. Null without a price, or when the ammunition adds no Ranged strength.
 */
export function gpPerStrength(
  price: { high?: number | null } | null | undefined,
  strength: number | null | undefined,
): number | null {
  if (price?.high == null || strength == null || !(strength > 0)) return null;
  return price.high / strength;
}

export const RANGED_DATA_INFO = {
  notes: [
    "Ranged's ammunition comes from the tables on the Wiki's Ammunition page, with Ranged strength from each item's own bonuses. Which weapons fire it comes from the Bow, Crossbow, Blowpipe and Salamander pages, recovery from the Ava's device page, and enchanted bolt effects from the Enchanted bolts page.",
  ],
};
