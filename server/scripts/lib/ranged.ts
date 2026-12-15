/**
 * Pure parsing behind `pnpm sync:ranged`: the Wiki's ammunition, weapon and enchanted bolt tables
 * become ammunition.json. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Which ammunition exists, its level and notes: the tables on `Ammunition`.
 * - Ranged strength: the `infobox_bonuses` bucket, which is the item's own page. The Ammunition
 *   page's figure is a cross-check: an unexpected difference fails the sync.
 * - Which weapon fires it: the ammo column of the tables on `Bow`, `Crossbow (weapon)`,
 *   `Blowpipe` and `Salamander`. "Up to rune arrows" covers every arrow of that level or lower
 *   that is not tied to one weapon.
 * - Whether it is recovered: the list on `Ava's device`, unless the item's page says it is lost.
 * - Enchanted bolts: `Enchanted bolts`, with the Magic level from the table on `Ranged`.
 * Grand Exchange prices are never read from the pages; they are joined live by the server.
 */
import {
  RANGED_AMMO_KINDS,
  type RangedAmmoKind,
  type RangedAmmoRow,
  type RangedAmmunitionSnapshot,
  type RangedBoltEffectRow,
  type RangedRecoveryRow,
  type RangedWeaponRow,
  type SkillId,
} from '../../src/snapshots/types.js';
import { duplicates, expandScp, parseGridTables, parseLinkCell, type GridTable } from './hunter.js';
import { parseNumber, slugify, toSkillId, type ItemIndex } from './normalize.js';
import {
  MARKUP,
  extractFootnotes,
  notesIn,
  pageName,
  plain,
  sectionText,
  unmarked,
  type Footnotes,
} from './runecraft.js';
import type { BucketRow } from './wiki.js';

export const AMMO_PAGE = 'Ammunition';
export const RANGED_PAGE = 'Ranged';
export const ENCHANTED_PAGE = 'Enchanted bolts';
export const AVAS_PAGE = "Ava's device";
export const BRUTAL_PAGE = 'Brutal arrows';
/** Pages with a "level, weapon, ammo" table, and the header of the weapon column. */
export const WEAPON_PAGES: Readonly<
  Record<string, { header: string; type: RangedWeaponRow['type'] }>
> = {
  Bow: { header: 'Bow', type: 'bow' },
  'Crossbow (weapon)': { header: 'Crossbow', type: 'crossbow' },
  Blowpipe: { header: 'Blowpipe', type: 'blowpipe' },
  Salamander: { header: 'Salamander', type: 'salamander' },
};
export const BONUS_FIELDS = [
  'page_name',
  'page_name_sub',
  'equipment_slot',
  'range_attack_bonus',
  'ranged_strength_bonus',
];
/** Darts and Morrigan's javelin are worn as weapons, everything else in the ammunition slot. */
export const BONUS_SLOTS = ['ammo', 'weapon'];

/**
 * Differences between the Ammunition page and the item's own page that are known. The value is
 * what the Ammunition page says. The item page wins: its edit of 30 March 2025 corrected the
 * figure, the Javelin page agrees with it, and the Ammunition page was not updated.
 */
export const KNOWN_STRENGTH_DIFFERENCES: Readonly<Record<string, number>> = {
  'Adamant javelin': 107,
};

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
const text = (cell: string) => plain(unmarked(cell));
const isNa = (cell: string) => /^\{\{\s*NA\s*(\|[^{}]*)?\}\}$/i.test(unmarked(cell).trim());
/** "Rune arrows", "rune arrow" and "Rune_arrow" are the same thing. */
const key = (name: string) => pageName(name).toLowerCase().replace(/s$/, '');

/** Templates that would swallow a word or a span, resolved before the footnotes are lifted. */
function prepare(wikitext: string): Footnotes {
  return extractFootnotes(
    expandScp(wikitext)
      .replace(/\{\{\s*Coins\s*\|\s*([\d,]+)\s*\}\}/gi, '$1 coins')
      .replace(/\{\{\s*Nowrap\s*\|([^{}]*)\}\}/gi, '$1')
      .replace(/\{\{\s*(yes|no)\s*\|\s*rowspan\s*=\s*(\d+)\s*\}\}/gi, 'rowspan=$2 | $1'),
  );
}

