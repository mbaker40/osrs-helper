/**
 * Pure parsing behind `pnpm sync:firemaking`: the Wiki's Wintertodt, Shades of Mort'ton and
 * combustible log tables become wintertodt.json, shades.json and logs.json. Nothing here touches
 * the network.
 *
 * Where each fact comes from:
 * - Wintertodt points, XP multipliers and level: the tables and requirements on `Wintertodt`.
 *   Reward rolls per point and the uniques' rates: `Reward Cart`.
 * - Pyre logs, Prayer XP, shades and keys: the four tables on `Shades of Mort'ton (minigame)`.
 *   What a pyre log is made from: its recipe in the skill's actions.json, whose oil must hold the
 *   doses the table asks for.
 * - Burnable logs: "List of combustible logs" on `Firemaking`. Campfire rates: the table on
 *   `Forester's Campfire`, which must agree on level and XP.
 * Grand Exchange prices are joined live by the server.
 */
import type {
  BurnableLogRow,
  CremationRow,
  FiremakingLogsSnapshot,
  FiremakingShadesSnapshot,
  FiremakingWintertodtSnapshot,
  PyreLogRow,
  ShadeKeyRow,
  ShadeRemainsRow,
  SkillAction,
  WintertodtActionId,
  WintertodtActionRow,
  WintertodtUniqueRow,
} from '../../src/snapshots/types.js';
import { parseRange } from './agility.js';
import {
  duplicates,
  expandScp,
  expectHeaders,
  oneIn,
  parseGridTables,
  parseLinkCell,
  type GridTable,
} from './hunter.js';
import {
  firstLinkTarget,
  parseNumber,
  round,
  slugify,
  toSkillId,
  type ItemIndex,
} from './normalize.js';
import { MARKUP, extractFootnotes, pageName, plain, sectionText, unmarked } from './runecraft.js';

export const WINTERTODT_PAGE = 'Wintertodt';
export const REWARD_CART_PAGE = 'Reward Cart';
export const SHADES_PAGE = "Shades of Mort'ton (minigame)";
export const FIREMAKING_PAGE = 'Firemaking';
export const CAMPFIRE_PAGE = "Forester's Campfire";

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
const text = (cell: string) => plain(unmarked(cell));
const isNa = (cell: string) => /^\{\{\s*NA\s*(\|[^{}]*)?\}\}$/i.test(cell.trim());

function section(wikitext: string, page: string, heading: string): string {
  const s = sectionText(wikitext, heading);
  if (s == null) throw new Error(`${page}: no "${heading}" section`);
  return s;
}

/** The first table under a heading, with footnotes lifted out. */
function sectionGrid(wikitext: string, page: string, heading: string): GridTable {
  const [table] = parseGridTables(extractFootnotes(section(wikitext, page, heading)).text, heading);
  if (!table) throw new Error(`${page}: no table under "${heading}"`);
  return table;
}

function positive(cell: string, where: string): number {
  const n = parseNumber(text(cell));
  if (n == null || n <= 0) throw new Error(`${where}: "${text(cell)}" is not a positive number`);
  return n;
}

function percent(cell: string, where: string): number {
  const n = parseNumber(/^([\d.]+)%$/.exec(text(cell))?.[1]);
  if (n == null || n <= 0 || n > 100) throw new Error(`${where}: "${text(cell)}" is not a percent`);
  return n;
}

/* ---------- Wintertodt ---------- */

