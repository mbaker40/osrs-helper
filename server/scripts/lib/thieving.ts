/**
 * Parsers for Thieving's unique tabs: the target, stall, chest and door tables of the Wiki's
 * Thieving page, the pages they link to, and Pyramid Plunder. A changed table or a required cell
 * that cannot be read throws, so a sync never writes a guess.
 */
import type {
  ThievingArtefactRow,
  ThievingBonus,
  ThievingHelpRow,
  ThievingLootRow,
  ThievingPickpocketingSnapshot,
  ThievingPlunderRoom,
  ThievingPlunderSnapshot,
  ThievingSceptreRun,
  ThievingStallsSnapshot,
  ThievingStealKind,
  ThievingStealRow,
  ThievingSuccessCurve,
  ThievingTargetRow,
} from '../../src/snapshots/types.js';
import { parseRange } from './agility.js';
import { duplicates } from './hunter.js';
import { parseNumber, slugify, type ItemIndex } from './normalize.js';
import {
  MARKUP,
  extractFootnotes,
  notesIn,
  pageName,
  parseWikiTable,
  plain,
  sectionText,
  splitParams,
  unmarked,
  type Footnotes,
} from './runecraft.js';
import type { BucketRow } from './wiki.js';
import { namedParams, templateBodies } from './woodcutting.js';

export const THIEVING_PAGE = 'Thieving';
export const STALL_PAGE = 'Stall/Thievable';
export const PORT_ROBERTS_PAGE = 'Port Roberts';
export const PLUNDER_PAGE = 'Pyramid Plunder';

export type WikiPages = ReadonlyMap<string, { title: string; text: string }>;
const withoutComments = (text: string) => text.replace(/<!--[\s\S]*?-->/g, '');
const validLevel = (n: number | null): n is number =>
  n != null && Number.isInteger(n) && n >= 1 && n <= 99;

/* ---------- tables ---------- */

interface Table {
  rows: string[][];
  notes: Footnotes['notes'];
}

/** The first table in the text. Throws unless its header cells match `columns` exactly. */
function readTable(wikitext: string, where: string, columns: readonly RegExp[]): Table {
  const footnotes = extractFootnotes(withoutComments(wikitext));
  const table = parseWikiTable(footnotes.text);
  if (!table || table.rows.length === 0) throw new Error(`${where}: no table`);
  const headers = table.headers.length === 1 ? table.headers[0]!.map((h) => cellText(h)) : [];
  if (headers.length !== columns.length || !columns.every((c, i) => c.test(headers[i]!)))
    throw new Error(`${where}: the columns have changed (${headers.join(' | ')})`);
  return { rows: table.rows, notes: footnotes.notes };
}

function sectionTable(wikitext: string, heading: string, columns: readonly RegExp[]): Table {
  const section = sectionText(wikitext, heading);
  if (section == null) throw new Error(`No "${heading}" section`);
  return readTable(section, `"${heading}" table`, columns);
}

const cellText = (cell: string) => plain(unmarked(cell));

function needNumber(cell: string | undefined, where: string): number {
  const n = parseNumber(cellText(cell ?? ''));
  if (n == null || n < 0) throw new Error(`${where}: no number in "${(cell ?? '').slice(0, 60)}"`);
  return n;
}
function needLevel(cell: string | undefined, where: string): number {
  const n = needNumber(cell, where);
  if (!validLevel(n)) throw new Error(`${where}: ${n} is not a level`);
  return n;
}

interface Named {
  page: string;
  name: string;
}
const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Every thing a name cell names: its `{{plinkt}}` picture link and its plain links, in order. */
export function namesIn(cell: string, where: string): Named[] {
  const out = [
    ...unmarked(cell).matchAll(
      /\{\{\s*plinkt\s*\|([^{}]+)\}\}|\[\[([^[\]|]+)(?:\|([^[\]]*))?\]\]/gi,
    ),
  ].map((m): Named => {
    if (m[1] == null) {
      const page = pageName(m[2]!.split('#')[0]!);
      return { page, name: capitalised((m[3] ?? m[2]!.split('#')[0]!).trim()) };
    }
    const parts = splitParams(m[1]).map((p) => p.trim());
    const txt = parts.find((p) => p.startsWith('txt='))?.slice(4);
    const page = pageName(parts[0]!);
    return { page, name: capitalised(txt ?? page) };
  });
  if (out.length === 0) throw new Error(`${where}: no name in "${cell.slice(0, 60)}"`);
  return out;
}

/* ---------- pages ---------- */

/** The `{{Thieving info}}` box for `level`: multi-version pages have one box per version. */
function thievingInfo(text: string, level: number): Map<string, string> | null {
  const boxes = templateBodies(withoutComments(text), 'Thieving info').map((b) =>
    namedParams(b, 'Thieving info'),
  );
  return boxes.find((b) => parseNumber(b.get('level')) === level) ?? null;
}

const BONUS_LABELS: [RegExp, ThievingBonus][] = [
  [/^normal$/i, 'none'],
  [/^gloves of silence$/i, 'gloves'],
  [/^(hard )?ardougne diary$/i, 'diary'],
  [/^thieving cape \+ ardougne diary$/i, 'cape-diary'],
];

