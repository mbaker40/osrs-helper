/**
 * Cooking's unique tabs: Burn levels and Healing food. Both come from the `pnpm sync:cooking`
 * snapshots; food prices are joined per request by the field resolvers.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  BurnLevelRow,
  BurnMethod,
  BurnPoint,
  FoodGroup,
  HealingFoodRow,
} from '../../snapshots/types.js';

interface Tab {
  syncedAt: string | null;
  sources: DataSource[];
}
export interface BurnPointModel {
  method: Uppercase<BurnMethod>;
  status: Uppercase<BurnPoint['status']>;
  level: number | null;
}
export type BurnFoodModel = Omit<BurnLevelRow, 'burn' | 'wikiPage'> & {
  burn: BurnPointModel[];
  wikiUrl: string;
};
export type HealingFoodModel = Omit<HealingFoodRow, 'group' | 'wikiPage'> & {
  group: Uppercase<FoodGroup>;
  wikiUrl: string;
};

export interface CookingHubModel {
  burnLevels: Tab & { foods: BurnFoodModel[] };
  food: Tab & { foods: HealingFoodModel[] };
}

const upper = <S extends string>(s: S) => s.toUpperCase() as Uppercase<S>;
const tab = (snapshot: Tab | null): Tab => ({
  syncedAt: snapshot?.syncedAt ?? null,
  sources: snapshot?.sources ?? [],
});

const toBurnFood = ({ wikiPage, burn, ...row }: BurnLevelRow): BurnFoodModel => ({
  ...row,
  burn: burn.map((b) => ({
    method: upper(b.method),
    status: upper(b.status),
    level: b.level,
  })),
  wikiUrl: wikiUrl(wikiPage),
});
const toHealingFood = ({ wikiPage, group, ...row }: HealingFoodRow): HealingFoodModel => ({
  ...row,
  group: upper(group),
  wikiUrl: wikiUrl(wikiPage),
});

/** Both tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function cookingHub(loaders: SnapshotLoaders): Promise<CookingHubModel> {
  const [burns, food] = await Promise.all([
    loaders.loadCookingBurnLevels(),
    loaders.loadCookingFood(),
  ]);
  return {
    burnLevels: { ...tab(burns), foods: (burns?.foods ?? []).map(toBurnFood) },
    food: { ...tab(food), foods: (food?.foods ?? []).map(toHealingFood) },
  };
}

/**
 * GP for one hitpoint: the instant-buy price (`high`) over the hitpoints healed. Buying pays no
 * Grand Exchange tax. Null when either is unknown.
 */
export function gpPerHitpoint(
  price: { high?: number | null } | null | undefined,
  heals: number | null | undefined,
): number | null {
  if (price?.high == null || heals == null || !(heals > 0)) return null;
  return price.high / heals;
}

export const COOKING_DATA_INFO = {
  notes: [
    "Cooking's stop-burn levels come from the tables under Food types on the Wiki's Cooking/Burn level page, with each food's Cooking level from the Cooking actions. Healing food comes from the Popular, Blighted and Niche tables on its Food page.",
  ],
};
