/**
 * Pure parsing behind `pnpm sync:woodcutting`: the Axe page's three axe tables, the Forestry
 * Shop's `{{StoreLine}}` rows and the skill's own actions.json become axes.json, forestry.json
 * and trees.json. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Axe levels and shop prices: the tables under "Standard axes", "Felling axes" and "Other
 *   axes" on `Axe`. The felling table has no shop price column, so those rows have none.
 * - Forestry rewards, bark cost, logs, materials and skill requirements: the `{{StoreLine}}`
 *   rows of the stock table on `Forestry Shop`.
 * - Trees: actions.json (the recipe bucket and the skill calculator), one row per distinct
 *   output item, level and XP.
 * Grand Exchange prices are never read from the pages; they are joined live by the server.
 */
import type {
  AxeGroup,
  AxeRow,
  ForestryRewardRow,
  ItemQty,
  SkillAction,
  SkillId,
  TreeRow,
  WoodcuttingAxesSnapshot,
  WoodcuttingForestrySnapshot,
  WoodcuttingTreesSnapshot,
} from '../../src/snapshots/types.js';
import {
  cmpStr,
  parseNumber,
  resolveItem,
  slugify,
  toSkillId,
  type ItemIndex,
} from './normalize.js';
import { extractFootnotes, parseWikiTable, plain, sectionText, splitParams } from './runecraft.js';

export const AXE_PAGE = 'Axe';
export const FORESTRY_PAGE = 'Forestry Shop';

/** The Axe page's headings, by the group their table's rows get. */
export const AXE_SECTIONS: readonly { group: AxeGroup; heading: string }[] = [
  { group: 'standard', heading: 'Standard axes' },
  { group: 'felling', heading: 'Felling axes' },
  { group: 'other', heading: 'Other axes' },
];

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const pageName = (s: string) => cap(s.replaceAll('_', ' ').replace(/\s+/g, ' ').trim());

// extractFootnotes replaces each footnote with a private-use marker around its index.
const MARKER = /(\d+)/g;
const unmarked = (cell: string) => cell.replace(MARKER, '').trim();
const MARKUP = /[{}[\]]|''|<\/?\w/;
const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;

/* ---------- axes ---------- */

type AxeColumn = 'item' | 'woodcutting' | 'attack' | 'shop' | 'ge' | 'weight';

/** Which column a header cell is, or null for one this parser does not know. */
function axeColumn(header: string): AxeColumn | null {
  const h = header.trim();
  if (/^item$/i.test(h)) return 'item';
  if (/^\{\{\s*SCP\s*\|\s*Woodcutting\s*\}\}$/i.test(h)) return 'woodcutting';
  if (/^\{\{\s*SCP\s*\|\s*Attack\s*\}\}$/i.test(h)) return 'attack';
  if (/^shop price$/i.test(h)) return 'shop';
  if (/^\[\[Grand Exchange\|GE\]\] price$/i.test(h)) return 'ge';
  if (/^weight$/i.test(h)) return 'weight';
  return null;
}

/** `{{coins|1,280}}` -> 1280, `{{NA|Not sold}}` -> null. Anything else cannot be read. */
function shopPriceOf(cell: string): { price: number | null } | null {
  const coins = /^\{\{\s*coins\s*\|\s*([\d,]+)\s*\}\}$/i.exec(cell);
  if (coins) {
    const price = parseNumber(coins[1]!);
    return price == null ? null : { price };
  }
  return /^\{\{\s*NA\s*\|[^{}]*\}\}$/i.test(cell) ? { price: null } : null;
}

export type ParsedAxe = Omit<AxeRow, 'itemId'>;

/**
 * Rows of the table under one of the Axe page's headings. The columns are read from the
 * table's own header, because the tables differ: "Felling axes" has no shop price column.
 * Throws on a header it does not know and on a row it cannot read.
 */
