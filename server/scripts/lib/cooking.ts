/**
 * Pure parsing behind `pnpm sync:cooking`: the burn level tables on `Cooking/Burn level` and the
 * food tables on `Food` become burn-levels.json and food.json. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Stop-burn levels: every table under "Food types". The tables have different columns, so each
 *   is read by its own header. A food listed in two tables becomes one row.
 * - Cooking levels: the skill's actions.json, because the burn tables do not give them. The Food
 *   page gives its own.
 * - Hitpoints healed: the Food page's "Heals" column. Shapes this parser does not know keep the
 *   Wiki's words and get no number.
 * Grand Exchange prices are never read from the pages; they are joined live by the server.
 */
import type {
  BurnMethod,
  BurnPoint,
  CookingBurnLevelsSnapshot,
  CookingFoodSnapshot,
  FoodGroup,
  HealingFoodRow,
  BurnLevelRow,
  SkillAction,
  SkillId,
} from '../../src/snapshots/types.js';
import { expandScp, parseGridTables } from './hunter.js';
import { cmpStr, parseNumber, slugify, toSkillId, type ItemIndex } from './normalize.js';
import {
  MARKUP,
  extractFootnotes,
  pageName,
  plain,
  sectionText,
  splitParams,
  unmarked,
} from './runecraft.js';

export const BURN_PAGE = 'Cooking/Burn level';
export const FOOD_PAGE = 'Food';

const BURN_SECTION = 'Food types';

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
const isNa = (cell: string) => /^\{\{\s*NA\s*(\|[^{}]*)?\}\}$/i.test(cell);

interface FoodLink {
  page: string;
  name: string;
}

/** `{{plinkt|Kyren fish (6)|txt=Kyren fish}}`, or a plain `[[Haddock]]` beside its picture. */
function foodLink(cell: string, where: string): FoodLink {
  const text = unmarked(cell).trim();
  const template = /^\{\{\s*plinkt\s*\|([^{}]+)\}\}$/i.exec(text);
  if (template) {
    const params = splitParams(template[1]!).map((p) => p.trim());
    const page = pageName(params[0]!);
    const txt = params.find((p) => p.startsWith('txt='));
    return { page, name: txt ? txt.slice(4).trim() : page };
  }
  const link = /^\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]$/.exec(text);
  if (!link) throw new Error(`${where}: no food in "${text.slice(0, 60)}"`);
  const page = pageName(link[1]!);
  return { page, name: link[2]?.trim() ?? page };
}

function membersOf(cell: string, where: string): boolean {
  const m = /^\{\{\s*members\s*\|\s*(yes|no)\s*\}\}$/i.exec(unmarked(cell).trim());
  if (!m) throw new Error(`${where}: no members flag in "${cell.slice(0, 40)}"`);
  return m[1]!.toLowerCase() === 'yes';
}

/* ---------- burn levels ---------- */

type BurnColumn = 'food' | 'xp' | 'members' | BurnMethod[];

/** Every column the burn tables use, by its header: the top cell, then the one below it. */
const BURN_COLUMNS: Readonly<Record<string, BurnColumn>> = {
  Food: 'food',
  Fish: 'food',
  Experience: 'xp',
  'Members?': 'members',
  Fire: ['fire'],
  Range: ['range'],
  'Normal range': ['range'],
  // "Other foods" gives one level for both.
  'Fire/Range': ['fire', 'range'],
  'Castle range': ['lumbridge'],
  'Hosidius 5%': ['hosidius_5'],
  'Hosidius 10%': ['hosidius_10'],
  'Gauntlets Default': ['gauntlets'],
  'Gauntlets Hosidius 5%': ['gauntlets_hosidius_5'],
  'Gauntlets Hosidius 10%': ['gauntlets_hosidius_10'],
  'Preparation Table': ['preparation'],
  'With Preparation buff': ['preparation_buff'],
};

const METHOD_ORDER: readonly BurnMethod[] = [
  'fire',
  'range',
  'lumbridge',
  'hosidius_5',
  'hosidius_10',
  'gauntlets',
  'gauntlets_hosidius_5',
  'gauntlets_hosidius_10',
  'preparation',
  'preparation_buff',
];

/** A header cell without its footnotes and the "?" tooltip some have. */
const headerText = (cell: string) =>
  plain(unmarked(cell).replace(/<sup>[\s\S]*?<\/sup>/g, '')).trim();

function burnColumns(headers: readonly string[][], where: string): BurnColumn[] {
  const top = headers[0] ?? [];
  return top.map((cell, i) => {
    const parts = headers.map((row) => headerText(row[i] ?? ''));
    const label = [...new Set(parts)].join(' ');
    const column = BURN_COLUMNS[label];
    if (!column) throw new Error(`${where}: unknown column "${label}" (${cell.slice(0, 40)})`);
    return column;
  });
}

