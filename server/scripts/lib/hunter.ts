/**
 * Pure parsing behind `pnpm sync:hunter`: the Wiki's rumour, bird house and Hunter area tables
 * become rumours.json, birdhouses.json and areas.json. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Rumour tiers, guild hunters, creatures and who assigns them: the two tables under "List of
 *   rumours" on `Hunters' Rumours`. Drop rates and pity thresholds: the "Drop rates" table.
 * - Bird house levels, XP and rates: the table on `Bird house trapping/Table`. The log each
 *   tier uses: the `{{Recipe}}` on the bird house's own page, which must agree with the table's
 *   Crafting level and XP. The wait between runs: the lead of `Bird house trapping`.
 * - Hunter areas: the "Hunter areas" table on `Hunter`.
 * Grand Exchange prices are joined live by the server.
 */
import type {
  BirdhouseTierRow,
  GuildHunterRow,
  HunterAreaRow,
  HunterAreasSnapshot,
  HunterBirdhousesSnapshot,
  HunterRumoursSnapshot,
  RumourCreatureRow,
  RumourDropRateRow,
  RumourTierRow,
} from '../../src/snapshots/types.js';
import { firstLinkTarget, parseNumber, slugify, type ItemIndex } from './normalize.js';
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

export const RUMOURS_PAGE = "Hunters' Rumours";
export const BIRDHOUSE_TABLE_PAGE = 'Bird house trapping/Table';
export const BIRDHOUSE_PAGE = 'Bird house trapping';
export const HUNTER_PAGE = 'Hunter';

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
const text = (cell: string) => plain(unmarked(cell));
const noteOf = (cell: string, notes: Footnotes['notes']) =>
  notesIn(cell, notes)
    .map((n) => n.text)
    .join(' ');

/**
 * `{{SCP|Hunter|46}}` -> `Hunter 46`, `{{SCP|Crafting|link=yes}}` -> `Crafting`, and nothing for
 * the quest icon. Done before footnotes are lifted, so "Sheep Herder and {{SCP|Sailing|62}}"
 * keeps its level.
 */
export function expandScp(wikitext: string): string {
  return wikitext.replace(/\{\{\s*SCP\s*\|([^{}]*)\}\}/gi, (_m, body: string) => {
    const [skill = '', ...rest] = body.split('|').map((p) => p.trim());
    if (/^quest$/i.test(skill)) return '';
    const level = rest.find((p) => p && !p.includes('='));
    return level ? `${skill} ${level}` : skill;
  });
}

/* ---------- tables with rowspan and colspan ---------- */

export interface GridTable {
  /** Header rows, one entry per column: a cell spanning columns or rows is repeated. */
  headers: string[][];
  rows: string[][];
}

const ATTRIBUTE = String.raw`[\w-]+\s*=\s*(?:"[^"]*"|[^\s|"{}[\]]+)`;
const CELL_ATTRIBUTES = new RegExp(String.raw`^\s*((?:${ATTRIBUTE}\s*)+)\|(?!\|)`);
// `align="centre" {{plinkt|Bluegill}}`: the template supplies the pipe itself.
const TEMPLATE_ATTRIBUTES = new RegExp(String.raw`^\s*((?:${ATTRIBUTE}\s*)+)(?=\{\{)`);