export function parseAxeTable(wikitext: string, heading: string, group: AxeGroup): ParsedAxe[] {
  const where = `"${heading}" table`;
  const section = sectionText(wikitext, heading);
  if (section == null) throw new Error(`No "${heading}" section`);
  const notes = extractFootnotes(section);
  const table = parseWikiTable(notes.text);
  if (!table || table.rows.length === 0) throw new Error(`No table under "${heading}"`);
  if (table.headers.length !== 1) throw new Error(`${where}: expected one header row`);

  const columns = table.headers[0]!.map((h) => {
    const column = axeColumn(h);
    if (!column) throw new Error(`${where}: unknown column "${h.trim()}"`);
    return column;
  });
  const at = (column: AxeColumn) => columns.indexOf(column);
  for (const needed of ['item', 'woodcutting', 'attack'] as const)
    if (at(needed) < 0) throw new Error(`${where}: no ${needed} column`);
  if (new Set(columns).size !== columns.length) throw new Error(`${where}: a column repeats`);

  return table.rows.map((cells, i) => {
    const row = `${where}: row ${i + 1}`;
    if (cells.length !== columns.length)
      throw new Error(`${row} has ${cells.length} cells, expected ${columns.length}`);
    const itemCell = cells[at('item')]!;
    const item = /^\{\{\s*plinkt\s*\|([^|{}]+)\}\}$/i.exec(unmarked(itemCell));
    if (!item) throw new Error(`${row} has no {{plinkt}} item`);
    const name = pageName(item[1]!);
    const woodcuttingLevel = parseNumber(unmarked(cells[at('woodcutting')]!));
    if (woodcuttingLevel == null) throw new Error(`${row} (${name}) has no Woodcutting level`);
    let shopPrice: number | null = null;
    if (at('shop') >= 0) {
      const shop = shopPriceOf(unmarked(cells[at('shop')]!));
      if (!shop) throw new Error(`${row} (${name}) has a shop price that is not coins or N/A`);
      shopPrice = shop.price;
    }
    const rowNotes: string[] = [];
    for (const m of itemCell.matchAll(MARKER)) {
      const text = notes.notes[Number(m[1])]?.text;
      if (text && !rowNotes.includes(text)) rowNotes.push(text);
    }
    return {
      id: slugify(name),
      name,
      group,
      woodcuttingLevel,
      attackLevel: parseNumber(unmarked(cells[at('attack')]!)),
      shopPrice,
      wikiPage: name,
      note: rowNotes.join(' '),
    };
  });
}

/** Every axe on the page: the three tables in page order. */
export function parseAxes(wikitext: string): ParsedAxe[] {
  return AXE_SECTIONS.flatMap((s) => parseAxeTable(wikitext, s.heading, s.group));
}

export function buildAxes(parsed: readonly ParsedAxe[], items: ItemIndex): AxeRow[] {
  return parsed.map((a) => ({
    id: a.id,
    name: a.name,
    group: a.group,
    woodcuttingLevel: a.woodcuttingLevel,
    attackLevel: a.attackLevel,
    shopPrice: a.shopPrice,
    itemId: items.get(a.name)?.id ?? null,
    wikiPage: a.wikiPage,
    note: a.note,
  }));
}

