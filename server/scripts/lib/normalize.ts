/** Pure helpers shared by every sync script: number parsing, slugs, ordering, item ids. */
import { SKILL_IDS, type ItemQty, type SkillId } from '../../src/snapshots/types.js';

/** "1,234.5" -> 1234.5; numbers pass through; anything else ("Varies", "?", "25–75", "") -> null. */
export function parseNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const s = value.trim().replaceAll(',', '');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  return Number(s);
}

/** Rounds away float noise (1/140 * 3 etc.) so quantities are stable and readable. */
export function round(n: number, dp = 6): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

const SKILL_SET = new Set<string>(SKILL_IDS);
/** "Runecraft" / "runecrafting" / " Mining " -> skill id, or null for "Combat", "Quest point", ... */
export function toSkillId(name: unknown): SkillId | null {
  if (typeof name !== 'string') return null;
  let s = name.trim().toLowerCase();
  if (s === 'runecrafting') s = 'runecraft';
  return SKILL_SET.has(s) ? (s as SkillId) : null;
}

/** Wiki page/skill name for a skill id: "runecraft" -> "Runecraft". */
export function skillWikiName(id: SkillId): string {
  return id.charAt(0).toUpperCase() + id.slice(1);
}

export function slugify(name: string): string {
  const s = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replaceAll('+', ' plus ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'x';
}

/** Locale-independent string order (UTF-16 code units), so output never depends on the machine. */
export function cmpStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Strips wiki markup from a short value: [[A|b]] -> b, [[A]] -> A, tags, refs, templates. */
export function stripWikiMarkup(text: string): string {
  return text
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/'{2,}/g, '')
    .trim();
}

/** Target page of the first [[link]] in the text, or null. */
export function firstLinkTarget(text: string): string | null {
  const m = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/.exec(text);
  return m ? m[1]!.trim() : null;
}

export type ItemIndex = ReadonlyMap<string, { id: number; members: boolean }>;

/** Exact-name index over the GE mapping. On a duplicate name the lowest id wins. */
export function buildItemIndex(
  mapping: { id: number; name: string; members?: boolean }[],
): ItemIndex {
  const idx = new Map<string, { id: number; members: boolean }>();
  for (const m of [...mapping].sort((a, b) => a.id - b.id)) {
    if (!idx.has(m.name)) idx.set(m.name, { id: m.id, members: m.members === true });
  }
  return idx;
}

export function resolveItem(index: ItemIndex, item: string, quantity: number): ItemQty {
  return { item, itemId: index.get(item)?.id ?? null, quantity: round(quantity) };
}

/** Distinct item names that did not resolve to a GE id. */
export function unmatchedItems(lists: ItemQty[][]): string[] {
  const names = new Set<string>();
  for (const list of lists) for (const i of list) if (i.itemId == null) names.add(i.item);
  return [...names].sort(cmpStr);
}
