/**
 * Pure parsing and merging for skill actions: `recipe` bucket rows + `Module:Skill calc/<Skill>`
 * rows -> SkillAction[]. No IO here; sync-skill.ts does the fetching and writing.
 */
import type {
  ActionsSnapshot,
  HubConfig,
  ItemQty,
  SkillAction,
  SkillId,
  SkillReq,
} from '../../src/snapshots/types.js';
import { SKILL_IDS } from '../../src/snapshots/types.js';
import { isLuaObject, type LuaValue } from './lua.js';
import {
  cmpStr,
  firstLinkTarget,
  parseNumber,
  resolveItem,
  slugify,
  stripWikiMarkup,
  toSkillId,
  type ItemIndex,
} from './normalize.js';

export const RECIPE_FIELDS = [
  'page_name',
  'uses_skill',
  'uses_material',
  'uses_tool',
  'uses_facility',
  'is_members_only',
  'production_json',
];

/** Skills the wiki has no `Module:Skill calc/<Skill>` for; a 404 anywhere else is an error. */
export const SKILLS_WITHOUT_CALC: ReadonlySet<SkillId> = new Set([
  'attack',
  'strength',
  'defence',
  'hitpoints',
  'ranged',
  'slayer',
]);

export interface NamedQty {
  name: string;
  quantity: number;
}

export interface RecipeDraft {
  name: string;
  wikiPage: string;
  level: number;
  xp: number | null;
  /** Null when the row does not say (rows from the skilling-node template carry no flag). */
  members: boolean | null;
  ticks: number | null;
  inputs: NamedQty[];
  output: NamedQty | null;
  tools: string[];
  facilities: string[];
  otherSkills: SkillReq[];
  /** Names a calc row may use for the same thing: output item, row name, page. */
  matchNames: string[];
}

export interface CalcDraft {
  name: string;
  title: string | null;
  level: number;
  xp: number;
  members: boolean;
  type: string;
  materials: NamedQty[];
  outputItem: string | null;
  outputQuantity: number;
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; reason: string };

const str = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
const asRecord = (v: unknown): Record<string, unknown> | null =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const validLevel = (n: number | null): n is number =>
  n != null && Number.isInteger(n) && n >= 1 && n <= 99;

function stringList(bucketValue: unknown, jsonValue: unknown): string[] {
  if (Array.isArray(bucketValue)) {
    const list = bucketValue
      .map((v) => str(v)?.split('#')[0]?.trim())
      .filter((s): s is string => !!s);
    if (list.length) return [...new Set(list)];
  }
  const text = str(jsonValue);
  if (!text) return [];
  const links = [...text.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)].map((m) => m[1]!.trim());
  if (links.length) return [...new Set(links)];
  return [
    ...new Set(
      text
        .split(/\s*(?:,|<br\s*\/?>)\s*/)
        .map(stripWikiMarkup)
        .filter(Boolean),
    ),
  ];
}

/** One `recipe` bucket row -> draft for `skill`, or a reason it cannot be used. */
export function parseRecipeRow(row: Record<string, unknown>, skill: SkillId): Parsed<RecipeDraft> {
  const page = str(row.page_name);
  if (!page) return { ok: false, reason: 'no page_name' };
  let pj: Record<string, unknown> | null;
  try {
    pj = asRecord(JSON.parse(String(row.production_json ?? '')));
  } catch {
    return { ok: false, reason: 'production_json is not JSON' };
  }
  if (!pj) return { ok: false, reason: 'production_json is not an object' };

  const skills = (Array.isArray(pj.skills) ? pj.skills : []).map(asRecord).filter((s) => s != null);
  const own = skills.find((s) => toSkillId(s.name) === skill);
  if (!own) return { ok: false, reason: 'skill not in production_json.skills' };
  const level = parseNumber(own.level);
  if (!validLevel(level)) return { ok: false, reason: `level "${String(own.level)}" is not 1-99` };

  const otherSkills: SkillReq[] = [];
  for (const s of skills) {
    const id = toSkillId(s.name);
    if (!id || id === skill || otherSkills.some((o) => o.skill === id)) continue;
    const lvl = parseNumber(s.level);
    const xp = parseNumber(s.experience) ?? 0;
    // The wiki writes -1 for "no XP in this skill" (Runecraft's charged cells). With no level
    // either, the entry says nothing, so it is dropped.
    if (xp < 0 && !validLevel(lvl)) continue;
    otherSkills.push({
      skill: id,
      level: validLevel(lvl) ? lvl : 1,
      xp: Math.max(0, xp),
    });
  }
  otherSkills.sort((a, b) => SKILL_IDS.indexOf(a.skill) - SKILL_IDS.indexOf(b.skill));

  const inputs: NamedQty[] = [];
  for (const m of (Array.isArray(pj.materials) ? pj.materials : []).map(asRecord)) {
    const name = m && str(m.name);
    if (name) inputs.push({ name, quantity: parseNumber(m.quantity) ?? 1 });
  }

  const out = asRecord(pj.output);
  const outName = out && str(out.name);
  const output = outName ? { name: outName, quantity: parseNumber(out!.quantity) ?? 1 } : null;
  const subtxt = out && str(out.subtxt);
  const rowName = str(pj.name);
  const base = rowName ? stripWikiMarkup(rowName) : (outName ?? page);
  const name = subtxt ? `${base} (${stripWikiMarkup(subtxt)})` : base;

  const ticks = parseNumber(pj.ticks);
  const members =
    typeof pj.members === 'boolean'
      ? pj.members
      : typeof row.is_members_only === 'boolean'
        ? row.is_members_only
        : null;

  return {
    ok: true,
    value: {
      name,
      wikiPage: page,
      level,
      xp: parseNumber(own.experience),
      members,
      ticks: ticks != null && ticks >= 0 ? ticks : null,
      inputs,
      output,
      tools: stringList(row.uses_tool, pj.tools),
      facilities: stringList(row.uses_facility, pj.facilities),
      otherSkills,
      matchNames: [
        ...new Set(
          [outName, rowName && (firstLinkTarget(rowName) ?? stripWikiMarkup(rowName)), page].filter(
            (s): s is string => !!s,
          ),
        ),
      ],
    },
  };
}

