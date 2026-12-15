/**
 * Pure parsing behind `pnpm sync:fletching`: the Wiki's Fletching and Vale Totems tables become
 * bows.json, projectiles.json and vale-totems.json. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Bows: the "Unstrung" and "Strung" tables on `Fletching`. Crossbows and shields: the two
 *   `Template:Table/Fletching/...` tables that page shows.
 * - Projectiles: the other `Template:Table/Fletching/...` tables and the tables written on
 *   `Fletching` itself. Ascension bolts: the table on `Fletching training`.
 * - Set sizes, materials per set and item ids: the item's recipe in the skill's actions.json,
 *   which must agree with the table on level, materials and XP.
 * - Quest and Slayer unlocks: the notes on `Fletching/Level up table`.
 * - Vale Totems: the requirements, "Rewards" and shop tables on `Vale Totems`, XP from
 *   `Template:Vale Totem creation`, and odds from `Vale offerings`.
 * Grand Exchange prices are joined live by the server.
 */
import type {
  FletchingBowKind,
  FletchingBowRow,
  FletchingBowsSnapshot,
  FletchingProjectileKind,
  FletchingProjectileRow,
  FletchingProjectilesSnapshot,
  FletchingStepKind,
  FletchingStepRow,
  FletchingValeTotemsSnapshot,
  ItemQty,
  SkillAction,
  ValeTotemRewardRow,
  ValeTotemTierRow,
} from '../../src/snapshots/types.js';
import { parseRange } from './agility.js';
import { duplicates, expandScp, parseGridTables } from './hunter.js';
import { parseNumber, round, slugify, type ItemIndex } from './normalize.js';
import {
  MARKUP,
  extractFootnotes,
  notesIn,
  pageName,
  plain,
  sectionText,
  unmarked,
} from './runecraft.js';
import { namedParams, templateBodies } from './woodcutting.js';

export const FLETCHING_PAGE = 'Fletching';
export const TRAINING_PAGE = 'Fletching training';
export const LEVELS_PAGE = 'Fletching/Level up table';
export const VALE_PAGE = 'Vale Totems';
export const OFFERINGS_PAGE = 'Vale offerings';
export const CREATION_TEMPLATE = 'Template:Vale Totem creation';
export const tableTemplate = (name: string) => `Template:Table/Fletching/${name}`;
export const CROSSBOWS_TEMPLATE = tableTemplate('Crossbows');
export const SHIELDS_TEMPLATE = tableTemplate('Shields');

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
const text = (cell: string) => plain(unmarked(cell));

function section(wikitext: string, page: string, heading: string): string {
  const s = sectionText(wikitext, heading);
  if (s == null) throw new Error(`${page}: no "${heading}" section`);
  return s;
}

function positive(cell: string, where: string): number {
  const n = parseNumber(text(cell));
  if (n == null || n <= 0) throw new Error(`${where}: "${text(cell)}" is not a positive number`);
  return n;
}

function levelOf(value: string | undefined, where: string): number {
  const level = Number(value);
  if (!validLevel(level)) throw new Error(`${where}: no Fletching level in "${value ?? ''}"`);
  return level;
}

/* ---------- item tables ---------- */

interface TableItem {
  item: string;
  quantity: number;
}

/** `{{plinkp|Teak logs}} {{plinkp|Jerboa tail}}<sup>×5</sup>` as items and quantities. */
export function parseMaterials(cell: string, where: string): TableItem[] {
  const out: TableItem[] = [];
  const rest = unmarked(cell).replace(
    /\{\{\s*plink[pt]\s*\|([^{}|]+)(?:\|[^{}]*)?\}\}(?:\s*<sup>\s*×\s*(\d+)\s*<\/sup>)?/gi,
    (_m, item: string, quantity?: string) => {
      out.push({ item: pageName(item), quantity: Number(quantity ?? 1) });
      return '';
    },
  );
  if (out.length === 0 || rest.trim())
    throw new Error(`${where}: cannot read the items in "${cell.slice(0, 80)}"`);
  return out;
}

