/**
 * Pure parsing behind `pnpm sync:construction`. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Contract tiers: three tables on `Mahogany Homes`: the average planks, bars and XP per
 *   contract under "Experience costs" (repeated in three tabs, which must agree), the XP per
 *   hour under "Experience rates", and the level, points and completion XP under "Rewards".
 *   Rewards: the `{{StoreLine}}` rows under "Stock".
 * - House milestones: the tables under "Notable milestones" on `Construction`.
 * - Planks: the "Prices" table on `Sawmill` and the "Cost comparison" table and infobox on
 *   `Plank Make`, which must agree on the sawmill's fee.
 * - Servants: the "Types of servants" table on `Servant`. Its costs per trip are formulas, so
 *   only the wage is stored and the formulas are checked against it.
 * A required cell that cannot be read throws. Grand Exchange prices are joined live.
 */
import type {
  ConstructionContractRewardRow,
  ConstructionContractTierRow,
  ConstructionHomesSnapshot,
  ConstructionMilestoneRow,
  ConstructionMilestoneSection,
  ConstructionMilestonesSnapshot,
  ConstructionPlankMake,
  ConstructionPlankRow,
  ConstructionPlanksSnapshot,
  ConstructionServantRow,
} from '../../src/snapshots/types.js';
import { parseRange } from './agility.js';
import {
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
  slugify,
  toSkillId,
  type ItemIndex,
} from './normalize.js';
import {
  MARKUP,
  extractFootnotes,
  notesIn,
  plain,
  sectionText,
  splitParams,
  unmarked,
  type Footnotes,
} from './runecraft.js';
import { templateBody } from './wikitext.js';
import { namedParams, templateBodies } from './woodcutting.js';

export const HOMES_PAGE = 'Mahogany Homes';
export const CONSTRUCTION_PAGE = 'Construction';
export const SAWMILL_PAGE = 'Sawmill';
export const PLANK_MAKE_PAGE = 'Plank Make';
export const SERVANT_PAGE = 'Servant';
export const HIRING_TEMPLATE = 'Template:Hiring servants';

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
const text = (cell: string) => plain(unmarked(cell));

function section(wikitext: string, heading: string): string {
  const found = sectionText(wikitext, heading);
  if (found == null) throw new Error(`No "${heading}" section`);
  return found;
}

function numberIn(cell: string, where: string): number {
  const n = parseNumber(text(cell));
  if (n == null) throw new Error(`${where}: "${text(cell) || cell}" is not a number`);
  return n;
}

/** `{{coins|1500}}` -> 1500. Throws on a formula or anything else. */
function coinsIn(cell: string, where: string): number {
  const m = /^\{\{\s*coins\s*\|\s*([\d,]+)\s*\}\}$/i.exec(cell.trim());
  const n = m ? parseNumber(m[1]!) : null;
  if (n == null) throw new Error(`${where}: "${cell.trim()}" is not an amount of coins`);
  return n;
}

/** The table's rows by the name in their first cell. Throws when a name repeats. */
function byName(table: GridTable, where: string): Map<string, string[]> {
  const rows = new Map(table.rows.map((r) => [text(r[0]!), r]));
  if (rows.size !== table.rows.length) throw new Error(`${where}: a row's name repeats`);
  return rows;
}

/* ---------- Mahogany Homes ---------- */

