/** Stop-burn levels against a Cooking level for the Burn levels tab. Pure: no React, no store. */
import type { CookingBurnStatus, CookingMethod } from '../../gql/graphql';

export interface BurnPointLike {
  method: CookingMethod;
  status: CookingBurnStatus;
  level?: number | null;
}
export interface BurnFoodLike {
  name: string;
  cookingLevel?: number | null;
  /** Methods the Wiki does not list for the food are absent. */
  burn: readonly BurnPointLike[];
}

/** Every method, in column order. */
export const BURN_METHODS: readonly { method: CookingMethod; label: string }[] = [
  { method: 'FIRE', label: 'Fire' },
  { method: 'RANGE', label: 'Range' },
  { method: 'LUMBRIDGE', label: 'Lumbridge range' },
  { method: 'HOSIDIUS_5', label: 'Hosidius 5%' },
  { method: 'HOSIDIUS_10', label: 'Hosidius 10%' },
  { method: 'GAUNTLETS', label: 'Gauntlets' },
  { method: 'GAUNTLETS_HOSIDIUS_5', label: 'Gauntlets + Hosidius 5%' },
  { method: 'GAUNTLETS_HOSIDIUS_10', label: 'Gauntlets + Hosidius 10%' },
  { method: 'PREPARATION', label: 'Preparation table' },
  { method: 'PREPARATION_BUFF', label: 'Preparation table + buff' },
];

export const methodLabel = (method: CookingMethod): string =>
  BURN_METHODS.find((m) => m.method === method)!.label;

export const pointFor = (food: BurnFoodLike, method: CookingMethod): BurnPointLike | null =>
  food.burn.find((b) => b.method === method) ?? null;

/** The Wiki says something usable about this method: a level, or that it never stops burning. */
const hasAnswer = (p: BurnPointLike | null) => p?.status === 'STOPS' || p?.status === 'NEVER';

/** Null when the player's level or the food's is unknown. */
export const canCook = (food: BurnFoodLike, level: number | null): boolean | null =>
  level == null || food.cookingLevel == null ? null : level >= food.cookingLevel;

export interface BurnFilter {
  level: number | null;
  /** Ignored while the player's level is unknown. */
  cookableOnly: boolean;
  /** Only foods with an answer for this method. */
  method: CookingMethod | null;
}

export function filterBurnFoods<F extends BurnFoodLike>(
  foods: readonly F[],
  { level, cookableOnly, method }: BurnFilter,
): F[] {
  return foods.filter(
    (f) =>
      (!cookableOnly || level == null || canCook(f, level) === true) &&
      (method == null || hasAnswer(pointFor(f, method))),
  );
}

/** The columns worth showing: the chosen method, or every method some food has an answer for. */
export const visibleMethods = (foods: readonly BurnFoodLike[], method: CookingMethod | null) =>
  BURN_METHODS.filter((m) =>
    method ? m.method === method : foods.some((f) => hasAnswer(pointFor(f, m.method))),
  );

export interface StillBurns<F extends BurnFoodLike> {
  food: F;
  /** The first level at which some method stops the burning. Null when none does by 99. */
  next: { level: number; methods: CookingMethod[] } | null;
}

/**
 * Foods the player can cook but still burns with every method the Wiki gives an answer for,
 * the soonest to stop first. A food with a method the Wiki does not know is left out: it may
 * already be safe there.
 */
export function stillBurnsEverywhere<F extends BurnFoodLike>(
  foods: readonly F[],
  level: number,
): StillBurns<F>[] {
  const out: StillBurns<F>[] = [];
  for (const food of foods) {
    if (canCook(food, level) !== true) continue;
    if (food.burn.some((b) => b.status === 'UNKNOWN')) continue;
    if (!food.burn.some(hasAnswer)) continue;
    const stops = food.burn.filter((b) => b.status === 'STOPS' && b.level != null);
    const first = Math.min(...stops.map((b) => b.level!));
    if (first <= level) continue;
    out.push({
      food,
      next: stops.length
        ? { level: first, methods: stops.filter((b) => b.level === first).map((b) => b.method) }
        : null,
    });
  }
  // 100: after every real level.
  return out.sort(
    (a, b) =>
      (a.next?.level ?? 100) - (b.next?.level ?? 100) ||
      (a.food.cookingLevel ?? 0) - (b.food.cookingLevel ?? 0),
  );
}