export interface ItemTableRow {
  item: string;
  level: number;
  /** As the table gives it: per item or per set. */
  xp: number;
  materials: TableItem[];
  xpPerHour: number | null;
  rateNote: string;
  /** Footnotes on the item itself. */
  note: string;
}

/**
 * The first table in the text, whose columns must start Level, item, Materials, then `xpHeader`.
 * The plain "XP/h" column is read when there is one; the 3-tick, 1-tick and "Active" columns
 * next to it need tick manipulation and are left out.
 */
export function parseItemTable(wikitext: string, where: string, xpHeader: string): ItemTableRow[] {
  const { text: lifted, notes } = extractFootnotes(
    expandScp(wikitext).replace(/<noinclude>[\s\S]*?<\/noinclude>/g, ''),
  );
  const [table] = parseGridTables(lifted, where);
  if (!table) throw new Error(`${where}: no table`);
  const headers = (table.headers[0] ?? []).map(text);
  const materialsAt = headers.indexOf('Materials');
  const xpAt = headers.indexOf(xpHeader);
  if (headers[0] !== 'Fletching Level' || materialsAt !== 3 || xpAt !== 4)
    throw new Error(
      `${where}: columns are "${headers.join(' | ')}", expected level, item, Materials, ${xpHeader}`,
    );
  const rateAt = headers.indexOf('XP/h');
  const noteText = (cell: string) =>
    notesIn(cell, notes)
      .map((n) => n.text)
      .join(' ');
  if (table.rows.length === 0) throw new Error(`${where}: no rows`);
  return table.rows.map((c, i) => {
    const row = `${where}: row ${i + 1}`;
    const [item, extra] = parseMaterials(c[1]!, row);
    if (!item || extra) throw new Error(`${row}: expected one item`);
    const rate = rateAt < 0 ? null : positive(c[rateAt]!, `${row}: XP/h`);
    return {
      item: item.item,
      level: levelOf(text(c[0]!), row),
      xp: positive(c[xpAt]!, `${row}: XP`),
      materials: parseMaterials(c[materialsAt]!, row),
      xpPerHour: rate,
      rateNote:
        rate == null ? '' : noteText(c[rateAt]!) || noteText(table.headers[0]![rateAt] ?? ''),
      note: noteText(c[1]!),
    };
  });
}

/* ---------- recipes ---------- */

/**
 * Table figures that the item's own page and recipe contradict. The recipe is used. Any other
 * disagreement fails the sync, so a new one is looked at before it is trusted.
 */
export const KNOWN_XP_DIFFERENCES: Readonly<Record<string, number>> = {
  'Magic shortbow': 83.2,
  'Rune javelin': 12.4,
  'Topaz dragon bolts': 4,
  'Moonlight antler bolts': 12,
  'Atlatl dart': 9.5,
};

const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** The one recipe that makes the row's item from the row's materials. */
export function findRecipe(
  row: ItemTableRow,
  actions: readonly SkillAction[],
  where: string,
): SkillAction & { xp: number } {
  const wanted = row.materials
    .map((m) => m.item)
    .sort()
    .join('|');
  const matches = actions.filter(
    (a) =>
      a.source === 'recipe' &&
      a.outputs.length === 1 &&
      a.outputs[0]!.item === row.item &&
      a.inputs
        .map((i) => i.item)
        .sort()
        .join('|') === wanted,
  );
  const recipe = matches[0];
  const at = `${where}: ${row.item}`;
  if (!recipe || matches.length > 1)
    throw new Error(`${at}: ${matches.length} recipes match the table's materials, expected 1`);
  if (recipe.level !== row.level)
    throw new Error(`${at}: level ${row.level} in the table, ${recipe.level} in the recipe`);
  const { xp } = recipe;
  if (xp == null) throw new Error(`${at}: the recipe has no XP`);
  const set = recipe.outputs[0]!.quantity;
  if (
    !same(xp, row.xp) &&
    !same(xp, row.xp * set) &&
    !same(KNOWN_XP_DIFFERENCES[row.item] ?? NaN, row.xp)
  )
    throw new Error(`${at}: ${row.xp} XP in the table, ${xp} for ${set} in the recipe`);
  for (const m of row.materials) {
    const used = recipe.inputs.find((i) => i.item === m.item)!.quantity;
    if (!same(used, m.quantity) && !same(used, m.quantity * set))
      throw new Error(`${at}: ${m.quantity} ${m.item} in the table, ${used} in the recipe`);
  }
  return { ...recipe, xp };
}