export function validateAxes(snapshot: WoodcuttingAxesSnapshot): string[] {
  const errors: string[] = [];
  for (const { group, heading } of AXE_SECTIONS) {
    const n = snapshot.axes.filter((a) => a.group === group).length;
    const least = group === 'other' ? 1 : 9;
    if (n < least) errors.push(`only ${n} ${group} axes; "${heading}" lists at least ${least}`);
  }
  const seen = new Set<string>();
  for (const a of snapshot.axes) {
    const where = `axe ${a.id}`;
    if (seen.has(a.id)) errors.push(`${where}: duplicate id`);
    seen.add(a.id);
    if (!validLevel(a.woodcuttingLevel))
      errors.push(`${where}: Woodcutting level ${a.woodcuttingLevel} is not 1 to 99`);
    if (a.attackLevel != null && !validLevel(a.attackLevel))
      errors.push(`${where}: Attack level ${a.attackLevel} is not 1 to 99`);
    if (a.shopPrice != null && !(Number.isInteger(a.shopPrice) && a.shopPrice > 0))
      errors.push(`${where}: bad shop price`);
    if (MARKUP.test(`${a.name}${a.note}`)) errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}

/* ---------- Forestry shop ---------- */

/** The stock table's extra columns, as `{{StoreTableHead}}` must name them. */
export const FORESTRY_COLUMNS: Readonly<Record<string, string>> = {
  column1: 'Logs required',
  column2: 'Materials needed to craft',
  column3: 'Skill requirements',
  column4: 'Members',
};

/** Bodies of every `{{name|...}}` template in the text, nested templates included in the body. */
export function templateBodies(text: string, name: string): string[] {
  const out: string[] = [];
  const open = new RegExp(`\\{\\{\\s*${name}\\s*(?=[|}])`, 'gi');
  for (let m = open.exec(text); m; m = open.exec(text)) {
    let depth = 0;
    let end = -1;
    for (let i = m.index; i < text.length - 1; i++) {
      if (text.startsWith('{{', i)) {
        depth++;
        i++;
      } else if (text.startsWith('}}', i)) {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
        i++;
      }
    }
    if (end < 0) throw new Error(`Unclosed {{${name}}} template`);
    out.push(text.slice(m.index + 2, end));
    open.lastIndex = end + 2;
  }
  return out;
}

/** Named parameters of a template body. Throws on a positional parameter that is not empty. */
export function namedParams(body: string, where: string): Map<string, string> {
  const params = new Map<string, string>();
  for (const p of splitParams(body).slice(1)) {
    const eq = p.indexOf('=');
    const key = eq > 0 ? p.slice(0, eq).trim() : '';
    if (/^\w+$/.test(key)) params.set(key.toLowerCase(), p.slice(eq + 1).trim());
    else if (p.trim()) throw new Error(`${where}: unexpected parameter "${p.trim().slice(0, 40)}"`);
  }
  return params;
}

export type ShopEntry = { item: string; quantity: number } | { text: string };

/**
 * The entries of a "Logs required" or "Materials needed to craft" cell, which are separated
 * by `<br>`: `{{plinkp|Oak logs}} 10 [[Oak logs]] (noted)` is an item and a quantity (the item
 * is the `{{plinkp}}` page, or the link when there is no icon); anything else is kept as
 * plain text. "None" is no entries. A piece in brackets continues the entry before it.
 */
export function parseShopEntries(cell: string): ShopEntry[] {
  const text = cell.replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!text || /^none$/i.test(text)) return [];
  const pieces: string[] = [];
  for (const piece of text.split(/<br\s*\/?>/i).map((p) => p.trim())) {
    if (!piece) continue;
    if (piece.startsWith('(') && pieces.length) pieces[pieces.length - 1] += ` ${piece}`;
    else pieces.push(piece);
  }
  return pieces.map((piece): ShopEntry => {
    const m =
      /^(?:\{\{\s*plinkp\s*\|([^|{}]+)\}\}\s*)?(\d[\d,]*)\s*\[\[([^\]|#]+)(?:\|[^\]]*)?\]\](?:\s*\(noted\))?$/i.exec(
        piece,
      );
    const quantity = m ? parseNumber(m[2]!) : null;
    if (m && quantity != null) return { item: pageName(m[1] ?? m[3]!), quantity };
    return { text: plain(piece) };
  });
}

/** `{{SCP|Smithing|35|link=yes}}<br>{{SCP|Woodcutting|35|link=yes}}`; "None" is no requirements. */
export function parseSkillReqs(cell: string, where: string): { skill: SkillId; level: number }[] {
  const text = cell.trim();
  if (!text || /^none$/i.test(text)) return [];
  return text
    .split(/<br\s*\/?>/i)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((piece) => {
      const m = /^\{\{\s*SCP\s*\|([^|{}]+)\|\s*(\d+)\s*(?:\|[^{}]*)?\}\}$/i.exec(piece);
      const skill = m ? toSkillId(m[1]) : null;
      if (!m || !skill) throw new Error(`${where}: cannot read skill requirement "${piece}"`);
      return { skill, level: Number(m[2]) };
    });
}

export interface ParsedForestryReward extends Omit<
  ForestryRewardRow,
  'itemId' | 'logs' | 'items' | 'materials'
> {
  logs: { item: string; quantity: number }[];
  items: { item: string; quantity: number }[];
  materials: { item: string; quantity: number }[];
}

const isLogs = (item: string) => /\blogs$/i.test(item);

/**
 * The `{{StoreLine}}` rows between `{{StoreTableHead}}` and `{{StoreTableBottom}}`, in page
 * order. Throws when the table's extra columns are not the ones this parser knows, and on a
 * line it cannot read.
 */
export function parseForestryShop(wikitext: string): ParsedForestryReward[] {
  const start = wikitext.search(/\{\{\s*StoreTableHead\s*[|}]/i);
  const end = start < 0 ? -1 : wikitext.slice(start).search(/\{\{\s*StoreTableBottom\s*\}\}/i);
  if (start < 0 || end < 0) throw new Error('Forestry Shop: no {{StoreTableHead}} stock table');
  const table = wikitext.slice(start, start + end);

  const head = namedParams(templateBodies(table, 'StoreTableHead')[0]!, 'StoreTableHead');
  for (const [key, label] of Object.entries(FORESTRY_COLUMNS))
    if (head.get(key) !== label)
      throw new Error(
        `Forestry Shop: ${key} is "${head.get(key) ?? ''}", expected "${label}"; the table has changed`,
      );

  return templateBodies(table, 'StoreLine').map((body, i) => {
    const line = `Forestry Shop line ${i + 1}`;
    const params = namedParams(body, line);
    const name = params.get('name');
    if (!name) throw new Error(`${line}: no name`);
    const where = `Forestry Shop: ${name}`;
    const barkCost = parseNumber(params.get('sell') ?? '');
    if (barkCost == null) throw new Error(`${where}: bark cost "${params.get('sell') ?? ''}"`);
    const members = /^\{\{\s*Members\s*\|\s*(yes|no)\s*\}\}$/i.exec(params.get('column4') ?? '');
    if (!members) throw new Error(`${where}: cannot read the members column`);

    const required: { item: string; quantity: number }[] = [];
    for (const e of parseShopEntries(params.get('column1') ?? '')) {
      if ('text' in e) throw new Error(`${where}: cannot read required item "${e.text}"`);
      required.push(e);
    }
    const materials: { item: string; quantity: number }[] = [];
    const materialNotes: string[] = [];
    for (const e of parseShopEntries(params.get('column2') ?? '')) {
      if ('text' in e) {
        if (!e.text) throw new Error(`${where}: empty material entry`);
        materialNotes.push(e.text);
      } else materials.push(e);
    }
    return {
      id: slugify(name),
      name: params.get('displayname') || name,
      barkCost,
      logs: required.filter((e) => isLogs(e.item)),
      items: required.filter((e) => !isLogs(e.item)),
      materials,
      materialNotes,
      skillReqs: parseSkillReqs(params.get('column3') ?? '', where),
      members: members[1]!.toLowerCase() === 'yes',
      wikiPage: name,
    };
  });
}

export function buildForestry(
  parsed: readonly ParsedForestryReward[],
  items: ItemIndex,
): ForestryRewardRow[] {
  const resolve = (list: { item: string; quantity: number }[]): ItemQty[] =>
    list.map((e) => resolveItem(items, e.item, e.quantity));
  return parsed.map((r) => ({
    id: r.id,
    name: r.name,
    barkCost: r.barkCost,
    logs: resolve(r.logs),
    items: resolve(r.items),
    materials: resolve(r.materials),
    materialNotes: r.materialNotes,
    skillReqs: r.skillReqs,
    members: r.members,
    itemId: items.get(r.wikiPage)?.id ?? null,
    wikiPage: r.wikiPage,
  }));
}

export function validateForestry(snapshot: WoodcuttingForestrySnapshot): string[] {
  const errors: string[] = [];
  if (snapshot.rewards.length < 15)
    errors.push(`only ${snapshot.rewards.length} Forestry rewards; the shop lists more`);
  const seen = new Set<string>();
  for (const r of snapshot.rewards) {
    const where = `reward ${r.id}`;
    if (seen.has(r.id)) errors.push(`${where}: duplicate id`);
    seen.add(r.id);
    if (!Number.isInteger(r.barkCost) || r.barkCost < 0) errors.push(`${where}: bad bark cost`);
    const all = [...r.logs, ...r.items, ...r.materials];
    if (all.some((e) => !Number.isInteger(e.quantity) || e.quantity < 1))
      errors.push(`${where}: bad quantity`);
    if (r.skillReqs.some((s) => !validLevel(s.level))) errors.push(`${where}: bad skill level`);
    const text = [r.name, r.wikiPage, ...all.map((e) => e.item), ...r.materialNotes].join('');
    if (MARKUP.test(text)) errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}

/* ---------- trees ---------- */

/**
 * One row per distinct tree in actions.json: actions that give XP, use nothing up and give
 * exactly one item, with repeats of the same item, level and XP dropped (the snapshot has a
 * row per tree variant). Actions with inputs are crafting (split logs, the infernal axe), not
 * trees. Sorted by level, then name.
 */
export function buildTrees(actions: readonly SkillAction[]): TreeRow[] {
  const seen = new Set<string>();
  const trees: TreeRow[] = [];
  const ordered = [...actions].sort(
    (a, b) => a.level - b.level || cmpStr(a.name, b.name) || cmpStr(a.id, b.id),
  );
  for (const a of ordered) {
    const out = a.outputs.length === 1 ? a.outputs[0]! : null;
    if (!out || a.xp == null || !(a.xp > 0) || a.inputs.length > 0) continue;
    const key = `${out.item}|${a.level}|${a.xp}`;
    if (seen.has(key)) continue;
    seen.add(key);
    trees.push({
      id: a.id,
      name: a.name,
      level: a.level,
      xp: a.xp,
      members: a.members,
      item: out.item,
      itemId: out.itemId,
      wikiPage: a.wikiPage,
    });
  }
  return trees;
}

export function validateTrees(snapshot: WoodcuttingTreesSnapshot): string[] {
  const errors: string[] = [];
  if (snapshot.trees.length < 10)
    errors.push(`only ${snapshot.trees.length} trees; actions.json should have more`);
  const seen = new Set<string>();
  for (const t of snapshot.trees) {
    const where = `tree ${t.id}`;
    if (seen.has(t.id)) errors.push(`${where}: duplicate id`);
    seen.add(t.id);
    if (!validLevel(t.level)) errors.push(`${where}: level ${t.level} is not 1 to 99`);
    if (!(t.xp > 0)) errors.push(`${where}: no XP`);
    if (!t.item) errors.push(`${where}: no item`);
  }
  return errors;
}