function namedQtyList(v: LuaValue | undefined): NamedQty[] {
  if (!Array.isArray(v)) return [];
  const out: NamedQty[] = [];
  for (const m of v) {
    if (!isLuaObject(m)) continue;
    const name = str(m.name);
    if (name) out.push({ name, quantity: parseNumber(m.quantity) ?? 1 });
  }
  return out;
}

/** One entry of the evaluated `Module:Skill calc/<Skill>` table. */
export function parseCalcRow(row: LuaValue): Parsed<CalcDraft> {
  if (!isLuaObject(row)) return { ok: false, reason: 'not a table' };
  const name = str(row.name);
  if (!name) return { ok: false, reason: 'no name' };
  const level = parseNumber(row.level);
  if (!validLevel(level)) return { ok: false, reason: `level "${String(row.level)}" is not 1-99` };
  const xp = parseNumber(row.xp);
  if (xp == null || xp < 0) return { ok: false, reason: `xp "${String(row.xp)}" is not a number` };
  const members = str(row.members);
  return {
    ok: true,
    value: {
      name,
      title: str(row.title),
      level,
      xp,
      // The modules omit `members` on a few rows (all in members-only content at time of writing).
      members: members == null ? true : members.toLowerCase() === 'yes',
      type: str(row.type) ?? 'Other',
      materials: namedQtyList(row.materials),
      outputItem: str(row.outputItem),
      outputQuantity: parseNumber(row.outputQuantity) ?? 1,
    },
  };
}

export function parseCalcModule(value: LuaValue): { rows: CalcDraft[]; skipped: string[] } {
  if (!Array.isArray(value)) throw new Error('Skill calc module did not return a list');
  const rows: CalcDraft[] = [];
  const skipped: string[] = [];
  for (const entry of value) {
    const p = parseCalcRow(entry);
    if (p.ok) rows.push(p.value);
    else skipped.push(p.reason);
  }
  return { rows, skipped };
}

export interface MergeStats {
  recipeActions: number;
  calcActions: number;
  /** Calc rows folded into a recipe action for the same thing. */
  calcMerged: number;
  /** Rows on a rock/tree/spot page that repeat the row on the item page naming it as facility. */
  nodeDuplicates: number;
  duplicatesDropped: number;
  /** Recipe actions with no members flag anywhere, assumed members-only. */
  membersAssumed: number;
}

type Unkeyed = Omit<SkillAction, 'id'>;
const key = (s: string) => s.trim().toLowerCase();
const sortKey = (a: Unkeyed): string =>
  JSON.stringify([
    a.source,
    a.wikiPage,
    a.category,
    a.members,
    a.ticks,
    a.inputs,
    a.outputs,
    a.tools,
    a.facilities,
    a.otherSkills,
  ]);

function compareActions(a: Unkeyed, b: Unkeyed): number {
  return (
    a.level - b.level ||
    cmpStr(a.name, b.name) ||
    (a.xp ?? -1) - (b.xp ?? -1) ||
    cmpStr(sortKey(a), sortKey(b))
  );
}