/** The lines of the page's pickpocket success chart. Other charts (knock-outs) are left out. */
export function parseCurves(text: string, where: string): ThievingSuccessCurve[] {
  const chart = templateBodies(withoutComments(text), 'Skilling success chart')
    .map((b) => namedParams(b, where))
    .find((p) => /pickpocket chance/i.test(p.get('label') ?? ''));
  if (!chart) return [];
  const out: ThievingSuccessCurve[] = [];
  for (let i = 1; chart.has(`label${i}`); i++) {
    const label = plain(chart.get(`label${i}`)!);
    const bonus = BONUS_LABELS.find(([re]) => re.test(label))?.[1];
    const low = parseNumber(chart.get(`low${i}`));
    const high = parseNumber(chart.get(`high${i}`));
    if (!bonus || low == null || high == null)
      throw new Error(`${where}: cannot read chart line "${label}"`);
    out.push({ bonus, low, high });
  }
  return out;
}

/** The Wiki's own chart formula (Module:Skilling success chart): the chance from 0 to 1. */
export function chanceAt(curve: { low: number; high: number }, level: number): number {
  const of256 =
    Math.floor((curve.low * (99 - level)) / 98 + (curve.high * (level - 1)) / 98 + 0.5) + 1;
  return Math.min(Math.max(of256 / 256, 0), 1);
}

/** Places in the page's `{{LocLine}}` rows, without repeats. */
export function parseLocations(text: string): string[] {
  const places = templateBodies(withoutComments(text), 'LocLine').map((body) => {
    const raw = splitParams(body).find((p) => /^\s*location\s*=/.test(p));
    return plain((raw ?? '').replace(/^\s*location\s*=/, '')).replace(/(\(\)|[\s,–-])+$/, '');
  });
  return [...new Set(places.filter(Boolean))];
}

/** Whether the infobox puts it in the Wilderness: everywhere it is found, in places, or not. */
export function wildernessOf(text: string): 'all' | 'some' | 'none' {
  const regions = (/^\|\s*leagueRegion\s*=(.*)$/im.exec(withoutComments(text))?.[1] ?? '')
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);
  if (!regions.includes('wilderness')) return 'none';
  return regions.length === 1 ? 'all' : 'some';
}

/** Quests in an infobox: one for the whole page, or one per version with that version's place. */
export function infoboxQuests(text: string): string[] {
  const param = (key: string) =>
    new RegExp(`^\\|\\s*${key}\\s*=[ \\t]*(.*)$`, 'm').exec(withoutComments(text))?.[1]?.trim();
  const quest = (value: string | undefined) => {
    const name = plain(value ?? '');
    return name && !/^no$/i.test(name) ? name : null;
  };
  const whole = quest(param('quest'));
  if (whole) return [whole];
  const out: string[] = [];
  for (let i = 1; param(`quest${i}`) != null; i++) {
    const name = quest(param(`quest${i}`));
    if (name) out.push(`${name} (${plain(param(`location${i}`) ?? '')})`.replace(' ()', ''));
  }
  return out;
}

/* ---------- loot ---------- */

/** The pet: its rate falls with level, so it is not loot a table can state. */
const NOT_LOOT = /^(rocky|coin pouch)$/i;

const oneInOf = (rarity: string): number | null => {
  if (/^always$/i.test(rarity)) return 1;
  const m = /^([\d,.]+)\s*\/\s*([\d,.]+)$/.exec(rarity);
  const num = m ? parseNumber(m[1]) : null;
  const den = m ? parseNumber(m[2]) : null;
  return num && den ? den / num : null;
};

function lootRow(name: string, quantity: string, rarity: string, alt: string, where: string) {
  const q = /^([\d,]+)(?:\s*[-–]\s*([\d,]+))?\s*(\(noted\))?$/i.exec(quantity.trim());
  const min = q ? parseNumber(q[1]) : null;
  if (!q || min == null || !rarity)
    throw new Error(`${where}: cannot read the loot line for ${name} ("${quantity}", "${rarity}")`);
  return {
    name: name.split('#')[0]!,
    quantityMin: min,
    quantityMax: q[2] ? parseNumber(q[2])! : min,
    noted: !!q[3],
    rarity,
    altRarity: alt || null,
    oneIn: oneInOf(rarity),
  };
}

/**
 * A page's thieving loot: its `dropsline` bucket rows, plus the lines the page keeps out of the
 * bucket (`bucket=No`). `variant` picks one version of a page that covers several NPCs.
 */
