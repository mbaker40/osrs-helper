/**
 * Pure parsing behind `pnpm sync:smithing`: the Wiki's Blast Furnace, Giants' Foundry and
 * Smithing tables become blast-furnace.json, foundry.json and smithables.json. Nothing here
 * touches the network.
 *
 * Where each fact comes from:
 * - Blast Furnace rates and fees: the first table under "Experience rates" and the list under
 *   "Requirements" on `Blast Furnace`. Ore and coal per bar: the Blast Furnace recipes in
 *   actions.json (the recipe bucket, which is also what the page's "Products" section shows).
 * - Moulds and rewards: the tables on `Giants' Foundry`. The level of a default mould, which
 *   that page leaves out, comes from `Giants' Foundry/Mould List`; every other figure on that
 *   list must agree with the main page.
 * - Smithables: the `Smithing` page transcludes one template per metal (`Template:Smithing/Bronze
 *   bar`). They give the grouping, order and footnotes. Extra materials, GE ids, XP and where the
 *   item is made come from its recipe in actions.json, which must agree on level and bars.
 */
import type {
  SkillAction,
  SmithingBlastFurnaceSnapshot,
  SmithingFoundryRewardRow,
  SmithingFoundrySnapshot,
  SmithingFurnaceBarRow,
  SmithingFurnaceRateRow,
  SmithingItemRow,
  SmithingMetalRow,
  SmithingMouldRow,
  SmithingMouldType,
  SmithingRange,
  SmithingSmithablesSnapshot,
} from '../../src/snapshots/types.js';
import { parseRange } from './agility.js';
import { duplicates, expandScp, expectHeaders, parseGridTables, parseLinkCell } from './hunter.js';
import { parseNumber, round, slugify, type ItemIndex } from './normalize.js';
import {
  MARKUP,
  extractFootnotes,
  notesIn,
  pageName,
  plain,
  sectionText,
  splitParams,
  unmarked,
  type Footnotes,
} from './runecraft.js';
import { templateBody } from './wikitext.js';

export const BLAST_FURNACE_PAGE = 'Blast Furnace';
export const FOUNDRY_PAGE = "Giants' Foundry";
export const MOULD_LIST_PAGE = "Giants' Foundry/Mould List";
export const SMITHING_PAGE = 'Smithing';
export const TABLE_HEAD_PAGE = 'Template:SmithingTableHead';

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
const text = (cell: string) => plain(unmarked(cell));
const noteOf = (cell: string, notes: Footnotes['notes']) =>
  notesIn(cell, notes)
    .map((n) => n.text)
    .join(' ');

function section(wikitext: string, heading: string, page: string): Footnotes {
  const found = sectionText(wikitext.replace(/<!--[\s\S]*?-->/g, ''), heading);
  if (found == null) throw new Error(`${page}: no "${heading}" section`);
  return extractFootnotes(expandScp(found));
}

/** A whole, positive number in a cell. Throws on anything else. */
function wholeNumber(cell: string, where: string): number {
  const n = parseNumber(text(cell));
  if (n == null || !Number.isInteger(n) || n < 1)
    throw new Error(`${where}: "${text(cell)}" is not a whole number`);
  return n;
}

function parseLevel(cell: string, where: string): number {
  const level = Number(/^(?:Smithing )?(\d+)$/.exec(text(cell))?.[1]);
  if (!validLevel(level)) throw new Error(`${where}: no Smithing level in "${text(cell)}"`);
  return level;
}

/* ---------- Blast Furnace ---------- */