/**
 * One stop-burn cell. The page's key: a level; a dash when the food can still be burned at 99;
 * N/A when the method does not apply or changes nothing; "?" when the Wiki does not know.
 */
export function parseBurnCell(cell: string): Omit<BurnPoint, 'method'> | null {
  const text = unmarked(cell).trim();
  if (isNa(text)) return { status: 'na', level: null };
  if (/^[-–—]$/.test(text)) return { status: 'never', level: null };
  if (text === '?') return { status: 'unknown', level: null };
  const level = parseNumber(text);
  return level != null && validLevel(level) ? { status: 'stops', level } : null;
}

export interface ParsedBurnRow extends FoodLink {
  /** The heading of the table. */
  section: string;
  members: boolean;
  xp: number;
  burn: BurnPoint[];
}

/** Every row of every table under "Food types", in page order. A food can be in two tables. */
export function parseBurnTables(wikitext: string): ParsedBurnRow[] {
  const all = sectionText(wikitext, BURN_SECTION);
  if (all == null) throw new Error(`No "${BURN_SECTION}" section`);
  const headings = [...all.matchAll(/^===\s*([^=].*?)\s*===\s*$/gm)].map((m) => m[1]!);
  if (headings.length === 0) throw new Error(`No tables under "${BURN_SECTION}"`);
  return headings.flatMap((section) => {
    const where = `"${section}"`;
    const { text } = extractFootnotes(sectionText(all, section)!);
    const tables = parseGridTables(text, where);
    if (tables.length !== 1) throw new Error(`${where}: ${tables.length} tables, expected one`);
    const table = tables[0]!;
    const columns = burnColumns(table.headers, where);
    const at = (kind: BurnColumn) => columns.lastIndexOf(kind);
    // The picture and the name are two columns; the name is the second.
    const [foodAt, xpAt, membersAt] = [at('food'), at('xp'), at('members')];
    if (foodAt < 0 || xpAt < 0 || membersAt < 0)
      throw new Error(`${where}: no food, experience or members column`);
    if (table.rows.length === 0) throw new Error(`${where}: no rows`);
    return table.rows.map((cells, i) => {
      const link = foodLink(cells[foodAt]!, `${where}: row ${i + 1}`);
      const row = `${where}: row ${i + 1} (${link.name})`;
      const xp = parseNumber(unmarked(cells[xpAt]!));
      if (xp == null) throw new Error(`${row}: no experience in "${cells[xpAt]}"`);
      const burn = columns.flatMap((column, c): BurnPoint[] => {
        if (typeof column === 'string') return [];
        const point = parseBurnCell(cells[c]!);
        if (!point) throw new Error(`${row}: cannot read the burn level "${cells[c]}"`);
        return column.map((method) => ({ method, ...point }));
      });
      return { ...link, section, members: membersOf(cells[membersAt]!, row), xp, burn };
    });
  });
}

/**
 * Cooking level of a food, from the actions that make it. Some foods have several actions with
 * different levels (garnishing a finished dish, or a spit), so the XP the burn table gives picks
 * the action. Null when there is no such action, or the levels still differ.
 */
export function cookingLevelOf(
  page: string,
  xps: readonly number[],
  actions: readonly SkillAction[],
): number | null {
  const makes = actions.filter((a) => a.outputs.some((o) => o.item === page));
  const exact = makes.filter((a) => a.xp != null && xps.includes(a.xp));
  // The same food and XP at two levels is the same dish cooked another way: the lowest will do.
  if (exact.length) return Math.min(...exact.map((a) => a.level));
  const levels = new Set(makes.map((a) => a.level));
  return levels.size === 1 ? [...levels][0]! : null;
}

/** How much a cell says: a level or "never" beats "?", which beats N/A. */
const RANK = { na: 0, unknown: 1, stops: 2, never: 3 } as const;
const show = (p: BurnPoint) => (p.level == null ? 'never' : String(p.level));

/** One row per food: the tables a food is in are joined, method by method. */
export function buildBurnLevels(
  parsed: readonly ParsedBurnRow[],
  actions: readonly SkillAction[],
): BurnLevelRow[] {
  const byPage = new Map<string, ParsedBurnRow[]>();
  for (const row of parsed) byPage.set(row.page, [...(byPage.get(row.page) ?? []), row]);
  return [...byPage.values()].map((rows) => {
    const first = rows[0]!;
    const merged = new Map<BurnMethod, BurnPoint>();
    const notes: string[] = [];
    for (const point of rows.flatMap((r) => r.burn)) {
      const had = merged.get(point.method);
      if (!had) {
        merged.set(point.method, point);
        continue;
      }
      const differs = had.status !== point.status || had.level !== point.level;
      if (differs && RANK[had.status] >= 2 && RANK[point.status] >= 2)
        notes.push(
          `The Wiki's tables give both ${show(had)} and ${show(point)} for one method; the higher is shown.`,
        );
      const higher =
        RANK[point.status] > RANK[had.status] ||
        (point.status === 'stops' && had.status === 'stops' && point.level! > had.level!);
      if (higher) merged.set(point.method, point);
    }
    return {
      id: slugify(first.page),
      name: first.name,
      cookingLevel: cookingLevelOf(
        first.page,
        rows.map((r) => r.xp),
        actions,
      ),
      members: first.members,
      burn: METHOD_ORDER.flatMap((m) => merged.get(m) ?? []),
      note: notes.join(' '),
      wikiPage: first.page,
    };
  });
}

