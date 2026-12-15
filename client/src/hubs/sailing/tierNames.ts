/**
 * Tier names for the built-tier selector, lowest first. The server sends full details only for
 * a part's built, best, next and Construction-blocked tiers, so the names of the tiers below
 * `best` come from here (same order as server/src/skills/sailing/data/parts.ts).
 */
const WOOD = ['Wooden', 'Oak', 'Teak', 'Mahogany', 'Camphor', 'Ironwood', 'Rosewood'];
const METAL = ['Bronze', 'Iron', 'Steel', 'Mithril', 'Adamant', 'Rune', 'Dragon'];

const SAILS = ['linen', 'linen', 'canvas', 'canvas', 'canvas', 'cotton', 'cotton'];

const TIER_NAMES: Record<string, readonly string[]> = {
  hull: WOOD,
  mast: WOOD.map((w, i) => `${w} mast, ${SAILS[i]} sails`),
  hold: ['Basic', ...WOOD.slice(1)],
  helm: METAL,
  keel: METAL,
  hook: METAL,
  cannon: METAL,
  net: ['Rope', 'Linen', 'Hemp', 'Cotton'],
};

/** `partKey` is the server's part key; a trailing 2 ("hook2") means a pair of the same part. */
export function tierName(partKey: string, index: number): string {
  return TIER_NAMES[partKey.replace(/2$/, '')]?.[index] ?? `Tier ${index + 1}`;
}
