/** Axe tiers against a Woodcutting level for the Axes tab. Pure: no React, no store. */

export interface AxeLike {
  name: string;
  group: string;
  woodcuttingLevel: number;
}

export type AxeStatus =
  /** The highest tier the level can chop with. */
  | { kind: 'best' }
  /** Usable, but a higher tier is too. */
  | { kind: 'usable' }
  /** The lowest tier above the level. */
  | { kind: 'next'; level: number }
  | { kind: 'locked'; level: number };

export interface AxeTiers {
  /** Woodcutting level of the highest tier the player can use; null when there is none. */
  bestLevel: number | null;
  /** Woodcutting level of the lowest tier above the player; null at the top. */
  nextLevel: number | null;
}

/**
 * Axes are compared by the Woodcutting level they need, which is how the Wiki orders them
 * ("higher-level axes have a greater chance of obtaining logs"). Axes that need the same level
 * are one tier: nothing here ranks a dragon axe against an infernal or 3rd age one.
 */
export function axeTiers(axes: readonly AxeLike[], level: number): AxeTiers {
  const usable = axes.filter((a) => a.woodcuttingLevel <= level).map((a) => a.woodcuttingLevel);
  const locked = axes.filter((a) => a.woodcuttingLevel > level).map((a) => a.woodcuttingLevel);
  return {
    bestLevel: usable.length ? Math.max(...usable) : null,
    nextLevel: locked.length ? Math.min(...locked) : null,
  };
}

/** Status of one axe at a level. Chopping needs only Woodcutting; Attack is for wielding. */
export function axeStatus(axe: AxeLike, level: number, tiers: AxeTiers): AxeStatus {
  if (axe.woodcuttingLevel > level)
    return {
      kind: axe.woodcuttingLevel === tiers.nextLevel ? 'next' : 'locked',
      level: axe.woodcuttingLevel,
    };
  return { kind: axe.woodcuttingLevel === tiers.bestLevel ? 'best' : 'usable' };
}

/** The axe that names a tier: the standard one when the tier has it, else the first listed. */
export function tierAxe<A extends AxeLike>(axes: readonly A[], tierLevel: number | null): A | null {
  if (tierLevel == null) return null;
  const tier = axes.filter((a) => a.woodcuttingLevel === tierLevel);
  return tier.find((a) => a.group === 'STANDARD') ?? tier[0] ?? null;
}

export const AXE_GROUPS = [
  { group: 'STANDARD', title: 'Standard axes' },
  { group: 'FELLING', title: 'Felling axes' },
  { group: 'OTHER', title: 'Other axes' },
] as const;