function readCell(raw: string): { text: string; colspan: number; rowspan: number } {
  const attrs = CELL_ATTRIBUTES.exec(raw) ?? TEMPLATE_ATTRIBUTES.exec(raw);
  const body = (attrs ? raw.slice(attrs[0].length) : raw).trim();
  // {{NA|colspan=1|rowspan=2}} sets the spans of the cell it is in.
  const from = `${attrs?.[1] ?? ''} ${/^\{\{\s*NA\s*\|([^{}]*)\}\}$/i.exec(body)?.[1]?.replaceAll('|', ' ') ?? ''}`;
  const span = (name: string) =>
    Number(new RegExp(`\\b${name}\\s*=\\s*"?(\\d+)`, 'i').exec(from)?.[1] ?? 1);
  // {{plinkt}} and {{ilinkt}} render two cells: the picture and the link.
  const twoCells = /^\{\{\s*[pi]linkt\s*\|/i.test(body);
  return { text: body, colspan: twoCells ? 2 : span('colspan'), rowspan: span('rowspan') };
}

/**
 * Every `{| ... |}` table in the text as a full grid: each row has one entry per column, with
 * spanning cells repeated in every place they cover. Footnotes must be lifted first. Throws when
 * a row does not fill the table's width exactly, or a rowspan runs past the last row.
 */
export function parseGridTables(wikitext: string, where: string): GridTable[] {
  return [...wikitext.matchAll(/^[ \t]*\{\|[^\n]*\n([\s\S]*?)\n\|\}/gm)].map((m, t) => {
    const table: GridTable = { headers: [], rows: [] };
    const label = `${where}: table ${t + 1}`;
    let width = 0;
    let open: { text: string; left: number }[] = [];
    for (const chunk of m[1]!.split(/^\|-.*$/m)) {
      const raw: string[] = [];
      let header = false;
      for (const line of chunk.split('\n')) {
        if (line.startsWith('|+')) continue;
        if (line.startsWith('!') || line.startsWith('|')) {
          if (line.startsWith('!')) header = true;
          raw.push(...line.slice(1).split(line.startsWith('!') ? /!!|\|\|/ : /\|\|/));
        } else if (raw.length && line.trim()) raw[raw.length - 1] += `\n${line}`;
      }
      if (raw.length === 0) continue;
      const n = table.headers.length + table.rows.length + 1;
      const row: string[] = [];
      const next: typeof open = [];
      const carry = () => {
        for (let o = open[row.length]; o && o.left > 0; o = open[row.length]) {
          next[row.length] = { text: o.text, left: o.left - 1 };
          row.push(o.text);
        }
      };
      for (const cell of raw.map(readCell)) {
        carry();
        for (let c = 0; c < cell.colspan; c++) {
          if ((open[row.length]?.left ?? 0) > 0)
            throw new Error(`${label}: row ${n} overlaps a cell from the row above`);
          next[row.length] = { text: cell.text, left: cell.rowspan - 1 };
          row.push(cell.text);
        }
      }
      carry();
      width ||= row.length;
      if (row.length !== width)
        throw new Error(`${label}: row ${n} fills ${row.length} columns, expected ${width}`);
      (header ? table.headers : table.rows).push(row);
      open = next;
    }
    if (open.some((o) => o.left > 0)) throw new Error(`${label}: a rowspan runs past the last row`);
    return table;
  });
}

/** Throws unless the header row reads exactly as expected; a changed table must not be guessed at. */
export function expectHeaders(
  actual: readonly string[],
  expected: readonly string[],
  where: string,
) {
  const found = actual.map(text);
  if (found.length !== expected.length || found.some((h, i) => h !== expected[i]))
    throw new Error(
      `${where}: columns are "${found.join(' | ')}", expected "${expected.join(' | ')}"`,
    );
}

export interface LinkedThing {
  page: string;
  name: string;
  /** `pic=`: tells the two kinds of Tracking apart. */
  pic: string | null;
  /** Text after the template, e.g. "(kebbit)". */
  after: string;
}

/** `{{plinkt|Swamp lizard (Hunter)|txt=Swamp lizard|pic=...}}` or `{{ilinkt|Wild kebbit}}`. */
export function parseLinkCell(cell: string, where: string): LinkedThing {
  const m = /^\{\{\s*[pi]linkt\s*\|([^{}]+)\}\}([\s\S]*)$/i.exec(unmarked(cell).trim());
  const parts = m ? splitParams(m[1]!).map((p) => p.trim()) : [];
  const named = (key: string) =>
    parts
      .find((p) => p.startsWith(`${key}=`))
      ?.slice(key.length + 1)
      .trim() || null;
  if (!m || !parts[0] || parts[0].includes('='))
    throw new Error(`${where}: no item or creature link in "${cell.slice(0, 60)}"`);
  const page = pageName(parts[0]);
  return { page, name: named('txt') ?? page, pic: named('pic'), after: plain(m[2]!) };
}

function parseLevel(cell: string, where: string): number {
  const level = Number(/^(?:Hunter )?(\d+)$/.exec(text(cell))?.[1]);
  if (!validLevel(level)) throw new Error(`${where}: no Hunter level in "${text(cell)}"`);
  return level;
}

/* ---------- rumours ---------- */

export interface ParsedRumours {
  tiers: RumourTierRow[];
  hunters: GuildHunterRow[];
  creatures: RumourCreatureRow[];
  dropRates: RumourDropRateRow[];
}

/** "1/17.42" -> 17.42. Throws on anything that is not one in a number. */
export function oneIn(cell: string, where: string): number {
  const n = parseNumber(/^1\s*\/\s*([\d,.]+)$/.exec(text(cell))?.[1]);
  if (n == null || n < 1) throw new Error(`${where}: cannot read the rate "${text(cell)}"`);
  return n;
}

function wholeNumber(cell: string, where: string): number {
  const n = parseNumber(text(cell));
  if (n == null || !Number.isInteger(n) || n < 1)
    throw new Error(`${where}: "${text(cell)}" is not a whole number`);
  return n;
}

const methodKey = (m: LinkedThing) => `${m.name}|${m.pic ?? ''}`;

function parseDropRates(section: string): {
  rows: RumourDropRateRow[];
  byKey: Map<string, string>;
} {
  const where = 'Drop rates';
  const [table] = parseGridTables(extractFootnotes(section).text, where);
  if (!table) throw new Error(`${where}: no table`);
  expectHeaders(
    table.headers[0] ?? [],
    [
      'Hunting method',
      'Hunting method',
      'Drop rate',
      'Pity threshold (without outfit)',
      'Pity threshold (with outfit)',
      'Adjusted drop rate (without outfit)',
      'Adjusted drop rate (with outfit)',
    ],
    where,
  );
  const byKey = new Map<string, string>();
  const rows = table.rows.map((c, i) => {
    const row = `${where}: row ${i + 1}`;
    const method = parseLinkCell(c[0]!, row);
    const name = method.after ? `${method.name} ${method.after}` : method.name;
    const id = slugify(name);
    if (byKey.has(methodKey(method))) throw new Error(`${row}: ${name} repeats a method`);
    byKey.set(methodKey(method), id);
    return {
      id,
      method: name,
      oneIn: oneIn(c[2]!, row),
      pity: wholeNumber(c[3]!, row),
      pityWithOutfit: wholeNumber(c[4]!, row),
      adjustedOneIn: oneIn(c[5]!, row),
      adjustedOneInWithOutfit: oneIn(c[6]!, row),
    };
  });
  return { rows, byKey };
}

/** Everything the Rumours tab needs from the `Hunters' Rumours` page. */
export function parseRumours(wikitext: string): ParsedRumours {
  const page = expandScp(wikitext);
  const list = sectionText(page, 'List of rumours');
  const rates = sectionText(page, 'Drop rates');
  if (list == null || rates == null)
    throw new Error(`${RUMOURS_PAGE}: no "List of rumours" or "Drop rates" section`);
  const { rows: dropRates, byKey } = parseDropRates(rates);

  const { text: lifted, notes } = extractFootnotes(list.slice(0, list.indexOf(rates)));
  const [tierTable, creatureTable] = parseGridTables(lifted, 'List of rumours');
  if (!tierTable || !creatureTable) throw new Error('List of rumours: expected two tables');

  expectHeaders(tierTable.headers[0] ?? [], ['Tier', 'Level', 'Guild Hunter'], 'Rumour tiers');
  const hunters: GuildHunterRow[] = [];
  const tiers = tierTable.rows.map((c): RumourTierRow => {
    const name = text(c[0]!);
    const where = `Rumour tier ${name}`;
    const note = c
      .map((cell) => noteOf(cell, notes))
      .join(' ')
      .trim();
    const quest = /^Also requires completion of ([^.]+)\.$/.exec(note)?.[1] ?? null;
    if (note && !quest) throw new Error(`${where}: cannot read the requirement "${note}"`);
    const links = [...c[2]!.matchAll(/\[\[([^\]|]+)\|([^\]]+)\]\]/g)];
    if (!name || links.length === 0) throw new Error(`${where}: no guild hunter`);
    const id = slugify(name);
    for (const l of links)
      hunters.push({
        id: slugify(l[2]!),
        name: l[2]!.trim(),
        tier: id,
        wikiPage: pageName(l[1]!),
      });
    return { id, name, level: parseLevel(c[1]!, where), quest };
  });

  const headers = (creatureTable.headers[0] ?? []).map(text);
  const FIRST = ['Level', 'Hunter creature', 'Hunter creature', 'Locations', 'Method', 'Method'];
  expectHeaders(headers.slice(0, FIRST.length), FIRST, 'Rumour creatures');
  // "Adept (Cervus)": the tier, and the last word of the guild hunter's name.
  const assigners = headers.slice(FIRST.length).flatMap((h, i) => {
    if (/^League region/.test(h)) return [];
    const m = /^(\S+) \((\S+)\)$/.exec(h);
    const hunter = m && hunters.find((g) => g.tier === slugify(m[1]!) && g.name.endsWith(m[2]!));
    if (!hunter) throw new Error(`Rumour creatures: unknown column "${h}"`);
    return [{ column: FIRST.length + i, id: hunter.id }];
  });
  if (new Set(assigners.map((a) => a.id)).size !== hunters.length)
    throw new Error('Rumour creatures: not exactly one column per guild hunter');

  const creatures = creatureTable.rows.map((c, i): RumourCreatureRow => {
    const row = `Rumour creatures: row ${i + 1}`;
    const creature = parseLinkCell(c[1]!, row);
    const where = `${row} (${creature.name})`;
    const method = parseLinkCell(c[4]!, where);
    const dropRateId = byKey.get(methodKey(method));
    if (!dropRateId) throw new Error(`${where}: ${method.name} is not in the drop rate table`);
    const locations = c[3]!
      .split(/<br\s*\/?>/i)
      .map((l) => ({ name: text(l), note: noteOf(l, notes) }))
      .filter((l) => l.name);
    if (locations.length === 0) throw new Error(`${where}: no location`);
    return {
      id: slugify(creature.name),
      name: creature.name,
      level: parseLevel(c[0]!, where),
      note: noteOf(c[0]!, notes),
      locations,
      method: method.name,
      dropRateId,
      assignedBy: assigners.flatMap(({ column, id }) => {
        const answer = /^\{\{\s*(yes|no)\s*\}\}$/i.exec(c[column]!)?.[1]?.toLowerCase();
        if (!answer) throw new Error(`${where}: "${c[column]}" is not yes or no`);
        return answer === 'yes' ? [id] : [];
      }),
      wikiPage: creature.page,
    };
  });
  return { tiers, hunters, creatures, dropRates };
}

