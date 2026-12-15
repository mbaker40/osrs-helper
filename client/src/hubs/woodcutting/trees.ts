/** Trees against a Woodcutting level for the Trees tab. Pure: no React, no store. */

export interface TreeLike {
  name: string;
  level: number;
}

/** True when the tree needs a higher level. Never true for an unknown level. */
export const treeLocked = (tree: TreeLike, level: number | null): boolean =>
  level != null && tree.level > level;

export interface TreeProgress<T extends TreeLike = TreeLike> {
  unlocked: number;
  total: number;
  /** The highest-level tree the player can cut; the first listed when several share the level. */
  highest: T | null;
  /** Every tree at the lowest level above the player's. Empty when all are unlocked. */
  next: T[];
}

export function treeProgress<T extends TreeLike>(
  trees: readonly T[],
  level: number,
): TreeProgress<T> {
  const unlocked = trees.filter((t) => t.level <= level);
  const locked = trees.filter((t) => t.level > level);
  const nextLevel = locked.length ? Math.min(...locked.map((t) => t.level)) : null;
  let highest: T | null = null;
  for (const t of unlocked) if (!highest || t.level > highest.level) highest = t;
  return {
    unlocked: unlocked.length,
    total: trees.length,
    highest,
    next: locked.filter((t) => t.level === nextLevel),
  };
}
