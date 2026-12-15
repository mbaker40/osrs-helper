/**
 * Pure parsing behind `pnpm sync:fishing`. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Spots: the land, boat and untradeable tables on `Fishing spots`. Those tables have no levels:
 *   each catch is joined to the skill's actions.json by its page, and quests come from the
 *   infobox of the spot's own page.
 * - Tempoross: the points, XP, rate and reward tables on `Tempoross`.
 * - Fish: the table on `Fish`, cross-checked against actions.json.
 * Required cells that cannot be read throw; Grand Exchange prices are joined live by the server.
 */
import type {
  FishRow,
  FishingFishSnapshot,
  FishingSpotCatch,
  FishingSpotRow,
  FishingSpotsSnapshot,
  FishingTemporossSnapshot,
  SkillAction,
  TemporossHarpoon,
  TemporossRateRow,
  TemporossRewardRow,
} from '../../src/snapshots/types.js';
import { parseGridTables, type GridTable } from './hunter.js';
import { firstLinkTarget, parseNumber, slugify, toSkillId, type ItemIndex } from './normalize.js';
import {
  MARKUP,
  extractFootnotes,
  notesIn,
  pageName,
  parseRate,
  plain,
  sectionText,
  splitParams,
  unmarked,
  type Footnotes,
} from './runecraft.js';

export const SPOTS_PAGE = 'Fishing spots';
export const TEMPOROSS_PAGE = 'Tempoross';
export const FISH_PAGE = 'Fish';

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
const text = (cell: string) => plain(unmarked(cell));
const isNa = (cell: string) => /^\{\{\s*NA\s*(?:\|[^{}]*)?\}\}$/i.test(unmarked(cell).trim());

/** Templates whose content `plain` would drop, written out as words. */
const expand = (wikitext: string) =>
  wikitext
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{\s*Fairycode\s*\|\s*([A-Z]{3})\s*\}\}/gi, (_m, code: string) =>
      code.toUpperCase(),
    )
    .replace(/\{\{\s*ilink\s*\|([^|{}]+)(?:\|[^{}]*)?\}\}/gi, '$1');

/** The only table under a heading, as a full grid, with its footnotes. */
function readTable(
  wikitext: string,
  heading: string,
  index = 0,
): { table: GridTable; notes: Footnotes['notes'] } {
  const section = sectionText(wikitext, heading);
  if (section == null) throw new Error(`No "${heading}" section`);
  const { text: body, notes } = extractFootnotes(expand(section));
  const table = parseGridTables(body, `"${heading}"`)[index];
  if (!table || table.rows.length === 0) throw new Error(`No table under "${heading}"`);
  return { table, notes };
}

/** Throws unless the columns (header rows joined by "/") are exactly these. */
function expectColumns(table: GridTable, expected: readonly string[], where: string) {
  const width = table.headers[0]?.length ?? 0;
  const found = Array.from({ length: width }, (_, c) =>
    [...new Set(table.headers.map((row) => text(row[c]!)))].join('/'),
  );
  if (found.join('|') !== expected.join('|'))
    throw new Error(`"${where}" table: the columns have changed (${found.join(' | ')})`);
}

/** Cell lines: the tables break them with <br>, a new line, or both. */
const lines = (cell: string) =>
  unmarked(cell)
    .split(/<br\s*\/?>|\n/i)
    .map((l) => l.trim())
    .filter(Boolean);

/** Errors for ids that repeat. */
function duplicateIds(rows: readonly { id: string }[], kind: string): string[] {
  const seen = new Set<string>();
  return rows.flatMap(({ id }) => {
    const repeat = seen.has(id);
    seen.add(id);
    return repeat ? [`${kind} ${id}: duplicate id`] : [];
  });
}

/* ---------- fishing spots ---------- */

const SPOT_TABLES = [
  { heading: 'Land fishing spots', kind: 'land', untradeable: false },
  { heading: 'Boat fishing spots', kind: 'boat', untradeable: false },
  { heading: 'Untradeable catch', kind: 'land', untradeable: true },
] as const;