/** Replaces `{{#var:x}}` with the value of the page's `{{Var|x|value}}`. Throws on an unset one. */
export function expandVars(wikitext: string): string {
  const vars = new Map(
    [...wikitext.matchAll(/\{\{\s*(?:Var\s*\||#vardefineecho:)\s*(\w+)\s*\|([^{}|]*)\}\}/gi)].map(
      (m) => [m[1]!, m[2]!.trim()],
    ),
  );
  return wikitext.replace(/\{\{\s*#var:\s*(\w+)\s*\}\}/gi, (_m, name: string) => {
    const value = vars.get(name);
    if (value == null) throw new Error(`{{#var:${name}}} is not set on the page`);
    return value;
  });
}

const CONTRACT_HEADERS = [
  'Tier',
  'Item',
  'Item',
  'Average planks (per contract)',
  'Average Steel bar',
  'Average cost (per contract)',
  'Average xp (per contract)',
  'GP/xp',
  'Average xp (Outfit)',
  'GP/xp (with Outfit)',
];
const RATE_HEADERS = [
  'Tier',
  'Estimated XP/hr',
  'Estimated XP/hr (plank sack)',
  'Planks/hr',
  'Planks/hr (plank sack)',
  'Bars/hr',
  'Estimated GP/hr',
  'Estimated GP/hr (plank sack)',
];
const AWARD_HEADERS = [
  'Tier',
  'Construction',
  'Points awarded',
  'Experience awarded',
  "Experience awarded (with carpenter's outfit)",
  'Estimated cost-per-point',
  'Estimated resources-per-point',
];

export type ParsedContractTier = Omit<ConstructionContractTierRow, 'plankItemId'>;

/** The contract tiers, joined by name from the page's three tables. */
export function parseContractTiers(wikitext: string): ParsedContractTier[] {
  const page = expandScp(expandVars(wikitext));

  const where = 'Experience costs';
  const averages = parseGridTables(section(page, where), where).filter(
    (t) => text(t.headers[0]?.[3] ?? '') === CONTRACT_HEADERS[3],
  );
  if (averages.length === 0) throw new Error(`${where}: no table of averages per contract`);
  for (const t of averages) expectHeaders(t.headers[0] ?? [], CONTRACT_HEADERS, where);
  // The three tabs differ only in how planks are paid for.
  const facts = (t: GridTable) =>
    JSON.stringify(t.rows.map((r) => [0, 1, 3, 4, 6, 8].map((c) => r[c]!.trim())));
  if (averages.some((t) => facts(t) !== facts(averages[0]!)))
    throw new Error(`${where}: the tabs disagree on planks, bars or XP`);

  const [rateTable] = parseGridTables(section(page, 'Experience rates'), 'Experience rates');
  const [awardTable] = parseGridTables(section(page, 'Rewards'), 'Rewards');
  if (!rateTable || !awardTable) throw new Error(`${HOMES_PAGE}: no rates or rewards table`);
  expectHeaders(rateTable.headers[0] ?? [], RATE_HEADERS, 'Experience rates');
  expectHeaders(awardTable.headers[0] ?? [], AWARD_HEADERS, 'Rewards');
  const rates = byName(rateTable, 'Experience rates');
  const awards = byName(awardTable, 'Rewards');
  const tiers = byName(averages[0]!, where);
  if (rates.size !== tiers.size || awards.size !== tiers.size)
    throw new Error(`${HOMES_PAGE}: the tables list different tiers`);

  return [...tiers].map(([name, row]) => {
    const at = `Contract tier ${name}`;
    const rate = rates.get(name);
    const award = awards.get(name);
    if (!rate || !award) throw new Error(`${at}: not in every table`);
    const xp = parseRange(text(rate[1]!));
    const sack = parseRange(text(rate[2]!));
    if (!xp || !sack) throw new Error(`${at}: cannot read the XP per hour`);
    return {
      id: slugify(name),
      name,
      level: numberIn(award[1]!, at),
      points: numberIn(award[2]!, at),
      completionXp: numberIn(award[3]!, at),
      plank: parseLinkCell(row[1]!, at).page,
      avgPlanks: numberIn(row[3]!, at),
      avgBars: numberIn(row[4]!, at),
      avgXp: numberIn(row[6]!, at),
      avgXpWithOutfit: numberIn(row[8]!, at),
      xpPerHourLow: xp.low,
      xpPerHourHigh: xp.high,
      sackXpPerHourLow: sack.low,
      sackXpPerHourHigh: sack.high,
    };
  });
}

/** The `{{StoreLine}}` rows under "Stock", in page order. */
export function parseContractRewards(wikitext: string): ConstructionContractRewardRow[] {
  const stock = section(wikitext, 'Stock');
  const head = templateBodies(stock, 'StoreTableHead')[0];
  const columns = head ? namedParams(head, 'StoreTableHead') : null;
  if (columns?.get('currency') !== 'Points' || columns.get('column1') !== 'Notes')
    throw new Error('Stock: not a table priced in points with a Notes column');
  return templateBodies(stock, 'StoreLine').map((body, i) => {
    const params = namedParams(body, `Stock line ${i + 1}`);
    const page = params.get('name');
    const cost = parseNumber(params.get('sell'));
    if (!page || cost == null) throw new Error(`Stock line ${i + 1}: no name or cost`);
    return {
      id: slugify(page),
      name: params.get('displayname') || page,
      cost,
      description: plain(params.get('column1') ?? ''),
      wikiPage: page,
    };
  });
}

export const CONTRACT_BAR = 'Steel bar';

export function buildHomes(
  tiers: readonly ParsedContractTier[],
  items: ItemIndex,
): Pick<ConstructionHomesSnapshot, 'bar' | 'barItemId' | 'tiers'> {
  const id = (name: string) => items.get(name)?.id ?? null;
  return {
    bar: CONTRACT_BAR,
    barItemId: id(CONTRACT_BAR),
    tiers: tiers.map((t) => ({ ...t, plankItemId: id(t.plank) })),
  };
}

/** Ids that repeat, as errors. */
function duplicates(kind: string, rows: readonly { id: string }[]): string[] {
  const seen = new Set<string>();
  return rows.flatMap(({ id }) => {
    const repeat = seen.has(id);
    seen.add(id);
    return repeat ? [`${kind} ${id}: duplicate id`] : [];
  });
}

export function validateHomes({ tiers, rewards }: ConstructionHomesSnapshot): string[] {
  const errors = [...duplicates('tier', tiers), ...duplicates('reward', rewards)];
  if (tiers.length < 4) errors.push(`only ${tiers.length} contract tiers; the Wiki lists 4`);
  if (rewards.length < 8) errors.push(`only ${rewards.length} rewards; the Wiki lists 8`);
  tiers.forEach((t, i) => {
    const where = `tier ${t.id}`;
    if (!validLevel(t.level)) errors.push(`${where}: level ${t.level} is not 1 to 99`);
    if (i > 0 && t.level <= tiers[i - 1]!.level) errors.push(`${where}: levels do not ascend`);
    if (!Number.isInteger(t.points) || t.points < 1) errors.push(`${where}: bad points`);
    if (!(t.avgPlanks > 0) || !(t.avgBars >= 0)) errors.push(`${where}: bad materials`);
    if (!(t.avgXp > t.completionXp) || !(t.avgXpWithOutfit > t.avgXp))
      errors.push(`${where}: the XP figures do not fit together`);
    if (!(t.xpPerHourLow > 0) || !(t.sackXpPerHourLow > 0)) errors.push(`${where}: bad XP/hr`);
  });
  for (const r of rewards) {
    const where = `reward ${r.id}`;
    if (!Number.isInteger(r.cost) || r.cost < 1) errors.push(`${where}: bad cost`);
    if (!r.description) errors.push(`${where}: no description`);
    if (MARKUP.test(`${r.name} ${r.description}`)) errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}

/* ---------- house milestones ---------- */

interface SectionSpec {
  heading: string;
  /** Expected headers; the first two are the picture and the name. */
  headers: string[];
  gives: string;
  materials?: string;
}

const BUILD = ['Item', 'Item', 'Room (Hotspot)', 'Level requirement', 'Experience given'];

/** In this order, which also decides which of two rows with the same name keeps the short id. */
export const MILESTONE_SECTIONS: readonly SectionSpec[] = [
  {
    heading: 'Rooms',
    headers: ['Room', 'Room', 'Level requirement', 'Notable furniture', 'Uses', 'Cost'],
    gives: 'Uses',
    materials: 'Cost',
  },
  {
    heading: 'Teleports',
    headers: [...BUILD, 'Materials', 'Cost (GE)', 'Teleport location'],
    gives: 'Teleport location',
    materials: 'Materials',
  },
  {
    heading: 'Pool',
    headers: [...BUILD, 'Materials', 'Restores', 'GE price'],
    gives: 'Restores',
    materials: 'Materials',
  },
  {
    heading: 'Spellbook altar',
    headers: [...BUILD, 'Materials', 'Switches to', 'GE price'],
    gives: 'Switches to',
    materials: 'Materials',
  },
  {
    heading: 'Shipbuilding',
    headers: ['Item', 'Item', 'Level requirement', 'Uses'],
    gives: 'Uses',
  },
];

/**
 * `72 ({{SCP|Construction}})<small>[67 <ref/>]</small><br />83 ({{SCP|Farming}})`: the levels
 * needed, and in brackets the Construction level that boosts allow.
 */
export function parseMilestoneLevel(
  cell: string,
  notes: Footnotes['notes'],
  where: string,
): Pick<ConstructionMilestoneRow, 'level' | 'boostedLevel' | 'boostNote' | 'otherReqs'> {
  const small = /<small>([\s\S]*?)<\/small>/i.exec(cell);
  const boosted = small ? /^\[\s*(\d+)\s*\]$/.exec(text(small[1]!)) : null;
  if (small && !boosted) throw new Error(`${where}: cannot read the boost "${text(small[1]!)}"`);
  const reqs = unmarked(small ? cell.replace(small[0], '') : cell)
    .split(/<br\s*\/?>/i)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((piece) => {
      const m = /^(\d+)\s*\(\{\{\s*SCP\s*\|([^|{}]+)\}\}\)$/i.exec(piece);
      const skill = m ? toSkillId(m[2]) : null;
      if (!m || !skill) throw new Error(`${where}: cannot read the level "${piece}"`);
      return { skill, level: Number(m[1]) };
    });
  const own = reqs.filter((r) => r.skill === 'construction');
  if (own.length !== 1) throw new Error(`${where}: not exactly one Construction level`);
  return {
    level: own[0]!.level,
    boostedLevel: boosted ? Number(boosted[1]) : null,
    boostNote: small
      ? notesIn(small[1]!, notes)
          .map((n) => n.text)
          .join(' ')
      : '',
    otherReqs: reqs.filter((r) => r.skill !== 'construction'),
  };
}

/** Templates `plain` turns into words, once coins and fairy ring codes are written out. */
const WORD_TEMPLATES = /^(plink|plinkp)$/i;

/** The bullets of a cell as plain text, or the whole cell when it has none. */
export function parseBullets(cell: string, where: string): string[] {
  const words = unmarked(cell)
    .replace(/\{\{\s*coins\s*\|\s*([\d,]+)\s*\}\}/gi, (_m, n: string) => {
      const value = Number(n.replaceAll(',', ''));
      return `${value.toLocaleString('en-GB')} coins`;
    })
    .replace(/\{\{\s*Fairycode\s*\|\s*([a-z]{3})\s*\}\}/gi, (_m, code: string) =>
      code.toUpperCase(),
    );
  for (const m of words.matchAll(/\{\{\s*([^|{}]+?)\s*(?=[|}])/g))
    if (!WORD_TEMPLATES.test(m[1]!)) throw new Error(`${where}: unknown template {{${m[1]}}}`);
  return (
    words
      .split('\n')
      // `{{plink|Stamina potion(4)}}s` reads better without the plural.
      .map((l) => plain(l.replace(/^\s*\*+\s*/, '')).replace(/\)s\b/g, ')'))
      .filter(Boolean)
  );
}

export type ParsedMilestone = Omit<ConstructionMilestoneRow, 'id'>;
export type ParsedMilestoneSection = Omit<ConstructionMilestoneSection, 'rows'> & {
  rows: ParsedMilestone[];
};

/** The five tables under "Notable milestones". Footnotes are shared between them. */
export function parseMilestones(wikitext: string): ParsedMilestoneSection[] {
  const { text: lifted, notes } = extractFootnotes(section(wikitext, 'Notable milestones'));
  return MILESTONE_SECTIONS.map(({ heading, headers, gives, materials }) => {
    const [table] = parseGridTables(section(lifted, heading), heading);
    if (!table || table.rows.length === 0) throw new Error(`${heading}: no table`);
    expectHeaders(table.headers[0] ?? [], headers, heading);
    const at = (header: string) => headers.indexOf(header);
    const rows = table.rows.map((c, i): ParsedMilestone => {
      const link = parseLinkCell(c[1]!, `${heading}: row ${i + 1}`);
      const where = `${heading}: ${link.name}`;
      const room = at('Room (Hotspot)');
      const xp = at('Experience given');
      const given = parseBullets(c[at(gives)]!, where);
      if (given.length === 0) throw new Error(`${where}: nothing under "${gives}"`);
      return {
        name: link.name,
        ...parseMilestoneLevel(c[at('Level requirement')]!, notes, where),
        room: room < 0 ? null : text(c[room]!),
        xp: xp < 0 ? null : numberIn(c[xp]!, where),
        gives: given,
        // A footnote here is one more thing to bring ("A watering can ... is required").
        materials: materials
          ? [
              ...parseBullets(c[at(materials)]!, where),
              ...notesIn(c[at(materials)]!, notes).map((n) => n.text),
            ]
          : [],
        wikiPage: link.page,
      };
    });
    return { id: slugify(heading), name: heading, givesLabel: gives, rows };
  });
}

/**
 * Swaps each row's page for its canonical title and gives it an id. A name that an earlier
 * section (in MILESTONE_SECTIONS order) already has gets its own section's id added.
 */
export function buildMilestones(
  parsed: readonly ParsedMilestoneSection[],
  titles: ReadonlyMap<string, { title: string }>,
): ConstructionMilestoneSection[] {
  const used = new Set<string>();
  return parsed.map((s) => {
    const rows = s.rows.map((r) => {
      const wikiPage = titles.get(r.wikiPage)?.title;
      if (!wikiPage) throw new Error(`${s.name}: no Wiki page called "${r.wikiPage}"`);
      const slug = slugify(wikiPage);
      return { id: used.has(slug) ? `${slug}-${s.id}` : slug, ...r, wikiPage };
    });
    for (const r of rows) used.add(r.id);
    return { ...s, rows };
  });
}

export function validateMilestones({ sections }: ConstructionMilestonesSnapshot): string[] {
  const all = sections.flatMap((s) => s.rows);
  const errors = duplicates('milestone', all);
  if (all.length < 35) errors.push(`only ${all.length} milestones; the Wiki lists more`);
  for (const r of all) {
    const where = `milestone ${r.id}`;
    const levels = [r.level, ...r.otherReqs.map((o) => o.level)];
    if (!levels.every(validLevel)) errors.push(`${where}: a level is not 1 to 99`);
    if (r.boostedLevel != null && !(validLevel(r.boostedLevel) && r.boostedLevel < r.level))
      errors.push(`${where}: bad boosted level ${r.boostedLevel}`);
    if (r.boostedLevel != null && !r.boostNote) errors.push(`${where}: a boost with no footnote`);
    if (r.xp != null && !(r.xp > 0)) errors.push(`${where}: bad XP`);
    const words = [r.name, r.boostNote, r.room ?? '', ...r.gives, ...r.materials].join(' ');
    if (MARKUP.test(words)) errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}

/* ---------- planks and servants ---------- */

export interface ParsedPlank {
  name: string;
  log: string;
  sawmillFee: number;
}

/** The "Prices" table on `Sawmill`. */
export function parseSawmillPrices(wikitext: string): ParsedPlank[] {
  const where = 'Sawmill prices';
  const [table] = parseGridTables(section(wikitext, 'Prices'), where);
  if (!table) throw new Error(`${where}: no table`);
  expectHeaders(
    table.headers[0] ?? [],
    ['Item', 'Item', 'Cost', 'Log needed', 'Log needed'],
    where,
  );
  return table.rows.map((c, i) => {
    const row = `${where}: row ${i + 1}`;
    return {
      name: parseLinkCell(c[0]!, row).page,
      log: parseLinkCell(c[3]!, row).page,
      sawmillFee: coinsIn(c[2]!, row),
    };
  });
}

export interface ParsedPlankMake {
  magicLevel: number;
  quest: string;
  runes: { item: string; quantity: number }[];
  rows: (ParsedPlank & { plankMakeFee: number })[];
}

/** The spell's level, quest and runes from its infobox, and the "Cost comparison" table. */
export function parsePlankMake(wikitext: string): ParsedPlankMake {
  const body = templateBody(wikitext, 'Infobox Spell');
  if (!body) throw new Error(`${PLANK_MAKE_PAGE}: no {{Infobox Spell}}`);
  const params = new Map(
    splitParams(body).flatMap((p) => {
      const eq = p.indexOf('=');
      return eq < 0 ? [] : [[p.slice(0, eq).trim(), p.slice(eq + 1).trim()] as const];
    }),
  );
  const magicLevel = parseNumber(params.get('level'));
  const quest = firstLinkTarget(params.get('quest') ?? '');
  const runeReq = /\{\{\s*RuneReq\s*\|([^{}]*)\}\}/i.exec(params.get('cost') ?? '');
  if (magicLevel == null || !quest || !runeReq)
    throw new Error(`${PLANK_MAKE_PAGE}: no level, quest or runes in the infobox`);
  const runes = runeReq[1]!.split('|').map((p) => {
    const m = /^\s*([A-Z][a-z]+)\s*=\s*(\d+)\s*$/.exec(p);
    if (!m) throw new Error(`${PLANK_MAKE_PAGE}: cannot read the rune "${p}"`);
    return { item: `${m[1]} rune`, quantity: Number(m[2]) };
  });

  const where = 'Plank Make costs';
  const [table] = parseGridTables(section(wikitext, 'Cost comparison'), where);
  if (!table) throw new Error(`${where}: no table`);
  expectHeaders(
    table.headers[1] ?? [],
    ['Log', 'Log', 'Plank', 'Plank', 'Plank Make', 'Sawmill'],
    where,
  );
  return {
    magicLevel,
    quest,
    runes,
    rows: table.rows.map((c, i) => {
      const row = `${where}: row ${i + 1}`;
      return {
        log: parseLinkCell(c[0]!, row).page,
        name: parseLinkCell(c[2]!, row).page,
        plankMakeFee: coinsIn(c[4]!, row),
        sawmillFee: coinsIn(c[5]!, row),
      };
    }),
  };
}

/** Joins the two pages. Throws when they list different planks or disagree on a log or a fee. */
export function buildPlanks(
  sawmill: readonly ParsedPlank[],
  spell: ParsedPlankMake,
  items: ItemIndex,
): { planks: ConstructionPlankRow[]; plankMake: ConstructionPlankMake } {
  if (sawmill.length !== spell.rows.length)
    throw new Error('Sawmill and Plank Make list different planks');
  const id = (name: string) => items.get(name)?.id ?? null;
  return {
    planks: sawmill.map((p) => {
      const cast = spell.rows.find((r) => r.name === p.name);
      if (!cast || cast.log !== p.log || cast.sawmillFee !== p.sawmillFee)
        throw new Error(`${p.name}: the Sawmill and Plank Make pages disagree`);
      return {
        id: slugify(p.name),
        name: p.name,
        itemId: id(p.name),
        log: p.log,
        logItemId: id(p.log),
        sawmillFee: p.sawmillFee,
        plankMakeFee: cast.plankMakeFee,
        wikiPage: p.name,
      };
    }),
    plankMake: {
      magicLevel: spell.magicLevel,
      quest: spell.quest,
      runes: spell.runes.map((r) => resolveItem(items, r.item, r.quantity)),
    },
  };
}

const COUNT_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** "After using a servant's paid services eight times, players are required to either pay…" -> 8. */
export function parseTripsPerPayment(wikitext: string): number {
  const said =
    /After using a servant's paid services (\w+) times, players are required to either pay or fire/i.exec(
      plain(section(wikitext, 'Payment')),
    )?.[1];
  const trips = said ? COUNT_WORDS.indexOf(said.toLowerCase()) + 1 : 0;
  if (trips < 1) throw new Error(`${SERVANT_PAGE}: cannot read how often a servant is paid`);
  return trips;
}

/** Throws unless the hiring rules still say two bedrooms with beds, which the tab repeats. */
export function checkHiringRules(wikitext: string): void {
  if (!/at least two bedrooms with beds/i.test(plain(wikitext)))
    throw new Error(`${HIRING_TEMPLATE}: no longer asks for two bedrooms with beds`);
}

/** The "Types of servants" table. Checks its cost formulas against the wage and `trips`. */
export function parseServants(wikitext: string, trips: number): ConstructionServantRow[] {
  const where = 'Servants';
  const [table] = parseGridTables(expandScp(section(wikitext, 'Types of servants')), where);
  if (!table) throw new Error(`${where}: no table`);
  expectHeaders(
    table.headers[0] ?? [],
    [
      'Servant',
      'Servant',
      'Construction Level',
      'Cost',
      'Food served',
      'Sawmill',
      'Capacity',
      'Cost per trip',
      'Minimum cost per item',
      'Trip time',
      'Maximum cost per hour',
    ],
    where,
  );
  return table.rows.map((c, i) => {
    const page = firstLinkTarget(c[1]!);
    if (!page) throw new Error(`${where}: row ${i + 1} has no linked servant`);
    const at = `Servant ${page}`;
    const wage = parseNumber(/^([\d,]+) coins$/.exec(text(c[3]!))?.[1]);
    const capacity = parseNumber(/^(\d+) items$/.exec(text(c[6]!))?.[1]);
    const trip = /^(\d+) ticks \(([\d.]+)s\)$/.exec(text(c[9]!));
    const sawmill = /^(yes|no)$/i.exec(text(c[5]!))?.[1]?.toLowerCase();
    if (wage == null || capacity == null || !trip || !sawmill)
      throw new Error(`${at}: cannot read the cost, capacity, trip time or sawmill cell`);
    const formula = (cell: string) => /\{\{#expr:\s*([\d/]+)\s+round 0\s*\}\}/.exec(cell)?.[1];
    if (formula(c[7]!) !== `${wage}/${trips}` || formula(c[8]!) !== `${wage}/${trips}/${capacity}`)
      throw new Error(`${at}: the cost formulas do not match the wage over ${trips} trips`);
    return {
      id: slugify(page),
      name: text(c[1]!),
      level: numberIn(c[2]!, at),
      wage,
      food: text(c[4]!),
      sawmill: sawmill === 'yes',
      capacity,
      tripTicks: Number(trip[1]),
      tripSeconds: Number(trip[2]),
      wikiPage: page,
    };
  });
}

export function validatePlanks(snapshot: ConstructionPlanksSnapshot): string[] {
  const { planks, plankMake, servants, tripsPerPayment } = snapshot;
  const errors = [...duplicates('plank', planks), ...duplicates('servant', servants)];
  if (planks.length < 7) errors.push(`only ${planks.length} planks; the Wiki lists 7`);
  if (servants.length < 5) errors.push(`only ${servants.length} servants; the Wiki lists 5`);
  if (!validLevel(plankMake.magicLevel)) errors.push('Plank Make: bad Magic level');
  if (plankMake.runes.length === 0) errors.push('Plank Make: no runes');
  if (!(tripsPerPayment > 0)) errors.push('no trips per payment');
  for (const p of planks)
    if (!(p.sawmillFee > 0) || !(p.plankMakeFee > 0) || p.plankMakeFee >= p.sawmillFee)
      errors.push(`plank ${p.id}: bad fees`);
  for (const s of servants) {
    const where = `servant ${s.id}`;
    if (!validLevel(s.level)) errors.push(`${where}: level ${s.level} is not 1 to 99`);
    if (!(s.wage > 0) || !(s.capacity > 0)) errors.push(`${where}: bad wage or capacity`);
    if (Math.abs(s.tripTicks * 0.6 - s.tripSeconds) > 0.05)
      errors.push(`${where}: ${s.tripTicks} ticks is not ${s.tripSeconds} seconds`);
    if (MARKUP.test(`${s.name} ${s.food}`)) errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}
