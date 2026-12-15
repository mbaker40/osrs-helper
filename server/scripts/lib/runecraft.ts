/**
 * Pure parsing behind `pnpm sync:runecraft`: the Runecraft page's rune, multiple-rune and
 * essence pouch tables, a pouch's own "Capacity" table, and the Rewards Guardian's reward
 * lines become runes.json, pouches.json and rift.json. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Rune level, XP, essence and members: the "Crafting runes" table on `Runecraft`.
 * - Runes per essence by level: the "Multiple runes" table on `Runecraft`.
 * - A rune's altars and the other items a craft consumes: actions.json (the recipe bucket).
 * - Pouch level and capacity: the "Essence pouches" table on `Runecraft`; the steps of a pouch
 *   whose level is a range come from the "Capacity" table on the pouch's own page.
 * - Rewards, rates, sections and footnotes: the `{{DropsLineReward}}` lines on
 *   `Rewards Guardian`. The `dropsline` bucket has the same lines without sections or
 *   footnotes, so it is only used to cross-check names and rates.
 */
import type {
  DropRate,
  EssencePouchRow,
  RiftRewardRow,
  RiftSection,
  RuneRow,
  RunecraftPouchesSnapshot,
  RunecraftRiftSnapshot,
  RunecraftRunesSnapshot,
  SkillAction,
} from '../../src/snapshots/types.js';
import { cmpStr, parseNumber, slugify, type ItemIndex } from './normalize.js';
import type { BucketRow } from './wiki.js';

export const RUNECRAFT_PAGE = 'Runecraft';
export const REWARDS_PAGE = 'Rewards Guardian';
export const RUNE_TABLE_SECTION = 'Crafting runes';
export const MULTIPLE_RUNES_SECTION = 'Multiple runes';
export const POUCH_SECTION = 'Essence pouches';
export const POUCH_CAPACITY_SECTION = 'Capacity';
export const REWARDS_SECTION = 'Rewards';

/**
 * Headings under "Rewards" whose lines are unique rewards. The page keeps them apart from the
 * main reward table: the rare table "is rolled separately", and the pet is its own tertiary
 * roll. Which items are unique follows from these headings, not from a list of items.
 */
export const UNIQUE_SECTIONS: readonly string[] = ['Rare reward table', 'Tertiary'];

export const DROPSLINE_FIELDS = ['page_name', 'item_name', 'drop_json'];

/* ---------- wikitext ---------- */

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const pageName = (s: string) => cap(s.replaceAll('_', ' ').replace(/\s+/g, ' ').trim());

/** Splits a template body on the pipes that are not inside a nested template or link. */
export function splitParams(body: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === '{{' || two === '[[') {
      depth++;
      i++;
    } else if (two === '}}' || two === ']]') {
      depth--;
      i++;
    } else if (body[i] === '|' && depth === 0) {
      out.push(body.slice(start, i));
      start = i + 1;
    }
  }
  out.push(body.slice(start));
  return out;
}

/** Index just past the `}}` that closes the template opening at `start`, or -1. */
function templateEnd(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length - 1; i++) {
    if (text.startsWith('{{', i)) {
      depth++;
      i++;
    } else if (text.startsWith('}}', i)) {
      depth--;
      if (depth === 0) return i + 2;
      i++;
    }
  }
  return -1;
}

function renderTemplate(body: string): string {
  const parts = splitParams(body).map((p) => p.trim());
  const name = (parts[0] ?? '').toLowerCase();
  if (name === 'plink' || name === 'plinkp' || name === 'plinkt') {
    const txt = parts.find((p) => p.startsWith('txt='));
    return txt ? txt.slice(4).trim() : (parts[1] ?? '');
  }
  return '';
}

/** A short piece of wikitext as plain text: item links and wiki links become their words. */
export function plain(wikitext: string): string {
  let s = wikitext.replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>/gi, ' ');
  for (let n = 0; n < 5 && /\{\{[^{}]*\}\}/.test(s); n++)
    s = s.replace(/\{\{([^{}]*)\}\}/g, (_m, body: string) => renderTemplate(body));
  return s
    .replace(/\[\[([^\]|]*)(?:\|([^\]]*))?\]\]/g, (_m, target: string, label?: string) =>
      (label ?? target.split('#')[0]!).replaceAll('_', ' '),
    )
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/'{2,}/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;)])/g, '$1')
    .replace(/\(\s+/g, '(')
    .trim();
}