export function buildLoot(
  page: { title: string; text: string },
  bucket: readonly BucketRow[],
  items: ItemIndex,
  variant: RegExp | null = null,
): ThievingLootRow[] {
  const rows: Omit<ThievingLootRow, 'itemId'>[] = [];
  for (const r of bucket) {
    if (r.page_name !== page.title || typeof r.drop_json !== 'string') continue;
    const d = JSON.parse(r.drop_json) as Record<string, unknown>;
    const name = String(r.item_name);
    if (d['Drop type'] !== 'thieving' || NOT_LOOT.test(name.split('#')[0]!)) continue;
    const version = String(d['Dropped from'] ?? '').split('#')[1] ?? '';
    if (variant && version && !variant.test(version)) continue;
    const s = (key: string) => plain(String(d[key] ?? ''));
    rows.push({
      ...lootRow(name, s('Drop Quantity'), s('Rarity'), s('Alt Rarity'), page.title),
      version: variant ? '' : version,
    });
  }
  for (const body of templateBodies(withoutComments(page.text), 'DropsLineSkill')) {
    const p = namedParams(body, page.title);
    const name = p.get('name') ?? '';
    if (!/^no$/i.test(p.get('bucket') ?? '') || NOT_LOOT.test(name)) continue;
    rows.push({
      ...lootRow(
        name,
        p.get('quantity') ?? '',
        p.get('rarity') ?? '',
        p.get('altrarity') ?? '',
        page.title,
      ),
      version: '',
    });
  }
  // A line that several versions of the page share is listed once, for all of them.
  const merged = new Map<string, Omit<ThievingLootRow, 'itemId'>>();
  for (const { version, ...row } of rows) {
    const key = JSON.stringify(row);
    const same = merged.get(key);
    merged.set(key, { ...row, version: same && same.version !== version ? '' : version });
  }
  return [...merged.values()]
    .sort((a, b) => (a.oneIn ?? Infinity) - (b.oneIn ?? Infinity) || (a.name < b.name ? -1 : 1))
    .map(({ name, ...r }) => ({ name, itemId: items.get(name)?.id ?? null, ...r }));
}

/** Coins per pickpocket, only when one fixed, guaranteed amount of coins is all the loot. */
export function plainCoins(loot: readonly ThievingLootRow[]): number | null {
  const [only] = loot;
  return loot.length === 1 &&
    only!.name === 'Coins' &&
    only!.oneIn === 1 &&
    only!.quantityMin === only!.quantityMax
    ? only!.quantityMin
    : null;
}

/* ---------- pickpocketing ---------- */

const NPC_COLUMNS = [
  /^Name$/,
  /^Level$/,
  /^XP$/,
  /100% success lvl$/,
  /^Stun damage$/,
  /^Notes$/,
] as const;

/**
 * Quests and items a note calls for. A quest that only unlocks blackjacks is not needed to
 * pickpocket, and "Knights of Varlamore require ..." is about that NPC alone.
 */