export function validateBurnLevels({ foods }: CookingBurnLevelsSnapshot): string[] {
  const errors: string[] = [];
  if (foods.length < 80) errors.push(`only ${foods.length} foods with burn levels, expected 80+`);
  const unknown = foods.filter((f) => f.cookingLevel == null).length;
  if (unknown > foods.length / 10)
    errors.push(`${unknown} of ${foods.length} foods have no Cooking level in actions.json`);
  const seen = new Set<string>();
  for (const f of foods) {
    const where = `food ${f.id}`;
    if (seen.has(f.id)) errors.push(`${where}: duplicate id`);
    seen.add(f.id);
    if (f.burn.length === 0) errors.push(`${where}: no burn levels`);
    if (f.cookingLevel != null && !validLevel(f.cookingLevel))
      errors.push(`${where}: Cooking level ${f.cookingLevel} is not 1 to 99`);
    if (MARKUP.test(`${f.name}${f.note}`)) errors.push(`${where}: unparsed wiki markup`);
  }
  for (const method of METHOD_ORDER)
    if (!foods.some((f) => f.burn.some((b) => b.method === method && b.status === 'stops')))
      errors.push(`no food has a level for ${method}`);
  return errors;
}

/* ---------- food ---------- */

/** The Food page's tables that share one set of columns. Fast foods and hunter meats do not. */
export const FOOD_SECTIONS: readonly { group: FoodGroup; heading: string }[] = [
  { group: 'popular', heading: 'Popular foods' },
  { group: 'blighted', heading: 'Blighted foods' },
  { group: 'niche', heading: 'Niche foods' },
];

const FOOD_HEADERS = [
  'Food',
  'Food',
  'Heals',
  'Skills Needed',
  'Notes',
  'GP per heal',
  'GE price',
  'Members',
];

/**
 * Total hitpoints one inventory slot heals, from the "Heals" cell as plain text: "12",
 * "4 × 3" (bites), "9 + 8" (the rest comes later), "3 to 22", "(1 to 6) × 5" and
 * "26 + 1 poison" (the 1 is damage). Null for any other wording, e.g. "1 × 10 or 5 × 10".
 */
export function parseHeals(text: string): { low: number; high: number } | null {
  const poison = /^(\d+) \+ \d+ poison$/.exec(text);
  if (poison) return { low: Number(poison[1]), high: Number(poison[1]) };
  const sum = /^(\d+) \+ (\d+)$/.exec(text);
  if (sum) {
    const total = Number(sum[1]) + Number(sum[2]);
    return { low: total, high: total };
  }
  const m = /^\(?(\d+)(?: to (\d+))?\)?(?: × (\d+))?$/.exec(text);
  if (!m) return null;
  const low = Number(m[1]);
  const high = Number(m[2] ?? m[1]);
  const bites = Number(m[3] ?? 1);
  return low >= 1 && low <= high && bites >= 1 ? { low: low * bites, high: high * bites } : null;
}

export interface ParsedFood extends FoodLink {
  group: FoodGroup;
  healsText: string;
  /** True when the notes say the amount depends on the player's Hitpoints level. */
  scales: boolean;
  skillReqs: { skill: SkillId; level: number }[];
  requirementText: string;
  members: boolean;
  /** Name the Wiki prices it by ("Guthix rest(4)"), or null when it has no price. */
  priceItem: string | null;
}

const SCALES = /dependent on the player's \[\[Hitpoints\]\] level|<math>\s*Hitpoints|% of hp\b/i;

/** `{{SCP|Cooking|1}} {{SCP|Fishing|1}}` is levels; any other wording is kept as text. */
function parseNeeds(cell: string): Pick<ParsedFood, 'skillReqs' | 'requirementText'> {
  const text = unmarked(cell).trim();
  if (isNa(text)) return { skillReqs: [], requirementText: '' };
  const skillReqs: ParsedFood['skillReqs'] = [];
  const rest = text.replace(/\{\{\s*SCP\s*\|([^{}|]+)\|\s*(\d+)\s*\}\}/gi, (m, name, level) => {
    const skill = toSkillId(name);
    if (!skill || !validLevel(Number(level))) return m;
    skillReqs.push({ skill, level: Number(level) });
    return '';
  });
  // "None or Cooking 42" is a choice, so its level is not a requirement.
  return rest.trim()
    ? { skillReqs: [], requirementText: plain(expandScp(text)) }
    : { skillReqs, requirementText: '' };
}