/** The two tables word the same action differently; this pairs them. Null: not in that table. */
const ACTIONS: readonly { id: WintertodtActionId; xpName: string | null; pointsName?: string }[] = [
  {
    id: 'light-brazier',
    xpName: 'Lighting a brazier',
    pointsName: 'Lighting a brazier',
  },
  { id: 'cut-root', xpName: 'Cutting a bruma root' },
  {
    id: 'feed-root',
    xpName: 'Feeding a bruma root',
    pointsName: 'Adding Bruma roots to a brazier',
  },
  { id: 'fletch-root', xpName: 'Fletching a bruma root' },
  {
    id: 'feed-kindling',
    xpName: 'Feeding a bruma kindling',
    pointsName: 'Adding Bruma kindling to a brazier',
  },
  {
    id: 'fix-brazier',
    xpName: 'Fixing a broken brazier',
    pointsName: 'Repairing a destroyed brazier',
  },
  { id: 'make-potion', xpName: 'Creating a rejuvenation potion' },
  { id: 'heal-pyromancer', xpName: null, pointsName: 'Healing a pyromancer' },
  { id: 'win', xpName: 'Subduing the Wintertodt with 500+ points' },
];

/** Level and actions from the `Wintertodt` page. Throws on an action neither table should have. */
export function parseWintertodt(wikitext: string): {
  level: number;
  actions: WintertodtActionRow[];
} {
  const page = expandScp(wikitext);
  const level = Number(
    /Level Firemaking (\d+) is required to participate/.exec(
      section(page, WINTERTODT_PAGE, 'Requirements'),
    )?.[1],
  );
  if (!validLevel(level)) throw new Error(`${WINTERTODT_PAGE}: no Firemaking requirement`);

  const pointsTable = sectionGrid(page, WINTERTODT_PAGE, 'Reward points');
  expectHeaders(
    pointsTable.headers[0] ?? [],
    ['Activity', 'Skills involved', 'Points'],
    'Reward points',
  );
  const points = new Map(
    pointsTable.rows.map((c) => [text(c[0]!), positive(c[2]!, `Reward points: ${text(c[0]!)}`)]),
  );

  const xpTable = sectionGrid(page, WINTERTODT_PAGE, 'Reward experience');
  expectHeaders(
    xpTable.headers[0] ?? [],
    ['Activity', 'Skill rewarded', 'Level multiplier'],
    'Reward experience',
  );
  const xp = new Map(
    xpTable.rows.map((c) => {
      const where = `Reward experience: ${text(c[0]!)}`;
      const skill = toSkillId(text(c[1]!));
      const multiplier = parseNumber(/^([\d.]+)x$/.exec(text(c[2]!))?.[1]);
      if (!skill || !multiplier) throw new Error(`${where}: cannot read the skill or multiplier`);
      return [text(c[0]!), { skill, multiplier }] as const;
    }),
  );

  const actions = ACTIONS.map(({ id, xpName, pointsName }): WintertodtActionRow => {
    const gain = xpName == null ? null : xp.get(xpName);
    const score = pointsName == null ? null : points.get(pointsName);
    if (gain === undefined || score === undefined)
      throw new Error(
        `${WINTERTODT_PAGE}: no table row for "${gain === undefined ? xpName : pointsName}"`,
      );
    return {
      id,
      name: xpName ?? pointsName!,
      skill: gain?.skill ?? null,
      multiplier: gain?.multiplier ?? null,
      points: score,
    };
  });
  for (const name of xp.keys())
    if (!ACTIONS.some((a) => a.xpName === name))
      throw new Error(`Reward experience: unknown activity "${name}"`);
  for (const name of points.keys())
    if (!ACTIONS.some((a) => a.pointsName === name))
      throw new Error(`Reward points: unknown activity "${name}"`);
  return { level, actions };
}

/**
 * The points that give certain rolls, from the "Drop mechanic" examples. The examples with a part
 * chance ("750 points = 2 rolls + 50% chance of an extra roll") must lie on the line between them.
 */