function section(wikitext: string, page: string, heading: string): string {
  const body = sectionText(wikitext, heading);
  if (body == null) throw new Error(`"${page}" has no "${heading}" section`);
  return body;
}

/** Column headers as words, the header rows joined: "Proc chance Default PvP". */
const headerNames = (table: GridTable): string[] =>
  (table.headers[0] ?? []).map((_c, i) =>
    [
      ...new Set(
        table.headers.map((row) => text((row[i] ?? '').replace(/\[\[File:[^\]]*\]\]/g, ''))),
      ),
    ]
      .join(' ')
      .trim(),
  );

function columnAt(names: readonly string[], pattern: RegExp, where: string): number {
  const i = names.findIndex((n) => pattern.test(n));
  if (i < 0) throw new Error(`${where}: no column matching ${pattern} in "${names.join(' | ')}"`);
  return i;
}

function wholeNumber(cell: string, where: string): number {
  const n = parseNumber(text(cell).replace(/^\+/, ''));
  if (n == null || !Number.isInteger(n) || n < 0)
    throw new Error(`${where}: no whole number in "${text(cell)}"`);
  return n;
}

/* ---------- bonuses ---------- */

export interface AmmoBonus {
  strength: number;
  attack: number;
}

/** Ranged bonuses by page. Versions that only differ in poison share theirs; others are an error. */
export function parseBonuses(rows: readonly BucketRow[]): Map<string, AmmoBonus | null> {
  const out = new Map<string, AmmoBonus | null>();
  for (const row of rows) {
    const page = typeof row.page_name === 'string' ? row.page_name.trim() : '';
    const strength = parseNumber(row.ranged_strength_bonus);
    const attack = parseNumber(row.range_attack_bonus);
    if (!page || strength == null || attack == null) continue;
    const had = out.get(page);
    const same = had === undefined || (had?.strength === strength && had.attack === attack);
    out.set(page, same ? { strength, attack } : null);
  }
  return out;
}

/* ---------- the Ammunition page ---------- */

export interface ParsedAmmo {
  page: string;
  kind: RangedAmmoKind;
  level: number | null;
  strength: number | null;
  maxHit: number | null;
  skillReqs: { skill: SkillId; level: number }[];
  /** The Wiki's notes column and footnotes. */
  note: string;
  /** Text between the previous table and this one. */
  intro: string;
  /** The only weapons that fire it, when a weapon table rather than a note says so. */
  onlyWith?: readonly string[];
}

const AMMO_SECTIONS: readonly { heading: string; kind: RangedAmmoKind }[] = [
  { heading: 'Arrows', kind: 'arrow' },
  { heading: 'Bolts', kind: 'bolt' },
  { heading: 'Darts', kind: 'dart' },
  { heading: 'Javelins', kind: 'javelin' },
  { heading: 'Herb Tar', kind: 'tar' },
  { heading: 'Other', kind: 'cannonball' },
];

/** Tables under "Other" that are not ammunition a player fires: ship cannons and weapon charges. */
const SKIPPED_OTHER = [/Base Ranged Strength/, /^Item Item Ranged\/AgilityLevel/];

/** "Also requires Attack 50 and Strength 50" -> both levels. Null when it is another kind of note. */
export function parseAlsoRequires(
  note: string,
  where: string,
): { skill: SkillId; level: number }[] | null {
  const m = /^Also requires (.+?)\.?$/i.exec(note.trim());
  if (!m) return null;
  return m[1]!.split(/,\s*|\s+and\s+/).map((part) => {
    const req = /^([A-Za-z]+) (\d+)$/.exec(part.trim());
    const skill = toSkillId(req?.[1]);
    if (!req || !skill) throw new Error(`${where}: cannot read the requirement "${part}"`);
    return { skill, level: Number(req[2]) };
  });
}

