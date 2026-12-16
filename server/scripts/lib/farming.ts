/**
 * Pure parsing behind `pnpm sync:farming`: the Wiki's crop, patch, run and reward tables become
 * crops.json, patches.json, run-setup.json and rewards.json. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Crops: the `<type> patch/Seeds` tables. How fruit tree XP splits: "Fruit tree table" on
 *   `Farming training`. Seeds per patch: the skill calculator rows in actions.json.
 * - Patches: the `<type> patch/Patches` tables. Requirements those tables leave out: the bullets
 *   named in `ACCESS_RULES`. A bullet that has gone from its page fails the sync.
 * - Runs: `Farming runs`, `Tool Leprechaun`, `Bottomless compost bucket`.
 * - Rewards: `Tithe Farm`, `Tithe Farm/Strategies`, `Farming contracts` and `Seed pack`.
 */
import type {
  FarmingCarriedRow,
  FarmingContractTierRow,
  FarmingCropRow,
  FarmingCropType,
  FarmingCropsSnapshot,
  FarmingPatchBonus,
  FarmingPatchRow,
  FarmingPatchesSnapshot,
  FarmingRequirements,
  FarmingRewardsSnapshot,
  FarmingRunId,
  FarmingRunRow,
  FarmingRunSetupSnapshot,
  FarmingSeedPackRow,
  FarmingSpellRow,
  FarmingTithePlantRow,
  FarmingTitheRewardRow,
  FarmingTransportRow,
  ItemQty,
  SkillAction,
} from '../../src/snapshots/types.js';
import { parseBullets } from './construction.js';
import { duplicates, expandScp, parseGridTables, type GridTable } from './hunter.js';
import {
  parseNumber,
  resolveItem,
  round,
  slugify,
  toSkillId,
  type ItemIndex,
} from './normalize.js';
import {
  MARKUP,
  extractFootnotes,
  notesIn,
  pageName,
  plain,
  sectionText,
  splitParams,
  unmarked,
} from './runecraft.js';
import { templateBody } from './wikitext.js';
import { templateBodies } from './woodcutting.js';

export const TRAINING_PAGE = 'Farming training';
export const RUNS_PAGE = 'Farming runs';
export const LEPRECHAUN_PAGE = 'Tool Leprechaun';
export const BUCKET_PAGE = 'Bottomless compost bucket';
export const GLIDER_PAGE = 'Gnome glider';
export const BALLOON_PAGE = 'Balloon transport system';
export const AMULET_PAGE = 'Amulet of Nature';
export const TITHE_PAGE = 'Tithe Farm';
export const TITHE_STRATEGY_PAGE = 'Tithe Farm/Strategies';
export const CONTRACTS_PAGE = 'Farming contracts';
export const SEED_PACK_PAGE = 'Seed pack';

/** Seeds pages that hold one table each, then the one that holds several under headings. */
export const SEED_PAGES: readonly { page: string; type: FarmingCropType }[] = [
  { page: 'Allotment patch/Seeds', type: 'allotment' },
  { page: 'Flower patch/Seeds', type: 'flower' },
  { page: 'Herb patch/Seeds', type: 'herb' },
  { page: 'Hops patch/Seeds', type: 'hops' },
  { page: 'Bush patch/Seeds', type: 'bush' },
  { page: 'Tree patch/Seeds', type: 'tree' },
  { page: 'Fruit tree patch/Seeds', type: 'fruit-tree' },
];
export const SPECIAL_SEEDS_PAGE = 'Special patches/Seeds';
const SPECIAL_SEED_SECTIONS: Readonly<Record<string, FarmingCropType>> = {
  'Special seeds': 'special',
  'Coral frags': 'coral',
  'Anima seeds': 'anima',
  'Hardwood tree seeds': 'hardwood',
  'Special tree seeds': 'special-tree',
  'Cacti seeds': 'cactus',
};

export const ALLOTMENT_PATCHES_PAGE = 'Allotment patch/Patches';
export const SPECIAL_PATCHES_PAGE = 'Special patches/Patches';
export const PATCH_PAGES: readonly { page: string; type: string; typeName: string }[] = [
  { page: 'Hops patch/Patches', type: 'hops', typeName: 'Hops' },
  { page: 'Bush patch/Patches', type: 'bush', typeName: 'Bush' },
  { page: 'Tree patch/Patches', type: 'tree', typeName: 'Tree' },
  { page: 'Fruit tree patch/Patches', type: 'fruit-tree', typeName: 'Fruit tree' },
  { page: 'Spirit Tree (Farming)/Patches', type: 'spirit-tree', typeName: 'Spirit tree' },
];

const validLevel = (n: number | null): n is number =>
  n != null && Number.isInteger(n) && n >= 1 && n <= 99;
const text = (cell: string) => plain(unmarked(cell));
const LINK = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g;
/** Page titles linked in the text, in order, without repeats. */
export const linkTargets = (s: string): string[] => [
  ...new Set([...s.matchAll(LINK)].map((m) => pageName(m[1]!))),
];
const times = (s: string) => s.replace(/\{\{\s*x\s*\}\}/gi, '×');