/** The coffer and foreman fees from the page's "Requirements" list. */
export function parseFurnaceFees(wikitext: string): SmithingBlastFurnaceSnapshot['fees'] {
  const list = sectionText(wikitext, 'Requirements') ?? '';
  const find = (pattern: RegExp, what: string): number[] => {
    const m = pattern.exec(list);
    if (!m) throw new Error(`${BLAST_FURNACE_PAGE}: the requirements no longer state ${what}`);
    return m.slice(1).map(Number);
  };
  const [foremanFee, foremanMinutes, foremanFreeLevel] = find(
    /\{\{NoCoins\|(\d+)\|c\}\} per (\d+) minutes of use\. \{\{SCP\|Smithing\|(\d+)[^}]*\}\}(?:\{\{[^}]*\}\})* allows you to skip this fee/,
    "the foreman's fee",
  );
  const [foremanFeeCharos] = find(
    /\[\[Ring of Charos\(a\)\]\] will reduce the entrance fee to \{\{NoCoins\|(\d+)\|c\}\}/,
    'the fee with a Ring of Charos(a)',
  );
  const [cofferPerHour] = find(/\{\{NoCoins\|(\d+)\|c\}\} per hour/, 'the coffer fee');
  return {
    cofferPerHour: cofferPerHour!,
    foremanFee: foremanFee!,
    foremanFeeCharos: foremanFeeCharos!,
    foremanMinutes: foremanMinutes!,
    foremanFreeLevel: foremanFreeLevel!,
  };
}

/** Every bar with a Blast Furnace recipe in actions.json, lowest level first. */
export function furnaceBars(actions: readonly SkillAction[]): SmithingFurnaceBarRow[] {
  return actions
    .filter((a) => a.facilities.includes(BLAST_FURNACE_PAGE))
    .map((a): SmithingFurnaceBarRow => {
      const [bar, ...rest] = a.outputs;
      if (!bar || rest.length || bar.quantity !== 1 || a.xp == null || a.inputs.length === 0)
        throw new Error(`${a.id}: not a recipe for one bar`);
      return {
        id: slugify(bar.item),
        name: bar.item,
        itemId: bar.itemId,
        level: a.level,
        xp: a.xp,
        inputs: a.inputs,
        wikiPage: a.wikiPage,
      };
    })
    .sort((a, b) => a.level - b.level);
}

const barFor = (metal: string, bars: readonly SmithingFurnaceBarRow[], where: string) => {
  const bar = bars.find((b) => b.name.toLowerCase() === `${metal.trim().toLowerCase()} bar`);
  if (!bar) throw new Error(`${where}: no Blast Furnace recipe for "${metal}"`);
  return bar;
};

function range(cell: string, where: string): SmithingRange {
  const r = parseRange(text(cell));
  if (!r) throw new Error(`${where}: "${text(cell)}" is not a range`);
  return r;
}

/** `{{NA|colspan=2|No change}}` -> "No change"; null for a cell with a figure. */
const notApplicable = (cell: string) =>
  /^\{\{\s*NA\s*\|(?:[^{}|]*=[^{}|]*\|)*([^{}|=]+)\}\}$/i
    .exec(unmarked(cell).trim())?.[1]
    ?.trim() ?? null;