export function parseAmmunition(wikitext: string): ParsedAmmo[] {
  const { text: page, notes } = prepare(wikitext);
  return AMMO_SECTIONS.flatMap(({ heading, kind }) => {
    const body = section(page, AMMO_PAGE, heading);
    const where = `${AMMO_PAGE} "${heading}"`;
    const intros = body.split(/^[ \t]*\{\|[\s\S]*?\n\|\}/m).map(plain);
    const rows = parseGridTables(body, where).flatMap((table, t): ParsedAmmo[] => {
      const names = headerNames(table);
      const label = `${where} table ${t + 1}`;
      if (kind === 'cannonball' && SKIPPED_OTHER.some((re) => re.test(names.join(' ')))) return [];
      const itemAt = columnAt(names, /^Item$/, label);
      const levelAt = columnAt(
        names,
        kind === 'cannonball' ? /^Slayer ?Level$/ : /^Ranged.*Level$/,
        label,
      );
      const valueAt = columnAt(names, kind === 'cannonball' ? /^Max Hit$/ : /^Strength$/, label);
      const notesAt = names.indexOf('Notes');
      if (table.rows.length === 0) throw new Error(`${label}: no rows`);
      return table.rows.map((cells, i) => {
        const link = parseLinkCell(cells[itemAt]!, `${label} row ${i + 1}`);
        const row = `${label}: ${link.page}`;
        const varies = (cell: string) => /^Varies$/i.test(text(cell)) || isNa(cell);
        const level = varies(cells[levelAt]!) ? null : wholeNumber(cells[levelAt]!, row);
        const value = varies(cells[valueAt]!) ? null : wholeNumber(cells[valueAt]!, row);
        const skillReqs: ParsedAmmo['skillReqs'] = [];
        const said: string[] = notesAt < 0 ? [] : [text(cells[notesAt]!)];
        for (const note of notesIn([...new Set(cells)].join(''), notes)) {
          const reqs = parseAlsoRequires(note.text, row);
          if (reqs) skillReqs.push(...reqs);
          else said.push(note.text);
        }
        if (kind === 'cannonball' && level != null) skillReqs.push({ skill: 'slayer', level });
        return {
          page: link.page,
          kind,
          level: kind === 'cannonball' ? null : level,
          strength: kind === 'cannonball' ? null : value,
          maxHit: kind === 'cannonball' ? value : null,
          skillReqs,
          note: said.filter(Boolean).join(' '),
          intro: intros[t] ?? '',
        };
      });
    });
    if (rows.length === 0) throw new Error(`${where}: no ammunition`);
    return rows;
  });
}

/** The arrows behind the Ammunition page's one "Brutal" row, with their Ranged strength. */
export function parseBrutalArrows(wikitext: string): { page: string; strength: number }[] {
  const { text: page } = prepare(wikitext);
  const [table] = parseGridTables(section(page, BRUTAL_PAGE, BRUTAL_PAGE), BRUTAL_PAGE);
  if (!table) throw new Error(`No table on "${BRUTAL_PAGE}"`);
  const names = headerNames(table);
  const itemAt = columnAt(names, /^Arrow$/, BRUTAL_PAGE);
  const strengthAt = names.findIndex((_n, i) => /Ranged Strength/.test(table.headers[0]![i]!));
  if (strengthAt < 0) throw new Error(`${BRUTAL_PAGE}: no Ranged Strength column`);
  return table.rows
    .map((cells, i) => ({
      page: parseLinkCell(cells[itemAt]!, `${BRUTAL_PAGE} row ${i + 1}`).page,
      strength: wholeNumber(cells[strengthAt]!, `${BRUTAL_PAGE} row ${i + 1}`),
    }))
    .filter((r) => / brutal$/i.test(r.page));
}

/* ---------- weapons ---------- */

export interface ParsedWeapon extends RangedWeaponRow {
  /** Best standard ammunition ("Up to rune arrows"), as a key. */
  upTo: string | null;
  /** Best brutal arrow, as a key. */
  brutalUpTo: string | null;
  /** Ammunition the table names one by one, as keys. */
  named: string[];
  /** Ammunition the table rules out, as keys. */
  except: string[];
  noTipped: boolean;
}