/** The text under `==heading==` (any depth) up to the next heading of the same or a higher level. */
export function sectionText(wikitext: string, heading: string): string | null {
  const lines = wikitext.split('\n');
  let depth = 0;
  let from = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = /^(={2,6})\s*(.*?)\s*\1\s*$/.exec(lines[i]!);
    if (!m) continue;
    if (from < 0) {
      if (m[2]!.toLowerCase() === heading.toLowerCase()) {
        from = i + 1;
        depth = m[1]!.length;
      }
    } else if (m[1]!.length <= depth) return lines.slice(from, i).join('\n');
  }
  return from < 0 ? null : lines.slice(from).join('\n');
}

/* ---------- footnotes ---------- */

const NOTE_TEMPLATES = new Set(['efn', 'refn', 'note', 'namedref']);
// Private-use characters: they cannot occur in wikitext and are not regex control characters.
const MARK_OPEN = '\uE000';
const MARK_CLOSE = '\uE001';
const MARKER = /\uE000(\d+)\uE001/g;

export interface Footnotes {
  /** The text with every footnote replaced by a marker, so tables can be split by line. */
  text: string;
  /** Footnote behind marker `i`: its plain text, and its name when it has one. */
  notes: { name: string | null; text: string }[];
}

/**
 * Lifts `{{efn}}`, `{{Refn}}`, `{{note}}`, `{{NamedRef}}` and `<ref>` footnotes out of the text.
 * A footnote that only names another (`{{efn|name=dye}}`) gets that footnote's text.
 */
export function extractFootnotes(wikitext: string): Footnotes {
  const raw: { name: string | null; text: string }[] = [];
  const mark = (name: string | null, text: string) => {
    raw.push({ name, text: plain(text) });
    return `${MARK_OPEN}${raw.length - 1}${MARK_CLOSE}`;
  };
  let out = '';
  let i = 0;
  while (i < wikitext.length) {
    if (wikitext.startsWith('{{', i)) {
      const name = /^\{\{\s*([^|{}\n]+?)\s*[|}]/.exec(wikitext.slice(i, i + 40))?.[1];
      const end = name && NOTE_TEMPLATES.has(name.toLowerCase()) ? templateEnd(wikitext, i) : -1;
      if (end > 0) {
        const params = splitParams(wikitext.slice(i + 2, end - 2)).slice(1);
        const named = params.find((p) => /^\s*name\s*=/.test(p));
        const positional = params.filter((p) => !/^\s*(name|group)\s*=/.test(p));
        const isRef = name!.toLowerCase() === 'namedref';
        out += mark(
          named ? named.replace(/^\s*name\s*=/, '').trim() : isRef ? positional[0]!.trim() : null,
          isRef ? '' : positional.join('|'),
        );
        i = end;
        continue;
      }
    }
    const ref = /^<ref\b([^>]*?)(\/>|>([\s\S]*?)<\/ref>)/.exec(wikitext.slice(i));
    if (ref) {
      const name = /\bname\s*=\s*"?([^"\s/>]+)"?/.exec(ref[1]!)?.[1] ?? null;
      out += mark(name, ref[3] ?? '');
      i += ref[0].length;
      continue;
    }
    out += wikitext[i];
    i++;
  }
  const byName = new Map<string, string>();
  for (const n of raw) if (n.name && n.text && !byName.has(n.name)) byName.set(n.name, n.text);
  return {
    text: out,
    notes: raw.map((n) => ({ name: n.name, text: n.text || (n.name && byName.get(n.name)) || '' })),
  };
}

/** Footnotes whose markers are in `cell`, in order, without repeats. */
export function notesIn(cell: string, notes: Footnotes['notes']): Footnotes['notes'] {
  const out: Footnotes['notes'] = [];
  for (const m of cell.matchAll(MARKER)) {
    const n = notes[Number(m[1])];
    if (n && n.text && !out.some((o) => o.text === n.text)) out.push(n);
  }
  return out;
}
export const unmarked = (cell: string) => cell.replace(MARKER, '');

/* ---------- tables ---------- */

export interface WikiTable {
  /** Header rows, top first. A cell spanning columns is one entry. */
  headers: string[][];
  rows: string[][];
}