/** The rows of the first table under "Experience rates". */
export function parseFurnaceRates(
  wikitext: string,
  bars: readonly SmithingFurnaceBarRow[],
): SmithingFurnaceRateRow[] {
  const where = 'Experience rates';
  const { text: lifted, notes } = section(wikitext, where, BLAST_FURNACE_PAGE);
  const [table] = parseGridTables(lifted, where);
  if (!table) throw new Error(`${where}: no table`);
  expectHeaders(
    table.headers[0] ?? [],
    [
      ...['Bar', 'Bar', 'Smithing Smithing', 'Smithing Smithing'],
      ...['Default', 'Default', 'Coal bag', 'Coal bag'],
    ],
    where,
  );
  expectHeaders(
    table.headers[1] ?? [],
    ['Bar', 'Bar', 'Level', 'XP', 'Bars/h', 'XP/h', 'Bars/h', 'XP/h'],
    where,
  );

  const rows = table.rows.map((c, i) => {
    const row = `${where}: row ${i + 1}`;
    const hybrid = /^\{\{\s*plinkp\s*\|/i.test(c[0]!);
    const link = hybrid ? null : parseLinkCell(c[0]!, row);
    const name = link?.name ?? text(c[1]!);
    const rowNotes = [...new Set(c.flatMap((cell) => notesIn(cell, notes).map((n) => n.text)))];
    return { c, row: `${row} (${name})`, hybrid, link, name, note: rowNotes.join(' ') };
  });

  // A hybrid's gold is smelted with the gauntlets on, so its XP needs that row's figure first.
  const boostedGold = rows.find((r) => r.link?.page === 'Goldsmith gauntlets');
  const goldXp = boostedGold ? parseNumber(text(boostedGold.c[3]!)) : null;
  if (goldXp == null) throw new Error(`${where}: no row for gold with goldsmith gauntlets`);

  return rows.map(({ c, row, hybrid, link, name, note }): SmithingFurnaceRateRow => {
    const base = { id: slugify(name), name, level: parseLevel(c[2]!, row), note };
    if (hybrid) {
      if (notApplicable(c[4]!) !== 'N/A')
        throw new Error(`${row}: a hybrid now has a rate without a coal bag`);
      const products = c[6]!.split(/<\/?br\s*\/?>/i).map((line) => {
        const m = /^([\d.,\s–-]+?)\s+([a-z]+)$/i.exec(text(line));
        if (!m) throw new Error(`${row}: cannot read "${text(line)}"`);
        const bar = barFor(m[2]!, bars, row);
        return { barId: bar.id, perHour: null, perHourCoalBag: range(m[1]!, row) };
      });
      const gold = barFor('Gold', bars, row).id;
      if (products.length !== 2 || products[1]!.barId !== gold)
        throw new Error(`${row}: expected one bar and gold`);
      const made = products.reduce((n, p) => n + p.perHourCoalBag.low, 0);
      const xp = products.reduce(
        (n, p) =>
          n +
          p.perHourCoalBag.low *
            (p.barId === gold ? goldXp : bars.find((b) => b.id === p.barId)!.xp),
        0,
      );
      return {
        ...base,
        xpPerBar: round(xp / made, 1),
        needs: 'Goldsmith gauntlets',
        coalBagHelps: true,
        coalBagRequired: true,
        products,
        xpPerHour: null,
        xpPerHourCoalBag: range(c[7]!, row),
      };
    }

    // "Gold (gauntlets)": the words in brackets say how, the first word is the metal.
    const bar = barFor(name.replace(/\s*\(.*$/, ''), bars, row);
    const needs = link!.page === bar.name ? null : link!.page;
    const xpPerBar = parseNumber(text(c[3]!));
    // The page rounds silver to 13.6 where the recipe says 13.7.
    if (xpPerBar == null || (!needs && Math.abs(xpPerBar - bar.xp) > 0.1001))
      throw new Error(`${row}: XP "${text(c[3]!)}" does not match the recipe's ${bar.xp}`);
    const unchanged = notApplicable(c[6]!);
    if (unchanged != null && unchanged !== 'No change')
      throw new Error(`${row}: cannot read the coal bag cell "${unchanged}"`);
    const perHour = range(c[4]!, row);
    const xpPerHour = range(c[5]!, row);
    return {
      ...base,
      xpPerBar: needs ? xpPerBar : bar.xp,
      needs,
      coalBagHelps: unchanged == null,
      coalBagRequired: false,
      products: [
        { barId: bar.id, perHour, perHourCoalBag: unchanged ? perHour : range(c[6]!, row) },
      ],
      xpPerHour,
      xpPerHourCoalBag: unchanged ? xpPerHour : range(c[7]!, row),
    };
  });
}

export function validateBlastFurnace(s: SmithingBlastFurnaceSnapshot): string[] {
  const errors = [...duplicates('bar', s.bars), ...duplicates('rate', s.rates)];
  if (s.bars.length < 10) errors.push(`only ${s.bars.length} Blast Furnace bars`);
  if (s.rates.length < 15) errors.push(`only ${s.rates.length} Blast Furnace rates`);
  for (const b of s.bars)
    if (!s.rates.some((r) => r.products.some((p) => p.barId === b.id)))
      errors.push(`bar ${b.id}: no row in the experience table`);
  for (const r of s.rates) {
    const where = `rate ${r.id}`;
    const bars = r.products.map((p) => s.bars.find((b) => b.id === p.barId));
    // A cape row is for level 99 and a hybrid for its harder bar; nothing is below its bar.
    if (bars.some((b) => !b || b.level > r.level)) errors.push(`${where}: level below its bar's`);
    if (!r.needs && bars[0]?.level !== r.level)
      errors.push(`${where}: level ${r.level}, but the recipe says ${bars[0]?.level}`);
    // Bars times XP must give the page's XP/h. Its bronze row is the furthest out, by 4.6%.
    const near = (
      xp: SmithingRange | null,
      end: 'low' | 'high',
      key: 'perHour' | 'perHourCoalBag',
    ) => {
      if (!xp) return true;
      const made = r.products.reduce((n, p) => n + (p[key]?.[end] ?? 0), 0);
      return Math.abs(made * r.xpPerBar - xp[end]) <= 0.05 * xp[end];
    };
    for (const end of ['low', 'high'] as const)
      if (!near(r.xpPerHour, end, 'perHour') || !near(r.xpPerHourCoalBag, end, 'perHourCoalBag'))
        errors.push(`${where}: bars/h times XP is not its XP/h`);
    if (MARKUP.test(r.name + r.note)) errors.push(`${where}: unparsed wiki markup`);
  }
  if (Object.values(s.fees).some((n) => !Number.isInteger(n) || n < 1))
    errors.push('Blast Furnace fees: a fee is missing');
  return errors;
}

/* ---------- Giants' Foundry ---------- */

const STYLES = ['broad', 'narrow', 'heavy', 'light', 'spiked', 'flat'] as const;
const STYLE_HEADERS = ['Broad', 'Narrow', 'Heavy', 'Light', 'Spiked', 'Flat'];
const MOULD_TYPES: readonly SmithingMouldType[] = ['Forte', 'Blade', 'Tip'];

const withoutFiles = (cell: string) => cell.replace(/\[\[File:[^\]]*\]\]/gi, '');
const mouldName = (cell: string) => text(withoutFiles(cell));

/** `{{NA|0}}` and "-" are 0. */
function score(cell: string, where: string): number {
  if (/^(?:\{\{\s*NA\s*\|\s*0\s*\}\}|-)$/i.test(unmarked(cell).trim())) return 0;
  return wholeNumber(cell, where);
}

/** One of the page's two mould tables. A default mould has no level or cost there. */
function parseMouldTable(
  wikitext: string,
  heading: string,
  purchasable: boolean,
): (Omit<SmithingMouldRow, 'level'> & { level: number | null })[] {
  const [table] = parseGridTables(section(wikitext, heading, FOUNDRY_PAGE).text, heading);
  if (!table) throw new Error(`${heading}: no table`);
  const lead = purchasable
    ? ['Level', 'Mould name', 'Mould type', 'Cost (Rep)']
    : ['Mould name', 'Mould type'];
  const last = 'Optimal commissions';
  expectHeaders(table.headers[0] ?? [], [...lead, ...STYLES.map(() => 'Style'), last], heading);
  expectHeaders(table.headers[1] ?? [], [...lead, ...STYLE_HEADERS, last], heading);
  return table.rows.map((c, i) => {
    const at = purchasable ? 1 : 0;
    const name = mouldName(c[at]!);
    const where = `${heading}: row ${i + 1} (${name})`;
    const type = MOULD_TYPES.find((t) => t === text(c[at + 1]!));
    if (!name || !type) throw new Error(`${where}: no mould name or type`);
    const s = STYLES.map((_, n) => score(c[lead.length + n]!, where));
    return {
      id: slugify(name),
      name,
      type,
      level: purchasable ? parseLevel(c[0]!, where) : null,
      cost: purchasable ? wholeNumber(c[3]!, where) : null,
      broad: s[0]!,
      narrow: s[1]!,
      heavy: s[2]!,
      light: s[3]!,
      spiked: s[4]!,
      flat: s[5]!,
    };
  });
}

/** The three tables on the mould list, which put the styles in another order. */
export function parseMouldList(wikitext: string): SmithingMouldRow[] {
  const types = [...wikitext.matchAll(/^\|\+\s*(\w+) Moulds\s*$/gm)].map((m) => m[1]!);
  const tables = parseGridTables(extractFootnotes(wikitext).text, MOULD_LIST_PAGE);
  if (types.length !== tables.length || tables.length !== MOULD_TYPES.length)
    throw new Error(`${MOULD_LIST_PAGE}: expected one table per mould type`);
  return tables.flatMap((table, t) => {
    const type = MOULD_TYPES.find((m) => m === types[t]);
    if (!type) throw new Error(`${MOULD_LIST_PAGE}: unknown mould type "${types[t]}"`);
    const where = `${MOULD_LIST_PAGE}: ${type}`;
    expectHeaders(
      table.headers[0] ?? [],
      ['Mould', 'Level', 'Points', 'Narrow', 'Broad', 'Light', 'Heavy', 'Flat', 'Spiked'],
      where,
    );
    return table.rows.map((c): SmithingMouldRow => {
      const name = mouldName(c[0]!);
      const at = `${where} (${name})`;
      const s = c.slice(3).map((cell) => score(cell, at));
      return {
        id: slugify(name),
        name,
        type,
        level: parseLevel(c[1]!, at),
        cost: text(c[2]!) === '-' ? null : wholeNumber(c[2]!, at),
        broad: s[1]!,
        narrow: s[0]!,
        heavy: s[3]!,
        light: s[2]!,
        spiked: s[5]!,
        flat: s[4]!,
      };
    });
  });
}

/** Default then purchasable moulds, with default levels from the mould list. */
export function parseMoulds(wikitext: string, mouldList: string): SmithingMouldRow[] {
  const list = new Map(parseMouldList(mouldList).map((m) => [m.id, m]));
  const moulds = [
    ...parseMouldTable(wikitext, 'Default moulds', false),
    ...parseMouldTable(wikitext, 'Purchasable moulds', true),
  ].map((m): SmithingMouldRow => {
    const other = list.get(m.id);
    if (!other) throw new Error(`${m.name}: not on ${MOULD_LIST_PAGE}`);
    const mould = { ...m, level: m.level ?? other.level };
    for (const key of ['type', 'level', 'cost', ...STYLES] as const)
      if (mould[key] !== other[key])
        throw new Error(
          `${m.name}: ${key} is ${mould[key]} on ${FOUNDRY_PAGE} and ${other[key]} on ${MOULD_LIST_PAGE}`,
        );
    return mould;
  });
  if (moulds.length !== list.size)
    throw new Error(`${moulds.length} moulds on ${FOUNDRY_PAGE}, ${list.size} on the mould list`);

  const stated = /Purchasing all of them costs a total of ([\d,]+)/.exec(wikitext)?.[1];
  const total = moulds.reduce((n, m) => n + (m.cost ?? 0), 0);
  if (parseNumber(stated) !== total)
    throw new Error(`Mould costs add up to ${total}, the page says ${stated}`);
  return moulds;
}

/** The item table under "Rewards". */
export function parseFoundryRewards(
  wikitext: string,
  items: ItemIndex,
): SmithingFoundryRewardRow[] {
  const where = 'Rewards';
  const { text: lifted, notes } = section(wikitext, where, FOUNDRY_PAGE);
  const [table] = parseGridTables(lifted, where);
  if (!table) throw new Error(`${where}: no table`);
  expectHeaders(table.headers[0] ?? [], ['Item', 'Item', 'Foundry Reputation'], where);
  return table.rows.map((c, i) => {
    const row = `${where}: row ${i + 1}`;
    const item = parseLinkCell(c[0]!, row);
    return {
      id: slugify(item.page),
      name: item.name,
      cost: wholeNumber(c[2]!, `${row} (${item.name})`),
      note: noteOf(c[0]!, notes),
      itemId: items.get(item.page)?.id ?? null,
      wikiPage: item.page,
    };
  });
}

export function validateFoundry(s: SmithingFoundrySnapshot): string[] {
  // Moulds and rewards share the `foundry-` tick prefix, so their ids must not clash.
  const errors = duplicates('mould or reward', [...s.moulds, ...s.rewards]);
  const bought = s.moulds.filter((m) => m.cost != null).length;
  if (bought < 15) errors.push(`only ${bought} purchasable moulds`);
  if (s.moulds.length - bought < 18) errors.push(`only ${s.moulds.length - bought} default moulds`);
  if (s.rewards.length < 9) errors.push(`only ${s.rewards.length} Foundry rewards`);
  for (const m of s.moulds)
    if (STYLES.every((k) => m[k] === 0)) errors.push(`mould ${m.id}: no score at all`);
  for (const v of [...s.moulds.map((m) => m.name), ...s.rewards.flatMap((r) => [r.name, r.note])])
    if (MARKUP.test(v)) errors.push(`unparsed wiki markup in "${v}"`);
  return errors;
}

/* ---------- smithables ---------- */

export interface MetalTable {
  /** The page's heading: "Adamant". */
  name: string;
  /** "Adamantite bar". */
  bar: string;
  /** "Template:Smithing/Adamantite bar". */
  template: string;
}

/**
 * The metals under "Smithing tables" and the template each one transcludes. Dragon has a table
 * of its own on the page: nothing in it is made from bars, so it is left out.
 */
export function parseMetals(wikitext: string): MetalTable[] {
  const tables = sectionText(wikitext, 'Smithing tables');
  if (tables == null) throw new Error(`${SMITHING_PAGE}: no "Smithing tables" section`);
  return tables
    .split(/^====\s*/m)
    .slice(1)
    .flatMap((part): MetalTable[] => {
      const name = /^([^=\n]+?)\s*====/.exec(part)?.[1];
      const bar = /\{\{\s*Smithing\/([^|{}]+ bar)\s*[|}]/.exec(part)?.[1];
      if (name && bar) return [{ name, bar: pageName(bar), template: `Template:Smithing/${bar}` }];
      if (name === 'Dragon') return [];
      throw new Error(`${SMITHING_PAGE}: no smithing table under "${name ?? part.slice(0, 40)}"`);
    });
}

/** XP per bar by metal, from the switch in `Template:SmithingTableHead`. */
export function parseBarXp(wikitext: string): Map<string, number> {
  const body = /#vardefine:bar_xp\|\{\{#switch:([\s\S]*?)\n\}\}/.exec(wikitext)?.[1] ?? '';
  const out = new Map(
    [...body.matchAll(/^\|\s*([a-z]+)\s*=\s*([\d.]+)\s*$/gm)].map((m) => [m[1]!, Number(m[2])]),
  );
  if (out.size === 0) throw new Error(`${TABLE_HEAD_PAGE}: no XP per bar`);
  return out;
}

export interface ParsedSmithable {
  item: string;
  level: number;
  bars: number;
  xp: number;
  quantity: number;
  members: boolean;
  note: string;
}

/** The `{{SmithingTableRow}}` lines of one metal's template, or the plain table gold uses. */
export function parseSmithables(
  wikitext: string,
  template: string,
  barXp: ReadonlyMap<string, number>,
): ParsedSmithable[] {
  const { text: lifted, notes } = extractFootnotes(
    wikitext.replace(/<noinclude>[\s\S]*?<\/noinclude>/g, ''),
  );
  const head = templateBody(lifted, 'SmithingTableHead');
  if (head == null) return parsePlainSmithables(lifted, notes, template);

  const type = /\|\s*type\s*=\s*(\w+)/.exec(head)?.[1]?.toLowerCase() ?? '';
  const each = barXp.get(type);
  if (each == null) throw new Error(`${template}: no XP per bar for "${type}"`);
  return lifted
    .split('\n')
    .filter((line) => /\{\{\s*SmithingTableRow\b/.test(line))
    .map((line, i) => {
      const params = new Map(
        splitParams(templateBody(line, 'SmithingTableRow') ?? '').flatMap((p) => {
          const eq = p.indexOf('=');
          return eq < 0 ? [] : [[p.slice(0, eq).trim(), p.slice(eq + 1).trim()] as const];
        }),
      );
      const item = params.get('item') ?? '';
      const where = `${template}: row ${i + 1} (${item})`;
      const num = (key: string, fallback?: number) => {
        const raw = params.get(key);
        const n = raw == null ? fallback : parseNumber(raw);
        if (n == null || n <= 0) throw new Error(`${where}: cannot read ${key} "${raw}"`);
        return n;
      };
      if (!item) throw new Error(`${where}: no item`);
      const bars = num('bars', 1);
      return {
        item: pageName(item),
        level: num('level'),
        bars,
        xp: num('xp', each * bars),
        quantity: num('qty', 1),
        members: params.get('members') === 'yes',
        note: noteOf(params.get('ref') ?? '', notes),
      };
    });
}

function parsePlainSmithables(
  lifted: string,
  notes: Footnotes['notes'],
  template: string,
): ParsedSmithable[] {
  const [table] = parseGridTables(expandScp(lifted), template);
  if (!table) throw new Error(`${template}: no table`);
  expectHeaders(
    table.headers[0] ?? [],
    ['Smithing Level', 'Item', 'Item', 'Experience', 'Bars', 'Members'],
    template,
  );
  return table.rows.map((c, i) => {
    const where = `${template}: row ${i + 1}`;
    const item = parseLinkCell(c[1]!, where);
    const members = /^\{\{\s*Members\s*\|\s*(yes|no)\s*\}\}$/i.exec(c[5]!)?.[1]?.toLowerCase();
    if (!members) throw new Error(`${where}: "${c[5]}" is not yes or no`);
    return {
      item: item.page,
      level: parseLevel(c[0]!, where),
      bars: wholeNumber(c[4]!, where),
      xp: wholeNumber(c[3]!, where),
      quantity: 1,
      members: members === 'yes',
      note: noteOf(c[1]!, notes),
    };
  });
}

/** Cannonball XP is rounded differently in the templates (9, 17, 50.5) and recipes (8.8, 17.2, 50.8). */
const XP_TOLERANCE = 0.3001;

/**
 * Joins a metal's rows to their recipes. A row must match exactly one recipe on item, level,
 * bars and quantity. The recipe's XP is kept, as it is what the Actions tab shows.
 */
export function buildMetal(
  metal: MetalTable,
  rows: readonly ParsedSmithable[],
  actions: readonly SkillAction[],
  items: ItemIndex,
): SmithingMetalRow {
  return {
    id: slugify(metal.name),
    name: metal.name,
    bar: metal.bar,
    barItemId: items.get(metal.bar)?.id ?? null,
    items: rows.map((r): SmithingItemRow => {
      const found = actions.filter(
        (a) =>
          a.facilities.length > 0 &&
          a.level === r.level &&
          a.outputs.length === 1 &&
          a.outputs[0]!.item.toLowerCase() === r.item.toLowerCase() &&
          a.outputs[0]!.quantity === r.quantity &&
          a.inputs.some((i) => i.item === metal.bar && i.quantity === r.bars),
      );
      const [a] = found;
      if (!a || found.length !== 1)
        throw new Error(
          `${metal.name}: ${found.length} recipes match ${r.item} (level ${r.level}, ${r.bars} bars, makes ${r.quantity})`,
        );
      if (a.xp == null || Math.abs(a.xp - r.xp) > XP_TOLERANCE)
        throw new Error(`${metal.name}: ${r.item} gives ${r.xp} XP, its recipe ${a.xp}`);
      return {
        id: a.id,
        name: a.outputs[0]!.item,
        level: r.level,
        bars: r.bars,
        xp: a.xp,
        quantity: r.quantity,
        itemId: a.outputs[0]!.itemId,
        inputs: a.inputs,
        facility: a.facilities.join(' or '),
        note: r.note,
        members: r.members,
        wikiPage: a.wikiPage,
      };
    }),
  };
}

export function validateSmithables(s: SmithingSmithablesSnapshot): string[] {
  const all = s.metals.flatMap((m) => m.items);
  const errors = [...duplicates('metal', s.metals), ...duplicates('smithable', all)];
  if (s.metals.length < 7) errors.push(`only ${s.metals.length} metals`);
  for (const m of s.metals) {
    if (m.barItemId == null) errors.push(`metal ${m.id}: ${m.bar} has no GE id`);
    if (m.items.length < (m.id === 'gold' ? 2 : 25))
      errors.push(`metal ${m.id}: only ${m.items.length} items`);
    if (m.items.some((r, i) => i > 0 && r.level < m.items[i - 1]!.level))
      errors.push(`metal ${m.id}: levels are not ascending`);
  }
  for (const r of all) {
    if (!validLevel(r.level)) errors.push(`smithable ${r.id}: level ${r.level}`);
    if (MARKUP.test(`${r.name}${r.note}${r.facility}`))
      errors.push(`smithable ${r.id}: unparsed wiki markup`);
  }
  return errors;
}
