/** Filters for the Patches tab. Pure: no React, no store. */
import type { FarmingPatchFieldsFragment } from '../../gql/graphql';
import { patchAccess, type Access, type Player } from './access';

export type PatchRow = FarmingPatchFieldsFragment & { access: Access };
export type Reach = 'all' | 'usable' | 'not-locked' | 'locked';

/** Each patch with what stands between the player and it. */
export const withAccess = (
  patches: readonly FarmingPatchFieldsFragment[],
  player: Player,
): PatchRow[] => patches.map((p) => ({ ...p, access: patchAccess(p, player) }));

/** Patch types in the order the Wiki lists them. */
export function patchTypes(
  patches: readonly { type: string; typeName: string }[],
): { value: string; label: string }[] {
  const out = new Map(patches.map((p) => [p.type, p.typeName]));
  return [...out].map(([value, label]) => ({ value, label }));
}

export function filterPatches(
  rows: readonly PatchRow[],
  type: string | null,
  reach: Reach,
): PatchRow[] {
  return rows.filter(
    (p) =>
      (type == null || p.type === type) &&
      (reach === 'all' ||
        (reach === 'not-locked' ? p.access.kind !== 'locked' : p.access.kind === reach)),
  );
}

/** Patches, not rows: one row can stand for several beds. */
export const countPatches = (rows: readonly { count: number }[]): number =>
  rows.reduce((n, p) => n + p.count, 0);
