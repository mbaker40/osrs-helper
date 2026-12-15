/**
 * Pure parsing behind `pnpm sync:crafting`. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Jewellery: which gem and type makes what, from the "Unenchanted jewellery" and "Enchanted
 *   jewellery" grids on `Jewellery`, plus the "Silver" table on `Crafting`. Levels, XP and
 *   materials come from this skill's actions.json (the Wiki's recipes) and must match the page's
 *   "Crafting" table. Enchanting comes from the `Lvl-N Enchant` pages: the infobox for level, XP
 *   and runes, and "List of items" for the item sold on the Grand Exchange. The grids and the
 *   spell pages must agree.
 * - Hides: tanning prices and locations from the two tables on `Tanner`, yak-hide from the recipe
 *   on `Cured yak-hide`, the spell from `Tan Leather`, and uses per spool from `Thread`. Items are
 *   the "Armour" tables on `Crafting`, joined to the recipes, which must agree.
 * - Gems: the "Gems" table on `Crafting`, the chart on `Crushed gem`, and the "Fletching" table
 *   on each gem's page.
 * A required cell that cannot be read throws. Grand Exchange prices are joined live.
 */
import type {
  CraftingEnchant,
  CraftingGemRow,
  CraftingGemsSnapshot,
  CraftingHideItemRow,
  CraftingHidesSnapshot,
  CraftingJewelleryRow,
  CraftingJewellerySnapshot,
  CraftingJewelleryType,
  CraftingLeatherRow,
  CraftingTannerGroup,
  CraftingTanSpell,
  ItemQty,
  SkillAction,
} from '../../src/snapshots/types.js';
import {
  duplicates,
  expandScp,
  expectHeaders,
  parseGridTables,
  parseLinkCell,
  type GridTable,
} from './hunter.js';
import {
  firstLinkTarget,
  parseNumber,
  resolveItem,
  round,
  slugify,
  type ItemIndex,
} from './normalize.js';
import {
  extractFootnotes,
  notesIn,
  pageName,
  plain,
  sectionText,
  unmarked,
  type Footnotes,
} from './runecraft.js';
import { templateBody } from './wikitext.js';
import { namedParams } from './woodcutting.js';

export const CRAFTING_PAGE = 'Crafting';
export const JEWELLERY_PAGE = 'Jewellery';
export const TANNER_PAGE = 'Tanner';
export const TAN_LEATHER_PAGE = 'Tan Leather';
export const YAK_PAGE = 'Cured yak-hide';
export const THREAD_PAGE = 'Thread';
export const CRUSHED_GEM_PAGE = 'Crushed gem';

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;

/* ---------- shared readers ---------- */

/**
 * `{{plinkt|Emerald|rowspan=2}}` sets the spans of its own cells, which the grid parser only
 * reads from cell attributes, so they are moved there.
 */
export const liftRowspans = (wikitext: string): string =>
  wikitext.replace(
    /\{\{\s*plinkt\s*\|([^{}]*?)\|\s*rowspan\s*=\s*(\d+)\s*\}\}/gi,
    (_m, body: string, n: string) => `rowspan=${n}|{{plinkt|${body}}}`,
  );

function section(wikitext: string, heading: string, where: string): string {
  const text = sectionText(wikitext, heading);
  if (text == null) throw new Error(`${where}: section "${heading}" not found`);
  return text;
}

function firstTable(wikitext: string, where: string): { table: GridTable; notes: Footnotes } {
  const notes = extractFootnotes(wikitext);
  const table = parseGridTables(liftRowspans(notes.text), where)[0];
  if (!table || table.rows.length === 0) throw new Error(`${where}: no table`);
  return { table, notes };
}

function numberIn(cell: string, where: string): number {
  const n = parseNumber(plain(unmarked(cell)));
  if (n == null) throw new Error(`${where}: "${cell.slice(0, 60)}" is not a number`);
  return n;
}

/** The amounts in `{{Coins|2}}` or `{{Coins|2}}-{{NoCoins|10}}`. */
export function coinAmounts(cell: string, where: string): number[] {
  const out = [...cell.matchAll(/\{\{\s*(?:No)?Coins\s*\|\s*([\d,]+)\s*\}\}/gi)].map((m) =>
    parseNumber(m[1])!,
  );
  if (out.length === 0) throw new Error(`${where}: no coins in "${cell.slice(0, 60)}"`);
  return out;
}

