/** Pure choices and sums behind the Spells tab. */

export interface RuneLike {
  item: string;
  quantity: number;
  price?: { high?: number | null } | null;
}

export interface SpellLike {
  spellbook: string;
  type: string;
  level: number;
  xp: number;
  runes: readonly RuneLike[];
}

/** The runes an elemental staff can supply, in in-game order. */
export const STAVES: readonly { rune: string; label: string }[] = [
  { rune: 'Air rune', label: 'Air' },
  { rune: 'Water rune', label: 'Water' },
  { rune: 'Earth rune', label: 'Earth' },
  { rune: 'Fire rune', label: 'Fire' },
];

export const SPELLBOOKS: readonly { value: string; label: string }[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'ancient', label: 'Ancient' },
  { value: 'lunar', label: 'Lunar' },
  { value: 'arceuus', label: 'Arceuus' },
];
export const bookLabel = (book: string) =>
  SPELLBOOKS.find((b) => b.value === book)?.label ?? 'Every spellbook';

export const SPELL_TYPES: readonly { value: string; label: string }[] = [
  { value: 'combat', label: 'Combat' },
  { value: 'teleport', label: 'Teleport' },
  { value: 'utility', label: 'Utility' },
];
export const typeLabel = (type: string) => SPELL_TYPES.find((t) => t.value === type)?.label ?? type;

/**
 * Coins of runes for one cast, leaving out what the staves supply. Null when any rune that must be
 * bought has no price, so a total is never partial.
 */
export function castCost(spell: Pick<SpellLike, 'runes'>, staves: readonly string[]) {
  let total = 0;
  for (const r of spell.runes) {
    if (staves.includes(r.item)) continue;
    if (r.price?.high == null) return null;
    total += r.quantity * r.price.high;
  }
  return total;
}

/** Coins per XP, or null without a price or for a spell that gives no XP. */
export function costPerXp(spell: SpellLike, staves: readonly string[]): number | null {
  const cost = castCost(spell, staves);
  return cost == null || spell.xp === 0 ? null : cost / spell.xp;
}

export interface SpellFilter {
  /** Null for every spellbook. */
  book: string | null;
  type: string | null;
  /** Only spells this level can cast; null to show all. */
  castableAt: number | null;
}

/** A spell in every spellbook matches whichever one is picked. */
export function filterSpells<T extends SpellLike>(spells: readonly T[], f: SpellFilter): T[] {
  return spells.filter(
    (s) =>
      (f.book == null || s.spellbook === f.book || s.spellbook === 'all') &&
      (f.type == null || s.type === f.type) &&
      (f.castableAt == null || s.level <= f.castableAt),
  );
}

const usable = <T extends SpellLike>(spells: readonly T[], level: number | null) =>
  level == null ? [] : spells.filter((s) => s.level <= level && s.xp > 0);

/** The castable spell with the most XP per cast; the cheaper one between equals. */
export function mostXp<T extends SpellLike>(
  spells: readonly T[],
  level: number | null,
  staves: readonly string[],
): T | null {
  const cost = (s: T) => castCost(s, staves) ?? Infinity;
  const order = (a: T, b: T) => b.xp - a.xp || (cost(a) < cost(b) ? -1 : 1);
  return usable(spells, level).sort(order)[0] ?? null;
}

/** The castable spell with the least rune cost per XP; more XP per cast between equals. */
export function cheapestXp<T extends SpellLike>(
  spells: readonly T[],
  level: number | null,
  staves: readonly string[],
): T | null {
  return (
    usable(spells, level)
      .flatMap((s) => {
        const per = costPerXp(s, staves);
        return per == null ? [] : [{ s, per }];
      })
      .sort((a, b) => a.per - b.per || b.s.xp - a.s.xp)[0]?.s ?? null
  );
}

/** "2 to 8", "30", or null for a spell with no fixed max hit. */
export function maxHitText(s: {
  maxHit?: number | null;
  maxHitTop?: number | null;
}): string | null {
  if (s.maxHit == null) return null;
  return s.maxHitTop == null || s.maxHitTop === s.maxHit
    ? String(s.maxHit)
    : `${s.maxHit} to ${s.maxHitTop}`;
}

const FIELD: Readonly<Record<string, string>> = { xp: 'XP', runes: 'runes', maxHit: 'max hit' };

/** "List of spells and Standard spellbook say 30 XP". One line per different claim. */
export function conflictLines(
  conflicts: readonly { page: string; field: string; says: string }[],
): string[] {
  const pages = new Map<string, string[]>();
  for (const c of conflicts) {
    const claim =
      c.field === 'runes' ? `runes are ${c.says}` : `${FIELD[c.field] ?? c.field} is ${c.says}`;
    pages.set(claim, [...(pages.get(claim) ?? []), c.page]);
  }
  return [...pages].map(
    ([claim, from]) => `${from.join(' and ')} ${from.length === 1 ? 'says' : 'say'} ${claim}`,
  );
}