/** Ids that repeat, as errors. */
export function duplicates(kind: string, rows: readonly { id: string }[]): string[] {
  const seen = new Set<string>();
  return rows.flatMap((r) => {
    if (seen.has(r.id)) return [`${kind} ${r.id}: duplicate id`];
    seen.add(r.id);
    return [];
  });
}

export function validateRumours(s: HunterRumoursSnapshot): string[] {
  const errors = [
    ...duplicates('tier', s.tiers),
    ...duplicates('guild hunter', s.hunters),
    ...duplicates('creature', s.creatures),
    ...duplicates('drop rate', s.dropRates),
  ];
  if (s.tiers.length !== 4) errors.push(`${s.tiers.length} rumour tiers, expected 4`);
  if (s.creatures.length < 25) errors.push(`only ${s.creatures.length} rumour creatures`);
  if (s.dropRates.length < 8) errors.push(`only ${s.dropRates.length} drop rates`);
  if (s.tiers.some((t, i) => i > 0 && t.level <= s.tiers[i - 1]!.level))
    errors.push('tier levels are not ascending');
  for (const h of s.hunters)
    if (!s.creatures.some((c) => c.assignedBy.includes(h.id)))
      errors.push(`guild hunter ${h.id}: assigns nothing`);
  for (const c of s.creatures)
    if (c.assignedBy.length === 0) errors.push(`creature ${c.id}: nobody assigns it`);
  for (const d of s.dropRates) {
    if (d.pityWithOutfit > d.pity) errors.push(`drop rate ${d.id}: the outfit raises the pity`);
    if (d.adjustedOneIn > d.oneIn || d.adjustedOneInWithOutfit > d.adjustedOneIn)
      errors.push(`drop rate ${d.id}: adjusted rates are out of order`);
  }
  const strings = [
    ...s.tiers.flatMap((t) => [t.name, t.quest ?? '']),
    ...s.hunters.map((h) => h.name),
    ...s.creatures.flatMap((c) => [
      c.name,
      c.note,
      c.method,
      ...c.locations.flatMap((l) => [l.name, l.note]),
    ]),
    ...s.dropRates.map((d) => d.method),
  ];
  for (const v of strings) if (MARKUP.test(v)) errors.push(`unparsed wiki markup in "${v}"`);
  return errors;
}