export interface Material {
  item: string;
  pic: string | null;
  quantity: number;
}
/** `{{plink|Snakeskin}} x2<br/>{{plink|Willow shield}}` -> two materials with quantities. */
export const parseMaterials = (cell: string): Material[] =>
  [...cell.matchAll(/\{\{\s*plink\s*\|([^{}|]+)([^{}]*)\}\}(?:\s*x\s*(\d+))?/gi)].map((m) => ({
    item: pageName(m[1]!),
    pic: /\|\s*pic\s*=\s*([^|]+)/i.exec(m[2]!)?.[1]?.trim() ?? null,
    quantity: Number(m[3] ?? 1),
  }));

/** The Wiki's recipe for an item. Calculator rows repeat some recipes with older XP. */
function recipeFor(
  actions: readonly SkillAction[],
  item: string,
  accept: (a: SkillAction) => boolean = () => true,
): SkillAction | null {
  return (
    actions.find(
      (a) => a.source === 'recipe' && a.outputs.some((o) => o.item === item) && accept(a),
    ) ?? null
  );
}

/* ---------- jewellery ---------- */

const GEM_TYPES = ['ring', 'necklace', 'bracelet', 'amulet'] as const;

export interface JewelleryCell {
  gem: string | null;
  type: CraftingJewelleryType;
  page: string;
}

/** The "Unenchanted jewellery" grid: gem by type. The first row is plain gold. */
export function parseUnenchanted(jewelleryPage: string): JewelleryCell[] {
  const where = 'Unenchanted jewellery';
  const { table } = firstTable(
    section(jewelleryPage, 'Normal (unenchanted) jewellery', JEWELLERY_PAGE),
    where,
  );
  expectHeaders(
    (table.headers[1] ?? []).filter((_h, i) => i % 2 === 0),
    ['Gemstone', 'Ring', 'Necklace', 'Bracelet', 'Amulet'],
    where,
  );
  return gridCells(table, 2, where);
}