function numberOf(cell: string, where: string): number {
  const n = parseNumber(text(cell));
  if (n == null || n < 0) throw new Error(`${where}: "${text(cell).slice(0, 40)}" is not a number`);
  return n;
}
/** Null for an {{NA}} cell; anything else must be a number. */
const optionalNumber = (cell: string, where: string): number | null =>
  /^\{\{\s*NA\b/i.test(cell.trim()) ? null : numberOf(cell, where);

/** The text matched by the first group of a pattern that must be on the page. */
function must(page: string, pattern: RegExp, where: string): string {
  const m = pattern.exec(page);
  if (!m) throw new Error(`${where}: nothing matches ${pattern}`);
  return m[1] ?? m[0];
}

/* ---------- tables with two header rows ---------- */

interface Grid {
  columns: string[];
  rows: string[][];
}

/** One name per column: "Level", or "Experience/Plant" under a spanning header. */
function grid(table: GridTable, where: string): Grid {
  const heads = table.headers.map((r) => r.map(text));
  const columns = (heads[0] ?? []).map((h, i) =>
    [...new Set([h, ...heads.slice(1).map((r) => r[i]!)])].join('/'),
  );
  if (columns.length === 0) throw new Error(`${where}: no header row`);
  return { columns, rows: table.rows };
}
function finder(g: Grid, where: string) {
  const index = (pattern: RegExp) => g.columns.findIndex((c) => pattern.test(c));
  return {
    has: (pattern: RegExp) => index(pattern) >= 0,
    cell: (row: readonly string[], pattern: RegExp): string => {
      const i = index(pattern);
      if (i < 0) throw new Error(`${where}: no ${pattern} column in "${g.columns.join(' | ')}"`);
      return row[i]!;
    },
  };
}

/* ---------- crops ---------- */

/** "4×10 mins" -> 4 stages of 10 minutes. */
export function parseGrowth(cell: string, where: string): { stages: number; minutes: number } {
  const m = /(\d+)\s*[×x]\s*(\d+)\s*mins?\b/.exec(text(times(cell)));
  if (!m) throw new Error(`${where}: cannot read the growth time "${text(cell).slice(0, 40)}"`);
  return { stages: Number(m[1]), minutes: Number(m[2]) };
}

const ICON = /\{\{\s*plinkp?\s*\|\s*([^{}|]+)[^{}]*\}\}/gi;

/**
 * The gardener's payment. Sacks and baskets are named by their label ("Onions(10)"); everything
 * else by its item template, because the link may be to another page or a singular.
 */
export function parsePayment(cell: string, where: string): { item: string; quantity: number }[] {
  const s = times(unmarked(cell));
  if (/^\s*\{\{\s*NA\b/i.test(s)) return [];
  const counts = [...s.matchAll(/[×x]\s*(\d+)/g)].map((m) => Number(m[1]));
  const icons = [...s.matchAll(ICON)].map((m) => pageName(m[1]!));
  const filled = [...s.matchAll(LINK)].map((m) => m[2] ?? '').find((l) => /\(\d+\)$/.test(l));
  const items = filled ? [filled] : icons;
  if (items.length === 0 || items.length !== counts.length)
    throw new Error(`${where}: cannot read the payment "${text(cell).slice(0, 60)}"`);
  return items.map((item, i) => ({ item, quantity: counts[i]! }));
}

const protectionNote = (cell: string): string => {
  const m = /^\s*\{\{\s*NA\s*(?:\|([^{}]*))?\}\}/i.exec(cell);
  const note = m?.[1]?.trim() ?? '';
  return note.charAt(0).toUpperCase() + note.slice(1);
};

export type ParsedCrop = Omit<
  FarmingCropRow,
  'id' | 'seedItemId' | 'saplingItemId' | 'produceItemId' | 'payment' | 'seedsPerPatch'
> & {
  payment: { item: string; quantity: number }[];
  /** "× 4" after the seed, only in the hops table. */
  seedsPerPatch: number | null;
  /** The table's own total, used to check the parts. */
  totalXp: number | null;
};

const firstIcon = (cell: string): string | null => {
  const m = new RegExp(ICON.source, 'i').exec(cell);
  return m ? pageName(m[1]!) : null;
};

/** The crops in one Seeds table. `harvestCount` is the number its totals assume. */
export function parseCropTable(
  table: GridTable,
  type: FarmingCropType,
  harvestCount: number | null,
  where: string,
): ParsedCrop[] {
  const g = grid(table, where);
  const f = finder(g, where);
  const out: ParsedCrop[] = [];
  g.rows.forEach((row, r) => {
    const at = `${where}: row ${r + 1}`;
    const seedCell = times(unmarked(f.cell(row, /^Seed|^Frag$/)));
    const level = numberOf(f.cell(row, /^Level$/), at);
    const item =
      firstIcon(seedCell) ?? linkTargets(seedCell.replace(/\[\[File:[^\]]*\]\]/g, ''))[0];
    if (!item || !validLevel(level)) throw new Error(`${at}: no seed or level`);
    const growth = parseGrowth(f.cell(row, /^Growth time$/), at);
    // A tree has a second row for its sapling; every other cell spans both.
    if (/ sapling$/.test(item)) {
      const tree = out.at(-1);
      if (!tree || tree.level !== level || tree.sapling)
        throw new Error(`${at}: ${item} has no seed row above it`);
      tree.sapling = item;
      return;
    }
    // The plant is the last of the "Plant" columns: picture, gap, name.
    const plantAt = g.columns.lastIndexOf('Plant');
    const plantCell = plantAt < 0 ? '' : row[plantAt]!;
    const ilink = /\{\{\s*ilink\s*\|([^{}]+)\}\}/i.exec(plantCell);
    const params = ilink ? splitParams(ilink[1]!) : [];
    const link = [...plantCell.matchAll(LINK)][0];
    const page = params[0] ?? link?.[1];
    const name = params.find((p) => p.startsWith('txt='))?.slice(4) ?? link?.[2] ?? page;
    if (!page || !name) throw new Error(`${at}: no plant name`);
    const payCell = f.has(/^Protection(\/Farmer)?$/)
      ? f.cell(row, /^Protection(\/Farmer)?$/)
      : null;
    const cropCell = f.has(/^(Crop|Logs)$/) ? f.cell(row, /^(Crop|Logs)$/) : '';
    const check = f.has(/^Experience\/Check.health$/)
      ? optionalNumber(f.cell(row, /^Experience\/Check.health$/), at)
      : null;
    const harvestCell = f.has(/^Experience\/Harvest$/)
      ? f.cell(row, /^Experience\/Harvest$/)
      : null;
    const total = [/^Experience\/Total$/, /^XP$/].find((p) => f.has(p));
    const boss = harvestCell && /demi-boss/.test(harvestCell);
    out.push({
      name: name.trim(),
      type,
      level,
      seed: item,
      seedsPerPatch: parseNumber(/×\s*(\d+)\s*$/.exec(seedCell)?.[1]),
      sapling: null,
      payment: payCell == null ? [] : parsePayment(payCell, at),
      protectionNote: payCell == null ? '' : protectionNote(payCell),
      protectedBy: f.has(/^Protection\/Flower$/)
        ? [...f.cell(row, /^Protection\/Flower$/).matchAll(ICON)].map((m) => pageName(m[1]!))
        : [],
      plantXp: type === 'fruit-tree' ? 0 : numberOf(f.cell(row, /^Experience(\/Plant)?$/), at),
      checkXp: check,
      harvestXp: harvestCell == null ? null : optionalNumber(harvestCell, at),
      harvestCount: boss ? 1 : harvestCount,
      totalXp: total ? numberOf(f.cell(row, total), at) : null,
      growthStages: growth.stages,
      stageMinutes: growth.minutes,
      produce: firstIcon(cropCell),
      wikiPage: pageName(page.split('#')[0]!),
    });
  });
  if (out.length === 0) throw new Error(`${where}: no crops`);
  return out;
}

/** The crops on a page that holds one table. */
export function parseSeedPage(
  wikitext: string,
  type: FarmingCropType,
  where: string,
): ParsedCrop[] {
  const { text: lifted, notes } = extractFootnotes(wikitext);
  const tables = parseGridTables(lifted, where);
  if (tables.length !== 1) throw new Error(`${where}: ${tables.length} tables, expected 1`);
  const said = notes.map((n) => n.text).join('\n');
  // The herb, fruit tree and flower tables say how much their totals count.
  const count =
    type === 'herb'
      ? Number(must(said, /Assumes (\d+) herbs are picked/, where))
      : type === 'fruit-tree'
        ? Number(must(said, /Assumes (\d+) fruits are harvested/, where))
        : type === 'flower'
          ? (must(said, /harvest experience is awarded once when the patch is cleared/, where), 1)
          : null;
  return parseCropTable(tables[0]!, type, count, where);
}

/** "Assumes average of 8.8 herbs per seed": the yield behind the herb table's profit column. */
export const parseProfitYield = (wikitext: string): number =>
  Number(must(wikitext, /Assumes average of ([\d.]+) herbs per seed/, 'Herb patch/Seeds'));

/** Splits a page into its headed parts, whatever their depth. */
function headedParts(wikitext: string): { heading: string; body: string }[] {
  const out: { heading: string; body: string }[] = [];
  for (const line of wikitext.split('\n')) {
    const m = /^={2,6}\s*(.*?)\s*={2,6}\s*$/.exec(line);
    if (m) out.push({ heading: m[1]!, body: '' });
    else if (out.length) out.at(-1)!.body += `${line}\n`;
  }
  return out;
}

export function parseSpecialSeeds(wikitext: string): ParsedCrop[] {
  const parts = headedParts(wikitext);
  const unknown = parts.filter((p) => !SPECIAL_SEED_SECTIONS[p.heading]);
  if (unknown.length || parts.length !== Object.keys(SPECIAL_SEED_SECTIONS).length)
    throw new Error(
      `${SPECIAL_SEEDS_PAGE}: sections are "${parts.map((p) => p.heading).join(', ')}"`,
    );
  return parts.flatMap(({ heading, body }) => {
    // The boss note is read from its cell, so footnotes stay as text until here.
    const { text: lifted, notes } = extractFootnotes(body);
    const marked = lifted.replace(/12,600(\d+)/g, (all, marker: string) =>
      notesIn(marker, notes).some((n) => /demi-boss/.test(n.text)) ? '12,600<!--demi-boss-->' : all,
    );
    const where = `${SPECIAL_SEEDS_PAGE}: ${heading}`;
    const [table] = parseGridTables(marked, where);
    if (!table) throw new Error(`${where}: no table`);
    return parseCropTable(table, SPECIAL_SEED_SECTIONS[heading]!, null, where);
  });
}

/** Planting, checking and harvesting XP per fruit tree seed, from "Fruit tree table". */
export function parseFruitTreeXp(
  training: string,
): Map<string, { plant: number; check: number; harvest: number }> {
  const where = `${TRAINING_PAGE}: Fruit tree table`;
  const caption = training.indexOf('|+Fruit tree table');
  const start = training.lastIndexOf('{|', caption);
  const end = training.indexOf('\n|}', caption);
  if (caption < 0 || start < 0 || end < 0) throw new Error(`${where}: not found`);
  const [table] = parseGridTables(extractFootnotes(training.slice(start, end + 3)).text, where);
  const g = grid(table!, where);
  const f = finder(g, where);
  return new Map(
    g.rows.map((row, i) => {
      const at = `${where}: row ${i + 1}`;
      const seed = /\{\{\s*plinkt\s*\|\s*([^{}|]+)/i.exec(f.cell(row, /^Seed$/))?.[1];
      if (!seed) throw new Error(`${at}: no seed`);
      return [
        pageName(seed),
        {
          plant: numberOf(f.cell(row, /^Experience\/Plant$/), at),
          check: numberOf(f.cell(row, /^Experience\/Check$/), at),
          harvest: numberOf(f.cell(row, /^Experience\/Harvesting$/), at),
        },
      ];
    }),
  );
}

/** Seeds per patch from the skill calculator rows of actions.json. */
export function calculatorSeeds(actions: readonly SkillAction[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const a of actions) {
    const [seed] = a.inputs;
    if (a.source === 'calc' && a.inputs.length === 1 && seed) out.set(seed.item, seed.quantity);
  }
  return out;
}

export function buildCrops(
  parsed: readonly ParsedCrop[],
  fruitXp: ReturnType<typeof parseFruitTreeXp>,
  saplings: ReadonlyMap<string, string>,
  calculator: ReadonlyMap<string, number>,
  items: ItemIndex,
): FarmingCropRow[] {
  const id = (item: string | null) => (item == null ? null : (items.get(item)?.id ?? null));
  return parsed.map(({ totalXp, ...p }) => {
    const crop = { ...p };
    if (crop.type === 'fruit-tree') {
      const split = fruitXp.get(crop.seed);
      if (!split || !crop.harvestCount)
        throw new Error(`${crop.name}: no XP split on ${TRAINING_PAGE}`);
      crop.plantXp = split.plant;
      crop.checkXp = split.check;
      crop.harvestXp = round(split.harvest / crop.harvestCount);
    }
    const sum = round(
      crop.plantXp + (crop.checkXp ?? 0) + (crop.harvestXp ?? 0) * (crop.harvestCount ?? 0),
      2,
    );
    if (totalXp != null && Math.abs(sum - totalXp) > 0.11)
      throw new Error(`${crop.name}: XP parts make ${sum}, the table's total is ${totalXp}`);
    const counted = calculator.get(crop.seed) ?? null;
    if (crop.seedsPerPatch != null && counted != null && crop.seedsPerPatch !== counted)
      throw new Error(`${crop.name}: ${crop.seedsPerPatch} seeds, the calculator says ${counted}`);
    const sapling = crop.sapling ?? saplings.get(crop.seed) ?? null;
    return {
      id: slugify(crop.name),
      name: crop.name,
      type: crop.type,
      level: crop.level,
      seed: crop.seed,
      seedItemId: id(crop.seed),
      seedsPerPatch: crop.seedsPerPatch ?? counted,
      sapling,
      saplingItemId: id(sapling),
      payment: crop.payment.map((i): ItemQty => resolveItem(items, i.item, i.quantity)),
      protectionNote: crop.protectionNote,
      protectedBy: crop.protectedBy,
      plantXp: crop.plantXp,
      checkXp: crop.checkXp,
      harvestXp: crop.harvestXp,
      harvestCount: crop.harvestXp == null ? null : crop.harvestCount,
      growthStages: crop.growthStages,
      stageMinutes: crop.stageMinutes,
      produce: crop.produce,
      produceItemId: id(crop.produce),
      wikiPage: crop.wikiPage,
    };
  });
}

export function validateCrops({ crops }: FarmingCropsSnapshot): string[] {
  const errors = duplicates('crop', crops);
  for (const type of [...SEED_PAGES.map((p) => p.type), ...Object.values(SPECIAL_SEED_SECTIONS)])
    if (!crops.some((c) => c.type === type)) errors.push(`crops: no ${type} crops`);
  for (const c of crops) {
    if (!validLevel(c.level)) errors.push(`${c.name}: level ${c.level}`);
    if (c.growthStages < 1 || c.stageMinutes < 1) errors.push(`${c.name}: no growth time`);
    if (c.plantXp + (c.checkXp ?? 0) + (c.harvestXp ?? 0) <= 0) errors.push(`${c.name}: no XP`);
    if (c.payment.some((p) => p.quantity < 1)) errors.push(`${c.name}: payment without a quantity`);
    if (['tree', 'fruit-tree', 'hardwood'].includes(c.type) && !c.sapling)
      errors.push(`${c.name}: no sapling`);
    for (const s of [c.name, c.seed, c.protectionNote, c.produce ?? '', c.sapling ?? ''])
      if (MARKUP.test(s)) errors.push(`${c.name}: wiki markup left in "${s}"`);
  }
  return errors;
}

/* ---------- requirements ---------- */

/** What tells quests and diaries apart from other links. */
export interface ReqIndex {
  quests: ReadonlySet<string>;
  /** Diary areas, e.g. "Kourend & Kebos". */
  diaryAreas: readonly string[];
}
const NO_REQS = (): FarmingRequirements => ({ skills: [], quests: [], diaries: [], other: [] });
export const hasReqs = (r: FarmingRequirements) =>
  r.skills.length + r.quests.length + r.diaries.length + r.other.length > 0;

const TIERS = ['easy', 'medium', 'hard', 'elite'];

/** "Elite Morytania Diary", "Medium Falador" and "Elite tier of the Falador Diary" -> tier ids. */
export function diariesIn(words: string, areas: readonly string[]): string[] {
  const out: string[] = [];
  for (const area of areas) {
    const first = area.split(' ')[0]!;
    const m =
      new RegExp(`\\b(${TIERS.join('|')})\\s+(?:tier of the\\s+)?${first}\\b`, 'i').exec(words) ??
      new RegExp(`\\b${first}\\s+(${TIERS.join('|')})\\s+Diary`, 'i').exec(words);
    if (m) out.push(`${slugify(area)}-${m[1]!.toLowerCase()}`);
  }
  return out;
}

/** Skill levels, quests and diaries named in a piece of wikitext. */
export function parseReqs(wikitext: string, index: ReqIndex): FarmingRequirements {
  const words = plain(expandScp(unmarked(wikitext)));
  const skills = new Map<string, FarmingRequirements['skills'][number]>();
  for (const m of words.matchAll(/\b(\d{1,2})\s+([A-Z][a-z]+)|\b([A-Z][a-z]+)\s+(\d{1,2})\b/g)) {
    const skill = toSkillId(m[2] ?? m[3]);
    const level = Number(m[1] ?? m[4]);
    if (skill && validLevel(level)) skills.set(skill, { skill, level });
  }
  const partial = /\b(partial|started|start)\b/i.test(words);
  return {
    skills: [...skills.values()],
    quests: linkTargets(wikitext)
      .filter((t) => index.quests.has(t))
      .map((name) => ({ name, partial })),
    diaries: diariesIn(words, index.diaryAreas),
    other: [],
  };
}

/** Both sets together, without repeats. A finished quest covers a started one. */
export function mergeReqs(a: FarmingRequirements, b: FarmingRequirements): FarmingRequirements {
  const skills = new Map(a.skills.map((s) => [s.skill, s]));
  for (const s of b.skills) if ((skills.get(s.skill)?.level ?? 0) < s.level) skills.set(s.skill, s);
  const quests = new Map(a.quests.map((q) => [q.name, q]));
  for (const q of b.quests)
    quests.set(q.name, {
      name: q.name,
      partial: q.partial && (quests.get(q.name)?.partial ?? true),
    });
  return {
    skills: [...skills.values()],
    quests: [...quests.values()],
    diaries: [...new Set([...a.diaries, ...b.diaries])],
    other: [...new Set([...a.other, ...b.other])],
  };
}

type GuidePage = typeof TRAINING_PAGE | typeof RUNS_PAGE | typeof GLIDER_PAGE | typeof BALLOON_PAGE;
interface AccessRule {
  page: GuidePage;
  /** Must match one line of the page; the requirement is read from that line. */
  line: RegExp;
  applies: (p: { type: string; location: string; region: string }) => boolean;
  /** Reads the part of the line that the app cannot check. */
  other?: RegExp;
}
const at = (place: string) => (p: { location: string }) => p.location.includes(place);

/** Requirements that the patch tables leave out, and the line of the Wiki that states each. */
export const ACCESS_RULES: readonly AccessRule[] = [
  {
    page: TRAINING_PAGE,
    line: /^\*\[\[Morytania\]\]: Completed \[\[Priest in Peril\]\]/,
    applies: (p) => p.region === 'Morytania' && !at('Harmony Island')(p),
  },
  {
    page: TRAINING_PAGE,
    line: /^\*\[\[Harmony Island\]\]: Started /,
    applies: (p) => p.type === 'allotment' && at('Harmony Island')(p),
  },
  {
    page: TRAINING_PAGE,
    line: /^\*\[\[Hosidius\]\]: Visit Kourend/,
    applies: at('Hosidius'),
    other: /Visit Kourend at least once/,
  },
  {
    page: TRAINING_PAGE,
    line: /^\*\[\[Farming Guild\]\]: 45 Farming/,
    applies: at('Farming Guild'),
  },
  {
    page: RUNS_PAGE,
    line: /^\*Level .* to access the fruit tree and celastrus tree patches in the \[\[Farming Guild\]\]/,
    applies: (p) => p.type === 'celastrus-tree' && at('Farming Guild')(p),
  },
  {
    page: TRAINING_PAGE,
    line: /^\*\[\[Weiss\]\]: Completed /,
    applies: at('Weiss'),
  },
  {
    page: TRAINING_PAGE,
    line: /^\*\[\[Prifddinas\]\]: Completion of /,
    applies: at('Prifddinas'),
  },
  {
    page: TRAINING_PAGE,
    line: /^\*.*\[\[Children of the Sun\]\] to access the patches in \[\[Varlamore\]\]/,
    applies: (p) => p.region === 'Varlamore',
  },
  {
    page: RUNS_PAGE,
    line: /^\*Partial completion of .*\[\[Mourning's End Part I\]\] for access to the fruit tree patch in \[\[Lletya\]\]/,
    applies: at('Lletya'),
  },
  {
    page: RUNS_PAGE,
    line: /^\*Completion of .*\[\[Bone Voyage\]\] to access \[\[Fossil Island\]\]/,
    applies: (p) => at('Fossil Island')(p) || at('Underwater')(p),
  },
];

/** What a network, or an item without a page of its own, needs first, and the line that says so. */
const UNLOCK_LINES: readonly {
  name: string;
  page: AccessRule['page'];
  line: RegExp;
  other?: RegExp;
}[] = [
  {
    name: 'Magic secateurs',
    page: RUNS_PAGE,
    line: /^\*Completion of .*\[\[Fairytale I - Growing Pains\]\] for \[\[magic secateurs\]\]/,
  },
  {
    name: 'Quetzal whistle',
    page: RUNS_PAGE,
    line: /^\*Completing 10 \[\[Hunters' Rumours\]\]/,
    other: /Completing 10 Hunters' Rumours/,
  },
  {
    name: 'Spirit tree',
    page: TRAINING_PAGE,
    line: /^\*.*\[\[Tree Gnome Village\]\] and .*\[\[The Grand Tree\]\] for access to \[\[spirit tree\]\]s/,
  },
  {
    name: 'Fairy ring',
    page: TRAINING_PAGE,
    line: /^\*\*Alternatively, started .*\[\[Fairytale II - Cure a Queen\]\] for access to \[\[fairy rings\]\]/,
  },
  {
    name: 'Quetzal Transport System',
    page: TRAINING_PAGE,
    line: /\[\[Twilight's Promise\]\] to access the Quetzal Transport System/,
  },
  {
    name: 'Gnome glider',
    page: GLIDER_PAGE,
    line: /^'''Gnome gliders''' are .* available after completing \[\[The Grand Tree\]\]/,
  },
  {
    name: 'Balloon transport system',
    page: BALLOON_PAGE,
    line: /^The '''Balloon Transport System''' .* unlocked during \[\[Enlightened Journey\]\]/,
  },
];

export type GuidePages = Readonly<Record<AccessRule['page'], string>>;

function readLine(
  pages: GuidePages,
  { page, line, other }: Pick<AccessRule, 'page' | 'line' | 'other'>,
  index: ReqIndex,
): FarmingRequirements {
  const found = pages[page].split('\n').find((l) => line.test(l));
  if (found == null) throw new Error(`${page}: no line matches ${line}`);
  // [[Ghost Ahoy|Ghosts Ahoy]] links through a redirect; its label is the quest's name.
  const labelled = found.replace(LINK, (all, target: string, label?: string) =>
    !index.quests.has(pageName(target)) && label && index.quests.has(label) ? `[[${label}]]` : all,
  );
  const reqs = parseReqs(labelled, index);
  if (other) reqs.other.push(must(plain(found), other, page));
  if (!hasReqs(reqs)) throw new Error(`${page}: no requirement in "${found.slice(0, 80)}"`);
  return reqs;
}

export function parseUnlocks(
  pages: GuidePages,
  index: ReqIndex,
): FarmingRunSetupSnapshot['unlocks'] {
  return UNLOCK_LINES.map((u) => ({ name: u.name, requirements: readLine(pages, u, index) }));
}

/* ---------- transport ---------- */

/** What a linked page is: an item to carry, a teleport spell, or neither. */
export interface LinkedPage {
  title: string;
  text: string;
}
export type LinkedPages = ReadonlyMap<string, LinkedPage>;

/** Pages that list an item's versions instead of being an item page. */
const ITEM_FAMILIES = new Set(['Quetzal whistle', 'Fremennik sea boots']);
/** Linked in a bullet, but not what makes the trip. */
const NOT_CARRIED = new Set(['Scroll of Redirection', 'Coins', 'Saltpetre']);
const NETWORKS = [
  'Fairy ring',
  'Spirit tree',
  'Quetzal Transport System',
  'Balloon transport system',
  'Gnome glider',
  'Charter ship',
  'Canoe',
  'Lovakengj Minecart Network',
];
/** "Fairy Rings" and "Spirit Tree (Farming)" -> the network's name. */
const networkOf = (title: string): string | null =>
  NETWORKS.find(
    (n) =>
      title
        .toLowerCase()
        .replace(/ \(farming\)$/, '')
        .replace(/s$/, '') === n.toLowerCase(),
  ) ?? null;
const isItem = (p: LinkedPage | undefined) =>
  !!p && /\{\{\s*Infobox (Item|Bonuses)\b/i.test(p.text);
const isSpell = (p: LinkedPage | undefined) =>
  !!p && /\{\{\s*Infobox Spell\b/i.test(p.text) && /\{\{\s*RuneReq\b/i.test(p.text);

export const tabletTitles = (spell: string): string[] => [
  `${spell.replace(/ Teleport$/, ' teleport')} (tablet)`,
  `${spell.charAt(0)}${spell.slice(1).toLowerCase()} (tablet)`,
];

/** Titles to fetch before the transport bullets can be read. */
export function transportTitles(cells: readonly string[]): string[] {
  const out = new Set<string>();
  for (const line of cells.flatMap((c) => c.split('\n')))
    for (const t of linkTargets(line)) {
      out.add(t);
      if (/ Teleport$/.test(t)) for (const tablet of tabletTitles(t)) out.add(tablet);
      if (/house (portal|tab)|redirected/i.test(line)) out.add(`${t} teleport`);
    }
  return [...out];
}

const readable = (cell: string) =>
  expandScp(cell.replace(/\{\{\s*NoCoins\s*\|\s*([\d,]+)\s*\}\}/gi, '$1'));
// A whole link, which may have brackets in its title, or a bracketed aside.
const BRACKETS = /\[\[[^\]]*\]\]|\(((?:[^()[\]]|\[\[[^\]]*\]\])*)\)/g;
const withoutBrackets = (s: string) =>
  s.replace(BRACKETS, (all) => (all.startsWith('[[') ? all : ' '));
const bracketed = (s: string) => [...s.matchAll(BRACKETS)].flatMap((m) => m[1] ?? []);

export interface BalloonRoute {
  destination: string;
  log: string;
  requirements: FarmingRequirements;
}

/** The log and Firemaking level for each balloon route, from the page's two tables. */
export function parseBalloonRoutes(wikitext: string): BalloonRoute[] {
  const tables = parseGridTables(
    extractFootnotes(wikitext).text.replace(/^\{\|class/gm, '{| class'),
    BALLOON_PAGE,
  );
  const headed = (name: string) =>
    tables.find((t) => t.headers[0]?.some((h) => text(h).startsWith(name)));
  const routes = headed('Logs required');
  const uses = headed('Log type');
  if (!routes || !uses) throw new Error(`${BALLOON_PAGE}: expected two route tables`);
  const place = (cell: string) => linkTargets(cell)[0] ?? '';
  return routes.rows.map((row) => {
    const destination = place(row[0]!);
    const use = uses.rows.find((r) => place(r[0]!) === destination);
    const log = /\{\{\s*plinkt\s*\|\s*([^{}|]+)/i.exec(use?.[1] ?? '')?.[1];
    const level = Number(/^\d+/.exec(text(row[2]!))?.[0]);
    if (!destination || !log || !validLevel(level))
      throw new Error(`${BALLOON_PAGE}: cannot read the route to "${destination}"`);
    return {
      destination,
      log: pageName(log),
      requirements: {
        ...NO_REQS(),
        skills: [{ skill: 'firemaking', level }],
        // Taverley and Entrana come with the quest; the rest are unlocked one by one.
        other: /for unlock/.test(text(row[1]!)) ? [`Balloon route to ${destination} unlocked`] : [],
      },
    };
  });
}

export function parseTransport(
  cell: string,
  pages: LinkedPages,
  index: ReqIndex,
  where: string,
): FarmingTransportRow[] {
  return unmarked(cell)
    .split('\n')
    .map((l) => l.replace(/^\s*\*+\s*/, '').trim())
    .filter(Boolean)
    .map((raw) => {
      const line = readable(raw);
      const [words] = parseBullets(line, where);
      if (!words) throw new Error(`${where}: empty teleport line`);
      const main = withoutBrackets(line);
      // "Teleport to Karamja (amulet of glory)" only names the item in its brackets.
      const aside = bracketed(line)
        .filter((b) => !/\b(requires?|costs?)\b/i.test(b))
        .join(' ');
      const read = (part: string) => {
        const targets = linkTargets(part);
        const items = targets.flatMap((t) => {
          const page = pages.get(t);
          const title = page?.title ?? t;
          return !NOT_CARRIED.has(title) && (ITEM_FAMILIES.has(title) || isItem(page))
            ? [title]
            : [];
        });
        // [[Quetzal Transport System|Quetzal whistle]]: the label is what is carried.
        const labels = [...part.matchAll(LINK)].flatMap((m) =>
          m[2] && ITEM_FAMILIES.has(m[2]) ? [m[2]] : [],
        );
        const spell = targets.find((t) => isSpell(pages.get(t)));
        return {
          items: [...new Set([...items, ...labels])],
          spell: spell ? pages.get(spell)!.title : null,
          networks: [...new Set(targets.flatMap((t) => networkOf(t) ?? []))],
        };
      };
      const found = read(main);
      if (!found.items.length && !found.spell && !found.networks.length)
        found.items = read(aside).items;
      // Some lines name a network without linking it.
      const plainly = NETWORKS.find((n) => words.toLowerCase().startsWith(n.toLowerCase()));
      if (plainly && !found.networks.length) found.networks = [plainly];
      // A house tablet moved with a scroll of redirection has a page of its own.
      const place = `${linkTargets(main)[0]} teleport`;
      const tablet = /redirected|house tab/i.test(line);
      if (tablet) found.items = isItem(pages.get(place)) ? [place] : [];
      const reqs = bracketed(line).map((b) => parseReqs(b, index));
      return {
        text: words,
        ...found,
        requirements: [
          ...reqs,
          // "if house located in Taverley": the app does not know where the house is.
          ...[...words.matchAll(/if house located in (\w+)/g)].map((m) => ({
            ...NO_REQS(),
            other: [`A house in ${m[1]}`],
          })),
          // The Wiki names no town for the tablet, so there is no item to list.
          ...(tablet && !found.items.length && !found.spell
            ? [{ ...NO_REQS(), other: ['A redirected house tablet'] }]
            : []),
        ].reduce(mergeReqs, NO_REQS()),
      };
    });
}

/** The text above a page's first heading, or its first paragraph, without anything in brackets. */
function intro(wikitext: string, end: RegExp = /\n==|\n\n/): string {
  const prose = wikitext.slice(Math.max(0, wikitext.indexOf("'''"))).split(end)[0]!;
  return withoutBrackets(prose);
}

/** Quests an item or spell comes from, in the words its page uses for that. */
function questsFor(wikitext: string, index: ReqIndex, end?: RegExp): string[] {
  const says =
    /\b(?:completion of|completing|quest item\]\]s? reward in|acquired in|completed the|\bquest\]?\]? (?=\[\[)|quest item\]\] in)(?: the| quest| \[\[quest\]\])*\s*\[\[([^\]|]+)/gi;
  const box = /\|\s*quest\s*=\s*\[\[([^\]|]+)/.exec(wikitext)?.[1];
  const named = [
    ...(box ? [box] : []),
    ...[...intro(wikitext, end).matchAll(says)].map((m) => m[1]!),
  ];
  return [...new Set(named.map(pageName))].filter((q) => index.quests.has(q));
}

/** Whether an item can be bought, and what has to be done to own it when it cannot. */
export function parseCarried(name: string, pages: LinkedPages, index: ReqIndex): FarmingCarriedRow {
  const page = [...pages.values()].find((p) => p.title === name);
  const says = (field: string) =>
    new RegExp(`\\|\\s*${field}1?\\s*=\\s*Yes\\b`, 'i').test(page?.text ?? '');
  const tradeable = says('tradeable');
  const requirements = NO_REQS();
  if (page && !tradeable) {
    const opening = intro(page.text);
    requirements.quests = questsFor(page.text, index).map((q) => ({ name: q, partial: false }));
    // The royal seed pod comes from a quest; a diary only improves it.
    if (requirements.quests.length === 0)
      requirements.diaries = diariesIn(plain(opening), index.diaryAreas);
    const skill = toSkillId(/^(\w+) cape$/.exec(name)?.[1]);
    if (skill && /level 99/.test(plain(page.text))) requirements.skills.push({ skill, level: 99 });
  }
  return { name, tradeable, stackable: says('stackable'), requirements };
}

/** Level, spellbook, runes and tablet of a teleport spell, from its page. */
export function parseSpell(name: string, pages: LinkedPages, index: ReqIndex): FarmingSpellRow {
  const page = [...pages.values()].find((p) => p.title === name);
  const body = page && templateBody(page.text, 'Infobox Spell');
  const runes = body && templateBody(body, 'RuneReq');
  const level = parseNumber(/\|\s*level\s*=\s*(\d+)/.exec(body ?? '')?.[1]);
  const spellbook = /\|\s*spellbook\s*=\s*([A-Za-z]+)/.exec(body ?? '')?.[1];
  if (!runes || !validLevel(level) || !spellbook) throw new Error(`${name}: cannot read the spell`);
  return {
    name,
    magicLevel: level,
    spellbook,
    runes: [...runes.matchAll(/\|\s*([A-Z][a-z]+)\s*=\s*(\d+)/g)].map((m) => ({
      item: `${m[1]} rune`,
      quantity: Number(m[2]),
    })),
    quests: questsFor(page!.text, index, /\n==/),
    tablet:
      tabletTitles(name).flatMap((t) => (isItem(pages.get(t)) ? [pages.get(t)!.title] : []))[0] ??
      null,
  };
}

/* ---------- patches ---------- */

/**
 * The patch tables are templates too: rows sit in `{{#if:{{{herb|}}}||row}}`. Without parameters
 * every row shows, so each call is replaced by its "else" text and `{{!}}` by a pipe.
 */
export function unwrapConditions(wikitext: string): string {
  let out = wikitext;
  for (let guard = 0; guard < 100; guard++) {
    const start = out.search(/\{\{#if(?:eq)?:/);
    if (start < 0) return out.replace(/\{\{!\}\}/g, '|');
    const isEq = out.startsWith('{{#ifeq:', start);
    const body = templateBody(out.slice(start), isEq ? '#ifeq:' : '#if:');
    const end = closing(out, start);
    if (end < 0) throw new Error('unclosed {{#if}}');
    const parts = splitParams(body ?? out.slice(start + 2, end - 2));
    out = out.slice(0, start) + parts.slice(isEq ? 3 : 2).join('|') + out.slice(end);
  }
  throw new Error('too many {{#if}} calls');
}
/** Index just past the `}}` that closes the call opening at `start`, or -1. */
function closing(s: string, start: number): number {
  let depth = 0;
  for (const m of s.slice(start).matchAll(/\{\{|\}\}/g)) {
    depth += m[0] === '{{' ? 1 : -1;
    if (depth === 0) return start + m.index + 2;
  }
  return -1;
}

export interface ParsedPatch {
  type: string;
  typeName: string;
  location: string;
  region: string;
  count: number;
  gardener: string | null;
  plantLevel: number | null;
  requirements: FarmingRequirements;
  transportCell: string;
  bonuses: FarmingPatchBonus[];
  wikiPage: string;
}

/** The tables that list patches, each with the heading above it. */
function patchTables(wikitext: string, where: string) {
  const { text: lifted, notes } = extractFootnotes(unwrapConditions(wikitext));
  // One row stops at its map: give it the empty League region the others have.
  const padded = lifted.replace(/(\n\|\{\{Map\|[^\n]*\}\}\n)(?=\|[-}])/g, '$1|\n');
  return headedParts(padded).flatMap(({ heading, body }) =>
    parseGridTables(body, `${where}: ${heading}`)
      .map((t) => grid(t, where))
      .filter((g) => g.columns.includes('Closest teleport'))
      .map((g) => ({ heading, g, notes })),
  );
}

interface PlaceFacts {
  location: string;
  gardener: string | null;
  count: number | null;
  requirements: FarmingRequirements;
}

/** "[[Weiss]]<br/>''Gardener: [[Boulder]]''\n(The [[Fire of Nourishment]] must be built)". */
export function parsePlace(cell: string, index: ReqIndex, where: string): PlaceFacts {
  const raw = expandScp(unmarked(cell));
  const gardener = /Gardeners?:\s*(.*?)(?=<br|\n|''|$)/.exec(raw)?.[1];
  const location = plain(raw.split(/<br\s*\/?>|\n/)[0]!);
  if (!location) throw new Error(`${where}: no location`);
  let count: number | null = null;
  let requirements = NO_REQS();
  for (const b of bracketed(raw.replace(/<br\s*\/?>/g, ' '))) {
    if (/\|/.test(b) && !b.includes('[[')) continue; // part of a page title, "(Farming Guild)|Alan"
    const n = /^(\d+) (?:patch(?:es)?|nurseries)$/.exec(b.trim());
    if (n) {
      count = Number(n[1]);
      continue;
    }
    const reqs = parseReqs(b, index);
    if (hasReqs(reqs)) requirements = mergeReqs(requirements, reqs);
    else if (/\b(must|require[sd]?)\b/i.test(b)) requirements.other.push(plain(b));
  }
  const name = gardener == null ? null : plain(gardener);
  return { location, gardener: !name || name === 'None' ? null : name, count, requirements };
}

export function parseBonuses(lines: readonly string[], index: ReqIndex): FarmingPatchBonus[] {
  return lines.map((line) => {
    const words = plain(line);
    const reqs = parseReqs(line, index);
    // A percentage is the bonus, not a level.
    reqs.skills = [];
    if (!hasReqs(reqs)) {
      const when = /\b(?:upon|after)\s+(.*?)\.?$/.exec(words)?.[1];
      if (when) reqs.other.push(when.charAt(0).toUpperCase() + when.slice(1));
    }
    return { text: words, diseaseFree: /disease-free/i.test(words), requirements: reqs };
  });
}
const bullets = (cell: string) =>
  cell
    .split('\n')
    .map((l) => l.replace(/^\s*\*+\s*/, '').trim())
    .filter(Boolean);

/** The allotment, flower and herb table: one row per patch type at each location. */
export function parseAllotmentPatches(wikitext: string, index: ReqIndex): ParsedPatch[] {
  const where = ALLOTMENT_PATCHES_PAGE;
  // The page's only heading takes a parameter, so give it a plain one.
  const tables = patchTables(`==Patches==\n${wikitext.slice(wikitext.indexOf('{|'))}`, where);
  if (tables.length !== 1) throw new Error(`${where}: ${tables.length} patch tables, expected 1`);
  const { g } = tables[0]!;
  const f = finder(g, where);
  return g.rows.flatMap((row, i) => {
    const label = `${where}: row ${i + 1}`;
    const place = parsePlace(f.cell(row, /^Location$/), index, label);
    const lines = bullets(f.cell(row, /^Bonus$/));
    return bullets(f.cell(row, /^Types$/)).map((line) => {
      const typeName = plain(line).replace(/^Two /, '');
      const type = slugify(typeName);
      if (!['allotment', 'flower', 'herb'].includes(type))
        throw new Error(`${label}: unknown patch type "${typeName}"`);
      const others = ['allotment', 'herb', 'flower'].filter((t) => t !== type);
      return {
        type,
        typeName,
        location: place.location,
        region: regionOf(f.cell(row, /^Leagues? region$/)),
        count: /^Two /.test(plain(line)) ? 2 : 1,
        gardener: place.gardener,
        plantLevel: null,
        requirements: place.requirements,
        transportCell: f.cell(row, /^Closest teleport$/),
        // "15% extra herb yield" says nothing about the allotments beside it.
        bonuses: parseBonuses(
          lines.filter((l) => !others.some((t) => new RegExp(`\\b${t}\\b`, 'i').test(plain(l)))),
          index,
        ),
        wikiPage: `${typeName} patch`,
      };
    });
  });
}
const regionOf = (cell: string) =>
  /\{\{\s*LeagueRegion\s*\|\s*([^{}|]+)/i.exec(cell)?.[1]?.trim() ?? '';

/** A page with one table of one patch type. */
export function parsePatchPage(
  wikitext: string,
  { page, type, typeName }: (typeof PATCH_PAGES)[number],
  index: ReqIndex,
): ParsedPatch[] {
  const heading = `==${typeName}==\n`;
  const tables = patchTables(heading + wikitext.slice(wikitext.indexOf('{|')), page);
  if (tables.length !== 1) throw new Error(`${page}: ${tables.length} patch tables, expected 1`);
  const { g, notes } = tables[0]!;
  const f = finder(g, page);
  return g.rows.map((row, i) => {
    const cell = f.cell(row, /^Location$/);
    const place = parsePlace(cell, index, `${page}: row ${i + 1}`);
    return {
      type,
      typeName,
      location: place.location,
      region: regionOf(f.cell(row, /^Leagues? region$/)),
      count: place.count ?? 1,
      gardener: place.gardener,
      plantLevel: null,
      requirements: place.requirements,
      transportCell: f.cell(row, /^Closest teleport$/),
      bonuses: parseBonuses(
        notesIn(cell, notes).map((n) => n.text),
        index,
      ),
      wikiPage: type === 'spirit-tree' ? 'Spirit Tree (Farming)' : `${typeName} patch`,
    };
  });
}

/** Headings whose tables have no "Patch" column. */
const SPECIAL_HEADINGS: Readonly<Record<string, { typeName: string; wikiPage: string }>> = {
  'Hardwood tree patches': { typeName: 'Hardwood tree', wikiPage: 'Special patches' },
  'Calquat tree patches': { typeName: 'Calquat tree', wikiPage: 'Calquat tree' },
  'Cactus patches': { typeName: 'Cactus', wikiPage: 'Cactus (Farming)' },
  'Belladonna patches': { typeName: 'Belladonna', wikiPage: 'Belladonna' },
};

export function parseSpecialPatches(wikitext: string, index: ReqIndex): ParsedPatch[] {
  const where = SPECIAL_PATCHES_PAGE;
  return patchTables(wikitext, where).flatMap(({ heading, g }) => {
    const f = finder(g, `${where}: ${heading}`);
    const own = f.has(/^Patch$/);
    if (!own && !SPECIAL_HEADINGS[heading])
      throw new Error(`${where}: unknown section "${heading}"`);
    return g.rows.map((row, i) => {
      const label = `${where}: ${heading}: row ${i + 1}`;
      const patchCell = own ? f.cell(row, /^Patch$/) : '';
      const { typeName, wikiPage } = own
        ? { typeName: plain(patchCell), wikiPage: linkTargets(patchCell)[0] ?? 'Special patches' }
        : SPECIAL_HEADINGS[heading]!;
      const levels = f.has(/^Level$/)
        ? [...text(f.cell(row, /^Level$/)).matchAll(/\d+/g)].map((m) => Number(m[0]))
        : [];
      const place = parsePlace(f.cell(row, /^Location$/), index, label);
      return {
        type: slugify(typeName),
        typeName,
        location: place.location,
        region: regionOf(f.cell(row, /^Leagues? region$/)),
        count: place.count ?? 1,
        gardener: place.gardener,
        plantLevel: levels.length ? Math.min(...levels) : null,
        requirements: place.requirements,
        transportCell: f.cell(row, /^Closest teleport$/),
        bonuses: [],
        wikiPage,
      };
    });
  });
}

/** Seed -> sapling, from the "Seed/Sapling" cells of the special patch tables. */
export function parseSpecialSaplings(wikitext: string): Map<string, string> {
  const out = new Map<string, string>();
  const pair =
    /\{\{\s*plink\s*\|\s*([^{}|]+)\}\}\/\s*<br\s*\/?>\s*\{\{\s*plink\s*\|\s*([^{}|]+ sapling)\}\}/gi;
  for (const m of wikitext.matchAll(pair)) out.set(pageName(m[1]!), pageName(m[2]!));
  if (out.size === 0) throw new Error(`${SPECIAL_PATCHES_PAGE}: no saplings`);
  return out;
}

export function buildPatches(
  parsed: readonly ParsedPatch[],
  guides: GuidePages,
  linked: LinkedPages,
  balloons: readonly BalloonRoute[],
  crops: readonly FarmingCropRow[],
  index: ReqIndex,
): Pick<FarmingPatchesSnapshot, 'patches' | 'spells' | 'carried'> {
  const rules = ACCESS_RULES.map((r) => ({ ...r, reqs: readLine(guides, r, index), used: false }));
  // "East of Port Sarim" -> "Port Sarim": places whose spirit tree the player has to grow.
  const grownTrees = parsed
    .filter((p) => p.type === 'spirit-tree')
    .map((p) => p.location.replace(/^.*?\b(?:of(?: the)?|South-east)\s+/, ''));
  const patches = parsed.map((p): FarmingPatchRow => {
    let requirements = p.requirements;
    for (const r of rules) {
      if (!r.applies(p)) continue;
      r.used = true;
      requirements = mergeReqs(requirements, r.reqs);
    }
    const own = crops.filter(
      (c) =>
        c.type === p.type || slugify(c.name) === p.type || c.type === p.type.replace(/-tree$/, ''),
    );
    const plantLevel = p.plantLevel ?? (own.length ? Math.min(...own.map((c) => c.level)) : null);
    if (plantLevel == null) throw new Error(`${p.typeName}: no crop gives its level`);
    const id = `${p.type}-${slugify(p.location)}`;
    const transport = parseTransport(p.transportCell, linked, index, id);
    for (const t of transport) {
      const place = grownTrees.find((name) => t.text.includes(name));
      if (t.networks.includes('Spirit tree') && place)
        t.requirements.other.push(`Your own spirit tree: ${place}`);
      if (t.networks.includes('Balloon transport system')) {
        // The Grand Tree's balloon is the one the run guide takes to the Gnome Stronghold.
        const at = `${t.text} ${p.location.replace('Gnome Stronghold', 'Grand Tree')}`;
        const route = balloons.find((b) => at.includes(b.destination));
        if (!route) throw new Error(`${id}: no balloon route for "${t.text}"`);
        t.items = [route.log];
        t.requirements = mergeReqs(t.requirements, route.requirements);
      }
    }
    return {
      id,
      type: p.type,
      typeName: p.typeName,
      location: p.location,
      count: p.count,
      gardener: p.gardener,
      plantLevel,
      requirements,
      transport,
      bonuses: p.bonuses,
      wikiPage: p.wikiPage,
    };
  });
  const idle = rules.find((r) => !r.used);
  if (idle) throw new Error(`no patch matches the rule ${idle.line}`);
  const names = new Set(patches.flatMap((p) => p.transport.flatMap((t) => t.spell ?? [])));
  const spells = [...names].sort().map((n) => parseSpell(n, linked, index));
  const carried = new Set([
    ...patches.flatMap((p) => p.transport.flatMap((t) => t.items)),
    ...spells.flatMap((s) => s.tablet ?? []),
  ]);
  return {
    patches,
    spells,
    carried: [...carried].sort().map((n) => parseCarried(n, linked, index)),
  };
}

/** Counts the Wiki states in words, so a lost row is noticed. */
export function validatePatches({ patches, spells }: FarmingPatchesSnapshot): string[] {
  const errors = duplicates('patch', patches);
  const of = (type: string) => patches.filter((p) => p.type === type).length;
  for (const [type, n] of [
    ['herb', 10],
    ['tree', 7],
    ['fruit-tree', 7],
  ] as const)
    if (of(type) < n) errors.push(`patches: ${of(type)} ${type} patches, expected at least ${n}`);
  for (const p of patches) {
    if (!validLevel(p.plantLevel)) errors.push(`${p.id}: level ${p.plantLevel}`);
    if (p.transport.length === 0) errors.push(`${p.id}: no teleports`);
    for (const s of [
      p.location,
      p.typeName,
      p.gardener ?? '',
      ...p.transport.map((t) => t.text),
      ...p.bonuses.map((b) => b.text),
      ...p.requirements.other,
    ])
      if (MARKUP.test(s)) errors.push(`${p.id}: wiki markup left in "${s}"`);
    for (const b of p.bonuses)
      if (!hasReqs(b.requirements)) errors.push(`${p.id}: no condition in "${b.text}"`);
  }
  for (const s of spells) if (s.runes.length === 0) errors.push(`${s.name}: no runes`);
  return errors;
}

/* ---------- runs ---------- */

const RUN_SECTIONS: readonly { id: FarmingRunId; name: string; sections: string[] }[] = [
  { id: 'tree', name: 'Trees', sections: ['Tree run'] },
  { id: 'fruit-tree', name: 'Fruit trees', sections: ['Fruit tree run'] },
  { id: 'herb', name: 'Herbs', sections: ['Herb run', 'Allotment, flower, and herb run'] },
];

/** "Skills necklace(6)", "Coconut;n\\175" and "Ring of wealth (5)" without charges or amounts. */
const bareItem = (s: string) =>
  pageName(
    s
      .replace(/(;n|\\\d+)+/g, '')
      .replace(/\s*\(\d+\)\s*$/, '')
      .trim(),
  );

export function parseRuns(
  runsPage: string,
  guides: { amulet: string; carried: ReadonlySet<string> },
): Pick<FarmingRunSetupSnapshot, 'runs' | 'outfitBonus' | 'notedPayments'> {
  const outfitBonus = Number(
    must(runsPage, /\[\[farmer's outfit\]\][^\n]*?for ([\d.]+)% extra Farming/i, RUNS_PAGE),
  );
  const secateurs = must(
    runsPage,
    /\[\[magic secateurs\]\], which increases the crop yield by (\d+%)/,
    RUNS_PAGE,
  );
  const cape = must(
    runsPage,
    /\[\[Farming cape\]\] [^\n]*?gives (\d+%) increased yield from herb/,
    RUNS_PAGE,
  );
  must(guides.amulet, /crop becomes diseased, dies, or becomes fully grown/, AMULET_PAGE);
  const runs = RUN_SECTIONS.map(({ id, name, sections }): FarmingRunRow => {
    const bodies = sections.map((s) => {
      const body = sectionText(runsPage, s);
      if (body == null) throw new Error(`${RUNS_PAGE}: no "${s}" section`);
      return body;
    });
    const kit = new Set<string>();
    for (const body of bodies) {
      for (const line of body.split('\n'))
        if (/^[*#]/.test(line)) for (const t of linkTargets(line)) kit.add(networkOf(t) ?? t);
      for (const inv of templateBodies(body, 'Inventory'))
        for (const p of splitParams(inv).slice(1))
          if (p.trim() && !p.includes('=')) kit.add(bareItem(p));
    }
    const toolLine = must(bodies[0]!, /^\*A (\[\[rake\]\].*)$/m, `${RUNS_PAGE}: ${sections[0]}`);
    must(bodies[0]!, /weight-reducing clothing/i, `${RUNS_PAGE}: ${sections[0]}`);
    const gear = [
      {
        item: "Farmer's outfit",
        effect: `${outfitBonus}% extra Farming XP`,
        wikiPage: "Farmer's outfit",
      },
      {
        item: 'Graceful outfit',
        effect: 'Run for longer; instead of the farmer’s outfit',
        wikiPage: 'Graceful outfit',
      },
    ];
    if (id === 'herb')
      gear.unshift(
        { item: 'Magic secateurs', effect: `${secateurs} more herbs`, wikiPage: 'Magic secateurs' },
        { item: 'Farming cape', effect: `${cape} more herbs`, wikiPage: 'Farming cape' },
        {
          item: AMULET_PAGE,
          effect: 'Tells you when one patch is diseased, dead or grown',
          wikiPage: AMULET_PAGE,
        },
      );
    return {
      id,
      name,
      kit: [...kit].filter((k) => networkOf(k) === k || guides.carried.has(k)).sort(),
      tools: linkTargets(toolLine.split(/\.(?:\s|$)/)[0]!),
      gear,
    };
  });
  // "Coconut;n\\175" in the tree run's inventory: ;n marks a noted stack.
  const payments = sectionText(runsPage, 'Tree run') ?? '';
  return { runs, outfitBonus, notedPayments: /\|\s*Coconut;n\\\d+/.test(payments) };
}

/** "The farmer takes 200 coins": the tree tables count it as part of each tree's cost. */
export const parseClearCost = (training: string): number =>
  Number(must(training, /Seed Cost, Protection cost and (\d+) coins for removal\./, TRAINING_PAGE));

export function parseFairyRing(
  runsPage: string,
  gliderPage: string,
): Pick<FarmingRunSetupSnapshot, 'fairyRingStaff' | 'noStaffDiary'> {
  must(gliderPage, /is required, unless the \[\[Lumbridge & Draynor Diary#Elite\|/, GLIDER_PAGE);
  return {
    fairyRingStaff: must(runsPage, /\[\[(Dramen staff)\|[^\n]*for \[\[Fairy rings/, RUNS_PAGE),
    noStaffDiary: 'lumbridge-draynor-elite',
  };
}

/** The first bullet list on the leprechaun's page. */
export function parseLeprechaun(wikitext: string): string[] {
  const from = wikitext.search(/can carry various Farming tools/);
  const list = from < 0 ? null : /\n((?:\*[^\n]*\n)+)/.exec(wikitext.slice(from));
  if (!list) throw new Error(`${LEPRECHAUN_PAGE}: no list of stored tools`);
  return [...new Set(list[1]!.split('\n').flatMap(linkTargets))];
}

export function parseBucket(wikitext: string): number {
  must(wikitext, /effectively doubling the use of a single bucket/, BUCKET_PAGE);
  return 2;
}

export function validateRunSetup(s: FarmingRunSetupSnapshot): string[] {
  const errors: string[] = [];
  if (s.runs.length !== RUN_SECTIONS.length) errors.push('run-setup: a run is missing');
  for (const r of s.runs) {
    if (!r.tools.includes('Spade') || !r.tools.includes('Rake'))
      errors.push(`${r.id}: tools are "${r.tools.join(', ')}"`);
    if (r.kit.length < 8) errors.push(`${r.id}: only ${r.kit.length} items in the Wiki's guide`);
  }
  for (const t of ['Rake', 'Spade', 'Seed dibber', 'Bottomless compost bucket', 'Ultracompost'])
    if (!s.leprechaunStores.includes(t)) errors.push(`leprechaun: does not store ${t}`);
  if (s.clearCost < 1 || s.outfitBonus <= 0)
    errors.push('run-setup: clearing cost or outfit bonus');
  if (s.herbsForXp < 1 || s.herbsForProfit < 1) errors.push('run-setup: herb yield');
  if (s.compost.itemId == null) errors.push(`${s.compost.item}: no GE id`);
  return errors;
}

/* ---------- Tithe Farm and contracts ---------- */

export function parseTithePlants(page: string, strategy: string): FarmingTithePlantRow[] {
  const where = TITHE_PAGE;
  const bonus = must(page, /fruit—([\d,]+, [\d,]+, or [\d,]+) experience/, where)
    .split(/, or |, (?=\d)/)
    .map((n) => parseNumber(n));
  const multiple = Number(
    must(page, /bonus experience of (\d+) times the harvest experience/, where),
  );
  const seeds = [...page.matchAll(/^\*\[\[(\w+) seed\]\]s \(\{\{SCP\|Farming\|(\d+)\}\}\)/gm)];
  const section = sectionText(expandScp(strategy), 'Combo method');
  const [table] = section == null ? [] : parseGridTables(section, TITHE_STRATEGY_PAGE);
  if (!table) throw new Error(`${TITHE_STRATEGY_PAGE}: no rates table`);
  const heads = table.headers[0]!.map(text);
  const row = (label: RegExp) => {
    const r = table.rows.find((c) => label.test(text(c[0]!)));
    if (!r) throw new Error(`${TITHE_STRATEGY_PAGE}: no ${label} row`);
    return r;
  };
  if (seeds.length !== 3 || bonus.length !== 3) throw new Error(`${where}: expected three seeds`);
  return seeds.map((m, i) => {
    const name = m[1]!;
    const level = Number(m[2]);
    const col = heads.findIndex((h) => h === `${name} Farming ${level}`);
    const bonusXp = bonus[i];
    if (col < 0 || bonusXp == null) throw new Error(`${where}: no rate or bonus for ${name}`);
    return {
      id: slugify(name),
      name,
      level,
      harvestXp: round(bonusXp / multiple),
      bonusXp,
      xpPerHour: numberOf(row(/^Without/)[col]!, name),
      xpPerHourWithOutfit: numberOf(row(/on deposit and harvest/)[col]!, name),
    };
  });
}

export function parseTithePoints(
  page: string,
  strategy: string,
): Pick<FarmingRewardsSnapshot, 'sackFruit' | 'sackPoints' | 'pointsPerHour'> {
  must(page, /1 point for every third fruit deposited/, TITHE_PAGE);
  must(page, /2 bonus points are awarded to players when they add the 100th fruit/, TITHE_PAGE);
  const m = /Earning (\d+) points by harvesting (\d+) fruits/.exec(page);
  const sackPoints = Number(m?.[1]);
  const sackFruit = Number(m?.[2]);
  if (sackPoints !== Math.floor(sackFruit / 3) + 2)
    throw new Error(`${TITHE_PAGE}: ${sackPoints} points for ${sackFruit} fruit does not add up`);
  return {
    sackFruit,
    sackPoints,
    pointsPerHour: Number(must(strategy, /this grants (\d+) points per hour/, TITHE_STRATEGY_PAGE)),
  };
}

export function parseTitheRewards(wikitext: string): FarmingTitheRewardRow[] {
  const where = `${TITHE_PAGE}: Reward shop`;
  const section = sectionText(wikitext, 'Reward shop');
  if (section == null) throw new Error(`${where}: no section`);
  const lifted = extractFootnotes(section).text;
  // The Wiki greys out ("nohighlight") what is bought again and again.
  const repeat = new Set(
    [...lifted.matchAll(/^\|-\s*class="nohighlight"\n([^\n]*)/gm)].flatMap(
      (m) => /\{\{\s*plink[pt]\s*\|\s*([^{}|]+)/i.exec(m[1]!)?.[1] ?? [],
    ),
  );
  const [table] = parseGridTables(lifted, where);
  if (!table) throw new Error(`${where}: no table`);
  const f = finder(grid(table, where), where);
  const rewards = table.rows.map((row, i) => {
    const label = `${where}: row ${i + 1}`;
    // Two "Rewards" columns: pictures, then the name. {{plinkt}} fills both.
    const nameCell = row[1]!;
    const name = linkTargets(nameCell)[0] ?? /\{\{\s*plinkt\s*\|\s*([^{}|]+)/i.exec(nameCell)?.[1];
    if (!name) throw new Error(`${label}: no reward name`);
    return {
      id: slugify(name),
      name: pageName(name),
      cost: numberOf(f.cell(row, /^Points/), label),
      permanent: !repeat.has(name),
      description: text(f.cell(row, /^Notes$/)),
      wikiPage: pageName(name),
    };
  });
  const stated = parseNumber(
    must(wikitext, /total of ([\d,]+) points required for all untradeable/, where),
  );
  const sum = rewards.reduce((n, r) => n + (r.permanent ? r.cost : 0), 0);
  if (sum !== stated)
    throw new Error(`${where}: permanent rewards cost ${sum}, the page says ${stated}`);
  return rewards;
}

export function parseContracts(wikitext: string): FarmingContractTierRow[] {
  const page = extractFootnotes(wikitext).text;
  const summary = sectionText(page, 'Contract difficulty vs. seed pack tiers') ?? '';
  return ['Easy', 'Medium', 'Hard'].map((name) => {
    const heading = new RegExp(`^====${name} contract tasks \\((\\d+) Farming\\)====$`, 'm').exec(
      page,
    );
    const where = `${CONTRACTS_PAGE}: ${name}`;
    const section = heading && sectionText(page, heading[0].replace(/=/g, ''));
    if (!section) throw new Error(`${where}: no section`);
    // Every header spans two rows, but the second one is empty.
    const flat = section.replace(/^!\s*rowspan="2"\s*\|/gm, '!');
    const [table] = parseGridTables(flat, where);
    if (!table) throw new Error(`${where}: no table`);
    const f = finder(grid(table, where), where);
    const tasks = table.rows.map((row, i) => {
      const label = `${where}: row ${i + 1}`;
      const link = [...f.cell(row, /^Seed$/).matchAll(LINK)].at(-1);
      if (!link) throw new Error(`${label}: no crop`);
      return {
        name: (link[2] ?? link[1]!).trim(),
        level: numberOf(f.cell(row, /^Task Unlock Level$/), label),
        patchType: text(f.cell(row, /^Patch Type$/)),
        packTier: numberOf(f.cell(row, /^Tier$/), label),
      };
    });
    // The summary table counts the tasks behind each seed pack tier.
    const counts = new RegExp(`^! ${name}\\n((?:\\|[^\\n-][^\\n]*\\n)+)`, 'm').exec(summary);
    const stated = [...(counts?.[1] ?? '').matchAll(/(\d+)\s*$/gm)].map((m) => Number(m[1]));
    if (stated.at(-1) !== tasks.length)
      throw new Error(`${where}: ${tasks.length} tasks, the summary says ${stated.at(-1)}`);
    return { id: slugify(name), name, level: Number(heading[1]), tasks };
  });
}

export function parseSeedPacks(wikitext: string): FarmingSeedPackRow[] {
  const where = `${SEED_PACK_PAGE}: Rewards`;
  const section = sectionText(extractFootnotes(wikitext).text, 'Rewards') ?? '';
  // Each row opens with a "!Tier n" header cell; read it as an ordinary cell.
  const [table] = parseGridTables(section.replace(/^!(Tier \d)$/gm, '|$1'), where);
  if (!table) throw new Error(`${where}: no table`);
  const f = finder(grid(table, where), where);
  return table.rows.map((row, i) => {
    const tier = Number(/^Tier (\d)$/.exec(text(f.cell(row, /^Contract$/)))?.[1]);
    if (!tier) throw new Error(`${where}: row ${i + 1} has no tier`);
    const rolls = (pattern: RegExp) => text(f.cell(row, pattern)).replace(/ rolls?$/, '');
    return {
      tier,
      low: rolls(/^Low/),
      medium: rolls(/^Medium/),
      high: rolls(/^High/),
      total: rolls(/^Total$/),
    };
  });
}

export function validateRewards(s: FarmingRewardsSnapshot): string[] {
  const errors = [...duplicates('reward', s.rewards), ...duplicates('tithe plant', s.plants)];
  if (s.seedPacks.length !== 5) errors.push(`seed packs: ${s.seedPacks.length} tiers, expected 5`);
  for (const r of s.rewards) {
    if (!Number.isInteger(r.cost) || r.cost < 1) errors.push(`${r.name}: cost ${r.cost}`);
    if (!r.description || MARKUP.test(r.description)) errors.push(`${r.name}: description`);
  }
  for (const p of s.plants)
    if (!validLevel(p.level) || p.xpPerHourWithOutfit <= p.xpPerHour)
      errors.push(`${p.name}: level or rates`);
  for (const c of s.contracts)
    for (const t of c.tasks)
      if (!validLevel(t.level) || t.level < c.level || t.packTier < 1 || t.packTier > 5)
        errors.push(`${c.name} contract ${t.name}: level ${t.level}, seed pack tier ${t.packTier}`);
  return errors;
}
