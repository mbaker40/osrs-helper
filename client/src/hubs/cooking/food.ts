/** Filters and the cheapest picks for the Healing food tab. Pure: no React, no store. */
import type { CookingFoodGroup } from '../../gql/graphql';

export interface FoodLike {
  name: string;
  group: CookingFoodGroup;
  healsLow?: number | null;
  healsHigh?: number | null;
  cookingLevel?: number | null;
  /** Price over the fewest hitpoints it can heal. */
  gpPerHitpointHigh?: number | null;
}

export const MIN_HEALS = [0, 10, 15, 20] as const;

export interface FoodFilter {
  level: number | null;
  /** Only foods made with Cooking at the player's level. Ignored while the level is unknown. */
  cookableOnly: boolean;
  /** Least hitpoints for the whole item. Foods that heal a range are judged by their lowest. */
  minHeal: number;
}

export function filterFoods<F extends FoodLike>(
  foods: readonly F[],
  { level, cookableOnly, minHeal }: FoodFilter,
): F[] {
  return foods.filter(
    (f) =>
      (!cookableOnly || level == null || (f.cookingLevel != null && level >= f.cookingLevel)) &&
      (minHeal <= 0 || (f.healsLow != null && f.healsLow >= minHeal)),
  );
}

/**
 * The cheapest foods per hitpoint, by the fewest hitpoints each can heal. Blighted food is left
 * out because it can only be eaten in PvP places.
 */
export function cheapestFoods<F extends FoodLike>(foods: readonly F[], count: number): F[] {
  return foods
    .filter((f) => f.group !== 'BLIGHTED' && f.gpPerHitpointHigh != null)
    .sort((a, b) => a.gpPerHitpointHigh! - b.gpPerHitpointHigh!)
    .slice(0, count);
}

/** "12" or "3–22". Null when the Wiki's wording gives no total. */
export function healsTotal(food: FoodLike): string | null {
  if (food.healsLow == null || food.healsHigh == null) return null;
  return food.healsLow === food.healsHigh
    ? String(food.healsLow)
    : `${food.healsLow}–${food.healsHigh}`;
}