/**
 * Item name (lower case) -> the quest or unlock named on its line of the level-up table:
 * "The Knight's Sword", "Zogre Flesh Eaters (partial)", "Broader Fletching (...)".
 */
export function parseUnlocks(wikitext: string): Map<string, string> {
  const unlocks = new Map<string, string>();
  for (const [line, item] of wikitext.matchAll(/^\* Fletch \{\{plink\|([^{}|]+)[^\n]*$/gm)) {
    const note = /\((?:with|after)\b.*\)\s*$/.exec(line)?.[0];
    if (!note) continue;
    const quest = /\{\{SCP\|Quest\}\}\s*\[\[([^\]|]+)/.exec(note)?.[1];
    const points = /\b(\d+) \[\[Slayer reward point\]\]s/.exec(note)?.[1];
    if (quest)
      unlocks.set(item!.toLowerCase(), /\bpartial\b/.test(note) ? `${quest} (partial)` : quest);
    else if (points)
      unlocks.set(item!.toLowerCase(), `Broader Fletching (${points} Slayer reward points)`);
  }
  if (unlocks.size === 0) throw new Error(`${LEVELS_PAGE}: no quest or Slayer unlocks`);
  return unlocks;
}

/* ---------- bows, crossbows and shields ---------- */

export interface BowTables {
  unstrung: ItemTableRow[];
  strung: ItemTableRow[];
  crossbows: ItemTableRow[];
  shields: ItemTableRow[];
}

export function parseBowTables(fletching: string, crossbows: string, shields: string): BowTables {
  return {
    unstrung: parseItemTable(section(fletching, FLETCHING_PAGE, 'Unstrung'), 'Unstrung', 'XP'),
    strung: parseItemTable(section(fletching, FLETCHING_PAGE, 'Strung'), 'Strung', 'XP'),
    crossbows: parseItemTable(crossbows, 'Crossbows', 'Experience'),
    shields: parseItemTable(shields, 'Shields', 'XP'),
  };
}

const bowKind = (name: string): FletchingBowKind => {
  if (/\bshortbow$/i.test(name)) return 'shortbow';
  if (/\blongbow$/i.test(name)) return 'longbow';
  if (/\bogre bow$/i.test(name)) return 'ogre_bow';
  throw new Error(`Strung: do not know what kind of bow "${name}" is`);
};

export function buildBows(
  tables: BowTables,
  actions: readonly SkillAction[],
  unlocks: ReadonlyMap<string, string>,
): FletchingBowRow[] {
  const build = (
    kind: FletchingBowKind,
    stages: [FletchingStepKind, ItemTableRow][],
  ): FletchingBowRow => {
    const recipes = stages.map(([step, row]) => ({
      step,
      recipe: findRecipe(row, actions, kind),
    }));
    const steps = recipes.map(({ step, recipe }): FletchingStepRow => ({
      kind: step,
      xp: recipe.xp,
      inputs: recipe.inputs,
      output: recipe.outputs[0]!,
    }));
    const last = recipes.at(-1)!.recipe;
    steps.slice(1).forEach((s, i) => {
      if (!s.inputs.some((m) => m.item === steps[i]!.output.item))
        throw new Error(`${last.name}: the ${s.kind} step does not use ${steps[i]!.output.item}`);
    });
    if (recipes.some((r) => r.recipe.level !== last.level))
      throw new Error(`${last.name}: its steps need different levels`);
    const log = steps[0]!.inputs.find((m) => /\blogs$/i.test(m.item));
    if (!log) throw new Error(`${last.name}: not made from logs`);
    return {
      id: slugify(last.name),
      name: last.name,
      kind,
      level: last.level,
      log: log.item,
      steps,
      requirement: unlocks.get(last.name.toLowerCase()) ?? null,
      wikiPage: last.wikiPage,
    };
  };

  const left = new Set(tables.unstrung);
  const bows = tables.strung.map((strung) => {
    const cut = tables.unstrung.find((u) => strung.materials.some((m) => m.item === u.item));
    if (!cut) throw new Error(`Strung: no unstrung bow for ${strung.item}`);
    left.delete(cut);
    return build(bowKind(strung.item), [
      ['cut', cut],
      ['string', strung],
    ]);
  });
  if (left.size)
    throw new Error(`Unstrung: ${[...left].map((r) => r.item).join(', ')} is never strung`);
  if (tables.crossbows.length % 3 !== 0)
    throw new Error(`Crossbows: ${tables.crossbows.length} rows, expected three for each crossbow`);
  const crossbows = tables.crossbows.flatMap((stock, i, all) =>
    i % 3 === 0
      ? [
          build('crossbow', [
            ['cut', stock],
            ['limbs', all[i + 1]!],
            ['string', all[i + 2]!],
          ]),
        ]
      : [],
  );
  const shields = tables.shields.map((s) => build('shield', [['cut', s]]));
  return [...bows, ...crossbows, ...shields];
}

const badItem = (i: ItemQty) => !i.item || MARKUP.test(i.item) || !(i.quantity > 0);

export function validateBows({ bows }: FletchingBowsSnapshot): string[] {
  const errors = duplicates('bow', bows);
  for (const [kind, least] of [
    ['shortbow', 6],
    ['longbow', 6],
    ['crossbow', 8],
    ['shield', 6],
  ] as const) {
    const n = bows.filter((b) => b.kind === kind).length;
    if (n < least) errors.push(`only ${n} rows of kind ${kind}, expected at least ${least}`);
  }
  for (const b of bows) {
    if (!validLevel(b.level)) errors.push(`bow ${b.id}: level ${b.level}`);
    if (b.steps.length === 0) errors.push(`bow ${b.id}: no steps`);
    for (const s of b.steps) {
      if (!(s.xp > 0)) errors.push(`bow ${b.id}: no XP for ${s.kind}`);
      if (s.inputs.length === 0 || [...s.inputs, s.output].some(badItem))
        errors.push(`bow ${b.id}: bad items for ${s.kind}`);
      if (s.output.quantity !== 1) errors.push(`bow ${b.id}: ${s.kind} does not make one item`);
    }
  }
  return errors;
}

/* ---------- projectiles ---------- */

interface ProjectileTable {
  kind: FletchingProjectileKind;
  /** Page the table is on; null for a section of `Fletching`. */
  page: string | null;
  section: string | null;
  xpHeader: string;
  /** The table has a plain XP/h column. */
  rate: boolean;
}

const template = (
  kind: FletchingProjectileKind,
  name: string,
  xpHeader: string,
  rate = true,
): ProjectileTable => ({ kind, page: tableTemplate(name), section: null, xpHeader, rate });
const inline = (heading: string, xpHeader: string, rate = false): ProjectileTable => ({
  kind: 'other',
  page: null,
  section: heading,
  xpHeader,
  rate,
});

export const PROJECTILE_TABLES: readonly ProjectileTable[] = [
  template('arrow', 'Arrows', 'XP/arrow'),
  template('ogre_arrow', 'Ogre arrows', 'XP/arrow'),
  template('bolt', 'Bolts', 'XP/bolt'),
  {
    kind: 'bolt',
    page: TRAINING_PAGE,
    section: 'Ascension Shards',
    xpHeader: 'XP',
    rate: true,
  },
  template('tipped_bolt', 'Tipped bolts', 'XP/bolt'),
  template('tipped_bolt', 'Tipped dragon bolts', 'XP/bolt'),
  template('dart', 'Darts', 'XP/dart', false),
  template('javelin', 'Javelins', 'XP/ javelin'),
  inline('Kebbit bolts', 'XP'),
  inline('Antler bolts', 'XP'),
  inline('Atlatl dart', 'XP/dart'),
  inline('Spears', 'XP/spear', true),
];

/** The pages that hold the projectile tables. */
export const PROJECTILE_PAGES: readonly string[] = [
  ...new Set(PROJECTILE_TABLES.map((t) => t.page ?? FLETCHING_PAGE)),
];

/** The ascension table has one item column and no materials column; its material is in the cost. */
export function parseAscension(wikitext: string, where: string): ItemTableRow[] {
  const { text: lifted, notes } = extractFootnotes(expandScp(wikitext));
  const [table] = parseGridTables(lifted, where);
  const headers = (table?.headers[0] ?? []).map(text);
  if (!table || headers.slice(0, 5).join('|') !== 'Fletching Level|Item|XP|XP/h|Material cost')
    throw new Error(`${where}: columns are "${headers.join(' | ')}"`);
  return table.rows.map((c, i) => {
    const row = `${where}: row ${i + 1}`;
    const [item] = parseMaterials(c[1]!, row);
    const material = /^\{\{Coins\|\{\{GEP\|([^{}|]+)\}\}\}\}$/.exec(unmarked(c[4]!).trim())?.[1];
    if (!material) throw new Error(`${row}: no single material in "${c[4]}"`);
    return {
      item: item!.item,
      level: levelOf(text(c[0]!), row),
      xp: positive(c[2]!, `${row}: XP`),
      materials: [{ item: material, quantity: 1 }],
      xpPerHour: positive(c[3]!, `${row}: XP/h`),
      rateNote: notesIn(table.headers[0]![3]!, notes)
        .map((n) => n.text)
        .join(' '),
      note: '',
    };
  });
}

export function buildProjectiles(
  pages: ReadonlyMap<string, string>,
  actions: readonly SkillAction[],
  unlocks: ReadonlyMap<string, string>,
  tables: readonly ProjectileTable[] = PROJECTILE_TABLES,
): FletchingProjectileRow[] {
  return tables.flatMap((t) => {
    const page = t.page ?? FLETCHING_PAGE;
    const where = t.section ?? page.replace('Template:Table/Fletching/', '');
    const whole = pages.get(page);
    if (whole == null) throw new Error(`"${page}" not found`);
    const body = t.section ? section(whole, page, t.section) : whole;
    const rows =
      page === TRAINING_PAGE
        ? parseAscension(body, where)
        : parseItemTable(body, where, t.xpHeader);
    if (rows.some((r) => (r.xpPerHour != null) !== t.rate))
      throw new Error(`${where}: the XP/h column has ${t.rate ? 'gone' : 'appeared'}`);
    return rows.map((row): FletchingProjectileRow => {
      const recipe = findRecipe(row, actions, where);
      return {
        id: slugify(row.item),
        name: row.item,
        kind: t.kind,
        level: row.level,
        xpPerSet: recipe.xp,
        inputs: recipe.inputs,
        output: recipe.outputs[0]!,
        xpPerHour: row.xpPerHour,
        rateNote: row.rateNote,
        // The Slayer unlock is in `requirement`.
        note: /^Requires the broader fletching/i.test(row.note) ? '' : row.note,
        requirement: unlocks.get(row.item.toLowerCase()) ?? null,
        wikiPage: recipe.wikiPage,
      };
    });
  });
}

/** The quest that the training guide says is for smithing dart tips only. */
export function parseDartTipQuest(training: string): string {
  const m =
    /\[\[([^\]|]+)\]\] quest is '''not''' required to fletch darts, only for smithing \[\[Dart tip/i.exec(
      training,
    );
  if (!m) throw new Error(`${TRAINING_PAGE}: the sentence about smithing dart tips has changed`);
  return m[1]!;
}

export function validateProjectiles({ projectiles }: FletchingProjectilesSnapshot): string[] {
  const errors = duplicates('projectile', projectiles);
  for (const [kind, least] of [
    ['arrow', 10],
    ['ogre_arrow', 11],
    ['bolt', 10],
    ['tipped_bolt', 20],
    ['dart', 9],
    ['javelin', 8],
    ['other', 5],
  ] as const) {
    const n = projectiles.filter((p) => p.kind === kind).length;
    if (n < least) errors.push(`only ${n} rows of kind ${kind}, expected at least ${least}`);
  }
  for (const p of projectiles) {
    const where = `projectile ${p.id}`;
    if (!validLevel(p.level)) errors.push(`${where}: level ${p.level}`);
    if (!(p.xpPerSet > 0)) errors.push(`${where}: no XP`);
    if (p.inputs.length === 0 || [...p.inputs, p.output].some(badItem))
      errors.push(`${where}: bad items`);
    if (MARKUP.test(`${p.name} ${p.note} ${p.rateNote} ${p.requirement ?? ''}`))
      errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}

/* ---------- Vale Totems ---------- */

export interface ParsedVale {
  level: number;
  miniquest: string;
  /** Wood -> level, e.g. "Oak" -> 20. */
  levels: Map<string, number>;
  /** Log -> offerings. */
  offerings: Map<string, { visits: number; offerings: number }>;
  shop: Map<string, { cost: number; description: string }>;
}

const OFFERING_HEADERS =
  'Log|Visits|Base Offerings|1 Decoration|2 Decorations|3 Decorations|4 Decorations|Total Offerings With 4 Decorations';

export function parseVale(wikitext: string): ParsedVale {
  const reqs = section(wikitext, VALE_PAGE, 'Requirements');
  const level = levelOf(/Level (\d+) \[\[Fletching\]\] is required/.exec(reqs)?.[1], VALE_PAGE);
  const miniquest = /Completion of the \[\[([^\]|]+)/.exec(reqs)?.[1];
  if (!miniquest) throw new Error(`${VALE_PAGE}: no miniquest in the requirements`);
  const levels = new Map(
    [...reqs.matchAll(/^\* (\w+): \[\[File:Fletching icon[^\]]*\]\] (\d+) Fletching$/gm)].map(
      (m) => [m[1]!, levelOf(m[2], `${VALE_PAGE}: ${m[1]}`)],
    ),
  );
  if (levels.size === 0) throw new Error(`${VALE_PAGE}: no level for each wood`);

  const rewards = section(wikitext, VALE_PAGE, 'Rewards');
  const [table] = parseGridTables(extractFootnotes(rewards).text, 'Rewards');
  if (!table || (table.headers[0] ?? []).map(text).join('|') !== OFFERING_HEADERS)
    throw new Error(`Rewards: the offerings table has changed`);
  const offerings = new Map(
    table.rows.map((c) => {
      const log = text(c[0]!);
      const [visits, , , , , each, total] = c.slice(1).map((n) => positive(n, `Rewards: ${log}`));
      if (visits! * each! !== total)
        throw new Error(`Rewards: ${log}: ${visits} visits of ${each} is not ${total}`);
      return [log, { visits: visits!, offerings: total }];
    }),
  );

  if (!/\{\{StoreTableHead\|currency=points\b/.test(rewards))
    throw new Error('Rewards: the shop no longer charges points');
  const shop = new Map(
    templateBodies(rewards, 'StoreLine').map((body) => {
      const p = namedParams(body, 'Rewards shop');
      const name = p.get('name') ?? '';
      const cost = parseNumber(p.get('sell'));
      if (!name || cost == null) throw new Error(`Rewards shop: no name or cost in "${body}"`);
      return [name, { cost, description: plain(p.get('column1') ?? '') }];
    }),
  );
  const logged = Number(/has (\d+) \[\[collection log\]\] items/i.exec(wikitext)?.[1]);
  if (shop.size !== logged)
    throw new Error(`Rewards shop: ${shop.size} items, but the collection log has ${logged}`);
  return { level, miniquest, levels, offerings, shop };
}

export interface ParsedTotem {
  log: string;
  buildXp: number;
  decorationXp: number;
  xpPerTotem: number;
  decorationsPerTotem: number;
  offerings: number;
  decorations: { item: string; level: number }[];
}

/** One `{{Recipe tabber}}` for each wood, with a tab for each decoration. */
export function parseTotemRecipes(wikitext: string): ParsedTotem[] {
  return templateBodies(wikitext, 'Recipe tabber').map((body, i) => {
    const where = `${CREATION_TEMPLATE}: recipe ${i + 1}`;
    const p = namedParams(body, where);
    const num = (key: string) => positive(p.get(key) ?? '', `${where}: ${key}`);
    const notes = plain((p.get('notes') ?? '').replace(/\[\[File:[^\]]*\]\]/g, ''));
    const [, build, decorate] =
      /, ([\d.]+) per build\/carving, and ([\d.]+) per decoration\.$/.exec(notes) ?? [];
    const log = p.get('mat1') ?? '';
    if (!build || !decorate || !log) throw new Error(`${where}: cannot read "${notes}"`);
    const decorations = [];
    for (let n = 1; p.has(`tab${n}`); n++)
      decorations.push({
        item: p.get(`tab${n}`)!,
        level: levelOf(p.get(`tab${n}skill1lvl`), `${where}: tab ${n}`),
      });
    const totem = {
      log,
      buildXp: Number(build),
      decorationXp: Number(decorate),
      xpPerTotem: num('skill1exp'),
      decorationsPerTotem: num('mat2quantity'),
      offerings: num('output1quantity'),
      decorations,
    };
    // One build, three carvings and the decorations.
    const sum = 4 * totem.buildXp + totem.decorationsPerTotem * totem.decorationXp;
    if (Math.abs(sum - totem.xpPerTotem) > 0.01)
      throw new Error(`${where}: the parts give ${round(sum)} XP, not ${totem.xpPerTotem}`);
    return totem;
  });
}

export interface ParsedOfferings {
  perRoll: number;
  drops: {
    name: string;
    chance: number;
    quantityLow: number;
    quantityHigh: number;
    unique: boolean;
  }[];
}

/** The unique roll and the parts of the loot table that do not depend on level. */
export function parseOfferings(wikitext: string): ParsedOfferings {
  const perRoll = Number(
    /consumes (\d+) of them for one \[\[Vale Research Point/.exec(wikitext)?.[1],
  );
  if (!(perRoll > 0)) throw new Error(`${OFFERINGS_PAGE}: no number of offerings for one rummage`);
  const read = (heading: string, unique: boolean) =>
    templateBodies(section(wikitext, OFFERINGS_PAGE, heading), 'DropsLineReward').map((body) => {
      const p = namedParams(body, heading);
      const name = p.get('name') ?? '';
      const [, hit, of] = /^([\d.]+)\/([\d,]+)$/.exec(p.get('rarity') ?? '') ?? [];
      const quantity = parseRange(p.get('quantity') ?? '');
      if (!name || !hit || !of || !quantity)
        throw new Error(`${OFFERINGS_PAGE}: ${heading}: cannot read "${body.slice(0, 80)}"`);
      return {
        name,
        chance: round(Number(hit) / parseNumber(of)!),
        quantityLow: quantity.low,
        quantityHigh: quantity.high,
        unique,
      };
    });
  return {
    perRoll,
    drops: [...read('Pre-roll', true), ...read('Resources', false), ...read('Roots', false)],
  };
}

export function buildVale(
  vale: ParsedVale,
  totems: readonly ParsedTotem[],
  offerings: ParsedOfferings,
  items: ItemIndex,
): Omit<FletchingValeTotemsSnapshot, 'skill' | 'syncedAt' | 'sources'> {
  const itemId = (name: string) => items.get(name)?.id ?? null;
  const tiers = totems.map((t): ValeTotemTierRow => {
    const name = t.log.replace(/ logs$/i, '');
    const level = vale.levels.get(name);
    const row = vale.offerings.get(t.log);
    if (level == null || !row) throw new Error(`${VALE_PAGE}: no level or offerings for ${t.log}`);
    if (row.offerings !== t.offerings)
      throw new Error(
        `${t.log}: ${row.offerings} offerings on one page, ${t.offerings} on another`,
      );
    return {
      id: slugify(name),
      name,
      log: t.log,
      logItemId: itemId(t.log),
      level,
      buildXp: t.buildXp,
      decorationXp: t.decorationXp,
      xpPerTotem: t.xpPerTotem,
      visits: row.visits,
      offerings: row.offerings,
      decorations: t.decorations.map((d) => ({ ...d, itemId: itemId(d.item) })),
    };
  });
  if (tiers.length !== vale.levels.size || tiers.length !== vale.offerings.size)
    throw new Error(`${VALE_PAGE}: the tables list different woods`);
  const perTotem = totems[0]?.decorationsPerTotem ?? 0;
  if (totems.some((t) => t.decorationsPerTotem !== perTotem))
    throw new Error(`${CREATION_TEMPLATE}: totems take different numbers of decorations`);
  for (const name of vale.shop.keys())
    if (!offerings.drops.some((d) => d.name === name))
      throw new Error(`${OFFERINGS_PAGE}: no odds for ${name}`);
  return {
    level: vale.level,
    miniquest: vale.miniquest,
    offeringsPerRoll: offerings.perRoll,
    decorationsPerTotem: perTotem,
    tiers,
    rewards: offerings.drops.map((d): ValeTotemRewardRow => {
      const sold = vale.shop.get(d.name);
      return {
        id: slugify(d.name),
        name: d.name,
        itemId: itemId(d.name),
        chance: d.chance,
        cost: sold?.cost ?? null,
        quantityLow: d.quantityLow,
        quantityHigh: d.quantityHigh,
        unique: d.unique,
        description: sold?.description ?? '',
        wikiPage: d.name,
      };
    }),
  };
}

export function validateVale(s: FletchingValeTotemsSnapshot): string[] {
  const errors = [...duplicates('totem', s.tiers), ...duplicates('reward', s.rewards)];
  if (s.tiers.length < 6) errors.push(`only ${s.tiers.length} totems, expected at least 6`);
  if (s.tiers[0]?.level !== s.level) errors.push('the first totem is not at the entry level');
  s.tiers.forEach((t, i) => {
    const previous = s.tiers[i - 1];
    if (!validLevel(t.level)) errors.push(`totem ${t.id}: level ${t.level}`);
    if (previous && (previous.level >= t.level || previous.xpPerTotem >= t.xpPerTotem))
      errors.push(`totem ${t.id}: not above ${previous.id} in level and XP`);
    if (t.decorations.length === 0) errors.push(`totem ${t.id}: no decorations`);
  });
  const uniques = s.rewards.filter((r) => r.unique);
  if (uniques.length < 3) errors.push(`only ${uniques.length} unique rewards, expected at least 3`);
  for (const r of s.rewards) {
    if (!(r.chance > 0 && r.chance <= 1)) errors.push(`reward ${r.id}: chance ${r.chance}`);
    if (r.unique && r.cost == null) errors.push(`reward ${r.id}: not in the shop`);
    if (MARKUP.test(`${r.name} ${r.description}`)) errors.push(`reward ${r.id}: unparsed markup`);
  }
  return errors;
}