/** The "level, weapon, ammo" table of one page. Weapons that use charges or no ammo are left out. */
export function parseWeapons(wikitext: string, page: string): ParsedWeapon[] {
  const spec = WEAPON_PAGES[page];
  if (!spec) throw new Error(`"${page}" is not a weapon page`);
  const { text: body, notes } = prepare(wikitext);
  const found = parseGridTables(body, page).flatMap((table) => {
    const names = headerNames(table);
    const ammoAt = names.findIndex((n) => /^Amm(?:o|unition)$/.test(n));
    const weaponAt = names.indexOf(spec.header);
    return ammoAt < 0 || weaponAt < 0 ? [] : [{ table, names, ammoAt, weaponAt }];
  });
  if (found.length !== 1) throw new Error(`${page}: ${found.length} ammo tables, expected one`);
  const { table, names, ammoAt, weaponAt } = found[0]!;
  const levelAt = columnAt(names, /^(?:Ranged Level|Attack Ranged Magic)$/, page);
  return table.rows.flatMap((cells, i): ParsedWeapon[] => {
    const link = parseLinkCell(cells[weaponAt]!, `${page} row ${i + 1}`);
    const where = `${page}: ${link.page}`;
    const raw = cells[ammoAt]!;
    const ammo = unmarked(raw)
      .replace(/\{\{\s*plinkt\s*\|([^|{}]+)[^{}]*\}\}/gi, '[[$1]]')
      .trim();
    if (/^(?:Uses charges|None)$/i.test(ammo)) return [];
    const links = (s: string) =>
      [...s.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)].map((m) => key(m[1]!));
    const except = /\(except ([^)]*)\)/i.exec(ammo)?.[1] ?? '';
    let rest = ammo.replace(/\(except [^)]*\)/i, '');
    const brutal = /\[\[brutal arrows?\]\]s? up to (\[\[[^\]]+\]\])/i.exec(rest);
    if (brutal) rest = rest.replace(brutal[0], '');
    const upTo = /up to (\[\[[^\]]+\]\])/i.exec(rest);
    if (upTo) rest = rest.replace(upTo[0], '');
    const named = links(rest);
    if (!upTo && !brutal && named.length === 0)
      throw new Error(`${where}: cannot read the ammo "${text(raw)}"`);
    return [
      {
        name: link.page,
        type: spec.type,
        level: wholeNumber(cells[levelAt]!, where),
        wikiPage: link.page,
        upTo: upTo ? links(upTo[1]!)[0]! : null,
        brutalUpTo: brutal ? links(brutal[1]!)[0]! : null,
        named,
        except: links(except),
        noTipped: notesIn(raw, notes).some((n) => /cannot fire tipped bolts/i.test(n.text)),
      },
    ];
  });
}

/** Weapon names in a note, longest first, so "the hunters' crossbow" is not "Crossbow". */
function weaponsNamedIn(note: string, weapons: readonly ParsedWeapon[]): string[] {
  let left = note.toLowerCase();
  const out: string[] = [];
  for (const w of [...weapons].sort((a, b) => b.name.length - a.name.length)) {
    if (!left.includes(key(w.name))) continue;
    out.push(w.name);
    left = left.replaceAll(key(w.name), ' ');
  }
  return out;
}

/** The words that tie ammunition to certain weapons: it must not match another's "up to". */
const exclusiveText = (a: ParsedAmmo): string | null =>
  [a.note, a.intro].find((t) =>
    /\bonly\b[^.]*\bfired"? (?:by|with)\b|\bused exclusively by\b/i.test(t),
  ) ?? null;
const isExclusive = (a: ParsedAmmo) => a.onlyWith != null || exclusiveText(a) != null;
const isThrown = (a: ParsedAmmo) =>
  /\bis a thrown weapon\b/i.test(a.intro) || (a.kind === 'dart' && !isExclusive(a));

/** The weapon kinds each "up to" belongs to: a crossbow's tier is a bolt. */
const tierKind = (tier: string): RangedAmmoKind | null =>
  RANGED_AMMO_KINDS.find((k) => new RegExp(`\\b${k}$`).test(tier)) ?? null;