export function parseThresholds(wikitext: string): FiremakingWintertodtSnapshot['thresholds'] {
  const lines = section(wikitext, REWARD_CART_PAGE, 'Drop mechanic')
    .split('\n')
    .filter((l) => l.startsWith('*'));
  const examples = lines.map((line) => {
    const m = /^\* ?([\d,]+) points = (\d+) rolls(?: \+ (\d+)% chance of an extra roll)?\.$/.exec(
      unmarked(line.replace(/<\/?onlyinclude>/g, '')).trim(),
    );
    if (!m) throw new Error(`Drop mechanic: cannot read "${line}"`);
    return { points: parseNumber(m[1])!, rolls: Number(m[2]), extra: Number(m[3] ?? 0) };
  });
  const sure = examples.filter((e) => e.extra === 0);
  const [first, second] = sure;
  if (!first || !second || sure.length < 2) throw new Error('Drop mechanic: too few examples');
  const perRoll = (second.points - first.points) / (second.rolls - first.rolls);
  for (const e of examples)
    if (
      Math.abs(first.rolls + (e.points - first.points) / perRoll - (e.rolls + e.extra / 100)) > 1e-9
    )
      throw new Error(`Drop mechanic: ${e.points} points does not fit the other examples`);
  return sure.map(({ points, rolls }) => ({ points, rolls }));
}

/** Used up, not kept, so it gets no row and no tick. */
const CONSUMED = new Set(['Burnt page']);

/** The uniques a player keeps: items from the "Unique" list, rates from the "Reward rolls" table. */
export function parseUniques(wikitext: string): WintertodtUniqueRow[] {
  const table = sectionGrid(wikitext, REWARD_CART_PAGE, 'Reward rolls');
  expectHeaders(
    table.headers[0] ?? [],
    ['Roll', 'Table', 'Successful roll', 'Effective Rate'],
    'Reward rolls',
  );
  // Each row starts with a `!` cell, so the rows are read as headers too.
  const rolls = table.headers.slice(1).map((c) => {
    const name = text(c[1]!);
    const where = `Reward rolls: ${name}`;
    return { name, own: oneIn(c[2]!, where), oneIn: oneIn(c[3]!, where) };
  });

  const list = extractFootnotes(section(wikitext, REWARD_CART_PAGE, 'Unique')).text;
  const lines = [...list.matchAll(/\{\{\s*DropsLineReward\s*\|([^{}]*)\}\}/gi)];
  const used = new Set<string>();
  const rows = lines.flatMap((m): WintertodtUniqueRow[] => {
    const params = new Map(
      m[1]!.split('|').map((p) => {
        const eq = p.indexOf('=');
        return [p.slice(0, eq).trim(), p.slice(eq + 1).trim()] as const;
      }),
    );
    // "Tome of Fire (empty)" is the item as it drops.
    const name = (params.get('name') ?? '').replace(/\s*\(empty\)$/, '');
    const own = rolls.find((r) => r.name.toLowerCase() === name.toLowerCase());
    const shared = /^Pyromancer /.test(name)
      ? rolls.find((r) => r.name === 'Pyromancer outfit')
      : undefined;
    const roll = own ?? shared;
    if (!name || !roll) throw new Error(`Unique: no reward roll for "${name}"`);
    used.add(roll.name);
    if (CONSUMED.has(name)) return [];
    if (oneIn(params.get('rarity') ?? '', `Unique: ${name}`) !== roll.own)
      throw new Error(`Unique: ${name}'s rarity is not the reward roll's`);
    return [
      {
        id: slugify(name),
        name,
        oneIn: roll.oneIn,
        sharedRoll: own ? null : roll.name,
        wikiPage: pageName(name),
      },
    ];
  });
  for (const r of rolls)
    if (!used.has(r.name)) throw new Error(`Reward rolls: ${r.name} is not in the Unique list`);
  return rows;
}

const markupIn = (strings: readonly string[]) =>
  strings.filter((s) => MARKUP.test(s)).map((s) => `unparsed wiki markup in "${s}"`);

export function validateWintertodt(s: FiremakingWintertodtSnapshot): string[] {
  const errors = [...duplicates('action', s.actions), ...duplicates('unique', s.uniques)];
  if (s.uniques.length < 9) errors.push(`only ${s.uniques.length} uniques; the page lists 9`);
  if (s.thresholds.some((t, i) => i > 0 && t.points <= s.thresholds[i - 1]!.points))
    errors.push('thresholds are not ascending');
  if (s.actions.some((a) => a.multiplier == null && a.points == null))
    errors.push('an action gives neither XP nor points');
  return [...errors, ...markupIn([...s.actions, ...s.uniques].map((r) => r.name))];
}