function gridCells(table: GridTable, firstType: number, where: string): JewelleryCell[] {
  const out: JewelleryCell[] = [];
  for (const row of table.rows) {
    const gem = /^\{\{\s*NA\b/i.test(row[0]!) ? null : parseLinkCell(row[0]!, where).page;
    GEM_TYPES.forEach((type, i) => {
      const page = parseLinkCell(row[firstType + i * 2]!, where).page;
      if (!out.some((c) => c.page === page)) out.push({ gem, type, page });
    });
  }
  return out;
}

/** The "Enchanted jewellery" grid, with the spell each gem needs. */
export function parseEnchanted(jewelleryPage: string): (JewelleryCell & { spell: string })[] {
  const where = 'Enchanted jewellery';
  const { table } = firstTable(section(jewelleryPage, where, JEWELLERY_PAGE), where);
  expectHeaders(
    (table.headers[1] ?? []).filter((_h, i) => i % 2 === 0),
    ['Gemstone', 'Spell', 'Ring', 'Necklace', 'Bracelet', 'Amulet'],
    where,
  );
  const spells = new Map(
    table.rows.map((r) => [parseLinkCell(r[0]!, where).page, parseLinkCell(r[2]!, where).page]),
  );
  return gridCells(table, 4, where).map((c) => ({ ...c, spell: spells.get(c.gem!)! }));
}

/** Level and XP of every item in the page's "Crafting" table. An item can have several rows. */
export function parseJewelleryLevels(
  jewelleryPage: string,
): { page: string; level: number; xp: number }[] {
  const where = 'Jewellery: Crafting';
  const { table } = firstTable(section(jewelleryPage, 'Crafting', JEWELLERY_PAGE), where);
  expectHeaders((table.headers[1] ?? []).slice(3, 5), ['Level', 'Exp'], where);
  return table.rows.map((r) => {
    const { page } = parseLinkCell(r[1]!, where);
    return { page, level: numberIn(r[3]!, page), xp: numberIn(r[4]!, page) };
  });
}

/** Pages in the "Silver" table on `Crafting`: symbols and the tiara. */
export function parseSilver(craftingPage: string): string[] {
  return parseItemTable(craftingPage, 'Silver').map((r) => r.page);
}

export interface EnchantSpell {
  name: string;
  level: number;
  xp: number;
  runes: { item: string; quantity: number }[];
  /** Unenchanted page -> what it becomes. `sold` is the Grand Exchange name, if it has one. */
  items: Map<string, { page: string; name: string; sold: string | null; note: string | null }>;
}

const RUNE = /^\s*([A-Za-z]+)\s*=\s*(\d+)\s*$/;

/** Level, XP and runes from `{{Infobox Spell}}`. */
export function parseSpellInfobox(wikitext: string, title: string): Omit<EnchantSpell, 'items'> {
  const body = templateBody(wikitext, 'Infobox Spell');
  if (body == null) throw new Error(`${title}: no spell infobox`);
  const params = namedParams(body, title);
  const cost = /^\{\{\s*RuneReq\s*\|([^{}]*)\}\}$/i.exec(params.get('cost') ?? '');
  if (!cost) throw new Error(`${title}: no rune cost`);
  const runes = cost[1]!.split('|').map((p) => {
    const m = RUNE.exec(p);
    if (!m) throw new Error(`${title}: cannot read rune "${p}"`);
    return { item: `${m[1]} rune`, quantity: Number(m[2]) };
  });
  return {
    name: title,
    level: numberIn(params.get('level') ?? '', title),
    xp: numberIn(params.get('exp') ?? '', title),
    runes,
  };
}

export function parseEnchantSpell(wikitext: string, title: string): EnchantSpell {
  const where = `${title}: items`;
  const { table, notes } = firstTable(section(wikitext, 'List of items', title), where);
  expectHeaders(
    table.headers[1] ?? [],
    ['Item', 'Item', 'GE price', 'Item', 'Item', 'GE price', 'Profit'],
    where,
  );
  const items: EnchantSpell['items'] = new Map();
  for (const r of table.rows) {
    const to = parseLinkCell(r[3]!, where);
    items.set(parseLinkCell(r[0]!, where).page, {
      page: to.page,
      name: to.name,
      sold: /\{\{\s*GEP\s*\|([^{}|]+)\}\}/i.exec(r[5]!)?.[1]?.trim() ?? null,
      note: notesIn(r[3]!, notes.notes)[0]?.text ?? null,
    });
  }
  return { ...parseSpellInfobox(wikitext, title), items };
}

const STRINGS = new Set(['Ball of wool', 'Magic string']);

export function buildJewellery(
  parts: {
    unenchanted: readonly JewelleryCell[];
    enchanted: readonly (JewelleryCell & { spell: string })[];
    levels: readonly { page: string; level: number; xp: number }[];
    silver: readonly string[];
    spells: ReadonlyMap<string, EnchantSpell>;
  },
  actions: readonly SkillAction[],
  items: ItemIndex,
): CraftingJewelleryRow[] {
  const rows: CraftingJewelleryRow[] = [];
  const add = (
    page: string,
    gem: string | null,
    type: CraftingJewelleryType,
    strung: SkillAction | null,
    made: SkillAction,
  ) => {
    const inputs = [
      ...made.inputs,
      ...(strung?.inputs.filter((i) => STRINGS.has(i.item)) ?? []),
    ].map((i) => resolveItem(items, i.item, i.quantity));
    const metal = inputs.some((i) => i.item === 'Gold bar')
      ? 'Gold'
      : inputs.some((i) => i.item === 'Silver bar')
        ? 'Silver'
        : null;
    if (!metal) throw new Error(`${page}: the recipe has no gold or silver bar`);
    if (made.xp == null || (strung && strung.xp == null)) throw new Error(`${page}: no XP`);
    rows.push({
      id: slugify(page),
      name: page,
      metal,
      gem,
      type,
      level: Math.max(made.level, strung?.level ?? 1),
      xp: round(made.xp + (strung?.xp ?? 0)),
      members: made.members || strung?.members === true,
      inputs,
      itemId: items.get(page)?.id ?? null,
      enchant: null,
      wikiPage: page,
    });
  };
  /** Adds the item, and for anything strung also the unstrung piece it is made from. */
  const addWithString = (page: string, gem: string | null, type: CraftingJewelleryType) => {
    const action = recipeFor(actions, page);
    if (!action) throw new Error(`${page}: no recipe in actions.json`);
    const base = action.inputs.some((i) => STRINGS.has(i.item))
      ? action.inputs.find((i) => !STRINGS.has(i.item))
      : null;
    if (!base) return add(page, gem, type, null, action);
    const made = recipeFor(actions, base.item);
    if (!made) throw new Error(`${base.item}: no recipe in actions.json`);
    if (!rows.some((r) => r.name === base.item)) add(base.item, gem, type, null, made);
    add(page, gem, type, action, made);
  };

  for (const c of parts.unenchanted) addWithString(c.page, c.gem, c.type);
  for (const page of parts.silver) {
    const type = /tiara/i.test(page) ? 'tiara' : 'symbol';
    const strung = actions.find(
      (a) =>
        a.source === 'recipe' &&
        a.inputs.length === 2 &&
        a.inputs.some((i) => i.item === page) &&
        a.inputs.some((i) => i.item === 'Ball of wool'),
    );
    addWithString(strung?.outputs[0]?.item ?? page, null, type);
  }
  addWithString('Gold tiara', null, 'tiara');

  for (const r of rows) {
    const found = parts.levels.filter((l) => l.page === r.name);
    if (found.length && !found.some((l) => l.level === r.level && l.xp === r.xp))
      throw new Error(
        `${r.name}: recipe says level ${r.level} and ${r.xp} XP, the Jewellery page says ` +
          found.map((l) => `${l.level} and ${l.xp}`).join(', '),
      );
  }

  for (const e of parts.enchanted) {
    const spell = parts.spells.get(e.spell);
    if (!spell) throw new Error(`${e.page}: no spell page "${e.spell}"`);
    const match = [...spell.items].find(([, to]) => to.page === e.page);
    const row = match && rows.find((r) => r.name === match[0]);
    if (!match || !row || row.gem !== e.gem || row.type !== e.type)
      throw new Error(`${e.page}: ${e.spell} does not list it for ${e.gem} ${e.type}`);
    const to = match[1];
    const enchant: CraftingEnchant = {
      spell: spell.name,
      magicLevel: spell.level,
      magicXp: spell.xp,
      runes: spell.runes.map((r) => resolveItem(items, r.item, r.quantity)),
      item: to.sold ?? to.name,
      itemId: to.sold ? (items.get(to.sold)?.id ?? null) : null,
      note: to.note,
      wikiPage: to.page,
    };
    row.enchant = enchant;
  }
  return rows;
}

export function validateJewellery(s: CraftingJewellerySnapshot): string[] {
  const errors = duplicates('jewellery', s.items);
  if (s.items.length < 50) errors.push(`jewellery: only ${s.items.length} items`);
  for (const r of s.items) {
    if (!validLevel(r.level)) errors.push(`jewellery ${r.id}: level ${r.level}`);
    if (!(r.xp > 0)) errors.push(`jewellery ${r.id}: XP ${r.xp}`);
    if (r.enchant && (!validLevel(r.enchant.magicLevel) || r.enchant.runes.length === 0))
      errors.push(`jewellery ${r.id}: enchant level or runes`);
    for (const i of [...r.inputs, ...(r.enchant?.runes ?? [])])
      if (!(i.quantity > 0)) errors.push(`jewellery ${r.id}: ${i.item} × ${i.quantity}`);
  }
  for (const gem of new Set(s.items.map((r) => r.gem)))
    for (const type of GEM_TYPES) {
      const found = s.items.filter((r) => r.gem === gem && r.type === type);
      if (gem != null && !found.some((r) => r.enchant))
        errors.push(`jewellery: no enchanted ${gem} ${type}`);
    }
  return errors;
}

/* ---------- item tables on the Crafting page ---------- */

export interface CraftedItem {
  page: string;
  level: number;
  xp: number;
  members: boolean;
  materials: Material[];
  /** Cell of the "Crush Experience" column, when the table has one. */
  crushXp: number | null;
}

/** A "Level, Item, Materials, Experience, Members" table under a heading on `Crafting`. */
export function parseItemTable(craftingPage: string, heading: string): CraftedItem[] {
  const where = `Crafting: ${heading}`;
  const { table } = firstTable(section(craftingPage, heading, CRAFTING_PAGE), where);
  const headers = (table.headers[0] ?? []).map((h) => plain(unmarked(expandScp(h))));
  expectHeaders(
    headers.filter((h) => h !== 'Crush Experience' && h !== 'Experience/snakeskin'),
    ['Crafting Level', 'Item', 'Item', 'Materials', 'Experience', 'Members'],
    where,
  );
  const crush = headers.indexOf('Crush Experience');
  return table.rows.map((r) => {
    const { page } = parseLinkCell(r[1]!, where);
    const members = /\{\{\s*Members\s*\|\s*(yes|no)\s*\}\}/i.exec(r.at(-1)!)?.[1];
    if (!members) throw new Error(`${where}: ${page} has no Members cell`);
    const materials = parseMaterials(r[3]!);
    if (materials.length === 0) throw new Error(`${where}: ${page} has no materials`);
    return {
      page,
      level: numberIn(r[0]!, page),
      xp: numberIn(r[4]!, page),
      members: members.toLowerCase() === 'yes',
      materials,
      crushXp: crush < 0 || /^\{\{\s*NA\b/i.test(r[crush]!) ? null : numberIn(r[crush]!, page),
    };
  });
}

/* ---------- hides ---------- */

export interface TanningPrice {
  hide: string;
  leather: string;
  standard: number;
  higher: number;
  eodan: { low: number; high: number };
}
export interface ParsedTanner {
  prices: TanningPrice[];
  groups: CraftingTannerGroup[];
}

/** "Requires Crafting 40." -> "Crafting 40"; "Requires the completion of X to use." -> "X". */
function requirementIn(note: string): string | null {
  const m = /\bRequires (?:the completion of )?(.+?)(?: to use)?(?:[.,]|$)/.exec(note);
  return m ? m[1]! : null;
}

/** The "Leathers" prices and the "Locations" table. Every tanner falls into one price group. */
export function parseTanners(wikitext: string): ParsedTanner {
  const where = 'Tanner: Leathers';
  const { table } = firstTable(section(wikitext, 'Leathers', TANNER_PAGE), where);
  const heads = table.headers[1] ?? [];
  if (plain(unmarked(heads[5] ?? '')) !== 'Standard')
    throw new Error(`${where}: column 6 is "${heads[5]}", expected "Standard"`);
  const names = (cell: string) =>
    [...cell.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)].map((m) => pageName(m[1]!));
  const higher = names(heads[6] ?? '');
  const eodan = names(heads[7] ?? '');
  if (higher.length === 0 || eodan.length !== 1 || eodan[0] !== 'Eodan')
    throw new Error(`${where}: the price columns have changed`);
  const prices = table.rows.map((r) => {
    const hide = parseLinkCell(r[0]!, where).page;
    const one = (cell: string) => {
      const c = coinAmounts(cell, `${where}: ${hide}`);
      if (c.length !== 1) throw new Error(`${where}: ${hide} has ${c.length} prices in one cell`);
      return c[0]!;
    };
    const range = coinAmounts(r[7]!, `${where}: ${hide}`);
    return {
      hide,
      leather: parseLinkCell(r[2]!, where).page,
      standard: one(r[5]!),
      higher: one(r[6]!),
      eodan: { low: Math.min(...range), high: Math.max(...range) },
    };
  });

  const places = firstTable(section(wikitext, 'Locations', TANNER_PAGE), 'Tanner: Locations').table;
  expectHeaders(
    (places.headers[0] ?? []).slice(0, 5),
    ['Name', 'Location', 'Members', 'Bank distance', 'Notes'],
    'Tanner: Locations',
  );
  const tanners = places.rows.map((r) => {
    const wikiPage = firstLinkTarget(r[0]!);
    if (!wikiPage) throw new Error(`Tanner: Locations: no link in "${r[0]}"`);
    return {
      name: plain(r[0]!),
      location: plain(r[1]!),
      requirement: requirementIn(plain(expandScp(r[4]!))),
      wikiPage,
    };
  });
  for (const n of [...higher, ...eodan])
    if (!tanners.some((t) => t.wikiPage === n))
      throw new Error(`Tanner: ${n} has a price but no location`);
  const special = new Set([...higher, ...eodan]);
  return {
    prices,
    groups: [
      {
        id: 'standard',
        name: 'Standard tanners',
        tanners: tanners.filter((t) => !special.has(t.wikiPage)),
      },
      {
        id: 'higher',
        name: higher.join(' and '),
        tanners: tanners.filter((t) => higher.includes(t.wikiPage)),
      },
      { id: 'eodan', name: 'Eodan', tanners: tanners.filter((t) => eodan.includes(t.wikiPage)) },
    ],
  };
}

/**
 * Eodan's own page lists prices per diary tier. Where it disagrees with the Tanner page, this
 * says so; the Tanner page is used, because the recipes on the leather pages match it.
 */
export function eodanDisagreements(eodanPage: string, prices: readonly TanningPrice[]): string[] {
  const where = 'Eodan: Leathers';
  const { table } = firstTable(section(eodanPage, 'Leathers', 'Eodan'), where);
  expectHeaders(
    (table.headers[1] ?? []).slice(4),
    ['None', 'Easy', 'Medium', 'Hard', 'Elite'],
    where,
  );
  return table.rows.flatMap((r) => {
    const hide = parseLinkCell(r[0]!, where).page;
    const leather = parseLinkCell(r[2]!, where).page;
    const high = coinAmounts(r[4]!, where)[0]!;
    const low = coinAmounts(r[8]!, where)[0]!;
    const p = prices.find((x) => x.hide === hide && x.leather === leather);
    return p && p.eodan.low === low && p.eodan.high === high
      ? []
      : [
          `${hide}: Eodan's page says ${low}-${high}, ` +
            `the Tanner page says ${p ? `${p.eodan.low}-${p.eodan.high}` : 'nothing'}`,
        ];
  });
}

export interface YakCuring {
  hide: string;
  leather: string;
  coins: number;
  curer: string;
  requirement: string;
}
/** The `{{Recipe}}` on `Cured yak-hide`: who cures it, for how much, and the quest. */
export function parseYakCuring(wikitext: string): YakCuring {
  const body = templateBody(wikitext, 'Recipe');
  if (body == null) throw new Error(`${YAK_PAGE}: no recipe`);
  const p = namedParams(body, YAK_PAGE);
  const quest = firstLinkTarget((p.get('notes') ?? '').replace(/\{\{[^{}]*\}\}/g, ''));
  if (!quest || p.get('mat2') !== 'Coins' || !p.get('facilities') || !p.get('mat1'))
    throw new Error(`${YAK_PAGE}: the recipe has changed`);
  return {
    hide: p.get('mat1')!,
    leather: p.get('output1')!,
    coins: numberIn(p.get('mat2quantity') ?? '', YAK_PAGE),
    curer: p.get('facilities')!,
    requirement: `${quest}${/partial/i.test(p.get('notes')!) ? ' (partial)' : ''}`,
  };
}

/** The spell's infobox, hides per cast and the diary it needs. */
export function parseTanLeather(wikitext: string): Omit<CraftingTanSpell, 'runes'> & {
  runes: EnchantSpell['runes'];
} {
  const spell = parseSpellInfobox(wikitext, TAN_LEATHER_PAGE);
  const hides = /tans up to (\d+) hides/i.exec(wikitext)?.[1];
  const diary = /completed the (\w+) tier of the \[\[([^\]|]+ Diary)\]\]/i.exec(wikitext);
  if (!hides || !diary) throw new Error(`${TAN_LEATHER_PAGE}: hides per cast or diary not found`);
  return {
    name: spell.name,
    magicLevel: spell.level,
    magicXp: spell.xp,
    hidesPerCast: Number(hides),
    requirement: `${diary[1]![0]!.toUpperCase()}${diary[1]!.slice(1)} ${diary[2]}`,
    runes: spell.runes,
    wikiPage: TAN_LEATHER_PAGE,
  };
}

const COUNTS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** "Each spool of thread can be used five times before it is consumed." */
export function parseThreadUses(wikitext: string): number {
  const word = /spool of thread can be used (\w+) times/i.exec(wikitext)?.[1]?.toLowerCase();
  const n = word ? (parseNumber(word) ?? COUNTS.indexOf(word) + 1) : 0;
  if (!(n > 0)) throw new Error(`${THREAD_PAGE}: uses per spool not found`);
  return n;
}

/** "Armour" tables whose items are made from a hide or leather, and the name shown for each. */
export const HIDE_SECTIONS: readonly [heading: string, category: string][] = [
  ['Leather', 'Leather'],
  ['Dragonhides', 'Dragonhide'],
  ['Snakeskin', 'Snakeskin'],
  ['Yak hide', 'Yak-hide'],
  ['Hueycoatl hide armour', 'Hueycoatl hide'],
];

export function buildLeathers(
  tanner: ParsedTanner,
  yak: YakCuring,
  untanned: readonly string[],
  items: ItemIndex,
): { leathers: CraftingLeatherRow[]; groups: CraftingTannerGroup[] } {
  const id = (item: string) => items.get(item)?.id ?? null;
  const yakGroup = slugify(yak.curer);
  const leathers: CraftingLeatherRow[] = [];
  const leather = (name: string) => {
    let row = leathers.find((l) => l.name === name);
    if (!row) {
      row = { id: slugify(name), name, itemId: id(name), hides: [], wikiPage: name };
      leathers.push(row);
    }
    return row;
  };
  for (const p of tanner.prices)
    leather(p.leather).hides.push({
      hide: p.hide,
      hideItemId: id(p.hide),
      wikiPage: p.hide,
      fees: [
        { groupId: 'standard', coinsLow: p.standard, coinsHigh: p.standard },
        { groupId: 'higher', coinsLow: p.higher, coinsHigh: p.higher },
        { groupId: 'eodan', coinsLow: p.eodan.low, coinsHigh: p.eodan.high },
      ],
      spell: true,
    });
  leather(yak.leather).hides.push({
    hide: yak.hide,
    hideItemId: id(yak.hide),
    wikiPage: yak.hide,
    fees: [{ groupId: yakGroup, coinsLow: yak.coins, coinsHigh: yak.coins }],
    spell: false,
  });
  for (const name of untanned) leather(name);
  return {
    leathers,
    groups: [
      ...tanner.groups,
      {
        id: yakGroup,
        name: yak.curer,
        tanners: [
          {
            name: yak.curer,
            location: 'Neitiznot',
            requirement: yak.requirement,
            wikiPage: yak.curer,
          },
        ],
      },
    ],
  };
}

/**
 * The hide items of the "Armour" tables. Level, XP and leather must match the recipe. Rows that
 * only add to a finished piece (studs, kebbit claws) take no hide and are returned in `skipped`.
 */
export function buildHideItems(
  craftingPage: string,
  actions: readonly SkillAction[],
  leathers: readonly CraftingLeatherRow[],
  threadUses: number,
  items: ItemIndex,
): { items: CraftingHideItemRow[]; skipped: string[] } {
  const out: CraftingHideItemRow[] = [];
  const skipped: string[] = [];
  const isLeather = (item: string) => leathers.find((l) => l.name === item);
  for (const [heading, category] of HIDE_SECTIONS)
    for (const row of parseItemTable(craftingPage, heading)) {
      const used = row.materials.filter((m) => isLeather(m.item));
      if (used.length !== 1 || row.page === 'Spiky vambraces (disambiguation)') {
        skipped.push(row.page);
        continue;
      }
      // "Nails" stands for any kind; the one pictured is used, so there is one recipe per item.
      const nails = row.materials.find((m) => m.item === 'Nails')?.pic ?? null;
      const recipes = actions.filter(
        (a) =>
          a.source === 'recipe' &&
          !a.tools.includes('Costume needle') &&
          a.outputs.some(
            (o) => o.item === row.page || (nails != null && o.item.startsWith(`${row.page} (`)),
          ) &&
          (nails == null || a.inputs.some((i) => i.item === nails)),
      );
      if (recipes.length === 0) throw new Error(`${row.page}: no recipe in actions.json`);
      for (const a of recipes) {
        const name = a.outputs[0]!.item;
        const leather = used[0]!;
        const inRecipe = a.inputs.find((i) => i.item === leather.item);
        if (a.level !== row.level || a.xp !== row.xp || inRecipe?.quantity !== leather.quantity)
          throw new Error(
            `${name}: recipe says level ${a.level}, ${a.xp} XP and ${inRecipe?.quantity} ` +
              `${leather.item}; the Crafting page says ${row.level}, ${row.xp} and ${leather.quantity}`,
          );
        out.push({
          id: slugify(name),
          name,
          category,
          level: row.level,
          xp: row.xp,
          members: row.members,
          leatherId: isLeather(leather.item)!.id,
          leatherQuantity: leather.quantity,
          otherInputs: a.inputs
            .filter((i) => i.item !== leather.item)
            .map((i) =>
              resolveItem(items, i.item, i.item === 'Thread' ? 1 / threadUses : i.quantity),
            ),
          itemId: items.get(name)?.id ?? null,
          wikiPage: a.wikiPage,
        });
      }
    }
  return { items: out, skipped };
}

export function validateHides(s: CraftingHidesSnapshot): string[] {
  const errors = [
    ...duplicates('leather', s.leathers),
    ...duplicates('hide item', s.items),
    ...duplicates('tanner group', s.tannerGroups),
  ];
  if (s.items.length < 30) errors.push(`hides: only ${s.items.length} items`);
  const groups = new Set(s.tannerGroups.map((g) => g.id));
  for (const g of s.tannerGroups)
    if (g.tanners.length === 0) errors.push(`tanner group ${g.id}: no tanners`);
  for (const l of s.leathers)
    for (const h of l.hides)
      for (const f of h.fees)
        if (!groups.has(f.groupId) || !(f.coinsLow > 0) || f.coinsHigh < f.coinsLow)
          errors.push(`leather ${l.id}: fee for ${h.hide} at ${f.groupId}`);
  const known = new Set(s.leathers.map((l) => l.id));
  for (const i of s.items) {
    if (!validLevel(i.level) || !(i.xp > 0)) errors.push(`hide item ${i.id}: level or XP`);
    if (!known.has(i.leatherId)) errors.push(`hide item ${i.id}: unknown ${i.leatherId}`);
    if (!(i.leatherQuantity > 0)) errors.push(`hide item ${i.id}: no leather`);
  }
  if (!validLevel(s.spell.magicLevel) || s.spell.runes.length === 0)
    errors.push('Tan Leather: level or runes');
  return errors;
}

/* ---------- gems ---------- */

/** `{{Skilling success chart}}` on `Crushed gem`: gem -> chance values at levels 1 and 99. */
export function parseCrushChart(wikitext: string): Map<string, { low: number; high: number }> {
  const body = templateBody(wikitext, 'Skilling success chart');
  if (body == null) throw new Error(`${CRUSHED_GEM_PAGE}: no success chart`);
  const p = namedParams(body, CRUSHED_GEM_PAGE);
  const out = new Map<string, { low: number; high: number }>();
  for (let n = 1; p.has(`label${n}`); n++)
    out.set(p.get(`label${n}`)!, {
      low: numberIn(p.get(`low${n}`) ?? '', CRUSHED_GEM_PAGE),
      high: numberIn(p.get(`high${n}`) ?? '', CRUSHED_GEM_PAGE),
    });
  return out;
}

export interface BoltTips {
  item: string;
  quantity: number;
  fletchingLevel: number;
}
/** The "Fletching" table on a gem's page. Null when the page has no such section. */
export function parseBoltTips(wikitext: string, gem: string): BoltTips | null {
  const text = sectionText(wikitext, 'Fletching');
  if (text == null) return null;
  const where = `${gem}: Fletching`;
  const { table } = firstTable(text, where);
  expectHeaders(
    (table.headers[0] ?? []).slice(0, 4).map(expandScp),
    ['Fletching Level', 'Input', 'Material Cost', 'Output'],
    where,
  );
  const row = table.rows.find((r) => /bolt tips/i.test(r[3]!));
  if (!row) return null;
  const [tips] = parseMaterials(row[3]!);
  if (!tips) throw new Error(`${where}: cannot read "${row[3]}"`);
  return {
    item: tips.item,
    quantity: tips.quantity,
    fletchingLevel: numberIn(row[0]!, where),
  };
}

export function buildGems(
  table: readonly CraftedItem[],
  chart: ReadonlyMap<string, { low: number; high: number }>,
  tips: ReadonlyMap<string, BoltTips | null>,
  actions: readonly SkillAction[],
  items: ItemIndex,
): CraftingGemRow[] {
  return table.map((g) => {
    const recipe = recipeFor(actions, g.page);
    const uncut = g.materials[0]!.item;
    if (!recipe || recipe.level !== g.level || recipe.xp !== g.xp)
      throw new Error(`${g.page}: the Crafting page and the recipe disagree on level or XP`);
    const chance = chart.get(g.page);
    if ((g.crushXp == null) !== (chance == null))
      throw new Error(`${g.page}: crush XP and crush chance are not both given`);
    const bolt = tips.get(g.page);
    const id = (item: string) => items.get(item)?.id ?? null;
    return {
      id: slugify(g.page),
      name: g.page,
      itemId: id(g.page),
      uncut,
      uncutItemId: id(uncut),
      level: g.level,
      xp: g.xp,
      members: g.members,
      crush: chance && g.crushXp != null ? { xp: g.crushXp, ...chance } : null,
      boltTips: bolt ? { ...bolt, itemId: id(bolt.item) } : null,
      wikiPage: g.page,
    };
  });
}

export function validateGems(s: CraftingGemsSnapshot): string[] {
  const errors = duplicates('gem', s.gems);
  if (s.gems.length < 10) errors.push(`gems: only ${s.gems.length}`);
  for (const g of s.gems) {
    if (!validLevel(g.level) || !(g.xp > 0)) errors.push(`gem ${g.id}: level or XP`);
    if (g.crush && !(g.crush.low > 0 && g.crush.high > g.crush.low && g.crush.high <= 256))
      errors.push(`gem ${g.id}: crush chance ${g.crush.low}-${g.crush.high}`);
    if (g.boltTips && (!validLevel(g.boltTips.fletchingLevel) || !(g.boltTips.quantity > 0)))
      errors.push(`gem ${g.id}: bolt tips`);
  }
  return errors;
}

/** Items in a snapshot that have no Grand Exchange id. */
export const withoutId = (rows: readonly (ItemQty | { item: string; itemId: number | null })[]) => [
  ...new Set(rows.filter((r) => r.itemId == null).map((r) => r.item)),
];