export function weaponsFor(
  ammo: ParsedAmmo,
  all: readonly ParsedAmmo[],
  weapons: readonly ParsedWeapon[],
): ParsedWeapon[] {
  if (ammo.kind === 'cannonball') return [];
  const me = key(ammo.page);
  const tierLevel = new Map(all.map((a) => [key(a.page), a.level]));
  const exclusive = isExclusive(ammo);
  const said = ammo.onlyWith ?? weaponsNamedIn(exclusiveText(ammo) ?? '', weapons);
  return weapons
    .filter((w) => {
      if (w.except.includes(me)) return false;
      if (w.named.includes(me) || said.includes(w.name)) return true;
      if (exclusive) return false;
      if (ammo.kind === 'javelin' && w.named.includes('javelin')) return !isThrown(ammo);
      if (!w.upTo || tierKind(w.upTo) !== ammo.kind || ammo.level == null) return false;
      if (w.noTipped && / \(e\)$/.test(ammo.page)) return false;
      const tier = tierLevel.get(w.upTo);
      if (tier == null) throw new Error(`${w.name}: "${w.upTo}" is not on the ${AMMO_PAGE} page`);
      return ammo.level <= tier;
    })
    .sort((a, b) => a.level - b.level);
}

/* ---------- recovery ---------- */

/** The kinds in "All the devices are able to recover arrows, bolts, darts, ...". */
export function parseRecoveredKinds(wikitext: string): Set<RangedAmmoKind> {
  const sentence = /All the devices are able to recover ([^.]+)\./i.exec(plain(wikitext))?.[1];
  if (!sentence) throw new Error(`${AVAS_PAGE}: no list of what the devices recover`);
  return new Set(
    RANGED_AMMO_KINDS.filter((k) => new RegExp(`(?:^|, |and )${k}s?(?=,|$)`).test(sentence)),
  );
}

/** True when the item's own page says it cannot be picked up again. */
export const saysLost = (wikitext: string): boolean =>
  /\bcannot be (?:retrieved|recovered|picked up)\b/i.test(plain(wikitext.split(/\n==/)[0]!));

/**
 * "They require a [[Slayer]] level of at least 65" or "require 55 [[Slayer]]" in the lead. A level
 * only Ironmen need, to gather the materials, is not a level to use it.
 */
export function slayerLevelOf(wikitext: string): number | null {
  const lead = plain(wikitext.split(/\n==/)[0]!)
    .split(/(?<=\.)\s+/)
    .filter((sentence) => !/\bIronm[ae]n\b/i.test(sentence))
    .join(' ');
  const m =
    /\brequires? (?:an? )?Slayer level of (?:at least )?(\d+)/i.exec(lead) ??
    /\brequires? (\d+) Slayer\b/i.exec(lead);
  return m ? Number(m[1]) : null;
}

export function parseRecovery(wikitext: string): RangedRecoveryRow[] {
  const { text: page } = prepare(wikitext);
  const [table] = parseGridTables(section(page, AVAS_PAGE, 'Effectiveness'), AVAS_PAGE);
  if (!table) throw new Error(`${AVAS_PAGE}: no recovery table`);
  const names = headerNames(table);
  const at = {
    device: columnAt(names, /^Device$/, AVAS_PAGE),
    rate: columnAt(names, /^Recovery Rate$/, AVAS_PAGE),
    uses: columnAt(names, /^Effectiveness$/, AVAS_PAGE),
  };
  return table.rows.map((cells, i) => {
    const name = parseLinkCell(cells[at.device]!, `${AVAS_PAGE} row ${i + 1}`).page;
    const level = Number(
      new RegExp(`^\\*.*\\{\\{plink\\|${name}\\}\\}, requiring level (\\d+) Ranged`, 'm').exec(
        page,
      )?.[1],
    );
    const recoveryRate = parseNumber(/^([\d.]+)%$/.exec(text(cells[at.rate]!))?.[1]);
    const uses = parseNumber(text(cells[at.uses]!));
    if (!validLevel(level) || recoveryRate == null || uses == null)
      throw new Error(`${AVAS_PAGE}: cannot read ${name}`);
    return { name, level, recoveryRate, uses, wikiPage: name };
  });
}

/* ---------- the ammunition rows ---------- */

export interface BuildInput {
  ammo: readonly ParsedAmmo[];
  brutal: readonly { page: string; strength: number }[];
  weapons: readonly ParsedWeapon[];
  bonuses: ReadonlyMap<string, AmmoBonus | null>;
  /** Item pages by the name the tables use; `title` has redirects followed. */
  pages: ReadonlyMap<string, { title: string; text: string }>;
  recovered: ReadonlySet<RangedAmmoKind>;
  items: ItemIndex;
}