/* ---------- Shades of Mort'ton ---------- */

export type ParsedPyreLog = Omit<
  PyreLogRow,
  'itemId' | 'log' | 'logItemId' | 'oil' | 'oilItemId'
> & {
  /** Page of the highest tier of remains it can cremate. */
  highestRemains: string;
};

export interface ParsedShades {
  quest: string;
  coinChance: number;
  logs: ParsedPyreLog[];
  remains: Omit<ShadeRemainsRow, 'itemId'>[];
  cremations: CremationRow[];
}

function parsePyreLogs(page: string): ParsedPyreLog[] {
  const where = 'Creating pyre logs';
  const { headers, rows } = sectionGrid(page, SHADES_PAGE, where);
  const remains = 'Highest tier remains that can be cremated';
  expectHeaders(
    headers[1] ?? [],
    [
      ...['Type of log', 'Type of log', 'Level', 'Experience', 'Experience (Diary)'],
      ...['Required doses of sacred oil', remains, remains, 'Cost of pyre log', 'Cost per XP'],
    ],
    where,
  );
  return rows.map((c, i) => {
    const log = parseLinkCell(c[0]!, `${where}: row ${i + 1}`);
    const at = `${where}: ${log.page}`;
    return {
      id: slugify(log.page),
      name: log.page,
      level: positive(c[2]!, at),
      xp: positive(c[3]!, at),
      xpWithDiary: positive(c[4]!, at),
      oilDoses: positive(c[5]!, at),
      highestRemains: parseLinkCell(c[6]!, at).page,
      wikiPage: log.page,
    };
  });
}

function parseKeys(cells: string, chance: string, where: string): ShadeKeyRow[] {
  if (isNa(cells) !== isNa(chance)) throw new Error(`${where}: keys without a chance, or neither`);
  if (isNa(cells)) return [];
  const names = [...cells.matchAll(/\{\{\s*plinkp\s*\|([^{}|]+)\}\}/gi)].map((m) => m[1]!.trim());
  const keys = names.map((n) => /^(\w+) key (\w+)$/.exec(n));
  const metals = new Set(keys.map((k) => k?.[1]));
  const [metal] = metals;
  if (!metal || metals.size !== 1 || keys.some((k) => !k))
    throw new Error(`${where}: cannot read the keys "${names.join(', ')}"`);
  return [{ metal, colours: keys.map((k) => pageName(k![2]!)), chance: percent(chance, where) }];
}

