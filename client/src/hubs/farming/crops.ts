/** XP, cost and growth time of one patch of a crop. Pure: no React, no store. */
import type { FarmingCropFieldsFragment } from '../../gql/graphql';

export type Crop = FarmingCropFieldsFragment;

/** Crop types in the Wiki's order, with the names the tabs use. */
export const CROP_TYPES: readonly { value: string; label: string }[] = [
  { value: 'allotment', label: 'Allotment' },
  { value: 'flower', label: 'Flower' },
  { value: 'herb', label: 'Herb' },
  { value: 'hops', label: 'Hops' },
  { value: 'bush', label: 'Bush' },
  { value: 'tree', label: 'Tree' },
  { value: 'fruit-tree', label: 'Fruit tree' },
  { value: 'hardwood', label: 'Hardwood tree' },
  { value: 'special-tree', label: 'Special tree' },
  { value: 'cactus', label: 'Cactus' },
  { value: 'special', label: 'Special' },
  { value: 'coral', label: 'Coral' },
  { value: 'anima', label: 'Anima' },
];
export const cropTypeName = (type: string): string =>
  CROP_TYPES.find((t) => t.value === type)?.label ?? type;

export interface PatchXp {
  plant: number;
  check: number;
  /** Null when the crop gives harvest XP but nothing says how much is picked. */
  harvest: number | null;
}

/** XP from one patch. `picked` replaces the harvest the Wiki's totals assume. */
export function patchXp(crop: Crop, picked: number | null = null): PatchXp {
  const count = picked ?? crop.harvestCount ?? null;
  return {
    plant: crop.plantXp,
    check: crop.checkXp ?? 0,
    harvest: crop.harvestXp == null ? 0 : count == null ? null : crop.harvestXp * count,
  };
}

/**
 * All XP from one patch. With an unknown harvest it is planting and checking only, and null for a
 * crop whose XP is mostly in the harvest (nothing to check).
 */
export function totalXp(crop: Crop, picked: number | null = null): number | null {
  const xp = patchXp(crop, picked);
  if (xp.harvest == null && !crop.checkXp) return null;
  return xp.plant + xp.check + (xp.harvest ?? 0);
}

/** What goes in the ground: the sapling where there is one. */
export const planted = (crop: Crop): string => crop.sapling ?? crop.seed;

/** Live price of one. A sapling nobody is selling falls back to its seed, which you can pot. */
export const plantedPrice = (crop: Crop): number | null =>
  crop.saplingPrice?.high ?? crop.seedPrice?.high ?? null;

/** The gardener's payment for one patch. Null when an item in it has no price. */
export function paymentCost(crop: Crop): number | null {
  let sum = 0;
  for (const p of crop.payment) {
    if (p.price?.high == null) return null;
    sum += p.price.high * p.quantity;
  }
  return sum;
}

/** Seeds, and the gardener if paid, for one patch. Null when any part has no price. */
export function patchCost(crop: Crop, pay: boolean): number | null {
  const seed = plantedPrice(crop);
  const payment = pay ? paymentCost(crop) : 0;
  if (seed == null || crop.seedsPerPatch == null || payment == null) return null;
  return seed * crop.seedsPerPatch + payment;
}

export function costPerXp(crop: Crop, pay: boolean): number | null {
  const cost = patchCost(crop, pay);
  const xp = totalXp(crop);
  return cost == null || !xp ? null : cost / xp;
}

export const growthHours = (crop: Crop): number => (crop.growthStages * crop.stageMinutes) / 60;

/** "40 min", "16 h", "3 d 5 h 20 min". */
export function formatGrowth(hours: number): string {
  const minutes = Math.round(hours * 60);
  const parts = [
    [Math.floor(minutes / 1440), 'd'],
    [Math.floor((minutes % 1440) / 60), 'h'],
    [minutes % 60, 'min'],
  ] as const;
  return (
    parts
      .filter(([n]) => n > 0)
      .map(([n, unit]) => `${n} ${unit}`)
      .join(' ') || '0 min'
  );
}

/** Grouped, with up to `decimals` places where they matter: "13,913.8", "0.67". */
export const formatDecimal = (n: number, decimals: number): string =>
  n.toLocaleString('en-GB', { maximumFractionDigits: decimals });