/**
 * The Ammunition page's rows in page order, with two gaps filled from other pages: "Brutal"
 * becomes one row per brutal arrow, and ammunition that a weapon table names but the Ammunition
 * page leaves out (bone bolts) is added at that weapon's level.
 */
export function completeAmmo(
  ammo: readonly ParsedAmmo[],
  brutal: BuildInput['brutal'],
  weapons: readonly ParsedWeapon[],
): ParsedAmmo[] {
  const out = ammo.flatMap((a): ParsedAmmo[] => {
    if (key(a.page) !== key(BRUTAL_PAGE)) return [a];
    const order = brutal.map((b) => key(b.page));
    return brutal.map((b, i) => {
      const users = weapons.filter(
        (w) => w.brutalUpTo && order.indexOf(w.brutalUpTo) >= i && order.includes(w.brutalUpTo),
      );
      if (users.length === 0) throw new Error(`No weapon fires ${b.page}`);
      return {
        ...a,
        page: b.page,
        level: Math.min(...users.map((w) => w.level)),
        strength: b.strength,
        // The page's note names the comp ogre bow only; the Bow page also lists the ogre bow.
        note: '',
        onlyWith: users.map((w) => w.name),
      };
    });
  });
  const have = new Set(out.map((a) => key(a.page)));
  for (const w of weapons)
    for (const name of w.named) {
      const kind = tierKind(name);
      if (have.has(name) || kind == null || name === kind) continue;
      have.add(name);
      const row: ParsedAmmo = {
        page: pageName(`${name}s`),
        kind,
        level: w.level,
        strength: null,
        maxHit: null,
        skillReqs: [],
        note: '',
        intro: '',
        onlyWith: weapons.filter((other) => other.named.includes(name)).map((o) => o.name),
      };
      const lastOfKind = out.findLastIndex((a) => a.kind === kind);
      out.splice(lastOfKind + 1, 0, row);
    }
  return out;
}

export function buildAmmunition(input: BuildInput): {
  ammunition: RangedAmmoRow[];
  weapons: RangedWeaponRow[];
  differences: string[];
} {
  const differences: string[] = [];
  const used = new Set<string>();
  const all = completeAmmo(input.ammo, input.brutal, input.weapons);
  const ammunition = all.map((a): RangedAmmoRow => {
    const page = input.pages.get(a.page);
    if (!page) throw new Error(`No Wiki page for ${a.page}`);
    const bonus = input.bonuses.get(page.title);
    if (bonus === null) throw new Error(`${a.page}: its versions have different Ranged bonuses`);
    const hasStrength = a.kind !== 'cannonball' && (a.level != null || a.strength != null);
    if (hasStrength && !bonus) throw new Error(`${a.page}: no Ranged bonuses in the bucket`);
    const notes = a.note ? [a.note] : [];
    if (/\bis a thrown weapon\b/i.test(a.intro)) notes.unshift(a.intro);
    if (hasStrength && a.strength != null && bonus!.strength !== a.strength) {
      if (KNOWN_STRENGTH_DIFFERENCES[a.page] !== a.strength)
        throw new Error(
          `${a.page}: Ranged strength is ${a.strength} on "${AMMO_PAGE}" and ${bonus!.strength} on its own page`,
        );
      differences.push(`${a.page} ${bonus!.strength}, not ${a.strength}`);
      notes.push(`The Wiki's ${AMMO_PAGE} page says +${a.strength}; the item's own page is used.`);
    }
    const weapons = weaponsFor(a, all, input.weapons);
    for (const w of weapons) used.add(w.name);
    const skillReqs = [...a.skillReqs];
    const slayer = slayerLevelOf(page.text);
    const had = skillReqs.find((r) => r.skill === 'slayer');
    if (slayer != null && had && had.level !== slayer)
      throw new Error(`${a.page}: Slayer ${had.level} on "${AMMO_PAGE}", ${slayer} on its page`);
    if (slayer != null && !had) skillReqs.push({ skill: 'slayer', level: slayer });
    return {
      id: slugify(a.page),
      name: a.page,
      kind: a.kind,
      level: a.level,
      skillReqs,
      rangedStrength: hasStrength ? bonus!.strength : null,
      rangedAttack: hasStrength ? bonus!.attack : null,
      maxHit: a.maxHit,
      thrown: isThrown(a),
      weapons: a.kind === 'cannonball' ? ['Dwarf multicannon'] : weapons.map((w) => w.name),
      recoverable: saysLost(page.text)
        ? false
        : input.recovered.has(a.kind) && !/\bis a thrown weapon\b/i.test(a.intro)
          ? true
          : null,
      note: notes.join(' '),
      itemId: input.items.get(a.page)?.id ?? null,
      wikiPage: page.title,
    };
  });
  return {
    ammunition,
    weapons: input.weapons
      .filter((w) => used.has(w.name))
      .map(({ name, type, level, wikiPage }) => ({ name, type, level, wikiPage })),
    differences,
  };
}

