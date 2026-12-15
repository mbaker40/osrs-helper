/**
 * Pure parsing behind `pnpm sync:prayer`: the Wiki's bone, altar, prayer and ensouled head pages
 * become bones.json, prayers.json and ensouled.json. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Which bones and ashes exist: the `Remains` navbox. Base XP, level and shards: `{{Prayer info}}`
 *   on each one's own page. XP by method: the "Method" table on that page, worked out from the
 *   table's own inputs, because grinding some bones gives a different bonemeal (Strykewyrm bones).
 *   The tables on `Gilded altar`, `Ectofuntus` and `Sinister Offering` must agree.
 * - Ashes have no such table: the spell's XP is the `Demonic Offering` table and the Sacred Bone
 *   Burner's is the multiplier on its page.
 * - Bones per hour: the assumptions the members' training guide states, the two spells' casts per
 *   hour, and the worships per hour on `Ectofuntus`.
 * - Prayers, unlocks, conflicts and the drain formula: `Prayer`.
 * - Ensouled heads: the table on `Ensouled head`, checked against `Reanimation spells`.
 * Grand Exchange prices are joined live by the server.
 */
import type {
  ItemQty,
  PrayerBonesSnapshot,
  PrayerBookRow,
  PrayerEnsouledHeadRow,
  PrayerEnsouledSnapshot,
  PrayerMethodId,
  PrayerMethodRow,
  PrayerPrayersSnapshot,
  PrayerRemainsRow,
} from '../../src/snapshots/types.js';
import {
  duplicates,
  expectHeaders,
  parseGridTables,
  parseLinkCell,
  type GridTable,
} from './hunter.js';
import {
  firstLinkTarget,
  parseNumber,
  resolveItem,
  round,
  slugify,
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

export const GUIDE_PAGE = 'Pay-to-play Prayer training';
export const REMAINS_PAGE = 'Template:Remains';
export const GILDED_PAGE = 'Gilded altar';
export const CHAOS_PAGE = 'Chaos Temple (church)';
export const LIBATION_PAGE = 'Libation bowl';
export const SUNFIRE_PAGE = 'Jug of sunfire wine';
export const VIRILIS_PAGE = 'Virilis';
export const ECTOFUNTUS_PAGE = 'Ectofuntus';
export const BURNER_PAGE = 'Sacred Bone Burner';
export const SINISTER_PAGE = 'Sinister Offering';
export const DEMONIC_PAGE = 'Demonic Offering';
export const PRAYER_PAGE = 'Prayer';
export const ENSOULED_PAGE = 'Ensouled head';
export const REANIMATION_PAGE = 'Reanimation spells';

const validLevel = (n: number | null): n is number =>
  n != null && Number.isInteger(n) && n >= 1 && n <= 99;
const text = (cell: string) => plain(unmarked(cell));

function section(wikitext: string, page: string, heading: string): string {
  const s = sectionText(wikitext, heading);
  if (s == null) throw new Error(`${page}: no "${heading}" section`);
  return s;
}

/** One sentence of a page, as numbers. Throws when the page no longer says it. */
function stated(wikitext: string, page: string, pattern: RegExp): number[] {
  const m = pattern.exec(wikitext);
  const numbers = m?.slice(1).map((g) => parseNumber(g));
  if (!numbers?.length || numbers.some((n) => n == null || n <= 0))
    throw new Error(`${page}: cannot find ${pattern}`);
  return numbers as number[];
}

function positive(cell: string, where: string): number {
  const n = parseNumber(text(cell));
  if (n == null || n <= 0) throw new Error(`${where}: "${text(cell)}" is not a positive number`);
  return n;
}

function level(cell: string, where: string): number {
  const n = parseNumber(text(cell));
  if (!validLevel(n)) throw new Error(`${where}: "${text(cell)}" is not a level`);
  return n;
}

/** The template's named parameters. */
function params(wikitext: string, template: string, where: string): Map<string, string> {
  const body = templateBody(wikitext, template);
  if (body == null) throw new Error(`${where}: no {{${template}}}`);
  return new Map(
    splitParams(body).flatMap((p) => {
      const eq = p.indexOf('=');
      return eq < 0 ? [] : [[p.slice(0, eq).trim(), p.slice(eq + 1).trim()] as const];
    }),
  );
}

/** `{{RuneReq|Body=4|Nature=2}}`. */
export function parseRunes(cell: string, where: string): { item: string; quantity: number }[] {
  const m = /^\{\{\s*RuneReq\s*\|([^{}]+)\}\}$/i.exec(cell.trim());
  if (!m) throw new Error(`${where}: no runes in "${cell.slice(0, 60)}"`);
  return m[1]!.split('|').map((p) => {
    const rune = /^\s*([A-Z][a-z]+)\s*=\s*(\d+)\s*$/.exec(p);
    if (!rune) throw new Error(`${where}: cannot read the rune "${p}"`);
    return { item: `${rune[1]} rune`, quantity: Number(rune[2]) };
  });
}

/* ---------- bones and altars ---------- */

/** Numbers, + - * /, brackets and floor(): all that the bone pages' `#expr` use. */
export function evaluate(expression: string): number {
  const tokens = expression.match(/floor|\d+(?:\.\d+)?|[-+*/()]/g) ?? [];
  if (tokens.join('') !== expression.replace(/\s+/g, ''))
    throw new Error(`Cannot evaluate "${expression}"`);
  let i = 0;
  const fail = () => new Error(`Cannot evaluate "${expression}"`);
  const factor = (): number => {
    const t = tokens[i++];
    if (t === 'floor') return Math.floor(round(factor()));
    if (t === '(') {
      const v = sum();
      if (tokens[i++] !== ')') throw fail();
      return v;
    }
    const n = parseNumber(t);
    if (n == null) throw fail();
    return n;
  };
  const product = (): number => {
    let v = factor();
    while (tokens[i] === '*' || tokens[i] === '/')
      v = tokens[i++] === '*' ? v * factor() : v / factor();
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-')
      v = tokens[i++] === '+' ? v + product() : v - product();
    return v;
  };
  const value = sum();
  if (i !== tokens.length || !Number.isFinite(value)) throw fail();
  return round(value);
}

/** Replaces `{{#vardefine:}}`, `{{#var:}}` and `{{#expr:}}` with their values. */
export function expandMaths(wikitext: string): string {
  const vars = new Map<string, string>();
  return wikitext
    .replace(
      /\{\{\s*#vardefine:\s*(\w+)\s*\|([^{}|]*)\}\}/gi,
      (_m, name: string, value: string) => {
        vars.set(name, value.trim());
        return '';
      },
    )
    .replace(/\{\{\s*#var:\s*(\w+)\s*\}\}/gi, (_m, name: string) => {
      const value = vars.get(name);
      if (value == null) throw new Error(`{{#var:${name}}} is not set`);
      return value;
    })
    .replace(/\{\{\s*#expr:([^{}]*)\}\}/gi, (_m, e: string) => String(evaluate(e)));
}

/** The page's first link in a "Method" cell, and which method that is. Null: not a place (skipped). */
function methodOf(cell: string, where: string): PrayerMethodId | null {
  const name = text(cell).toLowerCase();
  if (/^burying on lava dragon isle$/.test(name)) return null;
  const known: [RegExp, PrayerMethodId][] = [
    [/^sinister offering$/, 'sinister-offering'],
    [/^sacred bone burner$/, 'sacred-bone-burner'],
    [/^gilded altar$/, 'gilded-altar'],
    [/^ectofuntus$/, 'ectofuntus'],
    [/^libation bowl \(blessed wine\)$/, 'libation-bowl'],
    [/^libation bowl \(blessed sunfire wine\)$/, 'libation-bowl-sunfire'],
    [/^chaos temple$/, 'chaos-altar'],
  ];
  const id = known.find(([re]) => re.test(name))?.[1];
  if (!id) throw new Error(`${where}: unknown method "${text(cell)}"`);
  return id;
}

/** The order methods are listed in. */
export const METHOD_ORDER: readonly PrayerMethodId[] = [
  'bury',
  'gilded-altar',
  'chaos-altar',
  'libation-bowl',
  'libation-bowl-sunfire',
  'ectofuntus',
  'sacred-bone-burner',
  'sinister-offering',
  'demonic-offering',
];

export type ParsedRemains = Omit<PrayerRemainsRow, 'itemId'> & { tradeable: boolean };

/** Every page the `Remains` navbox lists, without the blessed and bonemeal forms. */
export function parseRemainsList(wikitext: string): string[] {
  const names = [...wikitext.matchAll(/\{\{\s*plink\s*\|([^|{}]+)/gi)].map((m) => pageName(m[1]!));
  if (names.length < 30) throw new Error(`${REMAINS_PAGE}: only ${names.length} remains`);
  return names;
}

/**
 * One bone or ash page. Null for remains that none of the methods take: the page has neither a
 * "Method" table nor demonic ashes' `type = ashes` (shade remains, enriched bones, quest bones).
 */
export function parseRemains(page: string, wikitext: string): ParsedRemains | null {
  if (!templateBody(wikitext, 'Prayer info')) return null;
  const info = params(wikitext, 'Prayer info', page);
  const type = info.get('type');
  const ashes = type === 'ashes';
  const part = ashes ? null : sectionText(wikitext, 'Prayer info');
  const table = part && /^!\s*Method/m.test(part) ? parseMethodTable(page, part) : null;
  if (!ashes && !table) return null;

  const baseXp = parseNumber(info.get('xp'));
  const needed = parseNumber(info.get('level'));
  if (baseXp == null || baseXp <= 0 || !validLevel(needed))
    throw new Error(`${page}: no base XP or level in {{Prayer info}}`);
  const shards = info.get('shardQty') ? parseNumber(info.get('shardQty')) : null;
  if (info.get('shardQty') && !shards) throw new Error(`${page}: cannot read shardQty`);
  if (table && table.baseXp !== baseXp)
    throw new Error(`${page}: the Method table uses ${table.baseXp} XP, {{Prayer info}} ${baseXp}`);
  if (table && table.xp.some((x) => x.method === 'libation-bowl') !== (shards != null))
    throw new Error(`${page}: shards and the libation bowl rows do not match`);
  const trade = params(wikitext, 'Infobox Item', page).get('tradeable');
  if (trade !== 'Yes' && trade !== 'No') throw new Error(`${page}: cannot read tradeable`);
  return {
    id: slugify(page),
    name: page,
    kind: ashes ? 'ashes' : 'bones',
    level: needed,
    baseXp,
    shards,
    xp: [{ method: 'bury', xp: baseXp }, ...(table?.xp ?? [])],
    tradeable: trade === 'Yes',
    wikiPage: page,
  };
}

function parseMethodTable(
  page: string,
  part: string,
): { baseXp: number; xp: { method: PrayerMethodId; xp: number }[] } {
  const where = `${page}: methods`;
  const baseXp = parseNumber(/\{\{\s*#vardefine:\s*XPperBone\s*\|([^{}|]*)\}\}/i.exec(part)?.[1]);
  const table = parseGridTables(extractFootnotes(expandMaths(part)).text, where).find(
    (t) => text(t.headers[0]?.[0] ?? '') === 'Method',
  );
  if (baseXp == null || !table) throw new Error(`${where}: no table or XPperBone`);
  expectHeaders(table.headers[0]!, ['Method', 'XP', 'Notes'], where);
  const xp = table.rows.flatMap((c) => {
    const method = methodOf(c[0]!, where);
    return method ? [{ method, xp: positive(c[1]!, `${where}: ${text(c[0]!)}`) }] : [];
  });
  if (new Set(xp.map((x) => x.method)).size !== xp.length)
    throw new Error(`${where}: a method repeats`);
  return { baseXp, xp };
}

export interface MethodPages {
  guide: string;
  gilded: string;
  chaos: string;
  libation: string;
  sunfire: string;
  virilis: string;
  ectofuntus: string;
  sinister: string;
  demonic: string;
}

/** A spell that offers bones or ashes: level, quest, runes, how many it takes and casts per hour. */
function parseOffering(wikitext: string, page: string) {
  const info = params(wikitext, 'Infobox Spell', page);
  const magicLevel = parseNumber(info.get('level'));
  const quest = firstLinkTarget(info.get('quest') ?? '');
  if (!validLevel(magicLevel) || !quest)
    throw new Error(`${page}: no level or quest in the infobox`);
  const [casts] = stated(wikitext, page, /\{\{\s*#vardefine:\s*CastPerHour\s*\|\s*(\d+)\s*\}\}/);
  const [size] = stated(
    wikitext.replace(/\bup to three\b/, 'up to 3'),
    page,
    /instantly offers up to (\d+) /,
  );
  return {
    magicLevel,
    quest,
    batchSize: size!,
    bonesPerHour: casts! * size!,
    runes: parseRunes(info.get('cost') ?? '', page),
  };
}

/** Every method, with the rates, fees and extra items the pages state. */
export function parseMethods(pages: MethodPages, items: ItemIndex): PrayerMethodRow[] {
  const [gildedRate, , chaosUsed, libationRate] = stated(
    pages.guide,
    GUIDE_PAGE,
    /results in ([\d,]+) bones\/hour offered at a gilded altar, ([\d,]+) bones\/hour offered at the Chaos altar \(costing only ([\d,]+) bones\/hour\), and ([\d,]+) bones\/hour blessed \+ chiseled \+ offered at the libation bowl/,
  );
  const [phialsFee] = stated(
    pages.gilded,
    GILDED_PAGE,
    /\[\[Phials\]\][^.]*?\{\{\s*Coins\s*\|\s*(\d+)\s*\}\} for each noted item/i,
  );
  const [druidFee] = stated(
    pages.chaos,
    CHAOS_PAGE,
    /\[\[Elder Chaos druid[^.]*?fee of \{\{\s*Coins\s*\|\s*(\d+)\s*\}\} per bone/i,
  );
  const [virilisFee] = stated(
    pages.virilis,
    VIRILIS_PAGE,
    /charging (\d+) \[\[coins\]\] for each one/i,
  );
  const wildernessLevel = parseNumber(
    params(pages.chaos, 'Infobox Location', CHAOS_PAGE).get('wilderness'),
  );
  if (!wildernessLevel) throw new Error(`${CHAOS_PAGE}: no Wilderness level in the infobox`);
  const [libationLevel] = stated(
    pages.libation,
    LIBATION_PAGE,
    /Starting at level (\d+) \[\[Prayer\]\]/,
  );
  const [shardsPerJug] = stated(
    pages.libation,
    LIBATION_PAGE,
    /One jug of blessed wine fills the libation bowl enough for (\d+) blessed bone shards/,
  );
  const recipe = params(pages.sunfire, 'Recipe', SUNFIRE_PAGE);
  const sunfireInputs = ['mat1', 'mat2'].map((k) => {
    const quantity = parseNumber(recipe.get(`${k}quantity`));
    const item = recipe.get(k);
    if (!item || !quantity) throw new Error(`${SUNFIRE_PAGE}: cannot read its recipe`);
    return resolveItem(items, item, quantity);
  });
  const wine = sunfireInputs.filter((i) => i.item === 'Jug of wine');
  if (wine.length !== 1) throw new Error(`${SUNFIRE_PAGE}: its recipe has no jug of wine`);
  const [worships] = stated(
    pages.ectofuntus,
    ECTOFUNTUS_PAGE,
    /could worship approximately (\d+) times per hour/,
  );
  const sinister = parseOffering(pages.sinister, SINISTER_PAGE);
  const demonic = parseOffering(pages.demonic, DEMONIC_PAGE);

  const base = {
    prayerLevel: 1,
    magicLevel: null,
    quest: null,
    bonesPerHour: null,
    unnoteFee: null,
    unnoteNpc: null,
    inputs: [] as ItemQty[],
    batchSize: 1,
    batchUnit: 'bone' as const,
    wildernessLevel: null,
  };
  const libation = {
    ...base,
    prayerLevel: libationLevel!,
    bonesPerHour: libationRate!,
    unnoteFee: virilisFee!,
    unnoteNpc: 'Virilis',
    batchSize: shardsPerJug!,
    batchUnit: 'shard' as const,
    wikiPage: LIBATION_PAGE,
  };
  const spell = (o: typeof sinister) => ({
    ...base,
    magicLevel: o.magicLevel,
    quest: o.quest,
    bonesPerHour: o.bonesPerHour,
    inputs: o.runes.map((r) => resolveItem(items, r.item, r.quantity)),
    batchSize: o.batchSize,
  });
  const rows: PrayerMethodRow[] = [
    { ...base, id: 'bury', name: 'Bury or scatter', wikiPage: 'Remains' },
    {
      ...base,
      id: 'gilded-altar',
      name: 'Gilded altar, both burners lit',
      bonesPerHour: gildedRate!,
      unnoteFee: phialsFee!,
      unnoteNpc: 'Phials',
      wikiPage: GILDED_PAGE,
    },
    {
      ...base,
      id: 'chaos-altar',
      name: 'Chaos altar',
      bonesPerHour: chaosUsed!,
      unnoteFee: druidFee!,
      unnoteNpc: 'Elder Chaos druid',
      wildernessLevel,
      wikiPage: CHAOS_PAGE,
    },
    { ...libation, id: 'libation-bowl', name: 'Libation bowl, blessed wine', inputs: wine },
    {
      ...libation,
      id: 'libation-bowl-sunfire',
      name: 'Libation bowl, sunfire wine',
      inputs: sunfireInputs,
    },
    {
      ...base,
      id: 'ectofuntus',
      name: 'Ectofuntus',
      bonesPerHour: worships!,
      wikiPage: ECTOFUNTUS_PAGE,
    },
    { ...base, id: 'sacred-bone-burner', name: 'Sacred Bone Burner', wikiPage: BURNER_PAGE },
    { ...spell(sinister), id: 'sinister-offering', name: SINISTER_PAGE, wikiPage: SINISTER_PAGE },
    { ...spell(demonic), id: 'demonic-offering', name: DEMONIC_PAGE, wikiPage: DEMONIC_PAGE },
  ];
  return rows;
}

/** Adds the ashes' XP by spell and at the Sacred Bone Burner, whose pages hold it. */
export function addAshesXp(
  rows: readonly ParsedRemains[],
  demonicPage: string,
  burnerPage: string,
): ParsedRemains[] {
  const where = `${DEMONIC_PAGE}: Prayer experience`;
  const [table] = parseGridTables(
    extractFootnotes(section(demonicPage, DEMONIC_PAGE, 'Prayer experience')).text,
    where,
  );
  expectHeaders(
    table?.headers[1] ?? [],
    ['Ashes', 'Ashes', 'XP', 'GP/XP', 'XP', 'GP/XP', 'XP', 'GP/XP', 'XP/hr'],
    where,
  );
  if (
    table!.headers[0]!.slice(2, 6).map(text).join() !==
    'Without Spell,Without Spell,With Spell,With Spell'
  )
    throw new Error(`${where}: the column groups changed`);
  const spell = new Map(
    table!.rows.map((c) => {
      const { page } = parseLinkCell(c[0]!, where);
      return [page, { base: positive(c[2]!, page), xp: positive(c[4]!, page) }] as const;
    }),
  );
  const [percent] = stated(
    burnerPage,
    BURNER_PAGE,
    /\[\[Remains#Demonic ashes\|demonic ashes\]\] at the burner for (\d+)% \[\[Prayer\]\]/,
  );
  const out = rows.map((r) => {
    if (r.kind !== 'ashes') return r;
    const offered = spell.get(r.name);
    if (!offered || offered.base !== r.baseXp)
      throw new Error(`${where}: ${r.name} is missing or has another base XP`);
    const burner = {
      method: 'sacred-bone-burner' as const,
      xp: round((r.baseXp * percent!) / 100),
    };
    return { ...r, xp: [...r.xp, burner, { method: 'demonic-offering' as const, xp: offered.xp }] };
  });
  if (spell.size !== out.filter((r) => r.kind === 'ashes').length)
    throw new Error(`${where}: the table and the ashes' pages list different ashes`);
  return out;
}

/** The altar pages' own XP tables, as bone page -> XP, to check the bone pages against. */
export function parseAltarTables(pages: {
  gilded: string;
  ectofuntus: string;
  sinister: string;
}): { method: PrayerMethodId; xp: Map<string, number> }[] {
  const grid = (wikitext: string, page: string, heading: string): GridTable => {
    const body = expandMaths(extractFootnotes(section(wikitext, page, heading)).text);
    const [table] = parseGridTables(body, page);
    if (!table) throw new Error(`${page}: no table under "${heading}"`);
    return table;
  };
  const gilded = grid(pages.gilded, GILDED_PAGE, 'Experience per bone');
  expectHeaders(
    gilded.headers[0] ?? [],
    ['Bones', 'Burying XP', 'No burners lit', '1 burner lit', '2 burners lit'],
    GILDED_PAGE,
  );
  const ecto = grid(pages.ectofuntus, ECTOFUNTUS_PAGE, 'Experience and cost per bone');
  const ectoHeaders = (ecto.headers[0] ?? []).map(text);
  if (ectoHeaders.slice(1).join() !== 'Bones,XP/bone,GP/XP')
    throw new Error(`${ECTOFUNTUS_PAGE}: columns are "${ectoHeaders.join(' | ')}"`);
  const sinister = grid(pages.sinister, SINISTER_PAGE, 'Prayer experience');
  const sinisterHeaders = (sinister.headers[0] ?? []).map(text);
  if (sinisterHeaders.slice(1, 4).join() !== 'Bones,XP,Spell XP')
    throw new Error(`${SINISTER_PAGE}: columns are "${sinisterHeaders.join(' | ')}"`);
  const linked = (table: GridTable, page: string) =>
    new Map(
      table.rows.map((c) => [parseLinkCell(c[0]!, page).page, positive(c[2]!, page)] as const),
    );
  return [
    {
      method: 'gilded-altar',
      xp: new Map(
        gilded.rows.map((c) => {
          const page = firstLinkTarget(c[0]!);
          if (!page) throw new Error(`${GILDED_PAGE}: no bone in "${c[0]!}"`);
          return [pageName(page), positive(c[4]!, GILDED_PAGE)] as const;
        }),
      ),
    },
    { method: 'ectofuntus', xp: linked(ecto, ECTOFUNTUS_PAGE) },
    { method: 'sinister-offering', xp: linked(sinister, SINISTER_PAGE) },
  ];
}

/** Bones whose own page and the altar's page give different XP (a tenth is rounding: 15.75). */
export function xpMismatches(
  remains: readonly Pick<PrayerRemainsRow, 'name' | 'xp'>[],
  tables: ReturnType<typeof parseAltarTables>,
): string[] {
  return tables.flatMap(({ method, xp }) =>
    [...xp].flatMap(([name, theirs]) => {
      const ours = remains.find((r) => r.name === name)?.xp.find((x) => x.method === method)?.xp;
      return ours != null && Math.abs(ours - theirs) < 0.1
        ? []
        : [`${name}: ${method} gives ${ours ?? 'nothing'} on its page, ${theirs} on the altar's`];
    }),
  );
}

export function buildRemains(
  parsed: readonly ParsedRemains[],
  items: ItemIndex,
): PrayerRemainsRow[] {
  const order = (id: PrayerMethodId) => METHOD_ORDER.indexOf(id);
  return parsed
    .map(({ tradeable, ...r }) => ({
      id: r.id,
      name: r.name,
      itemId: tradeable ? (items.get(r.name)?.id ?? null) : null,
      kind: r.kind,
      level: r.level,
      baseXp: r.baseXp,
      shards: r.shards,
      xp: [...r.xp].sort((a, b) => order(a.method) - order(b.method)),
      wikiPage: r.wikiPage,
    }))
    .sort((a, b) => a.baseXp - b.baseXp || (a.id < b.id ? -1 : 1));
}

const markupIn = (strings: readonly string[]) =>
  strings.filter((s) => MARKUP.test(s)).map((s) => `unparsed wiki markup in "${s}"`);

export function validateBones(s: PrayerBonesSnapshot): string[] {
  const errors = [...duplicates('method', s.methods), ...duplicates('remains', s.remains)];
  const bones = s.remains.filter((r) => r.kind === 'bones');
  const ashes = s.remains.filter((r) => r.kind === 'ashes');
  if (bones.length < 25) errors.push(`only ${bones.length} bones`);
  if (ashes.length < 5) errors.push(`only ${ashes.length} ashes`);
  const known = new Set(s.methods.map((m) => m.id));
  for (const r of s.remains)
    for (const x of r.xp) {
      if (!known.has(x.method)) errors.push(`${r.id}: unknown method ${x.method}`);
      if (x.xp < r.baseXp) errors.push(`${r.id}: ${x.method} gives less XP than burying`);
    }
  for (const m of s.methods) {
    if (!s.remains.some((r) => r.xp.some((x) => x.method === m.id)))
      errors.push(`${m.id}: nothing can be used there`);
    for (const i of m.inputs) if (i.itemId == null) errors.push(`${m.id}: ${i.item} has no GE id`);
  }
  return [...errors, ...markupIn([...s.remains, ...s.methods].map((r) => r.name))];
}

/* ---------- prayers ---------- */

type PrayerGroup = PrayerBookRow['group'];
export type ParsedPrayer = Omit<PrayerBookRow, 'group' | 'conflictsWith' | 'unlock'>;

/** The heading carries an anchor span: `==<span ...></span> Prayers list ==`. */
function prayersSection(wikitext: string): string {
  return section(
    wikitext.replace(/^(={2,6}\s*)<span\b[^>]*><\/span>/gm, '$1'),
    PRAYER_PAGE,
    'Prayers list',
  );
}

export function parsePrayers(wikitext: string): ParsedPrayer[] {
  const where = 'Prayers list';
  const [table] = parseGridTables(extractFootnotes(prayersSection(wikitext)).text, where);
  const headers = (table?.headers[0] ?? []).map(text);
  if (headers.join('|') !== 'Level|Prayer|Prayer|Effect|Drain rate|Drain effect|Members|Overhead')
    throw new Error(`${where}: columns are "${headers.join(' | ')}"`);
  return table!.rows.map((c, i) => {
    const { page } = parseLinkCell(c[1]!, `${where}: row ${i + 1}`);
    const at = `${where}: ${page}`;
    const seconds = parseNumber(/^1 point per ([\d.]+) seconds$/.exec(text(c[4]!))?.[1]);
    const members = /^\{\{\s*Members\s*\|\s*(Yes|No)\s*\}\}$/i.exec(c[6]!.trim())?.[1];
    const overhead = text(c[7]!);
    if (!seconds || !members || !/^(Yes|No)$/.test(overhead))
      throw new Error(`${at}: cannot read the drain rate, members or overhead`);
    return {
      id: slugify(page),
      name: page,
      level: level(c[0]!, at),
      effect: text(c[3]!),
      drainEffect: positive(c[5]!, at),
      secondsPerPoint: seconds,
      members: members.toLowerCase() === 'yes',
      overhead: overhead === 'Yes',
      wikiPage: page,
    };
  });
}

export interface ParsedUnlock {
  prayer: string;
  name: string;
  from: string | null;
  replaces: string | null;
}

const plinks = (s: string) =>
  [...s.matchAll(/\{\{\s*plinkp?\s*\|([^|{}]+)/gi)].map((m) => pageName(m[1]!));
const links = (s: string) => [...s.matchAll(/\[\[([^\]|#]+)/g)].map((m) => pageName(m[1]!));

/** The bullets above the table: what has to be completed or used for eight of the prayers. */
export function parseUnlocks(wikitext: string): ParsedUnlock[] {
  const bullets = prayersSection(wikitext)
    .split('\n')
    .filter((l) => l.startsWith('*'));
  const rows = bullets.flatMap((line): ParsedUnlock[] => {
    const [, who, how] =
      /^(.*?)\s(?:require completion of|must be unlocked through)\s(.*)$/.exec(line) ?? [];
    const prayers = plinks(who ?? '');
    if (!how || prayers.length === 0) throw new Error(`Unlocks: cannot read "${line}"`);
    if (line.includes('require completion of')) {
      const [task, ...others] = links(how);
      if (!task || others.length) throw new Error(`Unlocks: cannot read "${line}"`);
      return prayers.map((prayer) => ({ prayer, name: task, from: null, replaces: null }));
    }
    const [source, overrides = ''] = how.split(/will permanently override/);
    const [itemsText, fromText = ''] = source!.split(/\bfrom the\b/);
    const items = links(itemsText!);
    const [from, ...others] = links(fromText);
    const replaced = plinks(overrides);
    if (
      items.length !== prayers.length ||
      !from ||
      others.length ||
      (replaced.length && replaced.length !== prayers.length)
    )
      throw new Error(`Unlocks: cannot read "${line}"`);
    return prayers.map((prayer, i) => ({
      prayer,
      name: items[i]!,
      from,
      replaces: replaced[i] ?? null,
    }));
  });
  if (rows.length === 0) throw new Error('Unlocks: no bullets above the prayers table');
  return rows;
}

const GROUP_LABELS: Readonly<Record<string, PrayerGroup>> = {
  'Defence Boosting Prayers': 'defence',
  'Offence Boosting Prayers': 'offence',
  'Overhead Prayers': 'overhead',
};

/**
 * The "Conflicting prayers" table. Prayers in one cell conflict, and so do prayers in two cells
 * on the same row: the last column spans the defence and offence rows, because Piety replaces
 * both, while the strength and attack cells sit on rows of their own.
 */
export function parseConflicts(
  wikitext: string,
): Map<string, { group: PrayerGroup; conflictsWith: string[] }> {
  const where = 'Conflicting prayers';
  const part = section(wikitext, PRAYER_PAGE, where);
  const [table] = parseGridTables(extractFootnotes(part).text, where);
  if (!table) throw new Error(`${where}: no table`);
  const groups = new Map<string, Set<PrayerGroup>>();
  const conflicts = new Map<string, Set<string>>();
  for (const row of table.rows) {
    const group = GROUP_LABELS[text(row[0]!)];
    if (!group) throw new Error(`${where}: unknown group "${text(row[0]!)}"`);
    const prayers = [...new Set(row.slice(1).flatMap(plinks))];
    if (prayers.length < 2) throw new Error(`${where}: a row has no prayers`);
    for (const p of prayers) {
      groups.set(p, (groups.get(p) ?? new Set()).add(group));
      const mine = conflicts.get(p) ?? new Set<string>();
      for (const other of prayers) if (other !== p) mine.add(other);
      conflicts.set(p, mine);
    }
  }
  const out = new Map<string, { group: PrayerGroup; conflictsWith: string[] }>();
  for (const [p, mine] of conflicts) {
    const g = [...groups.get(p)!];
    out.set(p, { group: g.length > 1 ? 'combined' : g[0]!, conflictsWith: [...mine] });
  }
  const free = /can always be activated, are:\s*([^\n]+)/.exec(part)?.[1];
  if (!free) throw new Error(`${where}: no list of prayers without conflicts`);
  for (const p of plinks(free)) {
    if (out.has(p)) throw new Error(`${where}: ${p} is listed both with and without conflicts`);
    out.set(p, { group: 'none', conflictsWith: [] });
  }
  return out;
}

/** Resistance formula: "2 × bonus + 60", and seconds = 0.6 × resistance / effect. */
export function parseDrainFormula(wikitext: string): {
  baseResistance: number;
  resistancePerBonus: number;
} {
  const part = section(wikitext, PRAYER_PAGE, 'Prayer drain mechanics');
  const [resistancePerBonus, baseResistance] = stated(
    part,
    PRAYER_PAGE,
    /\\mathrm\{resistance\} = (\d+) \\times \\mathit\{bonus\} \+ (\d+)/,
  );
  const [tick] = stated(part, PRAYER_PAGE, /\\mathit\{seconds\} = ([\d.]+) \\times/);
  if (tick !== 0.6) throw new Error(`${PRAYER_PAGE}: the drain formula changed`);
  return { baseResistance: baseResistance!, resistancePerBonus: resistancePerBonus! };
}

/** Joins the three parts. `titles` maps a linked page to its canonical title. */
export function buildPrayers(
  prayers: readonly ParsedPrayer[],
  unlocks: readonly ParsedUnlock[],
  conflicts: ReturnType<typeof parseConflicts>,
  titles: ReadonlyMap<string, { title: string }>,
  items: ItemIndex,
): PrayerBookRow[] {
  const idOf = (name: string) => {
    const p = prayers.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!p) throw new Error(`"${name}" is not in the prayers table`);
    return p.id;
  };
  for (const u of unlocks) idOf(u.prayer);
  for (const name of conflicts.keys()) idOf(name);
  return prayers.map((p) => {
    const c = conflicts.get(p.name);
    if (!c) throw new Error(`${p.name} is not in the "Conflicting prayers" section`);
    const u = unlocks.find((x) => x.prayer === p.name);
    const page = u && titles.get(u.name)?.title;
    if (u && !page) throw new Error(`${p.name}: the Wiki has no page "${u.name}"`);
    const order = prayers.map((x) => x.id);
    return {
      ...p,
      group: c.group,
      conflictsWith: c.conflictsWith.map(idOf).sort((a, b) => order.indexOf(a) - order.indexOf(b)),
      unlock: u
        ? {
            name: u.name,
            itemId: u.from ? (items.get(page!)?.id ?? null) : null,
            from: u.from,
            replaces: u.replaces ? idOf(u.replaces) : null,
            wikiPage: page!,
          }
        : null,
    };
  });
}

export function validatePrayers(s: PrayerPrayersSnapshot): string[] {
  const errors = duplicates('prayer', s.prayers);
  if (s.prayers.length < 32) errors.push(`only ${s.prayers.length} prayers; the page lists 32`);
  const byId = new Map(s.prayers.map((p) => [p.id, p]));
  s.prayers.forEach((p, i) => {
    if (i > 0 && p.level < s.prayers[i - 1]!.level) errors.push(`${p.id}: levels are not in order`);
    const seconds = round((0.6 * s.baseResistance) / p.drainEffect);
    if (seconds !== p.secondsPerPoint)
      errors.push(
        `${p.id}: the formula gives ${seconds} s a point, the table ${p.secondsPerPoint}`,
      );
    if (p.overhead !== (p.group === 'overhead')) errors.push(`${p.id}: overhead does not match`);
    for (const id of p.conflictsWith)
      if (!byId.get(id)?.conflictsWith.includes(p.id))
        errors.push(`${p.id}: conflict with ${id} is one-sided`);
  });
  return [...errors, ...markupIn(s.prayers.flatMap((p) => [p.name, p.effect]))];
}

/* ---------- ensouled heads ---------- */

export type ParsedHead = Omit<PrayerEnsouledHeadRow, 'itemId' | 'runes'> & {
  runes: { item: string; quantity: number }[];
};

export function parseEnsouledHeads(wikitext: string): ParsedHead[] {
  const where = 'Ensouled heads';
  // The runes start a line with `||`, which MediaWiki reads as a plain `|`.
  const part = section(wikitext, ENSOULED_PAGE, where).replace(/^\|\|/gm, '|');
  const { text: body, notes } = extractFootnotes(part);
  const [table] = parseGridTables(body, where);
  const top = (table?.headers[0] ?? []).map(text);
  const sub = (table?.headers[1] ?? []).map(text);
  const groups = (table?.headers[0] ?? []).map(
    (h) => /\{\{\s*SCP\s*\|\s*(\w+)\|link/i.exec(h)?.[1] ?? null,
  );
  if (
    top.slice(0, 3).join('|') !== 'Ensouled head|Ensouled head|Reanimated Monster' ||
    !/^Counts toward/.test(top[3] ?? '') ||
    top.slice(4, 6).join('|') !== 'Spell|Spell' ||
    groups.slice(6, 10).join('|') !== 'Magic|Magic|Prayer|Prayer' ||
    sub.slice(6, 10).join('|') !== 'Lvl|Exp|Lvl|Exp' ||
    top[10] !== 'Runes for spell'
  )
    throw new Error(`${where}: the columns changed`);
  return table!.rows.map((c, i) => {
    const { page } = parseLinkCell(c[0]!, `${where}: row ${i + 1}`);
    const at = `${where}: ${page}`;
    const task = /^\{\{\s*(Yes|No|Maybe\s*\|\s*Partial)\s*\}\}$/i.exec(unmarked(c[3]!).trim())?.[1];
    const creature = firstLinkTarget(c[2]!);
    if (!task || !creature) throw new Error(`${at}: cannot read the creature or Slayer task`);
    if (level(c[8]!, at) !== 1) throw new Error(`${at}: needs a Prayer level, which is not shown`);
    return {
      id: slugify(page),
      name: page,
      creature: pageName(creature),
      slayerTask: /^yes$/i.test(task) ? 'yes' : /^no$/i.test(task) ? 'no' : 'partial',
      slayerNote: notesIn(c[3]!, notes)
        .map((n) => n.text)
        .join(' '),
      spell: parseLinkCell(c[4]!, at).page,
      magicLevel: level(c[6]!, at),
      magicXp: positive(c[7]!, at),
      prayerXp: positive(c[9]!, at),
      runes: parseRunes(c[10]!, at),
      wikiPage: page,
    };
  });
}

/** Differences between the heads and the "List of reanimation spells" table. */
export function spellMismatches(heads: readonly ParsedHead[], wikitext: string): string[] {
  const where = 'List of reanimation spells';
  const [table] = parseGridTables(section(wikitext, REANIMATION_PAGE, where), where);
  const spells = (table?.rows ?? []).map((c) => {
    const name = text(c[2]!);
    return {
      name,
      level: Number(/\{\{\s*SCP\s*\|\s*Magic\s*\|\s*(\d+)/i.exec(c[3]!)?.[1]),
      runes: parseRunes(c[4]!, name),
      xp: positive(c[5]!, name),
      heads: links(c[6]!),
    };
  });
  if (spells.length === 0) return [`${where}: no spells`];
  const listed = spells.reduce((n, s) => n + s.heads.length, 0);
  return [
    ...(listed === heads.length ? [] : [`${where}: lists ${listed} heads, not ${heads.length}`]),
    ...heads.flatMap((h) => {
      const s = spells.find((x) => x.name === h.spell);
      const same =
        s &&
        s.level === h.magicLevel &&
        s.xp === h.magicXp &&
        s.heads.includes(h.name) &&
        JSON.stringify(s.runes) === JSON.stringify(h.runes);
      return same ? [] : [`${h.name}: ${h.spell} differs on ${REANIMATION_PAGE}`];
    }),
  ];
}

export function parseHeadsPerHour(guide: string): number {
  return stated(guide, GUIDE_PAGE, /players can reanimate up to (\d+) ensouled heads per hour/)[0]!;
}

export function buildHeads(
  heads: readonly ParsedHead[],
  items: ItemIndex,
): PrayerEnsouledHeadRow[] {
  return heads.map(({ id, name, runes, ...h }) => ({
    id,
    name,
    itemId: items.get(name)?.id ?? null,
    ...h,
    runes: runes.map((r) => resolveItem(items, r.item, r.quantity)),
  }));
}

export function validateEnsouled({ heads, headsPerHour }: PrayerEnsouledSnapshot): string[] {
  const errors = duplicates('head', heads);
  if (heads.length < 23) errors.push(`only ${heads.length} heads; the page lists 23`);
  if (headsPerHour > 600) errors.push(`${headsPerHour} heads an hour is not possible`);
  for (const h of heads)
    for (const r of h.runes) if (r.itemId == null) errors.push(`${h.id}: ${r.item} has no GE id`);
  return [...errors, ...markupIn(heads.flatMap((h) => [h.name, h.creature, h.slayerNote]))];
}
