/** Pure logic behind the Healing and regeneration tab. */

export interface RegenEffects {
  /** Rapid Heal or the Hitpoints cape: the two do not stack. */
  rapid: boolean;
  bracelet: boolean;
  dream: boolean;
}

export function regenPerMinute(
  rates: readonly (RegenEffects & { perMinute: number })[],
  on: RegenEffects,
): number | null {
  const rate = rates.find(
    (r) => r.rapid === on.rapid && r.bracelet === on.bracelet && r.dream === on.dream,
  );
  return rate?.perMinute ?? null;
}

/** "45 sec", "49 min", "1 h 38 min": to the nearest minute, or second below one. */
export function formatMinutes(minutes: number): string {
  if (minutes < 1) return `${Math.round(minutes * 60)} sec`;
  const whole = Math.round(minutes);
  const [h, m] = [Math.floor(whole / 60), whole % 60];
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' ');
}

/** Hitpoints at a level: a flat part and a share of the level, rounded down. */
export function healAt(
  formula: { flat: number; percent: number } | null | undefined,
  level: number | null,
): number | null {
  if (!formula) return null;
  if (formula.percent === 0) return formula.flat;
  if (level == null) return null;
  // The product is rounded first: 0.15 × 20 is a hair under 3 in floating point.
  return formula.flat + Math.floor(Math.round(level * formula.percent * 1000) / 100_000);
}

export const KIND_LABEL = {
  REGENERATION: 'Regeneration',
  PLACE: 'Places and people',
  ITEM: 'Items',
  OTHERS: 'Healing others',
  LEECH: 'Life leech',
  OVERHEAL: 'Above your maximum',
} as const;
export type HealingKind = keyof typeof KIND_LABEL;
export const KINDS = Object.keys(KIND_LABEL) as HealingKind[];

export const filterKind = <T extends { kind: HealingKind }>(
  rows: readonly T[],
  kind: HealingKind | 'ALL',
): T[] => rows.filter((r) => kind === 'ALL' || r.kind === kind);
