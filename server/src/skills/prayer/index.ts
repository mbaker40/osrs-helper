/**
 * Prayer's unique tabs: Bones and altars, Prayers, and Ensouled heads. All three come from the
 * `pnpm sync:prayer` snapshots; prices are joined per request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  ItemQty,
  PrayerBookRow,
  PrayerEnsouledHeadRow,
  PrayerMethodId,
  PrayerMethodRow,
  PrayerRemainsRow,
  PrayerUnlockRow,
} from '../../snapshots/types.js';

type Linked<T extends { wikiPage: string }> = Omit<T, 'wikiPage'> & { wikiUrl: string };

/** One bone by one method, with what the cost resolver needs. */
export interface RemainsXpModel {
  method: PrayerMethodId;
  xp: number;
  /** GE id of the bone. Null when it cannot be bought. */
  itemId: number | null;
  /** Everything else one bone uses up: a share of a jug of wine or of a spell's runes. */
  extras: ItemQty[];
}

interface Synced {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface PrayerHubModel {
  bones: Synced & {
    methods: Linked<PrayerMethodRow>[];
    remains: (Omit<Linked<PrayerRemainsRow>, 'xp'> & { methods: RemainsXpModel[] })[];
  };
  prayers: Synced & {
    baseResistance: number | null;
    resistancePerBonus: number | null;
    prayers: (Omit<Linked<PrayerBookRow>, 'unlock'> & { unlock: Linked<PrayerUnlockRow> | null })[];
  };
  ensouled: Synced & {
    headsPerHour: number | null;
    heads: Linked<PrayerEnsouledHeadRow>[];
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

/** What one bone uses up besides itself. The libation bowl counts shards, not bones. */
export function extrasPerBone(
  method: Pick<PrayerMethodRow, 'inputs' | 'batchSize' | 'batchUnit'>,
  shards: number | null,
): ItemQty[] {
  const units = method.batchUnit === 'shard' ? (shards ?? 0) : 1;
  return method.inputs.map((i) => ({ ...i, quantity: (i.quantity * units) / method.batchSize }));
}

/** All three tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function prayerHub(loaders: SnapshotLoaders): Promise<PrayerHubModel> {
  const [bones, prayers, ensouled] = await Promise.all([
    loaders.loadPrayerBones(),
    loaders.loadPrayerPrayers(),
    loaders.loadPrayerEnsouled(),
  ]);
  const methods = bones?.methods ?? [];
  return {
    bones: {
      ...synced(bones),
      methods: methods.map((m) => linked(m)),
      remains: (bones?.remains ?? []).map(({ xp, ...r }) => ({
        ...linked(r),
        methods: xp.flatMap((x) => {
          const method = methods.find((m) => m.id === x.method);
          return method
            ? [{ ...x, itemId: r.itemId, extras: extrasPerBone(method, r.shards) }]
            : [];
        }),
      })),
    },
    prayers: {
      ...synced(prayers),
      baseResistance: prayers?.baseResistance ?? null,
      resistancePerBonus: prayers?.resistancePerBonus ?? null,
      prayers: (prayers?.prayers ?? []).map((p) => ({
        ...linked(p),
        unlock: p.unlock && linked(p.unlock),
      })),
    },
    ensouled: {
      ...synced(ensouled),
      headsPerHour: ensouled?.headsPerHour ?? null,
      heads: (ensouled?.heads ?? []).map((h) => linked(h)),
    },
  };
}

/** An item and how many: snapshot rows and the generated GraphQL type both fit. */
interface Used {
  item: string;
  itemId?: number | null;
  quantity: number;
}
type Price = { high?: number | null } | null | undefined;

/** An item and the things used with it, at instant-buy prices. Null when any has no price. */
export function costWith(
  item: Price,
  extras: readonly Used[],
  priceOf: (i: Used) => Price,
): number | null {
  let total = item?.high;
  if (total == null) return null;
  for (const e of extras) {
    const price = priceOf(e)?.high;
    if (price == null) return null;
    total += e.quantity * price;
  }
  return total;
}

export const PRAYER_DATA_INFO = {
  notes: [
    "Prayer's bone and altar XP comes from each bone's own Wiki page, with hourly rates from the Wiki's members' Prayer training guide, Ectofuntus and offering spell pages. Prayers, conflicts and the drain formula come from its Prayer page, and ensouled heads from its Ensouled head page.",
  ],
};