/* ---------- enchanted bolts ---------- */

/** The bolt in a row: `{{plinkt|X}}`, or a picture beside a plain link. */
function boltIn(cells: readonly string[], where: string): string {
  const m = /\{\{\s*plink[tp]?\s*\|([^|{}]+)/i.exec(cells[0] ?? '');
  if (!m) throw new Error(`${where}: no bolt in "${(cells[0] ?? '').slice(0, 60)}"`);
  return pageName(m[1]!);
}

/** "6.0%" -> 6, `{{NA}}` -> null. */
function chance(cell: string, where: string): number | null {
  if (isNa(cell)) return null;
  const n = parseNumber(/^([\d.]+)%$/.exec(text(cell))?.[1]);
  if (n == null || n <= 0 || n > 100) throw new Error(`${where}: no chance in "${text(cell)}"`);
  return n;
}

/** Effect name and Magic level for each bolt, from "Enchanted crossbow bolts" on Ranged. */
export function parseEnchantLevels(
  wikitext: string,
): Map<string, { effect: string; magicLevel: number }> {
  const { text: page } = prepare(wikitext);
  const heading = 'Enchanted crossbow bolts';
  const [table] = parseGridTables(section(page, RANGED_PAGE, heading), heading);
  if (!table) throw new Error(`"${heading}" has no table`);
  const names = headerNames(table);
  const magicAt = columnAt(names, /^Magic Level$/, heading);
  const effectAt = columnAt(names, /^Effect$/, heading);
  return new Map(
    table.rows.map((cells, i) => {
      const where = `${heading} row ${i + 1}`;
      return [
        boltIn(cells, where),
        { effect: text(cells[effectAt]!), magicLevel: wholeNumber(cells[magicAt]!, where) },
      ];
    }),
  );
}

export function parseEnchantedBolts(
  enchantedPage: string,
  rangedPage: string,
  items: ItemIndex,
  bonuses: ReadonlyMap<string, AmmoBonus | null>,
): RangedBoltEffectRow[] {
  const { text: page } = prepare(enchantedPage);
  const read = (heading: string) => {
    const [table] = parseGridTables(section(page, ENCHANTED_PAGE, heading), heading);
    if (!table) throw new Error(`"${heading}" has no table`);
    return { table, names: headerNames(table) };
  };

  const effects = read('Enchanted bolt effects');
  const nameAt = columnAt(effects.names, /^Name$/, 'Enchanted bolt effects');
  const textAt = columnAt(effects.names, /^Description$/, 'Enchanted bolt effects');
  const described = new Map(
    effects.table.rows.map((cells, i) => [
      boltIn(cells, `effects row ${i + 1}`),
      { effect: text(cells[nameAt]!), description: text(cells[textAt]!) },
    ]),
  );

  const chances = read('Chances of special effects occurring');
  const at = (re: RegExp) => columnAt(chances.names, re, 'Chances of special effects');
  const col = {
    strength: chances.names.findIndex((_n, i) =>
      /Ranged Strength/.test(chances.table.headers[0]![i]!),
    ),
    effect: at(/^Effect$/),
    pvp: at(/^Proc chance Default PvP$/),
    pvm: at(/^Proc chance Default PvM$/),
    pvpDiary: at(/^Proc chance Diary PvP$/),
    pvmDiary: at(/^Proc chance Diary PvM$/),
    bypass: at(/^Proc bypasses accuracy roll$/),
  };
  if (col.strength < 0) throw new Error('Chances of special effects: no Ranged Strength column');

  const levels = parseEnchantLevels(rangedPage);
  const rows = new Map<string, RangedBoltEffectRow>();
  chances.table.rows.forEach((cells, i) => {
    const bolt = boltIn(cells, `chances row ${i + 1}`);
    const effect = text(cells[col.effect]!);
    const about = described.get(bolt);
    if (!about || about.effect !== effect)
      throw new Error(`${bolt}: effect is "${effect}" and "${about?.effect ?? 'missing'}"`);
    const strength = wholeNumber(cells[col.strength]!, bolt);
    const bonus = bonuses.get(bolt);
    if (bonus?.strength !== strength)
      throw new Error(`${bolt}: Ranged strength ${strength}, ${bonus?.strength} on its own page`);
    const entry = {
      name: bolt,
      rangedStrength: strength,
      itemId: items.get(bolt)?.id ?? null,
      wikiPage: bolt,
    };
    const had = rows.get(effect);
    if (had) {
      had.bolts.push(entry);
      return;
    }
    const enchant = levels.get(bolt);
    if (!enchant || enchant.effect !== effect)
      throw new Error(`${bolt}: "${RANGED_PAGE}" gives the effect "${enchant?.effect}"`);
    const bypass = text(cells[col.bypass]!).toLowerCase();
    if (bypass !== 'yes' && bypass !== 'no')
      throw new Error(`${bolt}: cannot read "bypasses accuracy" from "${bypass}"`);
    rows.set(effect, {
      id: slugify(effect),
      effect,
      description: about.description,
      magicLevel: enchant.magicLevel,
      chancePvm: chance(cells[col.pvm]!, bolt),
      chancePvp: chance(cells[col.pvp]!, bolt),
      chancePvmDiary: chance(cells[col.pvmDiary]!, bolt),
      chancePvpDiary: chance(cells[col.pvpDiary]!, bolt),
      bypassesAccuracy: bypass === 'yes',
      bolts: [entry],
    });
  });
  return [...rows.values()].sort((a, b) => a.magicLevel - b.magicLevel);
}

/* ---------- validation ---------- */

export function validateAmmunition(s: RangedAmmunitionSnapshot): string[] {
  const errors = [
    ...duplicates('ammunition', s.ammunition),
    ...duplicates('enchanted bolts', s.enchantedBolts),
  ];
  if (s.ammunition.length < 75)
    errors.push(`only ${s.ammunition.length} kinds of ammunition, expected 75+`);
  for (const kind of RANGED_AMMO_KINDS)
    if (!s.ammunition.some((a) => a.kind === kind)) errors.push(`no ${kind} rows`);
  for (const a of s.ammunition) {
    const where = `ammunition ${a.id}`;
    if (a.level != null && !validLevel(a.level)) errors.push(`${where}: level ${a.level}`);
    if (a.level != null && a.weapons.length === 0 && !a.thrown)
      errors.push(`${where}: no weapon fires it`);
    if (a.skillReqs.some((r) => !validLevel(r.level))) errors.push(`${where}: bad requirement`);
    if (MARKUP.test(`${a.name}${a.note}`)) errors.push(`${where}: unparsed wiki markup`);
  }
  const weapons = new Set(s.weapons.map((w) => w.name));
  if (weapons.size !== s.weapons.length) errors.push('a weapon is listed twice');
  if (weapons.size < 40) errors.push(`only ${weapons.size} weapons, expected 40+`);
  for (const w of s.weapons)
    if (!validLevel(w.level)) errors.push(`weapon ${w.name}: level ${w.level}`);
  if (s.enchantedBolts.length !== 10)
    errors.push(`${s.enchantedBolts.length} enchanted bolt effects, expected 10`);
  for (const e of s.enchantedBolts) {
    if (e.bolts.length !== 2) errors.push(`${e.effect}: ${e.bolts.length} bolts, expected 2`);
    if (!e.description || MARKUP.test(e.description)) errors.push(`${e.effect}: bad description`);
    if (!validLevel(e.magicLevel)) errors.push(`${e.effect}: Magic level ${e.magicLevel}`);
    if (e.chancePvm == null && e.chancePvp == null) errors.push(`${e.effect}: no chance`);
  }
  if (s.recovery.length !== 3) errors.push(`${s.recovery.length} Ava's devices, expected 3`);
  return errors;
}