export function parseFoodTable(wikitext: string, heading: string, group: FoodGroup): ParsedFood[] {
  const where = `"${heading}"`;
  const section = sectionText(wikitext, heading);
  if (section == null) throw new Error(`No ${where} section`);
  const table = parseGridTables(extractFootnotes(section).text, where)[0];
  if (!table || table.rows.length === 0) throw new Error(`No table under ${where}`);
  const headers = table.headers.length === 1 ? table.headers[0]!.map(headerText) : [];
  if (headers.join('|') !== FOOD_HEADERS.join('|'))
    throw new Error(`${where}: the columns have changed (${headers.join(' | ')})`);
  return table.rows.map((cells, i) => {
    const link = foodLink(cells[1]!, `${where}: row ${i + 1}`);
    const row = `${where}: row ${i + 1} (${link.name})`;
    const healsText = plain(unmarked(cells[2]!));
    if (!/\d/.test(healsText)) throw new Error(`${row}: no healing in "${cells[2]}"`);
    const priceCell = unmarked(cells[6]!).trim();
    const gep = /^\{\{\s*Coins\s*\|\s*\{\{\s*GEP\s*\|([^{}|]+)\}\}\s*\}\}$/i.exec(priceCell);
    return {
      ...link,
      group,
      healsText,
      scales: SCALES.test(cells[4]!),
      ...parseNeeds(cells[3]!),
      members: membersOf(cells[7]!, row),
      // A price worked out from something else (Peach, from runes) falls back to the food itself.
      priceItem: isNa(priceCell) ? null : gep ? pageName(gep[1]!) : link.page,
    };
  });
}

export const parseFoods = (wikitext: string): ParsedFood[] =>
  FOOD_SECTIONS.flatMap((s) => parseFoodTable(wikitext, s.heading, s.group));

export function buildFoods(
  parsed: readonly ParsedFood[],
  actions: readonly SkillAction[],
  items: ItemIndex,
): HealingFoodRow[] {
  return parsed.map((f) => {
    const heals = parseHeals(f.healsText);
    // "Snowy knight (item)" is the page; the Grand Exchange calls it "Snowy knight".
    const item =
      f.priceItem == null
        ? undefined
        : (items.get(f.priceItem) ?? items.get(f.priceItem.replace(/ \(item\)$/, '')));
    return {
      id: slugify(f.page),
      name: f.name,
      group: f.group,
      healsLow: heals?.low ?? null,
      healsHigh: heals?.high ?? null,
      healsText: f.healsText,
      healsScale: f.scales,
      cookingLevel:
        f.skillReqs.find((r) => r.skill === 'cooking')?.level ??
        cookingLevelOf(f.page, [], actions),
      skillReqs: f.skillReqs,
      requirementText: f.requirementText,
      members: f.members,
      itemId: item?.id ?? null,
      wikiPage: f.page,
    };
  });
}

export function validateFoods({ foods }: CookingFoodSnapshot): string[] {
  const errors: string[] = [];
  for (const { group, heading } of FOOD_SECTIONS) {
    const n = foods.filter((f) => f.group === group).length;
    const least = group === 'popular' ? 40 : 1;
    if (n < least) errors.push(`only ${n} rows from "${heading}", expected at least ${least}`);
  }
  const noNumber = foods.filter((f) => f.healsLow == null).length;
  if (noNumber > foods.length / 10)
    errors.push(`${noNumber} of ${foods.length} foods have healing that could not be read`);
  const seen = new Set<string>();
  for (const f of foods) {
    const where = `food ${f.id}`;
    if (seen.has(f.id)) errors.push(`${where}: duplicate id`);
    seen.add(f.id);
    if (f.cookingLevel != null && !validLevel(f.cookingLevel))
      errors.push(`${where}: Cooking level ${f.cookingLevel} is not 1 to 99`);
    if (MARKUP.test(`${f.name}${f.healsText}${f.requirementText}`))
      errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}

/** Foods whose level on the Food page is not the one in actions.json, for the sync's log. */
export function levelMismatches(
  foods: readonly HealingFoodRow[],
  actions: readonly SkillAction[],
): string[] {
  return foods
    .flatMap((f) => {
      const levels = actions
        .filter((a) => a.outputs.some((o) => o.item === f.wikiPage))
        .map((a) => a.level);
      return f.cookingLevel != null && levels.length && !levels.includes(f.cookingLevel)
        ? [`${f.name} (Food page ${f.cookingLevel}, actions.json ${levels.join('/')})`]
        : [];
    })
    .sort(cmpStr);
}