/** Everything the Shades tab needs from the minigame page. */
export function parseShades(wikitext: string): ParsedShades {
  const logs = parsePyreLogs(wikitext);
  const logByPage = new Map(logs.map((l) => [l.wikiPage, l]));
  const quest = /\* Completion of the \[\[([^\]|]+)\]\] quest/.exec(
    section(wikitext, SHADES_PAGE, 'Requirements'),
  )?.[1];
  if (!quest) throw new Error(`${SHADES_PAGE}: no quest requirement`);

  const shadeTable = sectionGrid(wikitext, SHADES_PAGE, 'Obtaining shade remains');
  expectHeaders(
    shadeTable.headers[0] ?? [],
    ['Shade', 'Combat level', 'Key needed'],
    'Obtaining shade remains',
  );
  const shades = new Map(
    shadeTable.rows.map((c) => {
      const shade = text(c[0]!);
      const where = `Obtaining shade remains: ${shade}`;
      const key = isNa(c[2]!) ? null : text(c[2]!);
      if (key === '') throw new Error(`${where}: no key`);
      return [
        shade.replace(/ shade$/i, ''),
        { shade, combatLevel: positive(c[1]!, where), keyNeeded: key },
      ] as const;
    }),
  );

  const keySection = section(wikitext, SHADES_PAGE, 'Obtaining keys');
  const coinChance = Number(/has a (\d+)% chance of yielding coins/.exec(keySection)?.[1]);
  if (!(coinChance > 0)) throw new Error('Obtaining keys: no chance of coins');
  const keyTable = sectionGrid(wikitext, SHADES_PAGE, 'Obtaining keys');
  expectHeaders(
    keyTable.headers[0] ?? [],
    [
      ...['Shade remains', 'Shade remains', 'Coins'],
      ...['Low metal keys', 'Chance (low metal)', 'High metal keys', 'Chance (high metal)'],
      'Minimum log tier',
    ],
    'Obtaining keys',
  );
  const lowestLog = new Map<string, string>();
  const remains = keyTable.rows.map((c, i) => {
    const link = parseLinkCell(c[0]!, `Obtaining keys: row ${i + 1}`);
    const where = `Obtaining keys: ${link.page}`;
    const shade = shades.get(link.name);
    const coins = parseRange(text(c[2]!));
    if (!shade || !coins) throw new Error(`${where}: no shade or no coins`);
    lowestLog.set(link.page, text(c[7]!));
    return {
      id: slugify(link.page),
      name: link.page,
      ...shade,
      coinsLow: coins.low,
      coinsHigh: coins.high,
      keys: [...parseKeys(c[3]!, c[4]!, where), ...parseKeys(c[5]!, c[6]!, where)],
      wikiPage: link.page,
    };
  });
  if (shades.size !== remains.length)
    throw new Error("Shades of Mort'ton: the shade and key tables list different shades");

  const where = 'Cremating shade remains';
  const xpTable = sectionGrid(wikitext, SHADES_PAGE, where);
  const columns = (xpTable.headers[1] ?? []).slice(2).map((h) => firstLinkTarget(h));
  expectHeaders(
    (xpTable.headers[2] ?? []).slice(2),
    remains.flatMap(() => ['Base', 'Hard diary']),
    where,
  );
  const cremations = xpTable.rows.flatMap((c, i) => {
    const link = parseLinkCell(c[0]!, `${where}: row ${i + 1}`);
    const log = logByPage.get(link.page);
    if (!log) throw new Error(`${where}: ${link.page} is not in the pyre log table`);
    const highest = remains.findIndex((r) => r.wikiPage === log.highestRemains);
    if (highest < 0) throw new Error(`${where}: unknown remains "${log.highestRemains}"`);
    return remains.flatMap((r, tier): CremationRow[] => {
      const at = `${where}: ${link.page} with ${r.name}`;
      const col = 2 + tier * 2;
      if (columns[tier * 2] !== r.wikiPage || columns[tier * 2 + 1] !== r.wikiPage)
        throw new Error(`${at}: the columns are not in tier order`);
      const allowed = !isNa(c[col]!);
      if (allowed !== !isNa(c[col + 1]!) || allowed !== tier <= highest)
        throw new Error(`${at}: the XP table and the pyre log table disagree on what can burn`);
      if (!allowed) return [];
      return [
        {
          logId: log.id,
          remainsId: r.id,
          prayerXp: positive(c[col]!, at),
          prayerXpWithDiary: positive(c[col + 1]!, at),
        },
      ];
    });
  });
  // The key table's "Minimum log tier" must be the first log that can burn the remains.
  for (const r of remains) {
    const first = cremations.find((x) => x.remainsId === r.id)?.logId;
    const stated = `${lowestLog.get(r.wikiPage)} pyre logs`.replace(/^Normal p/, 'P');
    if (first !== slugify(stated))
      throw new Error(
        `Obtaining keys: ${r.name} needs ${stated}, but ${first} is the first allowed`,
      );
  }
  return { quest, coinChance, logs, remains, cremations };
}