/* ---------- bird houses ---------- */

export type ParsedBirdhouse = Omit<BirdhouseTierRow, 'log' | 'logItemId'>;

export interface ParsedBirdhouses {
  housesPerRun: number;
  runSeconds: number | null;
  notes: HunterBirdhousesSnapshot['notes'];
  tiers: ParsedBirdhouse[];
}

/** The table on `Bird house trapping/Table`, with the footnotes on its headers. */
export function parseBirdhouseTable(wikitext: string): ParsedBirdhouses {
  const where = 'Bird house table';
  const { text: lifted, notes } = extractFootnotes(expandScp(wikitext));
  const [table] = parseGridTables(lifted, where);
  const [top, second] = table?.headers ?? [];
  if (!table || !top || !second) throw new Error(`${where}: expected a table with two header rows`);

  const housesPerRun = Number(/^XP per (\d+) houses$/.exec(text(top[6] ?? ''))?.[1]);
  if (!(housesPerRun > 0)) throw new Error(`${where}: no "XP per N houses" column`);
  const perRun = `XP per ${housesPerRun} houses`;
  expectHeaders(
    top,
    [
      ...['Crafting', 'Crafting', 'Crafting', 'Crafting'],
      ...['Hunter', 'Hunter', perRun, perRun],
      ...['Effective XP/Hour', 'Effective XP/Hour', '# to goal', '# to goal'],
    ],
    where,
  );
  expectHeaders(
    second,
    [
      ...['Item', 'Item', 'Level', 'XP', 'Level', 'XP'],
      ...['Crafting', 'Hunter', 'Crafting', 'Hunter', 'Birdhouses', 'Runs'],
    ],
    where,
  );
  const effective = noteOf(top[8]!, notes);
  if (!effective) throw new Error(`${where}: the effective XP/hour column has lost its footnote`);

  return {
    housesPerRun,
    runSeconds: parseNumber(/birdhouse run takes (\d+) seconds/i.exec(effective)?.[1]),
    notes: {
      craftingLevel: noteOf(second[2]!, notes),
      hunterLevel: noteOf(second[4]!, notes),
      xpPerRun: noteOf(top[6]!, notes),
      effectiveXpPerHour: effective,
      toGoal: noteOf(top[10]!, notes),
    },
    tiers: table.rows.map((c, i) => {
      const item = parseLinkCell(c[0]!, `${where}: row ${i + 1}`);
      const num = (col: number) => {
        const n = parseNumber(text(c[col]!));
        if (n == null || n <= 0)
          throw new Error(`${where}: ${item.name}, column ${col + 1}: "${text(c[col]!)}"`);
        return n;
      };
      return {
        id: slugify(item.name),
        name: item.name,
        craftingLevel: num(2),
        craftingXp: num(3),
        hunterLevel: num(4),
        hunterXp: num(5),
        craftingXpPerRun: num(6),
        hunterXpPerRun: num(7),
        craftingXpPerHour: num(8),
        hunterXpPerHour: num(9),
        housesToGoal: num(10),
        runsToGoal: num(11),
        wikiPage: item.page,
      };
    }),
  };
}

