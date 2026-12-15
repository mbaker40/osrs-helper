/** Pure parsing for shared/moneymakers.json (`money_making_guide` bucket). */
import {
  SKILL_IDS,
  type ItemQty,
  type MoneyMakerRow,
  type MoneyMakersSnapshot,
  type SkillId,
} from '../../src/snapshots/types.js';
import {
  cmpStr,
  parseNumber,
  resolveItem,
  stripWikiMarkup,
  toSkillId,
  type ItemIndex,
} from './normalize.js';
import { scpSpans } from './wikitext.js';

export const MONEY_FIELDS = ['page_name', 'json'];
const PREFIX = 'Money making guide/';

const rec = (v: unknown): Record<string, unknown> | null =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const text = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;

/**
 * Skill requirements are rendered markup: <span class="scp" data-skill="Mining" data-level="21">.
 * Spans without a level (a bare skill icon) are ignored, "70+" reads as 70, and the first
 * mention of a skill wins. "Combat", "Quest" and other non-skills are dropped.
 */
export function parseScpSkills(markup: string): { skill: SkillId; level: number }[] {
  const out: { skill: SkillId; level: number }[] = [];
  for (const s of scpSpans(markup)) if (!out.some((o) => o.skill === s.skill)) out.push(s);
  return out.sort((a, b) => SKILL_IDS.indexOf(a.skill) - SKILL_IDS.indexOf(b.skill));
}

/**
 * Per-hour quantities. An entry is already hourly when `isph` is true; otherwise it is per
 * kill/trip/action and is multiplied by `prices.default_kph` when the guide `isperkill`.
 * Repeated items are summed.
 */
export function perHourItems(list: unknown, kph: number, items: ItemIndex): ItemQty[] {
  const totals = new Map<string, number>();
  for (const raw of Array.isArray(list) ? list : []) {
    const e = rec(raw);
    const name = e && text(e.name);
    const qty = e && parseNumber(e.qty);
    if (!name || qty == null || qty <= 0) continue;
    const item = stripWikiMarkup(name);
    totals.set(item, (totals.get(item) ?? 0) + qty * (e!.isph === true ? 1 : kph));
  }
  return [...totals].map(([item, q]) => resolveItem(items, item, q));
}

export function parseMoneyMaker(
  row: Record<string, unknown>,
  items: ItemIndex,
): MoneyMakerRow | null {
  const page = text(row.page_name);
  if (!page) return null;
  let j: Record<string, unknown> | null;
  try {
    j = rec(JSON.parse(String(row.json ?? '')));
  } catch {
    return null;
  }
  if (!j) return null;
  const prices = rec(j.prices) ?? {};
  const kph = j.isperkill === true ? (parseNumber(prices.default_kph) ?? 1) : 1;
  const gp = parseNumber(prices.default_value) ?? parseNumber(prices.value);
  const version = text(j.version);
  const base = page.startsWith(PREFIX) ? page.slice(PREFIX.length) : page;
  return {
    name: version ? `${base} (${stripWikiMarkup(version)})` : base,
    wikiPage: page,
    category: text(j.category),
    intensity: text(j.intensity),
    members: j.members === true,
    skills: parseSkillCategory(j.skillcategory),
    skillReqs: parseScpSkills(typeof j.skill === 'string' ? j.skill : ''),
    inputs: perHourItems(j.inputs, kph, items),
    outputs: perHourItems(j.outputs, kph, items),
    wikiGpPerHour: gp == null ? null : Math.round(gp),
  };
}

/** "Fishing, Hunter" -> ['fishing', 'hunter'], in skill order; unknown names are dropped. */
export function parseSkillCategory(value: unknown): SkillId[] {
  if (typeof value !== 'string') return [];
  const found = new Set(
    value
      .split(',')
      .map((part) => toSkillId(part.trim()))
      .filter((id): id is SkillId => id !== null),
  );
  return SKILL_IDS.filter((id) => found.has(id));
}

/** Sorted by name then content; a repeated name gets " (2)", " (3)" ... in that order. */
export function buildMoneyMakers(
  rows: Record<string, unknown>[],
  items: ItemIndex,
): MoneyMakerRow[] {
  const parsed = rows
    .map((row) => parseMoneyMaker(row, items))
    .filter((g): g is MoneyMakerRow => g != null)
    .sort((a, b) => cmpStr(a.name, b.name) || cmpStr(JSON.stringify(a), JSON.stringify(b)));
  const used = new Map<string, number>();
  return parsed.map((g) => {
    const n = (used.get(g.name) ?? 0) + 1;
    used.set(g.name, n);
    return n === 1 ? g : { ...g, name: `${g.name} (${n})` };
  });
}

export function validateMoneyMakers(snap: MoneyMakersSnapshot): string[] {
  const errors: string[] = [];
  if (snap.guides.length < 100) errors.push(`only ${snap.guides.length} money making guides`);
  const names = new Set<string>();
  for (const g of snap.guides) {
    if (!g.name || !g.wikiPage) errors.push('guide without name/page');
    if (names.has(g.name)) errors.push(`duplicate guide "${g.name}"`);
    names.add(g.name);
    for (const i of [...g.inputs, ...g.outputs])
      if (!i.item || !(i.quantity >= 0)) errors.push(`${g.name}: bad item`);
    for (const s of g.skillReqs)
      if (!(s.level >= 1 && s.level <= 99)) errors.push(`${g.name}: level`);
  }
  if (snap.guides.filter((g) => g.outputs.length > 0).length < snap.guides.length / 2)
    errors.push('most guides have no outputs');
  return errors;
}