/** Adds GE ids, and each pyre log's plain log and oil from its recipe in actions.json. */
export function buildShades(
  parsed: ParsedShades,
  actions: readonly SkillAction[],
  items: ItemIndex,
): Pick<FiremakingShadesSnapshot, 'quest' | 'coinChance' | 'logs' | 'remains' | 'cremations'> {
  const id = (name: string) => items.get(name)?.id ?? null;
  const logs = parsed.logs.map(({ highestRemains: _, wikiPage, ...log }): PyreLogRow => {
    const recipe = actions.find(
      (a) =>
        a.source === 'recipe' &&
        a.name === log.name &&
        a.inputs.some((i) => /^Sacred oil\(/.test(i.item)),
    );
    const oil = recipe?.inputs.find((i) => /^Sacred oil\(/.test(i.item));
    const plainLog = recipe?.inputs.find((i) => i !== oil);
    if (!oil || !plainLog || recipe!.inputs.length !== 2)
      throw new Error(`${log.name}: no recipe of one log and one sacred oil in actions.json`);
    if (oil.item !== `Sacred oil(${log.oilDoses})` || oil.quantity !== 1 || plainLog.quantity !== 1)
      throw new Error(`${log.name}: the recipe's ${oil.item} is not ${log.oilDoses} doses`);
    return {
      ...log,
      itemId: id(log.name),
      log: plainLog.item,
      logItemId: id(plainLog.item),
      oil: oil.item,
      oilItemId: id(oil.item),
      wikiPage,
    };
  });
  return {
    quest: parsed.quest,
    coinChance: parsed.coinChance,
    logs,
    remains: parsed.remains.map(({ wikiPage, ...r }) => ({ ...r, itemId: id(r.name), wikiPage })),
    cremations: parsed.cremations,
  };
}

export function validateShades(s: FiremakingShadesSnapshot): string[] {
  const errors = [...duplicates('pyre log', s.logs), ...duplicates('remains', s.remains)];
  if (s.logs.length < 13) errors.push(`only ${s.logs.length} pyre logs; the page lists 13`);
  if (s.remains.length !== 6) errors.push(`${s.remains.length} remains, expected 6`);
  for (const [i, l] of s.logs.entries()) {
    if (!validLevel(l.level) || (i > 0 && l.level <= s.logs[i - 1]!.level))
      errors.push(`pyre log ${l.id}: level is not 1 to 99 and ascending`);
    if (l.xpWithDiary <= l.xp) errors.push(`pyre log ${l.id}: the diary does not raise the XP`);
  }
  for (const r of s.remains) {
    const total = round(s.coinChance + r.keys.reduce((n, k) => n + k.chance, 0));
    if (total !== 100) errors.push(`${r.id}: coins and keys add up to ${total}%, not 100%`);
  }
  for (const c of s.cremations)
    if (c.prayerXpWithDiary <= c.prayerXp)
      errors.push(`${c.logId} with ${c.remainsId}: the diary does not raise the XP`);
  return [
    ...errors,
    ...markupIn([
      s.quest,
      ...s.logs.map((l) => l.name),
      ...s.remains.flatMap((r) => [r.name, r.shade, r.keyNeeded ?? '']),
    ]),
  ];
}

/* ---------- burnable logs ---------- */

export interface ParsedLog {
  page: string;
  level: number;
  xp: number;
  /** False when the Wiki says the log is not on the Grand Exchange. */
  tradeable: boolean;
}

export function parseLogs(wikitext: string): ParsedLog[] {
  const where = 'List of combustible logs';
  const { headers, rows } = sectionGrid(expandScp(wikitext), FIREMAKING_PAGE, where);
  expectHeaders(
    headers[0] ?? [],
    ['Firemaking Level', 'Item', 'Item', 'Experience', 'GP/XP'],
    where,
  );
  return rows.map((c, i) => {
    const { page } = parseLinkCell(c[1]!, `${where}: row ${i + 1}`);
    const at = `${where}: ${page}`;
    return {
      page,
      level: positive(c[0]!, at),
      xp: positive(c[3]!, at),
      tradeable: text(c[4]!) !== 'N/A',
    };
  });
}

export interface ParsedCampfire {
  logsPerHourLow: number;
  logsPerHourHigh: number;
  rows: { page: string; level: number; xp: number }[];
}

/**
 * The campfire table. Its rates are sums the page works out (`{{#expr: 665 * 40}}`), so this reads
 * the logs an hour, which must be the same in every row, and checks the XP they are multiplied by.
 */
export function parseCampfire(wikitext: string): ParsedCampfire {
  const where = 'Campfire experience';
  const { headers, rows } = sectionGrid(wikitext, CAMPFIRE_PAGE, 'Experience');
  expectHeaders(
    (headers[0] ?? []).slice(0, 7),
    ['Level', 'Logs', 'Logs', 'XP', 'GP/XP', 'XP/h Low effort', 'XP/h Immediate tending'],
    where,
  );
  const low = new Set<number>();
  const high = new Set<number>();
  const out = rows.map((c, i) => {
    const { page } = parseLinkCell(c[1]!, `${where}: row ${i + 1}`);
    const at = `${where}: ${page}`;
    const xp = positive(c[3]!, at);
    const logsPerHour = (cell: string) => {
      const m = /^\{\{formatnum:\s*\{\{#expr:\s*(\d+)\s*\*\s*([\d.]+)\s*\}\}\s*\}\}$/.exec(
        cell.trim(),
      );
      if (!m || Number(m[2]) !== xp) throw new Error(`${at}: cannot read the rate "${cell}"`);
      return Number(m[1]);
    };
    low.add(logsPerHour(c[5]!));
    high.add(logsPerHour(c[6]!));
    return { page, level: positive(c[0]!, at), xp };
  });
  const [logsPerHourLow] = low;
  const [logsPerHourHigh] = high;
  if (logsPerHourLow == null || logsPerHourHigh == null || low.size > 1 || high.size > 1)
    throw new Error(`${where}: the logs an hour differ between rows`);
  return { logsPerHourLow, logsPerHourHigh, rows: out };
}

export function buildLogs(
  logs: readonly ParsedLog[],
  campfire: ParsedCampfire,
  items: ItemIndex,
): BurnableLogRow[] {
  const unknown = campfire.rows.find((r) => !logs.some((l) => l.page === r.page));
  if (unknown) throw new Error(`${CAMPFIRE_PAGE}: ${unknown.page} is not in the log list`);
  return logs.map(({ page, level, xp, tradeable }) => {
    const fire = campfire.rows.find((r) => r.page === page);
    if (fire && (fire.level !== level || fire.xp !== xp))
      throw new Error(`${page}: the log list and the campfire table disagree on level or XP`);
    const itemId = items.get(page)?.id ?? null;
    if ((itemId != null) !== tradeable)
      throw new Error(`${page}: the Wiki and the GE item list disagree on whether it is sold`);
    return {
      id: slugify(page),
      name: page,
      level,
      xp,
      itemId,
      campfireXpPerHourLow: fire ? round(campfire.logsPerHourLow * xp) : null,
      campfireXpPerHourHigh: fire ? round(campfire.logsPerHourHigh * xp) : null,
      wikiPage: page,
    };
  });
}

export function validateLogs(s: FiremakingLogsSnapshot): string[] {
  const errors = duplicates('log', s.logs);
  if (s.logs.length < 16) errors.push(`only ${s.logs.length} logs; the page lists 16`);
  if (s.campfireLogsPerHourHigh <= s.campfireLogsPerHourLow)
    errors.push('tending the campfire is not faster than leaving it');
  for (const [i, l] of s.logs.entries())
    if (!validLevel(l.level) || (i > 0 && l.level < s.logs[i - 1]!.level))
      errors.push(`log ${l.id}: level is not 1 to 99 and ascending`);
  return [...errors, ...markupIn(s.logs.map((l) => l.name))];
}