/** Minutes a bird house takes to fill, from the lead of `Bird house trapping`. */
export function parseFillMinutes(wikitext: string): number {
  const m = /After waiting around (\d+) minutes, a bird house will be completely filled/.exec(
    plain(wikitext.split(/^==/m)[0]!),
  );
  if (!m) throw new Error(`${BIRDHOUSE_PAGE}: the lead no longer says how long a house takes`);
  return Number(m[1]);
}

/** The log in a bird house page's `{{Recipe}}`, and the recipe's Crafting level and XP. */
export function parseBirdhouseRecipe(
  wikitext: string,
  where: string,
): { log: string; craftingLevel: number | null; craftingXp: number | null } {
  const params = new Map(
    splitParams(templateBody(wikitext, 'Recipe') ?? '').flatMap((p) => {
      const eq = p.indexOf('=');
      return eq < 0 ? [] : [[p.slice(0, eq).trim(), p.slice(eq + 1).trim()] as const];
    }),
  );
  const mats = [...params].filter(([k]) => /^mat\d+$/.test(k));
  const logs = mats.filter(([, item]) => /\blogs$/i.test(item));
  const [key, log] = logs[0] ?? [];
  if (!key || !log || logs.length !== 1) throw new Error(`${where}: no single log in its recipe`);
  if ((params.get(`${key}quantity`) ?? '1') !== '1')
    throw new Error(`${where}: the recipe uses more than one log`);
  if (params.get('skill1') !== 'Crafting') throw new Error(`${where}: not a Crafting recipe`);
  return {
    log: pageName(log),
    craftingLevel: parseNumber(params.get('skill1lvl')),
    craftingXp: parseNumber(params.get('skill1exp')),
  };
}