/**
 * Merges both sources into one sorted, id-assigned list.
 * - A recipe takes its category from a calc row with the same name (same level preferred),
 *   else from its first facility, else its first tool, else "Other".
 * - A calc row is dropped when a recipe has the same name, the same level and the same XP
 *   (or the recipe's XP varies); otherwise it stays as its own `calc` action.
 * - Skilling-node rows exist twice on the wiki: on the item page ("Copper ore", facility
 *   "Copper rocks") and on the scenery page ("Copper rocks", no facility). The scenery row is
 *   dropped when an item-page row names that page as its facility with the same level and XP.
 * - A node row has no output of its own; when its page is a GE item (and not its own tool)
 *   that item is recorded as the output.
 * - `members` comes from the recipe, else the matching calc row, else the GE mapping entry for
 *   the output/page, else is assumed true.
 * - Ids are slugs of the name; repeats get --2, --3 ... in sorted order.
 */
export function mergeActions(
  recipes: RecipeDraft[],
  calc: CalcDraft[],
  items: ItemIndex,
): { actions: SkillAction[]; stats: MergeStats } {
  const calcByName = new Map<string, CalcDraft[]>();
  for (const c of calc) {
    const list = calcByName.get(key(c.name)) ?? [];
    list.push(c);
    calcByName.set(key(c.name), list);
  }
  const consumed = new Set<CalcDraft>();
  const out: Unkeyed[] = [];
  let nodeDuplicates = 0;
  let membersAssumed = 0;
  const nodeKey = (page: string, level: number, xp: number | null) =>
    JSON.stringify([key(page), level, xp]);
  const facilityRows = new Set(
    recipes.flatMap((r) =>
      r.facilities.filter((f) => key(f) !== key(r.wikiPage)).map((f) => nodeKey(f, r.level, r.xp)),
    ),
  );

  for (const r of recipes) {
    if (
      !r.output &&
      r.inputs.length === 0 &&
      r.facilities.length === 0 &&
      facilityRows.has(nodeKey(r.wikiPage, r.level, r.xp))
    ) {
      nodeDuplicates++;
      continue;
    }
    const candidates = r.matchNames.flatMap((n) => calcByName.get(key(n)) ?? []);
    const best = candidates.find((c) => c.level === r.level) ?? candidates[0];
    for (const c of candidates) {
      if (c.level === r.level && (r.xp == null || c.xp === r.xp)) consumed.add(c);
    }
    const guess = items.get(r.output?.name ?? '') ?? items.get(r.wikiPage);
    const members = r.members ?? best?.members ?? guess?.members ?? null;
    if (members == null) membersAssumed++;
    const pageIsOutput =
      !r.output && items.has(r.wikiPage) && !r.tools.some((t) => key(t) === key(r.wikiPage));
    out.push({
      name: r.name,
      category: best?.type ?? r.facilities[0] ?? r.tools[0] ?? 'Other',
      level: r.level,
      xp: r.xp,
      members: members ?? true,
      ticks: r.ticks,
      inputs: r.inputs.map((i) => resolveItem(items, i.name, i.quantity)),
      outputs: r.output
        ? [resolveItem(items, r.output.name, r.output.quantity)]
        : pageIsOutput
          ? [resolveItem(items, r.wikiPage, 1)]
          : [],
      tools: r.tools,
      facilities: r.facilities,
      otherSkills: r.otherSkills,
      source: 'recipe',
      wikiPage: r.wikiPage,
    });
  }

  for (const c of calc) {
    if (consumed.has(c)) continue;
    // A calc row names what you make/gather. It is only recorded as an output when that is a
    // real item: an explicit outputItem, or a GE item that is not also one of the materials.
    const outputs: ItemQty[] = [];
    if (c.outputItem) outputs.push(resolveItem(items, c.outputItem, c.outputQuantity));
    else if (items.has(c.name) && !c.materials.some((m) => key(m.name) === key(c.name))) {
      outputs.push(resolveItem(items, c.name, c.outputQuantity));
    }
    out.push({
      name: c.title ?? c.name,
      category: c.type,
      level: c.level,
      xp: c.xp,
      members: c.members,
      ticks: null,
      inputs: c.materials.map((m) => resolveItem(items, m.name, m.quantity)),
      outputs,
      tools: [],
      facilities: [],
      otherSkills: [],
      source: 'calc',
      wikiPage: c.name,
    });
  }

  out.sort(compareActions);
  const seenExact = new Set<string>();
  const usedIds = new Map<string, number>();
  const actions: SkillAction[] = [];
  let duplicatesDropped = 0;
  for (const a of out) {
    const exact = JSON.stringify([a.name, a.level, a.xp, sortKey(a)]);
    if (seenExact.has(exact)) {
      duplicatesDropped++;
      continue;
    }
    seenExact.add(exact);
    const base = slugify(a.name);
    const n = (usedIds.get(base) ?? 0) + 1;
    usedIds.set(base, n);
    // Slugs never contain "--", so a generated suffix cannot collide with e.g. "Agility mix(2)".
    actions.push({ id: n === 1 ? base : `${base}--${n}`, ...a });
  }
  return {
    actions,
    stats: {
      recipeActions: actions.filter((a) => a.source === 'recipe').length,
      calcActions: actions.filter((a) => a.source === 'calc').length,
      calcMerged: consumed.size,
      nodeDuplicates,
      duplicatesDropped,
      membersAssumed,
    },
  };
}