export function noteRequirements(note: string, name: string): string[] {
  const quests: { quest: string; partial: boolean; place: string | null }[] = [];
  const re = /\{\{\s*SCP\s*\|\s*Quest\s*\}\}\s*\[\[([^[\]|]+)(?:\|[^[\]]*)?\]\]/gi;
  for (const m of note.matchAll(re)) {
    const before = note.slice(0, m.index);
    const after = note.slice(m.index + m[0].length);
    if (/^\s*to use \[\[blackjack/i.test(after)) continue;
    if (/^Knights of Varlamore require/.test(note) && name !== 'Knight of Varlamore') continue;
    quests.push({
      quest: m[1]!.trim(),
      partial: /partial completion of\s*$/i.test(before),
      place:
        /^\s*to access \[\[([^[\]|]+)/i.exec(after)?.[1] ??
        /\[\[([^[\]|]+)\]\],? which requires\s*$/i.exec(before)?.[1] ??
        null,
    });
  }
  const item = /Requires an? \{\{\s*plink\s*\|([^{}|]+)/i.exec(note)?.[1];
  return [
    ...quests.map(
      (q) =>
        q.quest +
        (q.partial ? ' (partial)' : '') +
        // Two quests for two places: say which is for which.
        (quests.length > 1 && q.place ? ` for ${q.place}` : ''),
    ),
    ...(item ? [item.trim()] : []),
  ];
}

export type ParsedTarget = Pick<
  ThievingTargetRow,
  | 'name'
  | 'level'
  | 'xp'
  | 'damageMin'
  | 'damageMax'
  | 'neverFails'
  | 'neverFailsLevel'
  | 'requirements'
  | 'note'
> & { page: string };

export function parseTargets(wikitext: string): ParsedTarget[] {
  return sectionTable(wikitext, 'Thievable NPCs', NPC_COLUMNS).rows.flatMap((raw, i) => {
    // {{chatlp}} is only the picture, in a cell of its own.
    const cells = /^\{\{\s*chatlp\b/i.test(raw[0]!) ? raw.slice(1) : raw;
    const names = namesIn(cells[0]!, `Thievable NPCs row ${i + 1}`);
    const where = `Thievable NPCs: ${names[0]!.name}`;
    const damage = parseRange(cellText(cells[4] ?? ''));
    if (cells.length > NPC_COLUMNS.length || !damage)
      throw new Error(`${where}: cannot read the row`);
    const safe = cellText(cells[3]!);
    const na = /^\{\{\s*NA\s*\}\}$/i.test(cells[3]!.trim());
    const neverFailsLevel = na || /^unknown$/i.test(safe) ? null : needLevel(cells[3], where);
    const note = cells[5] ?? '';
    return names.map(({ page, name }) => ({
      page,
      name,
      level: needLevel(cells[1], where),
      xp: needNumber(cells[2], where),
      damageMin: damage.low,
      damageMax: damage.high,
      neverFails: na
        ? ('always-can-fail' as const)
        : neverFailsLevel == null
          ? ('unknown' as const)
          : ('level' as const),
      neverFailsLevel,
      requirements: noteRequirements(note, name),
      note: cellText(note),
    }));
  });
}

const needPage = (pages: WikiPages, title: string) => {
  const page = pages.get(title);
  if (!page) throw new Error(`"${title}" not found`);
  return page;
};

/** Where a page's Thieving box disagrees with the table. Reported, not fatal: the table is shown. */
function disagreement(
  row: { name: string; level: number; xp: number },
  text: string,
): string | null {
  const boxes = templateBodies(withoutComments(text), 'Thieving info').flatMap((b) => {
    const p = namedParams(b, row.name);
    return ['', '1', '2', '3', '4']
      .filter((n) => p.has(`level${n}`) && (p.has(`xp${n}`) || p.has('xp')))
      .map((n) => [parseNumber(p.get(`level${n}`)), parseNumber(p.get(`xp${n}`) ?? p.get('xp'))]);
  });
  if (boxes.length === 0 || boxes.some(([l, xp]) => l === row.level && xp === row.xp)) return null;
  return `${row.name}: table says level ${row.level}, ${row.xp} XP; its page ${boxes
    .map(([l, xp]) => `level ${l}, ${xp} XP`)
    .join(' or ')}`;
}

export function buildTargets(
  parsed: readonly ParsedTarget[],
  pages: WikiPages,
  bucket: readonly BucketRow[],
  items: ItemIndex,
): { targets: ThievingTargetRow[]; warnings: string[] } {
  const warnings: string[] = [];
  const targets = parsed.map(({ page: requested, ...t }): ThievingTargetRow => {
    const page = needPage(pages, requested);
    const curves = parseCurves(page.text, t.name);
    const diary = curves.find((c) => c.bonus === 'diary');
    if (diary && t.neverFails !== 'unknown') {
      const from = Array.from({ length: 99 }, (_, i) => i + 1).find((l) => chanceAt(diary, l) >= 1);
      if ((from ?? null) !== t.neverFailsLevel)
        warnings.push(
          `${t.name}: table says it never fails from ${t.neverFailsLevel ?? 'no level'}, its chart ${from ?? 'no level'}`,
        );
    }
    const differs = disagreement(t, page.text);
    if (differs) warnings.push(differs);
    const info = thievingInfo(page.text, t.level);
    const stun = info && /stun/i.test(info.get('timename') ?? '') ? info.get('time') : undefined;
    // "Bandit (Pollnivneach)" covers the bearded bandits and the others.
    const others = t.note.startsWith('Knights of Varlamore') && t.name !== 'Knight of Varlamore';
    const loot = buildLoot(
      page,
      bucket,
      items,
      /^Bearded/.test(t.name) ? /^Bearded$/ : /^(?!Bearded$)/,
    );
    return {
      id: slugify(t.name),
      name: t.name,
      wikiPage: page.title,
      level: t.level,
      xp: t.xp,
      damageMin: t.damageMin,
      damageMax: t.damageMax,
      stunSeconds: stun ? parseNumber(/^[\d.]+/.exec(stun)?.[0]) : null,
      neverFails: t.neverFails,
      neverFailsLevel: t.neverFailsLevel,
      curves,
      coins: plainCoins(loot),
      loot,
      locations: parseLocations(page.text),
      requirements: t.requirements,
      wilderness: wildernessOf(page.text) === 'all',
      // The two kinds of knight share a row, and its note is about one of them.
      note: others ? '' : t.note,
    };
  });
  return { targets, warnings };
}

/** The bonuses listed under "Equipment" and "Other effects". Throws when a figure has moved. */
export function parseHelp(wikitext: string): ThievingHelpRow[] {
  const text = ['Equipment', 'Other effects']
    .map((h) => plain(sectionText(wikitext, h) ?? ''))
    .join(' ');
  const figure = (re: RegExp, what: string): number => {
    const n = Number(re.exec(text)?.[1]);
    if (!Number.isFinite(n)) throw new Error(`Pickpocketing bonuses: no figure for ${what}`);
    return n;
  };
  if (!/rogue outfit .*?Wearing the full set guarantees getting double loot/i.test(text))
    throw new Error('Pickpocketing bonuses: the rogue outfit line has changed');
  const row = (
    name: string,
    wikiPage: string,
    needs: string,
    effect: Partial<ThievingHelpRow>,
  ): ThievingHelpRow => ({
    id: slugify(name),
    name,
    wikiPage,
    successPercent: null,
    avoidStunPercent: null,
    doubleLoot: false,
    needs,
    ...effect,
  });
  const diary = figure(
    /medium Ardougne Diary grants a (\d+)% increased success rate/i,
    'the Ardougne Diary',
  );
  return [
    row('Ardougne Diary (medium)', 'Ardougne Diary', 'In Ardougne only', { successPercent: diary }),
    row('Ardougne Diary (hard)', 'Ardougne Diary', 'Works everywhere', { successPercent: diary }),
    row('Thieving cape', 'Thieving cape', 'Thieving 99', {
      successPercent: figure(/Thieving cape .*? additional (\d+)% chance/i, 'the Thieving cape'),
    }),
    row(
      'Gloves of silence',
      'Gloves of silence',
      `Hunter ${figure(/Requires Hunter level (\d+)/i, 'the gloves level')}`,
      { successPercent: figure(/success rate of pickpocketing by (\d+)%/i, 'gloves of silence') },
    ),
    row(
      'Dodgy necklace',
      'Dodgy necklace',
      `${figure(/necklace has (\d+) charges/i, 'necklace charges')} charges each`,
      {
        avoidStunPercent: figure(/necklace provides a (\d+)% chance to avoid/i, 'dodgy necklaces'),
      },
    ),
    row(
      'Shadow Veil',
      'Shadow Veil',
      `Magic ${figure(/Requires Magic level (\d+)/i, 'the Shadow Veil level')}, Arceuus spellbook`,
      { avoidStunPercent: figure(/spellbook provides a (\d+)% chance to avoid/i, 'Shadow Veil') },
    ),
    row('Rogue equipment', 'Rogue equipment', 'All five pieces', { doubleLoot: true }),
  ];
}

/* ---------- stalls, chests and doors ---------- */

const STALL_COLUMNS = [
  /^Stall$/,
  /^Level$/,
  /^Exp\.$/,
  /^Items$/,
  /^Location$/,
  /^Respawn Time$/,
  /^XP\/Hr$/,
  /^Leagues Region$/,
] as const;
const CHEST_COLUMNS = [
  /^Chest$/,
  /^Level$/,
  /^Experience$/,
  /^Location\(s\)$/,
  /^Respawn Time$/,
] as const;
const DOOR_COLUMNS = [/^Door$/, /^Level$/, /^Exp\.$/, /^Lockpick$/, /^Location$/] as const;

export type ParsedSteal = Omit<ThievingStealRow, 'id' | 'wikiPage' | 'wilderness' | 'loot'> & {
  page: string;
};

/** "2.4 seconds (9.6 seconds in Keldagrim)" -> 2.4 and "9.6 seconds in Keldagrim". */
export function splitAside(text: string): { main: string; aside: string } {
  const m = /^(.*?)\s*\((.+)\)$/.exec(text);
  return m ? { main: m[1]!, aside: m[2]! } : { main: text, aside: '' };
}

function respawn(cell: string, where: string) {
  const { main, aside } = splitAside(cellText(cell));
  if (main === '?') return { respawnSeconds: null, respawnNote: aside };
  const seconds = parseNumber(/^([\d.,]+) seconds?$/.exec(main)?.[1]);
  if (seconds == null) throw new Error(`${where}: no respawn time in "${main}"`);
  return { respawnSeconds: seconds, respawnNote: aside };
}
const placeList = (cell: string) =>
  cellText(cell)
    .split(/\s*,\s*/)
    .filter(Boolean);

function stealRow(
  kind: ThievingStealKind,
  cells: readonly string[],
  columns: number,
  index: number,
): { row: ParsedSteal; where: string } {
  const { page, name } = namesIn(cells[0] ?? '', `${kind} row ${index + 1}`)[0]!;
  const where = `${kind}: ${name}`;
  if (cells.length !== columns) throw new Error(`${where}: ${cells.length} cells, not ${columns}`);
  return {
    where,
    row: {
      kind,
      page,
      name,
      level: needLevel(cells[1], where),
      xp: needNumber(cells[2], where),
      respawnSeconds: null,
      respawnNote: '',
      xpPerHour: null,
      xpPerHourNote: '',
      locations: [],
      requirements: [],
    },
  };
}

export function parseStalls(wikitext: string): ParsedSteal[] {
  const { rows, notes } = readTable(wikitext, 'Thievable stalls', STALL_COLUMNS);
  return rows.map((cells, i) => {
    const { row, where } = stealRow('stall', cells, STALL_COLUMNS.length, i);
    const rate = splitAside(cellText(cells[6]!));
    const footnote = notesIn(cells[6]!, notes).map((n) => n.text);
    return {
      ...row,
      ...respawn(cells[5]!, where),
      xpPerHour: needNumber(rate.main, where),
      xpPerHourNote: [rate.aside, ...footnote].filter(Boolean).join(' '),
      locations: placeList(cells[4]!),
    };
  });
}

export function parseChests(wikitext: string): ParsedSteal[] {
  return sectionTable(wikitext, 'Thievable chests', CHEST_COLUMNS).rows.map((cells, i) => {
    const { row, where } = stealRow('chest', cells, CHEST_COLUMNS.length, i);
    return { ...row, ...respawn(cells[4]!, where), locations: placeList(cells[3]!) };
  });
}

export function parseDoors(wikitext: string): ParsedSteal[] {
  return sectionTable(wikitext, 'Pickable doors', DOOR_COLUMNS).rows.map((cells, i) => {
    const { row, where } = stealRow('door', cells, DOOR_COLUMNS.length, i);
    const lockpick = cellText(cells[3]!);
    if (!/^(yes|no)$/i.test(lockpick)) throw new Error(`${where}: lockpick is "${lockpick}"`);
    // The range's map icon stands for the word.
    const place = cellText(
      cells[4]!.replace(/\[\[File:Cooking range icon\.png[^[\]]*\]\]/i, 'cooking range'),
    );
    return {
      ...row,
      locations: [capitalised(place)],
      requirements: /^yes$/i.test(lockpick) ? ['Lockpick'] : [],
    };
  });
}

/** Sailing level needed to dock at Port Roberts, where the market's stalls are. */
export function parsePortRobertsSailing(wikitext: string): number {
  const level = parseNumber(
    /^\|\s*requirement\s*=\s*\{\{\s*SCP\s*\|\s*Sailing\s*\|\s*(\d+)/im.exec(wikitext)?.[1],
  );
  if (!validLevel(level)) throw new Error('Port Roberts: no Sailing level');
  return level;
}

/** Places the NPC table says a quest opens: "Found in [[Dorgesh-Kaan]] after completion of ...". */
export function parsePlaceQuests(wikitext: string): Map<string, string> {
  const re =
    /Found in \[\[([^[\]|]+)\]\] after completion of \{\{SCP\|Quest\}\}\s*\[\[([^[\]|]+)\]\]/g;
  return new Map([...wikitext.matchAll(re)].map((m) => [m[1]!, m[2]!]));
}

/** What a stall's or chest's own page asks for, beyond the Thieving level. */
export function pageRequirements(
  row: Pick<ParsedSteal, 'kind' | 'name' | 'level' | 'locations'>,
  text: string,
): string[] {
  const out = infoboxQuests(text);
  if (row.kind !== 'chest') return out;
  const tool = plain(thievingInfo(text, row.level)?.get('tool') ?? '');
  if (tool) out.push(tool);
  const quest = /before completing \[\[([^[\]|]+)\]\] quest/.exec(text)?.[1];
  if (quest) out.push(quest);
  // From the sentence that places it: the infobox lists the islands in another order.
  const lead = /located on[\s\S]*/.exec(withoutComments(text).split(/^==/m)[0]!)?.[0] ?? '';
  if (/requir[^.]*\[\[Sailing\]\]/.test(lead)) {
    // "requiring level 40 and 46 [[Sailing]] respectively", islands in the table's order.
    const m = /requir\w+ (?:level )?(\d+) and (\d+) \[\[Sailing\]\]/.exec(lead);
    const named = row.locations.map((l) => lead.indexOf(`[[${l.split(' ')[0]}`));
    if (!m || named.length !== 2 || named.some((n) => n < 0) || named[0]! > named[1]!)
      throw new Error(`${row.name}: cannot read its Sailing levels`);
    out.push(...row.locations.map((l, i) => `Sailing ${m[i + 1]} for ${l}`));
  }
  return out;
}

export function buildSteals(
  parsed: readonly ParsedSteal[],
  pages: WikiPages,
  bucket: readonly BucketRow[],
  items: ItemIndex,
  portRobertsSailing: number,
  placeQuests: ReadonlyMap<string, string>,
): { rows: ThievingStealRow[]; warnings: string[] } {
  const warnings: string[] = [];
  const rows = parsed.map(({ page: requested, ...p }): ThievingStealRow => {
    const page = needPage(pages, requested);
    const differs = disagreement(p, page.text);
    if (differs) warnings.push(differs);
    return {
      id: `${p.kind}-${slugify(p.name)}`,
      ...p,
      wikiPage: page.title,
      requirements: [
        ...new Set([
          ...p.requirements,
          ...pageRequirements(p, page.text),
          ...(p.locations.length === 1 && placeQuests.has(p.locations[0]!)
            ? [placeQuests.get(p.locations[0]!)!]
            : []),
          ...(p.locations.includes(PORT_ROBERTS_PAGE) ? [`Sailing ${portRobertsSailing}`] : []),
        ]),
      ],
      wilderness:
        p.kind === 'door'
          ? /\bWilderness\b/.test(p.locations.join())
            ? 'all'
            : 'none'
          : wildernessOf(page.text),
      loot: p.kind === 'door' ? [] : buildLoot(page, bucket, items),
    };
  });
  return { rows, warnings };
}

/* ---------- Pyramid Plunder ---------- */

const skillFigure = (cell: string, skill: string, where: string): number => {
  const n = new RegExp(
    `^\\{\\{\\s*SCP\\s*\\|\\s*${skill}\\s*\\|\\s*(\\d+)\\+?\\s*\\}\\}$`,
    'i',
  ).exec(unmarked(cell).trim())?.[1];
  if (!n) throw new Error(`${where}: no ${skill} figure in "${cell.slice(0, 60)}"`);
  return Number(n);
};
/** "~1/78.5" and "1/4,200" -> 78.5 and 4200. */
function oneInCell(cell: string | undefined, where: string): number {
  const n = parseNumber(/^~?1\/([\d.,]+)$/.exec(cellText(cell ?? ''))?.[1]);
  if (!n) throw new Error(`${where}: no odds in "${cell ?? ''}"`);
  return n;
}

export type ParsedPlunder = Omit<
  ThievingPlunderSnapshot,
  'skill' | 'syncedAt' | 'sources' | 'artefacts' | 'unique'
> & {
  artefacts: Omit<ThievingArtefactRow, 'itemId'>[];
  unique: Omit<ThievingPlunderSnapshot['unique'], 'itemId'>;
};

export function parsePlunder(wikitext: string): ParsedPlunder {
  const text = plain(wikitext.replace(/\{\{\s*Cite\w*[\s\S]*?\}\}/g, ''));
  const stated = (re: RegExp, what: string): number[] => {
    const m = re.exec(text);
    const out = m?.slice(1).map((g) => parseNumber(g)) ?? [];
    if (!m || out.some((n) => n == null)) throw new Error(`Pyramid Plunder: cannot find ${what}`);
    return out as number[];
  };
  const [urns] = stated(/Every room contains exactly (\d+) lootable urns/, 'the urn count');
  if (!/\(bar the third room, which contains one fewer\)/.test(text))
    throw new Error('Pyramid Plunder: the urn count exception has changed');
  const [spearTrapXp] = stated(
    /It grants (\d+) Thieving experience when disarmed/,
    'spear trap XP',
  );
  if (!/a timer of five minutes will commence/.test(text))
    throw new Error('Pyramid Plunder: the timer has changed');
  const [chestsFromRoom] = stated(/golden chests in room (\d+) and beyond/, 'which chests to loot');
  const [lastRoomSeconds] = stated(
    /All urns in the second to last and last possible room\. A player should save at least (\d+) seconds for the last room/,
    'which urns to loot',
  );
  const [xp1, level1, xp2, level2] = stated(
    /up to ([\d,]+) Thieving experience can be gained per hour at level (\d+), and upwards of ([\d,]+) experience at level (\d+)/,
    'the XP rates',
  );

  const odds = new Map(
    sectionTable(wikitext, 'Sceptre', [/^Room$/, /^Lvl Req$/, /^Sarcophagus$/, /^Chest$/]).rows.map(
      (c) => {
        const room = needNumber(c[0], 'Sceptre odds');
        const where = `Sceptre odds, room ${room}`;
        const [sarcophagus, chest] = [oneInCell(c[2], where), oneInCell(c[3], where)];
        if (sarcophagus !== chest) throw new Error(`${where}: chest and sarcophagus differ`);
        return [room, { level: skillFigure(c[1]!, 'Thieving', where), oneIn: chest }];
      },
    ),
  );
  const rooms = sectionTable(wikitext, 'Experience', [
    /^Room$/,
    /^Lvl Req$/,
    /^Urn$/,
    /^Chest$/,
    /^Door$/,
    /^Sarcophagus$/,
  ]).rows.map((c): ThievingPlunderRoom => {
    const room = needNumber(c[0], 'Pyramid Plunder rooms');
    const where = `Pyramid Plunder room ${room}`;
    const level = skillFigure(c[1]!, 'Thieving', where);
    const sceptre = odds.get(room);
    if (!sceptre || sceptre.level !== level) throw new Error(`${where}: no matching sceptre odds`);
    return {
      room,
      level,
      urns: room === 3 ? urns! - 1 : urns!,
      urnXp: needNumber(c[2], where),
      chestXp: needNumber(c[3], where),
      doorXp: /^\{\{\s*NA\s*\}\}$/i.test(c[4]!) ? null : needNumber(c[4], where),
      sarcophagusStrengthXp: skillFigure(c[5]!, 'Strength', where),
      sceptreOneIn: sceptre.oneIn,
    };
  });

  // The second table of the Sceptre section: odds for a whole run.
  const section = sectionText(wikitext, 'Sceptre')!;
  const sceptreRuns = readTable(section.slice(section.indexOf('\n|}') + 3), 'Sceptre run odds', [
    /^Level$/,
    /^Cumulative Rate$/,
    /^Cumulative Rate \(Skipping Room 1-3 Sarcophagi\)$/,
    /^Chest-only Cumulative Rate$/,
  ]).rows.map((c): ThievingSceptreRun => {
    const label = cellText(c[0]!);
    const range = /^(\d+)(?:-(\d+)|\+)$/.exec(label);
    if (!range) throw new Error(`Sceptre run odds: no levels in "${label}"`);
    return {
      levelFrom: Number(range[1]),
      levelTo: range[2] ? Number(range[2]) : 99,
      everything: oneInCell(c[1], label),
      skipEarlySarcophagi: oneInCell(c[2], label),
      chestsOnly: oneInCell(c[3], label),
    };
  });

  // Every cell after the fourth is a price template.
  const artefacts = sectionTable(wikitext, 'Rewards', [
    /^Artefact$/,
    /^Rooms$/,
    /^Sold for$/,
    /^GE price$/,
    /^Difference$/,
  ]).rows.map((c, i) => {
    const { page, name } = namesIn(c[0]!, `Artefacts row ${i + 1}`)[0]!;
    const span = cellText(c[1]!);
    const range = /^all$/i.test(span) ? { low: 1, high: rooms.length } : parseRange(span);
    const price = parseNumber(/^\{\{\s*Coins\s*\|\s*([\d,]+)\s*\}\}$/i.exec(c[2]!)?.[1]);
    if (!range || !price) throw new Error(`Artefacts: cannot read ${name}`);
    return {
      id: slugify(name),
      name,
      wikiPage: page,
      roomFrom: range.low,
      roomTo: range.high,
      templetonPrice: price,
    };
  });

  const log = templateBodies(wikitext, 'Collection log list').map((b) =>
    namedParams(b, 'Collection log'),
  );
  const logged = log.flatMap((p) => [...p].filter(([k]) => /^cname\d+$/.test(k)).map(([, v]) => v));
  if (logged.length !== 1) throw new Error(`Collection log has ${logged.length} items, not 1`);
  // "Pharaoh's sceptre (uncharged)": the tick is for the sceptre, whatever its charge.
  const sceptre = logged[0]!.replace(/\s*\(uncharged\)$/, '');
  return {
    minutesPerRun: 5,
    spearTrapXp: spearTrapXp!,
    chestsFromRoom: chestsFromRoom!,
    lastRoomSeconds: lastRoomSeconds!,
    rates: [
      { level: level1!, xpPerHour: xp1! },
      { level: level2!, xpPerHour: xp2! },
    ],
    rooms,
    sceptreRuns,
    artefacts,
    unique: { id: slugify(sceptre), name: logged[0]!, wikiPage: sceptre },
  };
}

export function buildPlunder(parsed: ParsedPlunder, items: ItemIndex) {
  const idOf = (name: string) => items.get(name)?.id ?? null;
  return {
    ...parsed,
    artefacts: parsed.artefacts.map((a) => ({ ...a, itemId: idOf(a.name) })),
    unique: { ...parsed.unique, itemId: idOf(parsed.unique.name) },
  };
}

/* ---------- checks before writing ---------- */

const checkLoot = (where: string, loot: readonly ThievingLootRow[]) =>
  loot.flatMap((l) => [
    ...(MARKUP.test(`${l.name}${l.rarity}${l.altRarity ?? ''}`)
      ? [`${where}: unparsed markup in ${l.name}`]
      : []),
    ...(l.quantityMin < 1 || l.quantityMax < l.quantityMin ? [`${where}: ${l.name} quantity`] : []),
  ]);

export function validatePickpocketing(s: ThievingPickpocketingSnapshot): string[] {
  const errors = [...duplicates('target', s.targets)];
  if (s.targets.length < 20) errors.push(`only ${s.targets.length} pickpocket targets`);
  for (const t of s.targets) {
    if (t.xp <= 0) errors.push(`${t.name}: no XP`);
    if (t.neverFailsLevel != null && t.neverFailsLevel < t.level)
      errors.push(`${t.name}: never fails below its own level`);
    if (t.loot.length === 0) errors.push(`${t.name}: no loot`);
    if (t.stunSeconds != null && (t.stunSeconds < 1 || t.stunSeconds > 10))
      errors.push(`${t.name}: stun of ${t.stunSeconds} seconds`);
    if (MARKUP.test([t.name, t.note, ...t.locations, ...t.requirements].join(' ')))
      errors.push(`${t.name}: unparsed wiki markup`);
    errors.push(...checkLoot(t.name, t.loot));
  }
  return errors;
}

const LEAST: Record<ThievingStealKind, number> = { stall: 25, chest: 14, door: 12 };
export function validateStalls(s: ThievingStallsSnapshot): string[] {
  const errors = [...duplicates('stall, chest or door', s.rows)];
  for (const kind of ['stall', 'chest', 'door'] as const) {
    const n = s.rows.filter((r) => r.kind === kind).length;
    if (n < LEAST[kind]) errors.push(`only ${n} rows of kind ${kind}`);
  }
  for (const r of s.rows) {
    if (r.xp <= 0) errors.push(`${r.name}: no XP`);
    if (r.locations.length === 0) errors.push(`${r.name}: no location`);
    if (r.kind !== 'door' && r.loot.length === 0) errors.push(`${r.name}: no loot`);
    if (
      MARKUP.test(
        [r.name, r.respawnNote, r.xpPerHourNote, ...r.locations, ...r.requirements].join(' '),
      )
    )
      errors.push(`${r.name}: unparsed wiki markup`);
    errors.push(...checkLoot(r.name, r.loot));
  }
  return errors;
}

export function validatePlunder(s: ThievingPlunderSnapshot): string[] {
  const errors = [...duplicates('artefact', s.artefacts)];
  if (s.rooms.length !== 8 || s.rooms.some((r, i) => r.room !== i + 1 || r.level !== 21 + i * 10))
    errors.push('rooms are not 1 to 8, ten levels apart from 21');
  if (s.sceptreRuns.length !== s.rooms.length)
    errors.push(`${s.sceptreRuns.length} run odds for ${s.rooms.length} rooms`);
  s.sceptreRuns.forEach((r, i) => {
    if (r.levelFrom !== s.rooms[i]?.level)
      errors.push(`run odds from ${r.levelFrom}: no such room`);
    if (r.everything > r.skipEarlySarcophagi || r.skipEarlySarcophagi > r.chestsOnly)
      errors.push(`run odds from ${r.levelFrom}: skipping more gives better odds`);
  });
  if (s.artefacts.length === 0) errors.push('no artefacts');
  for (const a of s.artefacts)
    if (a.roomFrom < 1 || a.roomTo > s.rooms.length) errors.push(`${a.name}: rooms out of range`);
  return errors;
}