/** Adds each tier's log and its GE id. `pages` is keyed by the tier's `wikiPage`. */
export function buildBirdhouses(
  tiers: readonly ParsedBirdhouse[],
  pages: ReadonlyMap<string, { text: string }>,
  items: ItemIndex,
): BirdhouseTierRow[] {
  return tiers.map(({ wikiPage, ...tier }) => {
    const page = pages.get(wikiPage);
    if (!page) throw new Error(`"${wikiPage}" not found`);
    const recipe = parseBirdhouseRecipe(page.text, wikiPage);
    if (recipe.craftingLevel !== tier.craftingLevel || recipe.craftingXp !== tier.craftingXp)
      throw new Error(`${wikiPage}: its recipe and the bird house table disagree on Crafting`);
    return { ...tier, log: recipe.log, logItemId: items.get(recipe.log)?.id ?? null, wikiPage };
  });
}

export function validateBirdhouses(s: HunterBirdhousesSnapshot): string[] {
  const errors = duplicates('bird house', s.tiers);
  if (s.tiers.length < 9) errors.push(`only ${s.tiers.length} bird houses; the table lists 9`);
  for (const [i, t] of s.tiers.entries()) {
    const where = `bird house ${t.id}`;
    if (!validLevel(t.craftingLevel) || !validLevel(t.hunterLevel))
      errors.push(`${where}: a level is not 1 to 99`);
    if (i > 0 && t.hunterLevel <= s.tiers[i - 1]!.hunterLevel)
      errors.push(`${where}: Hunter levels are not ascending`);
    if (
      t.hunterXpPerRun !== t.hunterXp * s.housesPerRun ||
      t.craftingXpPerRun !== t.craftingXp * s.housesPerRun
    )
      errors.push(`${where}: XP per run is not ${s.housesPerRun} houses' XP`);
    if (
      s.runSeconds != null &&
      (t.hunterXpPerHour !== (t.hunterXpPerRun * 3600) / s.runSeconds ||
        t.craftingXpPerHour !== (t.craftingXpPerRun * 3600) / s.runSeconds)
    )
      errors.push(`${where}: effective XP/hour does not match ${s.runSeconds} seconds a run`);
    if (t.runsToGoal !== t.housesToGoal / s.housesPerRun)
      errors.push(`${where}: runs and bird houses to the goal disagree`);
    if (MARKUP.test(`${t.name}${t.log}`)) errors.push(`${where}: unparsed wiki markup`);
  }
  if (MARKUP.test(Object.values(s.notes).join(' ')))
    errors.push('bird house notes: unparsed wiki markup');
  return errors;
}

/* ---------- Hunter areas ---------- */

/** Rows of the "Hunter areas" table: one per creature per area. The map column is not kept. */
export function parseHunterAreas(wikitext: string): HunterAreaRow[] {
  const where = 'Hunter areas';
  const section = sectionText(expandScp(wikitext), where);
  if (section == null) throw new Error(`${HUNTER_PAGE}: no "${where}" section`);
  const [table] = parseGridTables(extractFootnotes(section).text, where);
  if (!table) throw new Error(`${where}: no table`);
  expectHeaders(
    table.headers[0] ?? [],
    ["Hunter guide's name", 'Area', 'Hunter', 'Hunter creatures', 'Hunter creatures', 'Map'],
    where,
  );
  return table.rows.map((c, i) => {
    const row = `${where}: row ${i + 1}`;
    const guide = text(c[0]!);
    const area = text(c[1]!);
    const areaPage = firstLinkTarget(c[1]!);
    if (!guide || !area || !areaPage) throw new Error(`${row}: no area`);
    const link = parseLinkCell(c[3]!, row);
    // "{{plinkt|Bird house}}s" reads "Bird houses".
    if (!/^[a-z]*$/.test(link.after)) throw new Error(`${row}: unexpected text "${link.after}"`);
    const creature = `${link.name}${link.after}`;
    return {
      id: slugify(`${guide} ${area} ${creature}`),
      guide,
      area,
      areaPage: pageName(areaPage),
      level: parseLevel(c[2]!, `${row} (${creature})`),
      creature,
      creaturePage: link.page,
    };
  });
}

export function validateAreas(s: HunterAreasSnapshot): string[] {
  const errors = duplicates('area row', s.rows);
  if (s.rows.length < 50) errors.push(`only ${s.rows.length} Hunter area rows`);
  for (const r of s.rows)
    if (MARKUP.test(`${r.guide}${r.area}${r.creature}`))
      errors.push(`area row ${r.id}: unparsed wiki markup`);
  return errors;
}