/** `colspan="2" |Type` -> `Type`. Links and templates are never mistaken for attributes. */
const stripCellAttributes = (cell: string) => cell.replace(/^[^|[{]*=[^|[{]*\|(?!\|)/, '').trim();

/**
 * The first `{| ... |}` table in the text: header rows (`!`) and data rows (`|`), with cell
 * attributes removed. Footnotes must be lifted first (they can span lines).
 */
export function parseWikiTable(text: string): WikiTable | null {
  const start = text.indexOf('{|');
  const end = start < 0 ? -1 : text.indexOf('\n|}', start);
  if (start < 0 || end < 0) return null;
  const table: WikiTable = { headers: [], rows: [] };
  for (const chunk of text.slice(text.indexOf('\n', start) + 1, end).split(/^\|-.*$/m)) {
    const cells: string[] = [];
    let header = false;
    for (const line of chunk.split('\n')) {
      if (line.startsWith('|+')) continue;
      if (line.startsWith('!') || line.startsWith('|')) {
        if (line.startsWith('!')) header = true;
        const parts = line.slice(1).split(line.startsWith('!') ? /!!|\|\|/ : /\|\|/);
        cells.push(...parts);
      } else if (cells.length && line.trim()) cells[cells.length - 1] += `\n${line}`;
    }
    if (cells.length === 0) continue;
    (header ? table.headers : table.rows).push(cells.map(stripCellAttributes));
  }
  return table;
}

function sectionTable(wikitext: string, heading: string): { table: WikiTable; notes: Footnotes } {
  const section = sectionText(wikitext, heading);
  if (section == null) throw new Error(`No "${heading}" section`);
  const notes = extractFootnotes(section);
  const table = parseWikiTable(notes.text);
  if (!table || table.rows.length === 0) throw new Error(`No table under "${heading}"`);
  return { table, notes };
}

function column(headers: readonly string[], pattern: RegExp, where: string): number {
  const i = headers.findIndex((h) => pattern.test(plain(unmarked(h))));
  if (i < 0) throw new Error(`${where}: no column matching ${pattern}`);
  return i;
}

/** Item named by the cell's `{{plinkt|Air rune|txt=Air}}`, or null. */
function linkedItem(cell: string): string | null {
  const m = /\{\{\s*plink[tp]?\s*\|([^|}]+)/i.exec(cell);
  return m ? pageName(m[1]!) : null;
}

const numbersIn = (cell: string) =>
  [...plain(unmarked(cell)).matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));

/* ---------- runes ---------- */

export interface RuneTableRow {
  name: string;
  variant: string | null;
  level: number;
  xpLow: number;
  xpHigh: number;
  members: boolean;
  essence: string[];
  note: string;
}

/** Rows of the "Crafting runes" table. Throws when the table's columns are not the expected ones. */
export function parseRuneTable(wikitext: string): RuneTableRow[] {
  const { table, notes } = sectionTable(wikitext, RUNE_TABLE_SECTION);
  const [top = [], second = []] = table.headers;
  const where = `"${RUNE_TABLE_SECTION}" table`;
  const levelCol = column(top, /level/i, where);
  const runeCol = column(top, /^rune$/i, where);
  const xpCol = column(top, /^exp/i, where);
  const essenceCol = column(top, /essence/i, where);
  const membersCol = column(top, /members/i, where);
  if (membersCol !== top.length - 1) throw new Error(`${where}: "Members?" is not the last column`);
  const craftCol = membersCol + column(second, /^craft$/i, where);
  const width = top.length - 1 + second.length;

  return table.rows.map((cells, i) => {
    if (cells.length !== width)
      throw new Error(`${where}: row ${i + 1} has ${cells.length} cells, expected ${width}`);
    const name = linkedItem(cells[runeCol]!);
    const level = parseNumber(plain(unmarked(cells[levelCol]!)));
    const xp = numbersIn(cells[xpCol]!);
    const members = /\{\{\s*members\s*\|\s*(yes|no)\s*\}\}/i.exec(cells[craftCol]!)?.[1];
    if (!name || level == null || xp.length === 0 || !members)
      throw new Error(`${where}: row ${i + 1} is missing a rune, level, XP or members flag`);
    const rest = plain(unmarked(cells[runeCol]!).replace(/\{\{[^{}]*\}\}/g, ''));
    return {
      name,
      variant: /^\((.+)\)$/.exec(rest)?.[1] ?? null,
      level,
      xpLow: Math.min(...xp),
      xpHigh: Math.max(...xp),
      members: members.toLowerCase() === 'yes',
      essence: [...cells[essenceCol]!.matchAll(/\[\[([^\]|#]+)/g)].map((m) => pageName(m[1]!)),
      note: notesIn(cells[xpCol]!, notes.notes)
        .map((n) => n.text)
        .join(' '),
    };
  });
}

export interface MultipleRunesRow {
  name: string;
  /** Entry i is the level for i + 1 runes per essence. */
  levels: number[];
  note: string;
}

/** Rows of the "Multiple runes" table. The multiplier of each column is read from its header. */
export function parseMultipleRunes(wikitext: string): MultipleRunesRow[] {
  const { table, notes } = sectionTable(wikitext, MULTIPLE_RUNES_SECTION);
  const headers = table.headers.flat();
  const where = `"${MULTIPLE_RUNES_SECTION}" table`;
  const runeCol = column(headers, /^rune$/i, where);
  const multiples = headers.map((h) => Number(/^lvl for (\d+)x$/i.exec(plain(h))?.[1] ?? NaN));
  return table.rows.map((cells, i) => {
    const name = linkedItem(cells[runeCol]!);
    if (!name || cells.length !== headers.length)
      throw new Error(`${where}: row ${i + 1} does not match the header`);
    const levels: number[] = [];
    const rowNotes: string[] = [];
    cells.forEach((cell, c) => {
      const n = multiples[c]!;
      const level = parseNumber(plain(unmarked(cell)));
      if (Number.isNaN(n) || level == null) return;
      if (n !== levels.length + 1)
        throw new Error(`${where}: ${name} skips from ${levels.length}x to ${n}x`);
      levels.push(level);
      rowNotes.push(...notesIn(cell, notes.notes).map((x) => x.text));
    });
    if (levels.length === 0) throw new Error(`${where}: ${name} has no levels`);
    return { name, levels, note: rowNotes.join(' ') };
  });
}

const isEssence = (item: string) => /\bessence\b/i.test(item);
const facilityVariant = (facility: string) => /\(([^)]+)\)\s*$/.exec(facility)?.[1] ?? null;

/**
 * What actions.json says about crafting one rune per essence: the altars, and the items a
 * craft consumes besides the essence. Bulk recipes (cores, runic extracts) are not counted. A
 * row with a variant ("Kourend") takes the facilities named for it; a row without one leaves
 * out the facilities a sibling row's variant claims.
 */
export function runeActionFacts(
  actions: readonly SkillAction[],
  name: string,
  variant: string | null,
  siblingVariants: readonly string[] = [],
): { altars: string[]; alsoUses: string[] } {
  const altars = new Set<string>();
  const alsoUses = new Set<string>();
  for (const a of actions) {
    if (a.source !== 'recipe' || a.outputs.length !== 1) continue;
    const out = a.outputs[0]!;
    if (out.item !== name || out.quantity !== 1) continue;
    if (!a.inputs.some((i) => isEssence(i.item)) || a.inputs.some((i) => /extract$/i.test(i.item)))
      continue;
    const mine = a.facilities.filter((f) => {
      const v = facilityVariant(f);
      return variant ? v === variant : !(v && siblingVariants.includes(v));
    });
    if (mine.length === 0) continue;
    for (const f of mine) altars.add(f);
    for (const i of a.inputs) if (!isEssence(i.item)) alsoUses.add(i.item);
  }
  return { altars: [...altars].sort(cmpStr), alsoUses: [...alsoUses].sort(cmpStr) };
}

export function buildRunes(
  table: readonly RuneTableRow[],
  multiples: readonly MultipleRunesRow[],
  actions: readonly SkillAction[],
  items: ItemIndex,
): { runes: RuneRow[]; essences: RunecraftRunesSnapshot['essences']; unmatched: string[] } {
  const byName = new Map(multiples.map((m) => [m.name, m]));
  const unmatched = multiples
    .filter((m) => !table.some((r) => r.name === m.name))
    .map((m) => m.name);
  const runes = table.map((r): RuneRow => {
    // The multiple-rune thresholds are for the ordinary altar, not a row's variant.
    const multi = r.variant ? undefined : byName.get(r.name);
    const siblings = table.filter((o) => o.name === r.name && o.variant).map((o) => o.variant!);
    return {
      id: slugify(r.variant ? `${r.name} ${r.variant}` : r.name),
      name: r.name,
      variant: r.variant,
      itemId: items.get(r.name)?.id ?? null,
      level: r.level,
      xpLow: r.xpLow,
      xpHigh: r.xpHigh,
      members: r.members,
      essence: r.essence,
      ...runeActionFacts(actions, r.name, r.variant, siblings),
      multipleLevels: multi?.levels ?? [r.level],
      note: [r.note, multi?.note].filter(Boolean).join(' '),
    };
  });
  const names = [...new Set(runes.flatMap((r) => r.essence))].sort(cmpStr);
  return {
    runes,
    essences: names.map((name) => ({ name, itemId: items.get(name)?.id ?? null })),
    unmatched,
  };
}

export const MARKUP = /[{}[\]\uE000\uE001]|''|<\/?\w/;
const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;

export function validateRunes(snapshot: RunecraftRunesSnapshot): string[] {
  const errors: string[] = [];
  if (snapshot.runes.length < 20)
    errors.push(`only ${snapshot.runes.length} runes; the rune table lists more`);
  if (snapshot.runes.filter((r) => r.multipleLevels.length > 1).length < 10)
    errors.push('fewer than 10 runes have multiple-rune levels');
  const seen = new Set<string>();
  for (const r of snapshot.runes) {
    const where = `rune ${r.id}`;
    if (seen.has(r.id)) errors.push(`${where}: duplicate id`);
    seen.add(r.id);
    if (!validLevel(r.level)) errors.push(`${where}: level ${r.level} is not 1 to 99`);
    if (!(r.xpLow > 0) || r.xpHigh < r.xpLow) errors.push(`${where}: bad XP`);
    if (r.essence.length === 0) errors.push(`${where}: no essence`);
    if (r.altars.length === 0) errors.push(`${where}: no altar in actions.json`);
    if (r.multipleLevels[0] !== r.level)
      errors.push(
        `${where}: 1x level ${r.multipleLevels[0]} differs from the rune table's ${r.level}`,
      );
    if (
      r.multipleLevels.some(
        (l, i) => !Number.isInteger(l) || (i > 0 && l <= r.multipleLevels[i - 1]!),
      )
    )
      errors.push(`${where}: multiple-rune levels are not ascending`);
    if (MARKUP.test(`${r.name}${r.variant ?? ''}${r.note}`))
      errors.push(`${where}: unparsed wiki markup`);
  }
  for (const e of snapshot.essences)
    if (MARKUP.test(e.name)) errors.push(`essence "${e.name}": unparsed wiki markup`);
  return errors;
}

/* ---------- pouches ---------- */

export interface PouchTableRow {
  name: string;
  level: number;
  levelMax: number | null;
  capacity: number;
  cumulativeCapacity: number;
  usesBeforeDecay: string;
  obtainedBy: string;
  note: string;
}

/** Rows of the "Essence pouches" table, in table order. */
export function parsePouchTable(wikitext: string): PouchTableRow[] {
  const { table, notes } = sectionTable(wikitext, POUCH_SECTION);
  const headers = table.headers.flat();
  const where = `"${POUCH_SECTION}" table`;
  const typeCol = column(headers, /^type$/i, where);
  const levelCol = column(headers, /level/i, where);
  const capacityCol = column(headers, /^capacity$/i, where);
  const cumulativeCol = column(headers, /^cumulative capacity$/i, where);
  const usesCol = column(headers, /^uses before decay/i, where);
  const fromCol = column(headers, /obtained/i, where);
  return table.rows.map((cells, i) => {
    const name = linkedItem(cells[typeCol]!);
    const range = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(plain(unmarked(cells[levelCol]!)));
    const capacity = parseNumber(plain(unmarked(cells[capacityCol]!)));
    const cumulative = parseNumber(plain(unmarked(cells[cumulativeCol]!)));
    if (
      !name ||
      cells.length !== headers.length ||
      !range ||
      capacity == null ||
      cumulative == null
    )
      throw new Error(`${where}: row ${i + 1} is missing a pouch, level or capacity`);
    return {
      name,
      level: Number(range[1]),
      levelMax: range[2] ? Number(range[2]) : null,
      capacity,
      cumulativeCapacity: cumulative,
      usesBeforeDecay: plain(unmarked(cells[usesCol]!)),
      obtainedBy: plain(unmarked(cells[fromCol]!)),
      note: cells
        .flatMap((c) => notesIn(c, notes.notes))
        .map((n) => n.text)
        .join(' '),
    };
  });
}

/** The level and capacity columns of the "Capacity" table on a pouch's own page. */
export function parseCapacityTable(wikitext: string): { level: number; capacity: number }[] {
  const { table } = sectionTable(wikitext, POUCH_CAPACITY_SECTION);
  const headers = table.headers.flat();
  const where = `"${POUCH_CAPACITY_SECTION}" table`;
  const levelCol = column(headers, /level/i, where);
  const capacityCol = column(headers, /^capacity$/i, where);
  return table.rows.map((cells, i) => {
    const level = parseNumber(plain(cells[levelCol] ?? ''));
    const capacity = parseNumber(plain(cells[capacityCol] ?? ''));
    if (level == null || capacity == null) throw new Error(`${where}: row ${i + 1} is not numeric`);
    return { level, capacity };
  });
}

/** Tick id for a pouch: "Small pouch" -> "pouch-small". */
export const pouchId = (name: string) => `pouch-${slugify(name.replace(/\s+pouch$/i, ''))}`;

/**
 * `capacitySteps` holds the "Capacity" table of each pouch whose level is a range, by pouch
 * name. A fixed pouch has one step: its level and capacity.
 */
export function buildPouches(
  table: readonly PouchTableRow[],
  capacitySteps: ReadonlyMap<string, readonly { level: number; capacity: number }[]>,
): EssencePouchRow[] {
  return table.map((r, i) => {
    const steps = r.levelMax == null ? undefined : capacitySteps.get(r.name);
    if (r.levelMax != null && !steps)
      throw new Error(`${r.name}: level ${r.level}-${r.levelMax} but no capacity table`);
    return {
      id: pouchId(r.name),
      name: r.name,
      level: r.level,
      levelMax: r.levelMax,
      capacity: r.capacity,
      cumulativeCapacity: r.cumulativeCapacity,
      capacityByLevel: steps
        ? [...steps].sort((a, b) => a.level - b.level)
        : [{ level: r.level, capacity: r.capacity }],
      replacesPrevious: i > 0 && r.cumulativeCapacity === r.capacity,
      usesBeforeDecay: r.usesBeforeDecay,
      obtainedBy: r.obtainedBy,
      note: r.note,
    };
  });
}

export function validatePouches(snapshot: RunecraftPouchesSnapshot): string[] {
  const errors: string[] = [];
  const rows = snapshot.pouches;
  if (rows.length < 4) errors.push(`only ${rows.length} pouches`);
  const seen = new Set<string>();
  let running = 0;
  for (const p of rows) {
    const where = `pouch ${p.id}`;
    if (seen.has(p.id)) errors.push(`${where}: duplicate id`);
    seen.add(p.id);
    if (!validLevel(p.level)) errors.push(`${where}: level ${p.level} is not 1 to 99`);
    if (p.levelMax != null && (!validLevel(p.levelMax) || p.levelMax <= p.level))
      errors.push(`${where}: bad level range`);
    if (!Number.isInteger(p.capacity) || p.capacity < 1) errors.push(`${where}: bad capacity`);
    // The cumulative column must either continue the running sum or restart at the pouch itself.
    running = p.replacesPrevious ? p.capacity : running + p.capacity;
    if (p.cumulativeCapacity !== running)
      errors.push(`${where}: cumulative capacity ${p.cumulativeCapacity}, expected ${running}`);
    const steps = p.capacityByLevel;
    const first = steps[0];
    const last = steps.at(-1);
    if (!first || !last) errors.push(`${where}: no capacity steps`);
    else {
      if (first.level !== p.level)
        errors.push(`${where}: first capacity step is level ${first.level}, table says ${p.level}`);
      if (last.capacity !== p.capacity)
        errors.push(`${where}: last capacity step is ${last.capacity}, table says ${p.capacity}`);
      if (p.levelMax != null && last.level !== p.levelMax)
        errors.push(
          `${where}: last capacity step is level ${last.level}, table says ${p.levelMax}`,
        );
      if (
        steps.some(
          (s, i) =>
            i > 0 && (s.level <= steps[i - 1]!.level || s.capacity <= steps[i - 1]!.capacity),
        )
      )
        errors.push(`${where}: capacity steps are not ascending`);
      // "ranging from 8 at level 25 to 40 at level 85": each pair the note states must be a step.
      for (const m of p.note.matchAll(/(\d+) at level (\d+)/g))
        if (!steps.some((s) => s.capacity === Number(m[1]) && s.level === Number(m[2])))
          errors.push(`${where}: note says ${m[0]}, capacity table disagrees`);
    }
    if (MARKUP.test(`${p.name}${p.usesBeforeDecay}${p.obtainedBy}${p.note}`))
      errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}

/* ---------- Rewards Guardian ---------- */

/** "1/1,200" -> { num: 1, den: 1200 }; null for anything else. */
export function parseRate(text: string): DropRate | null {
  const m = /^(\d[\d,]*)\s*\/\s*(\d[\d,]*)$/.exec(text.trim());
  if (!m) return null;
  const num = Number(m[1]!.replaceAll(',', ''));
  const den = Number(m[2]!.replaceAll(',', ''));
  return num > 0 && den >= num ? { num, den } : null;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const addRates = (a: DropRate, b: DropRate): DropRate => {
  const num = a.num * b.den + b.num * a.den;
  const den = a.den * b.den;
  const g = gcd(num, den);
  return { num: num / g, den: den / g };
};
const sameRate = (a: DropRate, b: DropRate) => a.num * b.den === b.num * a.den;

export interface ParsedRewards {
  sections: RiftSection[];
  rewards: (Omit<RiftRewardRow, 'itemId'> & { bucketName: string })[];
}

/**
 * Every `{{DropsLineReward}}` line under "Rewards", with the `===heading===` it sits under,
 * that heading's italic note, and the line's footnotes. Throws on a line it cannot read.
 */
export function parseRewards(
  wikitext: string,
  uniqueSections: readonly string[] = UNIQUE_SECTIONS,
): ParsedRewards {
  const section = sectionText(wikitext, REWARDS_SECTION);
  if (section == null) throw new Error(`No "${REWARDS_SECTION}" section`);
  const { text, notes } = extractFootnotes(section.replace(/<!--[\s\S]*?-->/g, ''));
  const sections: RiftSection[] = [];
  const rewards: ParsedRewards['rewards'] = [];
  const noteCarriers = new Map<string, number[]>();
  let current: RiftSection | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const heading = /^={3,6}\s*(.*?)\s*={3,6}$/.exec(line);
    if (heading) {
      const name = plain(heading[1]!);
      current = { name, note: '', unique: uniqueSections.includes(name) };
      continue;
    }
    if (!current) continue;
    const italic = /^''(.+)''$/.exec(line);
    if (italic && !sections.includes(current)) {
      current.note = plain(italic[1]!);
      continue;
    }
    if (!/^\{\{\s*DropsLineReward\s*\|/i.test(line)) continue;
    const params = new Map<string, string>();
    for (const p of splitParams(line.slice(2, line.lastIndexOf('}}'))).slice(1)) {
      const eq = p.indexOf('=');
      if (eq > 0) params.set(p.slice(0, eq).trim().toLowerCase(), p.slice(eq + 1).trim());
    }
    const name = params.get('name');
    const rarity = parseRate(params.get('rarity') ?? '');
    const quantity = /^(\d[\d,]*)(?:\s*[-–]\s*(\d[\d,]*))?\s*(\(noted\))?$/i.exec(
      params.get('quantity') ?? '',
    );
    const alt = params.get('altrarity');
    const altRarity = alt ? parseRate(alt) : null;
    if (!name || !rarity || !quantity || (alt && !altRarity))
      throw new Error(`Rewards: cannot read "${raw.replace(MARKER, '').slice(0, 80)}"`);
    if (!sections.includes(current)) sections.push(current);
    const min = Number(quantity[1]!.replaceAll(',', ''));
    const lineNotes = notesIn(params.get('raritynotes') ?? '', notes);
    rewards.push({
      id: `rift-${slugify(name)}`,
      name,
      bucketName: params.get('bucketname') ?? name,
      section: current.name,
      unique: current.unique,
      quantityMin: min,
      quantityMax: quantity[2] ? Number(quantity[2].replaceAll(',', '')) : min,
      noted: !!quantity[3],
      rarity,
      altRarity,
      notes: lineNotes.map((n) => n.text),
      exclusiveGroup: null,
    });
    // Remember which named footnotes the line carries, for the shared-roll check below.
    for (const n of lineNotes)
      if (n.name)
        noteCarriers.set(n.name, [...(noteCarriers.get(n.name) ?? []), rewards.length - 1]);
  }
  // A footnote that states one combined rate ("1/400 chance of receiving a dye") for lines
  // whose own rates add up to it: those lines share one roll.
  for (const [name, indexes] of noteCarriers) {
    const stated = /(\d[\d,]*\/\d[\d,]*) chance of receiving/.exec(
      notes.find((n) => n.name === name && n.text)?.text ?? '',
    );
    const rate = stated ? parseRate(stated[1]!) : null;
    if (!rate || indexes.length < 2) continue;
    const sum = indexes.map((i) => rewards[i]!.rarity).reduce(addRates);
    if (sameRate(sum, rate)) for (const i of indexes) rewards[i]!.exclusiveGroup = name;
  }
  return { sections, rewards };
}

export function buildRewards(parsed: ParsedRewards, items: ItemIndex): RiftRewardRow[] {
  return parsed.rewards.map(({ bucketName: _bucketName, ...r }) => ({
    ...r,
    itemId: items.get(r.name)?.id ?? null,
  }));
}

/**
 * Differences between the page's lines and the `dropsline` bucket rows for the same page. The
 * bucket is generated from the same templates, so any difference means a line was misread.
 */
export function crossCheckDrops(
  rewards: ParsedRewards['rewards'],
  bucket: readonly BucketRow[],
): string[] {
  const errors: string[] = [];
  const rates = new Map<string, string>();
  for (const row of bucket) {
    if (typeof row.item_name !== 'string' || typeof row.drop_json !== 'string') continue;
    try {
      const json = JSON.parse(row.drop_json) as { Rarity?: unknown };
      if (typeof json.Rarity === 'string') rates.set(row.item_name, json.Rarity);
    } catch {
      errors.push(`dropsline row for ${row.item_name} is not JSON`);
    }
  }
  if (rates.size !== rewards.length)
    errors.push(`page has ${rewards.length} reward lines, the dropsline bucket ${rates.size}`);
  for (const r of rewards) {
    const rate = parseRate(rates.get(r.bucketName) ?? '');
    if (!rate) errors.push(`${r.name}: not in the dropsline bucket`);
    else if (rate.num !== r.rarity.num || rate.den !== r.rarity.den)
      errors.push(
        `${r.name}: page says ${r.rarity.num}/${r.rarity.den}, bucket ${rate.num}/${rate.den}`,
      );
  }
  return errors;
}

export function validateRift(
  snapshot: RunecraftRiftSnapshot,
  uniqueSections: readonly string[] = UNIQUE_SECTIONS,
): string[] {
  const errors: string[] = [];
  if (snapshot.rewards.length < 30)
    errors.push(`only ${snapshot.rewards.length} rewards; the page lists more`);
  for (const name of uniqueSections)
    if (!snapshot.rewards.some((r) => r.section === name && r.unique))
      errors.push(`no rewards under the "${name}" heading; the page's sections have changed`);
  const seen = new Set<string>();
  for (const r of snapshot.rewards) {
    const where = `reward ${r.id}`;
    if (seen.has(r.id)) errors.push(`${where}: duplicate id`);
    seen.add(r.id);
    if (!snapshot.sections.some((s) => s.name === r.section && s.unique === r.unique))
      errors.push(`${where}: section "${r.section}" is not listed`);
    for (const rate of [r.rarity, r.altRarity])
      if (
        rate &&
        !(
          Number.isInteger(rate.num) &&
          Number.isInteger(rate.den) &&
          rate.num >= 1 &&
          rate.den >= rate.num
        )
      )
        errors.push(`${where}: bad rate`);
    if (!(r.quantityMin >= 1) || r.quantityMax < r.quantityMin)
      errors.push(`${where}: bad quantity`);
    if (MARKUP.test(`${r.name}${r.section}${r.notes.join('')}`))
      errors.push(`${where}: unparsed wiki markup`);
  }
  for (const s of snapshot.sections)
    if (MARKUP.test(`${s.name}${s.note}`)) errors.push(`section "${s.name}": unparsed wiki markup`);
  return errors;
}