export interface ParsedCatch {
  name: string;
  note: string;
  /** The linked item page; null for plain words such as "Crab Quest items". */
  page: string | null;
}
export type ParsedSpot = Omit<FishingSpotRow, 'catches' | 'quests'> & { catches: ParsedCatch[] };

function parseCatch(line: string, where: string): ParsedCatch {
  const m = /^\{\{\s*plink\s*\|([^{}]+)\}\}([\s\S]*)$/i.exec(line);
  if (!m) {
    const name = plain(line);
    if (!name || /\{\{\s*plink/i.test(line)) throw new Error(`${where}: cannot read "${line}"`);
    return { name, note: '', page: null };
  }
  const rest = plain(m[2]!);
  const note = /^\((.+)\)$/.exec(rest)?.[1] ?? '';
  if (rest && !note) throw new Error(`${where}: cannot read "${line}"`);
  const page = pageName(splitParams(m[1]!)[0]!);
  return { name: page, note, page };
}

function parseLocation(line: string, where: string): { name: string; members: boolean } {
  const m = /^\[\[File:(Member|Free-to-play) icon\.png[^\]]*\]\]([\s\S]+)$/i.exec(line);
  const name = m ? plain(m[2]!) : '';
  if (!m || !name) throw new Error(`${where}: cannot read location "${line}"`);
  return { name, members: m[1]!.toLowerCase() === 'member' };
}

/** The rows of all three tables, in page order. */
export function parseSpots(wikitext: string): ParsedSpot[] {
  return SPOT_TABLES.flatMap(({ heading, kind, untradeable }) => {
    const { table } = readTable(wikitext, heading);
    const boat = kind === 'boat';
    expectColumns(
      table,
      ['Styles', 'Tools and bait', 'Catches', ...(boat ? ['Location', 'Boat'] : ['Locations'])],
      heading,
    );
    return table.rows.map((cells, i) => {
      const page = firstLinkTarget(cells[0]!);
      const name = text(cells[0]!);
      const where = `"${heading}" table: row ${i + 1} (${name})`;
      if (!page || !name) throw new Error(`${where} has no linked spot`);
      const tools = lines(cells[1]!).map(plain).filter(Boolean);
      const catches = lines(cells[2]!).map((l) => parseCatch(l, where));
      const locations = boat
        ? [{ name: plain(cells[3]!.replace(/\(\{\{Map\|[\s\S]*$/i, '')), members: null }]
        : // "<br />" is missing between some locations, but every one starts with its icon.
          lines(cells[3]!.replace(/\[\[File:/g, '\n[[File:')).map((l) => parseLocation(l, where));
      const boats = boat ? lines(cells[4]!).map(plain).filter(Boolean) : [];
      if (!tools.length || !catches.length || locations.some((l) => !l.name))
        throw new Error(`${where} has an empty cell`);
      if (boat && !boats.length) throw new Error(`${where} has no boat`);
      const wikiPage = pageName(page);
      return {
        id: slugify(wikiPage),
        name,
        kind,
        untradeable,
        tools,
        catches,
        locations,
        boats,
        wikiPage,
      };
    });
  });
}

/** Catches whose link is a redirect to the page that actions.json uses. */
export const CATCH_PAGES: Readonly<Record<string, string>> = { 'Slimy eel': 'Raw slimy eel' };

/** Things a spot gives that are not fish. The Wiki gives them no Fishing level of their own. */
const NOT_FISH = new Set([
  'Acorn',
  'Big fishing net',
  'Broken glass',
  'Casket',
  'Coins',
  'House keys',
  'Jade',
  'Leather boots',
  'Leather gloves',
  'Lobster pot',
  'Newspaper',
  'Nuggets',
  'Old boot',
  'Oyster',
  'Red topaz',
  'Seaweed',
  'Special cup',
  'Uncut jade',
  'Uncut opal',
]);
/** Fish that have no Fishing action on the Wiki, so no level to join. */
const FISH_WITHOUT_ACTION = new Set(['Crystallised harpoonfish', 'Golden tench', 'Karamthulhu']);

/** What the spot's own page adds: its quests, and its level when every way to fish it shares one. */
export function parseSpotPage(wikitext: string): { quests: string[]; level: number | null } {
  const quest = /^\|\s*quest\s*=(.*)$/im.exec(wikitext)?.[1] ?? '';
  const quests = [...quest.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => plain(m[0]));
  const levels = new Set(
    [...wikitext.matchAll(/\{\{Fishing info\s*\n([\s\S]*?)\n\}\}/gi)].flatMap((info) =>
      [...info[1]!.matchAll(/^\|\s*(?:level\d*|skill1lvl\d*)\s*=\s*(\d+)\s*$/gm)].map((m) =>
        Number(m[1]),
      ),
    ),
  );
  return { quests, level: levels.size === 1 ? [...levels][0]! : null };
}

/**
 * The levels of one catch. An action at this very spot decides; failing that the spot page's
 * single level (the Stranglewood's pike need no level), then the fish's lowest level anywhere
 * (boat spots, which the fish's page does not list). An unknown catch throws.
 */
export function catchReqs(
  c: ParsedCatch,
  spotPage: string,
  spotLevel: number | null,
  actions: readonly SkillAction[],
  where: string,
): FishingSpotCatch['reqs'] {
  const alone = spotLevel == null ? [] : [{ skill: 'fishing' as const, level: spotLevel }];
  const page = c.page == null ? null : (CATCH_PAGES[c.page] ?? c.page);
  const all = page == null ? [] : actions.filter((a) => a.wikiPage === page);
  if (all.length === 0) {
    if (c.page != null && !NOT_FISH.has(c.page) && !FISH_WITHOUT_ACTION.has(c.page))
      throw new Error(`${where}: "${c.page}" has no action in actions.json`);
    return alone;
  }
  const here = all.filter((a) =>
    a.facilities.some((f) => f.toLowerCase() === spotPage.toLowerCase()),
  );
  if (here.length === 0 && alone.length) return alone;
  const best = (here.length ? here : all).reduce((a, b) => (b.level < a.level ? b : a));
  return [
    { skill: 'fishing', level: best.level },
    ...best.otherSkills.map(({ skill, level }) => ({ skill, level })),
  ];
}

/** Joins levels and quests. `pages` is the wikitext of every spot's own page, by title. */
export function buildSpots(
  parsed: readonly ParsedSpot[],
  actions: readonly SkillAction[],
  pages: ReadonlyMap<string, string>,
): FishingSpotRow[] {
  return parsed.map(({ catches, wikiPage, ...spot }) => {
    const where = `spot ${spot.id}`;
    const page = pages.get(wikiPage);
    if (page == null) throw new Error(`${where}: page "${wikiPage}" not found`);
    const { quests, level } = parseSpotPage(page);
    const rows = catches.map((c) => ({
      name: c.name,
      note: c.note,
      fish: c.page != null && !NOT_FISH.has(c.page),
      reqs: catchReqs(c, wikiPage, level, actions, where),
    }));
    // A catch known only by the spot's Fishing level needs the spot's other skills as well:
    // a golden tench comes "in place of a regular catch", which needs Hunter.
    const full = rows.find((r) => r.reqs.length > 1 && r.reqs[0]!.level === level);
    return {
      ...spot,
      catches: rows.map((r) => (full && r.reqs.length === 1 ? { ...r, reqs: full.reqs } : r)),
      quests,
      wikiPage,
    };
  });
}

export function validateSpots({ spots }: FishingSpotsSnapshot): string[] {
  const errors = duplicateIds(spots, 'spot');
  if (spots.filter((s) => s.kind === 'land').length < 30) errors.push('too few land spots');
  if (spots.filter((s) => s.kind === 'boat').length < 6) errors.push('too few boat spots');
  for (const s of spots) {
    const where = `spot ${s.id}`;
    if (s.catches.some((c) => c.reqs.some((r) => !validLevel(r.level))))
      errors.push(`${where}: bad level`);
    const words = [s.name, ...s.tools, ...s.boats, ...s.quests];
    for (const c of s.catches) words.push(c.name, c.note);
    for (const l of s.locations) words.push(l.name);
    if (MARKUP.test(words.join(' '))) errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}

/* ---------- Tempoross ---------- */

/** "65 per cooked fish" -> 65 and "cooked fish"; "40" -> 40 and "". */
function parsePoints(line: string, where: string) {
  const m = /^(\d+)(?: per (.+))?$/.exec(plain(line));
  if (!m) throw new Error(`${where}: cannot read points "${line}"`);
  return { points: Number(m[1]), per: m[2] ?? '' };
}

export function parsePointsTable(wikitext: string): FishingTemporossSnapshot['points'] {
  const { table } = readTable(wikitext, 'Reward points');
  expectColumns(table, ['Activity', 'Skill', 'Points'], 'Reward points');
  return table.rows.flatMap((cells, i) => {
    const activity = text(cells[0]!);
    const where = `"Reward points" table: row ${i + 1} (${activity})`;
    const scp = /^\{\{\s*SCP\s*\|([^|{}]+)\}\}$/i.exec(cells[1]!);
    const skill = scp ? toSkillId(scp[1]) : null;
    if (!activity || (!skill && !/^none$/i.test(text(cells[1]!))))
      throw new Error(`${where}: cannot read the activity or its skill`);
    return lines(cells[2]!).map((l) => ({ activity, skill, ...parsePoints(l, where) }));
  });
}

const XP_LINE =
  /^\*(.+?): <math>exp = \\left\\lfloor\\left\((\d+) \+ \\left\((\d+) - (\d+)\\right\) \\times \\left\(\\text\{baseFishingLevel\} - (\d+)\\right\) \/ \\left\((\d+) - (\d+)\\right\)\\right\)\\right\\rfloor (?:\\times (\d+) )?\/ (\d+)<\/math>$/;
const XP_ACTIONS = [
  ['catching', /^Catching harpoonfish$/],
  ['loading', /^Filling the ammunition crate$/],
  ['spiritPool', /^Attacking the spirit pool$/],
] as const;

/**
 * Works out the page's XP formulas for every level they cover: floor(a + (b − a) × (level − l) /
 * (h − l)) × m / d, with every number read from the page. Throws on a formula of any other form.
 */
export function parseXpPerAction(wikitext: string): FishingTemporossSnapshot['xpPerAction'] {
  const section = sectionText(wikitext, 'Experience per action');
  if (section == null) throw new Error('No "Experience per action" section');
  const bands = [...section.matchAll(/^=+\s*Levels (\d+)[–-](\d+)\s*=+$/gm)];
  if (bands.length === 0) throw new Error('"Experience per action": no level bands');
  const out: FishingTemporossSnapshot['xpPerAction'] = [];
  for (const band of bands) {
    const body = sectionText(section, band[0].replace(/^=+\s*|\s*=+$/g, ''))!;
    const where = `"Experience per action", levels ${band[1]}–${band[2]}`;
    const formulas = body
      .split('\n')
      .filter((l) => l.startsWith('*'))
      .map((l) => {
        const m = XP_LINE.exec(l);
        if (!m) throw new Error(`${where}: cannot read "${l.slice(0, 60)}"`);
        const [low, high, low2, from, to, from2] = m.slice(2, 8).map(Number) as [
          number,
          number,
          number,
          number,
          number,
          number,
        ];
        if (low !== low2 || from !== from2) throw new Error(`${where}: the formula has changed`);
        const times = m[8] ? Number(m[8]) : 1;
        const over = Number(m[9]);
        const xp = (level: number) =>
          (Math.floor((low * (to - from) + (high - low) * (level - from)) / (to - from)) * times) /
          over;
        return { action: plain(m[1]!), xp };
      });
    const find = (pattern: RegExp) => {
      const found = formulas.filter((f) => pattern.test(f.action));
      if (found.length !== 1) throw new Error(`${where}: no single formula for ${pattern}`);
      return found[0]!.xp;
    };
    const [catching, loading, spiritPool] = XP_ACTIONS.map(([, p]) => find(p)) as [
      (l: number) => number,
      (l: number) => number,
      (l: number) => number,
    ];
    for (let level = Number(band[1]); level <= Number(band[2]); level++)
      out.push({
        level,
        catching: catching(level),
        loading: loading(level),
        spiritPool: spiritPool(level),
      });
  }
  return out;
}

const HARPOONS: readonly TemporossHarpoon[] = ['regular', 'dragon', 'infernal', 'crystal'];

/** The "Not cooking" and "Cooking" tables. */
export function parseRates(wikitext: string): TemporossRateRow[] {
  const section = sectionText(wikitext, 'Experience rates');
  if (section == null) throw new Error('No "Experience rates" section');
  return [false, true].flatMap((cooking) => {
    const heading = cooking ? 'Cooking' : 'Not cooking';
    const { table, notes } = readTable(section, heading);
    expectColumns(
      table,
      ['Level', 'XP/h/Regular', 'XP/h/Dragon', 'XP/h/Infernal', 'XP/h/Crystal'],
      heading,
    );
    return table.rows.map((cells, i) => {
      const where = `"${heading}" table: row ${i + 1}`;
      const level = parseNumber(text(cells[0]!));
      if (level == null) throw new Error(`${where} has no level`);
      const rate = (cell: string) => {
        const n = isNa(cell) ? null : parseNumber(text(cell));
        if (n == null && !isNa(cell)) throw new Error(`${where}: cannot read "${text(cell)}"`);
        return n;
      };
      return {
        cooking,
        level,
        xpPerHour: Object.fromEntries(
          HARPOONS.map((h, c) => [h, rate(cells[c + 1]!)]),
        ) as TemporossRateRow['xpPerHour'],
        note: notesIn(cells.join(' '), notes)
          .map((n) => n.text)
          .join(' '),
      };
    });
  });
}

/** The permit rule, read from the text and checked against every row of the permits table. */
export function parsePermits(wikitext: string): FishingTemporossSnapshot['permits'] {
  const rule =
    /One reward permit is given for the first ([\d,]+) points scored, with an additional permit awarded for every ([\d,]+) points beyond \1\./.exec(
      wikitext,
    );
  const max = /maximum score possible in a single game round is ([\d,]+),/.exec(wikitext);
  const linear = /Excess points count towards a linearly scaling chance/.test(wikitext);
  const firstPoints = rule ? parseNumber(rule[1]!) : null;
  const stepPoints = rule ? parseNumber(rule[2]!) : null;
  const maxPoints = max ? parseNumber(max[1]!) : null;
  if (firstPoints == null || stepPoints == null || maxPoints == null || !linear)
    throw new Error('Tempoross: the reward permit rule has changed');
  const { table } = readTable(wikitext, 'Rewards');
  expectColumns(table, ['Points', 'Permits'], 'Guaranteed permits');
  for (const cells of table.rows) {
    const [points, permits] = cells.map((c) => parseNumber(text(c)));
    if (points == null || permits == null || points !== firstPoints + (permits - 1) * stepPoints)
      throw new Error(`Permits table: "${cells.join(' | ')}" does not fit the stated rule`);
  }
  return { firstPoints, stepPoints, maxPoints };
}

/**
 * The "Unique rewards" table has one-off rewards and loot you get again and again. Only the
 * first kind is ticked. A row in neither list fails the sync, so someone decides.
 */
export const COLLECTABLE_REWARDS: readonly string[] = [
  'Fish barrel',
  'Tackle box',
  'Big harpoonfish',
  'Tome of Water (empty)',
  'Dragon harpoon',
  'Tiny tempor',
];
export const LOOT_REWARDS: readonly string[] = [
  'Spirit flakes',
  'Casket (Reward pool)',
  'Soaked page',
];

export function parseTemporossRewards(wikitext: string, items: ItemIndex): TemporossRewardRow[] {
  const section = sectionText(wikitext, 'Unique rewards');
  if (section == null) throw new Error('No "Unique rewards" section');
  const { text: body, notes } = extractFootnotes(section);
  const rows = body
    .split('\n')
    .filter((l) => /^\{\{\s*DropsLineReward\s*\|/i.test(l))
    .map((line) => {
      const params = new Map(
        splitParams(line.slice(2, line.lastIndexOf('}}')))
          .slice(1)
          .map((p): [string, string] => {
            const eq = p.indexOf('=');
            return [p.slice(0, eq).trim().toLowerCase(), p.slice(eq + 1).trim()];
          }),
      );
      const name = params.get('name') ?? '';
      const rarity = parseRate(params.get('rarity') ?? '');
      const quantity = /^(\d+)(?:[-–](\d+))?$/.exec(params.get('quantity') ?? '');
      if (!name || !rarity || !quantity)
        throw new Error(`Unique rewards: cannot read "${unmarked(line).slice(0, 80)}"`);
      const collectable = COLLECTABLE_REWARDS.includes(name);
      if (!collectable && !LOOT_REWARDS.includes(name))
        throw new Error(`Unique rewards: "${name}" is new; decide whether it is ticked`);
      return {
        id: slugify(name),
        name,
        quantityMin: Number(quantity[1]),
        quantityMax: Number(quantity[2] ?? quantity[1]),
        rarity,
        collectable,
        notes: notesIn(params.get('raritynotes') ?? '', notes).map((n) => n.text),
        itemId: items.get(name)?.id ?? null,
        wikiPage: name,
      };
    });
  for (const name of COLLECTABLE_REWARDS)
    if (!rows.some((r) => r.name === name)) throw new Error(`Unique rewards: no "${name}" row`);
  return rows;
}

export function validateTempoross(s: FishingTemporossSnapshot): string[] {
  const errors = duplicateIds(s.rewards, 'reward');
  if (s.points.length < 7) errors.push('too few point awards');
  if (
    s.xpPerAction.map((x) => x.level).join() !== Array.from({ length: 65 }, (_, i) => i + 35).join()
  )
    errors.push('XP per action does not cover levels 35 to 99');
  if (s.xpPerAction.some((x) => !(x.catching > 0 && x.loading > 0 && x.spiritPool > 0)))
    errors.push('bad XP per action');
  for (const cooking of [false, true]) {
    const rows = s.rates.filter((r) => r.cooking === cooking);
    if (rows.length < 5) errors.push(`too few rates (cooking: ${cooking})`);
    if (rows.some((r, i) => !validLevel(r.level) || (i > 0 && r.level <= rows[i - 1]!.level)))
      errors.push(`rates are not in level order (cooking: ${cooking})`);
    if (rows.some((r) => r.xpPerHour.regular == null))
      errors.push(`a level has no regular harpoon rate (cooking: ${cooking})`);
  }
  const words = [...s.points.map((p) => `${p.activity} ${p.per}`), ...s.rates.map((r) => r.note)];
  for (const r of s.rewards) words.push(r.name, ...r.notes);
  if (MARKUP.test(words.join(' '))) errors.push('tempoross: unparsed wiki markup');
  return errors;
}

/* ---------- fish ---------- */

/**
 * Raw items whose row on the Fish page disagrees with their own page (read through actions.json),
 * checked by hand. The item's own page is used. Any other disagreement fails the sync.
 */
export const FISH_PAGE_DIFFERENCES: readonly string[] = [
  // Fish says level 86; Raw bluefin says 87.
  'Raw bluefin',
  // Fish says 20 XP; Raw bream says it varies from 3 to 35.
  'Raw bream',
];

/** The rows of the Fish table, in page order, cross-checked against actions.json. */
export function parseFish(
  wikitext: string,
  actions: readonly SkillAction[],
  items: ItemIndex,
): FishRow[] {
  // The page and its table share a heading, and sectionText takes the first.
  const { table } = readTable(wikitext, 'Fish');
  expectColumns(
    table,
    [
      'Fish',
      'Fish',
      'Fish',
      'Fishing/Level',
      'Fishing/Exp',
      'Cooking/Level',
      'Cooking/Exp',
      'Caught with',
      'Heals',
      'GE Price/Raw',
      'GE Price/Cooked',
      'GE Price/Diff',
      'Members',
    ],
    'Fish',
  );
  return table.rows.map((cells, i) => {
    const nameCell = unmarked(cells[2]!);
    const link = firstLinkTarget(nameCell);
    const where = `"Fish" table: row ${i + 1} (${link ?? '?'})`;
    const m = /^(\[\[[^\]]+\]\])\s*(?:\((\[\[[^\]]+\]\])[\s\S]*\))?$/.exec(nameCell.trim());
    if (!link || !m) throw new Error(`${where}: cannot read "${nameCell}"`);
    const wikiPage = CATCH_PAGES[pageName(link)] ?? pageName(link);
    const product = isNa(cells[1]!) ? null : text(cells[1]!);
    const process = m[2] ? plain(m[2]) : null;
    if ((product == null) !== (process == null) || product === '')
      throw new Error(`${where}: what it turns into does not match its name cell`);

    const level = parseNumber(text(cells[3]!));
    const xp = parseNumber(text(cells[4]!));
    const cookingLevel = isNa(cells[5]!) ? null : parseNumber(text(cells[5]!));
    if (level == null || xp == null || (cookingLevel == null && !isNa(cells[5]!)))
      throw new Error(`${where}: cannot read its levels or XP`);
    const known = actions.filter((a) => a.wikiPage === wikiPage);
    if (known.length === 0) throw new Error(`${where}: no action in actions.json`);
    const same = known.some((a) => a.level === level && a.xp === xp);
    if (!same && !FISH_PAGE_DIFFERENCES.includes(wikiPage))
      throw new Error(
        `${where}: level ${level} and ${xp} XP, but actions.json has ` +
          known.map((a) => `${a.level} and ${a.xp}`).join('; '),
      );
    // Best XP of the actions, for the two rows where the Fish page is not used.
    const own = known.reduce((a, b) => ((b.xp ?? -1) > (a.xp ?? -1) ? b : a));

    const members = /^\{\{\s*Members\s*\|\s*(Yes|No)\s*\}\}$/i.exec(cells[12]!.trim());
    const caughtWith = text(cells[7]!)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!members || caughtWith.length === 0)
      throw new Error(`${where}: cannot read how it is caught or its members mark`);
    return {
      id: slugify(wikiPage),
      name: plain(m[1]!),
      level: same ? level : own.level,
      xp: same ? xp : own.xp,
      cookingLevel: product == null ? null : cookingLevel,
      process,
      product,
      caughtWith,
      members: members[1]!.toLowerCase() === 'yes',
      itemId: items.get(wikiPage)?.id ?? null,
      cookedItemId: process === 'cooked' ? (items.get(product!)?.id ?? null) : null,
      wikiPage,
    };
  });
}

export function validateFish({ fish }: FishingFishSnapshot): string[] {
  const errors = duplicateIds(fish, 'fish');
  if (fish.length < 40) errors.push(`only ${fish.length} fish; the Wiki lists more`);
  for (const f of fish) {
    const where = `fish ${f.id}`;
    if (!validLevel(f.level)) errors.push(`${where}: level ${f.level} is not 1 to 99`);
    if (f.cookingLevel != null && !validLevel(f.cookingLevel))
      errors.push(`${where}: Cooking level ${f.cookingLevel} is not 1 to 99`);
    if (f.xp != null && !(f.xp > 0)) errors.push(`${where}: bad XP`);
    // A cooked fish sells only if its raw form does, so one id without the other is a bad match.
    if (f.process === 'cooked' && (f.itemId == null) !== (f.cookedItemId == null))
      errors.push(`${where}: only one of the raw and cooked fish has a GE id`);
    if (MARKUP.test([f.name, f.product, f.process, ...f.caughtWith].join(' ')))
      errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}