/**
 * Skills trained by fighting, always "combat": their few recipe rows are incidental. Magic and
 * Prayer are not here, because spells and bones make a real actions table.
 */
const COMBAT_HUBS: ReadonlySet<SkillId> = new Set([
  'attack',
  'strength',
  'defence',
  'ranged',
  'hitpoints',
  'slayer',
]);

/**
 * "combat" for the skills trained by fighting, and when the wiki has no calc module for the
 * skill and fewer than 50 recipe rows.
 */
export function hubVariant(
  skill: SkillId,
  hasCalcModule: boolean,
  recipeRows: number,
): HubConfig['variant'] {
  return COMBAT_HUBS.has(skill) || (!hasCalcModule && recipeRows < 50) ? 'combat' : 'standard';
}

const isItemQty = (i: ItemQty) =>
  typeof i.item === 'string' &&
  i.item !== '' &&
  (i.itemId === null || Number.isInteger(i.itemId)) &&
  typeof i.quantity === 'number' &&
  Number.isFinite(i.quantity) &&
  i.quantity >= 0;

/** Returns every problem found; an empty list means the snapshot may be written. */
export function validateActionsSnapshot(
  snap: ActionsSnapshot,
  variant: HubConfig['variant'],
): string[] {
  const errors: string[] = [];
  if (!SKILL_IDS.includes(snap.skill)) errors.push(`unknown skill "${snap.skill}"`);
  if (!snap.syncedAt || Number.isNaN(Date.parse(snap.syncedAt)))
    errors.push('syncedAt is not a date');
  if (!snap.sources.length || snap.sources.some((s) => !s.label || !/^https:\/\//.test(s.url)))
    errors.push('bad sources');
  if (variant === 'standard' && snap.actions.length === 0)
    errors.push('standard hub has no actions');
  const ids = new Set<string>();
  for (const a of snap.actions) {
    const at = `action "${a.id}"`;
    if (!a.id || !/^[a-z0-9-]+$/.test(a.id)) errors.push(`${at}: bad id`);
    if (ids.has(a.id)) errors.push(`${at}: duplicate id`);
    ids.add(a.id);
    if (!a.name) errors.push(`${at}: no name`);
    if (!a.category) errors.push(`${at}: no category`);
    if (!a.wikiPage) errors.push(`${at}: no wikiPage`);
    if (!Number.isInteger(a.level) || a.level < 1 || a.level > 99)
      errors.push(`${at}: level ${a.level} not 1-99`);
    if (a.xp !== null && !(Number.isFinite(a.xp) && a.xp >= 0)) errors.push(`${at}: bad xp`);
    if (typeof a.members !== 'boolean') errors.push(`${at}: members not boolean`);
    if (a.ticks !== null && !(Number.isFinite(a.ticks) && a.ticks >= 0))
      errors.push(`${at}: bad ticks`);
    if (a.source !== 'recipe' && a.source !== 'calc') errors.push(`${at}: bad source`);
    if (![...a.inputs, ...a.outputs].every(isItemQty)) errors.push(`${at}: bad item entry`);
    if (![...a.tools, ...a.facilities].every((s) => typeof s === 'string' && s !== ''))
      errors.push(`${at}: bad tool/facility`);
    for (const o of a.otherSkills) {
      if (!SKILL_IDS.includes(o.skill) || o.skill === snap.skill)
        errors.push(`${at}: bad otherSkills skill`);
      if (!Number.isInteger(o.level) || o.level < 1 || o.level > 99)
        errors.push(`${at}: otherSkills level not 1-99`);
      if (!(Number.isFinite(o.xp) && o.xp >= 0)) errors.push(`${at}: otherSkills xp`);
    }
  }
  return errors;
}
