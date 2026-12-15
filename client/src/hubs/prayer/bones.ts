/** Bones and ashes by method, and how many a goal level takes. Pure: no React, no store. */
import { xpForLevel } from '../../lib/xp';

export interface RemainsMethodLike {
  method: string;
  /** Average XP for one bone used up. */
  xp: number;
  /** One bone and its share of wine or runes. Null without every price. */
  costPerBone?: number | null;
}
export interface RemainsLike {
  id: string;
  methods: readonly RemainsMethodLike[];
}
export interface MethodLike {
  id: string;
  bonesPerHour?: number | null;
  unnoteFee?: number | null;
}

/** GP for one XP; a method that uses nothing but a free bone would be 0. Null without a price. */
export const gpPerXp = (m: RemainsMethodLike | null | undefined): number | null =>
  m?.costPerBone == null ? null : m.costPerBone / m.xp;

export const byMethod = (remains: RemainsLike, methodId: string) =>
  remains.methods.find((m) => m.method === methodId) ?? null;

/**
 * The method to show for a bone: the picked one if the bone can be used there, else the first
 * that does more than bury it.
 */
export function methodFor<M extends MethodLike>(
  remains: RemainsLike,
  methods: readonly M[],
  pickedId: string,
): M | null {
  const usable = methods.filter((m) => byMethod(remains, m.id));
  return (
    usable.find((m) => m.id === pickedId) ??
    usable.find((m) => m.id !== 'bury') ??
    usable[0] ??
    null
  );
}

export interface BonePlan {
  xpNeeded: number;
  /** Whole bones; 0 when the goal is already reached. */
  bones: number;
  /** Bones, wine and runes. Null without every price. */
  cost: number | null;
  /** Coins to unnote every bone beside the altar. Null where nobody does. */
  unnoteCost: number | null;
  /** Null when no Wiki page gives a rate. */
  hours: number | null;
}

export function planBones(
  fromXp: number,
  goalLevel: number,
  row: RemainsMethodLike,
  method: MethodLike,
): BonePlan {
  const xpNeeded = Math.max(0, xpForLevel(goalLevel) - fromXp);
  const bones = Math.ceil(xpNeeded / row.xp);
  return {
    xpNeeded,
    bones,
    cost: row.costPerBone == null ? null : bones * row.costPerBone,
    unnoteCost: method.unnoteFee == null ? null : bones * method.unnoteFee,
    hours: method.bonesPerHour ? bones / method.bonesPerHour : null,
  };
}
