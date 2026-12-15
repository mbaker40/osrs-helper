/**
 * Pure parsing behind `pnpm sync:magic`. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Which spells exist: the four tables on `List of spells`. One that repeats in every spellbook
 *   is kept once.
 * - Everything about a spell: the `{{Infobox Spell}}` on its own page. The `infobox_spell` bucket
 *   is generated from the same template, so a difference there means this parser misread it and
 *   fails the sync.
 * - The tables on `List of spells` and the four spellbook pages are typed by hand and lag behind
 *   the spells' own pages. Their XP, runes and max hits are compared, and each difference is kept
 *   on the row as a conflict. A difference in level fails the sync.
 * - High alchemy's casts per hour: the sentence on `High Level Alchemy`.
 * A required cell that cannot be read throws. Grand Exchange prices are joined live.
 */
import type {
  ItemQty,
  MagicAlchemySnapshot,
  MagicSpellbook,
  MagicSpellConflict,
  MagicSpellItem,
  MagicSpellRow,
  MagicSpellType,
  MagicSpellsSnapshot,
} from '../../src/snapshots/types.js';
import { parseGridTables } from './hunter.js';
import { cmpStr, parseNumber, resolveItem, slugify, type ItemIndex } from './normalize.js';
import { MARKUP, extractFootnotes, pageName, plain, sectionText, unmarked } from './runecraft.js';
import type { BucketRow } from './wiki.js';
import { namedParams, templateBodies } from './woodcutting.js';

export const LIST_PAGE = 'List of spells';
export const ALCHEMY_PAGE = 'High Level Alchemy';

type Book = Exclude<MagicSpellbook, 'all'>;
/** Spellbook id -> its page, which is also its heading on `List of spells`. In in-game order. */
export const SPELLBOOK_PAGES: Readonly<Record<Book, string>> = {
  standard: 'Standard spellbook',
  ancient: 'Ancient Magicks',
  lunar: 'Lunar spellbook',
  arceuus: 'Arceuus spellbook',
};
const BOOKS = Object.keys(SPELLBOOK_PAGES) as Book[];
const BOOK_ORDER: readonly MagicSpellbook[] = [...BOOKS, 'all'];

export const BUCKET_FIELDS = ['page_name', 'uses_material', 'json'];

const RUNES: ReadonlySet<string> = new Set(
  'Air Water Earth Fire Mind Body Cosmic Chaos Nature Law Death Blood Soul Astral Wrath'
    .split(' ')
    .map((r) => `${r} rune`),
);
/** What `{{RuneReq}}` accepts besides runes. */
const RUNE_REQ_ITEMS: Readonly<Record<string, string>> = {
  Orb: 'Unpowered orb',
  Banana: 'Banana',
};

/** The quest that unlocks a whole spellbook; `Module:Infobox Spell` adds the same two. */
const BOOK_QUEST: Partial<Record<MagicSpellbook, string>> = {
  ancient: 'Desert Treasure I',
  lunar: 'Lunar Diplomacy',
};
/** Infobox wording -> the name in shared/quests.json. */
const QUEST_NAMES: Readonly<Record<string, string>> = {
  'Mage Arena': 'Mage Arena I',
  'Recipe for Disaster (Awowogei)': 'Recipe for Disaster/Freeing King Awowogei',
};

interface Needs {
  runes: { item: string; quantity: number }[];
  items: MagicSpellItem[];
}

/** "None", "None ''(see article)''" or `{{NA}}`: how the home teleports say "nothing". */
const isNone = (cell: string) => /^(?:None\b|\{\{\s*NA\b)/.test(cell.trim());

const qtyOrder = (a: { item: string }, b: { item: string }) => cmpStr(a.item, b.item);

/** A cost cell: `{{RuneReq|Nature=1|Fire=5}}`, then any items as `{{plinkp}}` or file links. */
export function parseNeeds(cell: string, where: string): Needs {
  const runes: Needs['runes'] = [];
  const items: MagicSpellItem[] = [];
  const reqs = templateBodies(cell, 'RuneReq');
  if (reqs.length > 1) throw new Error(`${where}: more than one {{RuneReq}}`);
  for (const [i, part] of (reqs[0]?.split('|') ?? []).entries()) {
    if (i === 0) continue;
    const m = /^\s*([A-Za-z]+)\s*=\s*(\d+)\s*$/.exec(part);
    if (!m || Number(m[2]) < 1) throw new Error(`${where}: cannot read the rune "${part}"`);
    const quantity = Number(m[2]);
    const other = RUNE_REQ_ITEMS[m[1]!];
    const rune = `${m[1]} rune`;
    if (other) items.push({ item: other, quantity });
    else if (RUNES.has(rune)) runes.push({ item: rune, quantity });
    else throw new Error(`${where}: "${m[1]}" is not a rune`);
  }
  const rest = cell.replace(/\{\{\s*RuneReq[^{}]*\}\}/gi, '');
  if (reqs.length === 0 && !isNone(rest))
    throw new Error(`${where}: no runes in "${cell.slice(0, 60)}"`);
  const links =
    /(?:<sup>\s*(\d*)\s*<\/sup>\s*)?(?:\{\{\s*plinkp\s*\|([^{}|]+)[^{}]*\}\}|\[\[File:[^\]]*?\blink=([^\]|]+)[^\]]*\]\]|\{\{\s*SCP\s*\|\s*(Prayer)\s*\}\})/gi;
  for (const m of rest.matchAll(links)) {
    const item = m[4] ? 'Prayer points' : pageName(m[2] ?? m[3]!);
    if (!items.some((i) => i.item === item))
      items.push({ item, quantity: m[1] ? Number(m[1]) : null });
  }
  return { runes: runes.sort(qtyOrder), items };
}

/* ---------- The tables on List of spells and the spellbook pages ---------- */

export interface ListedSpell {
  page: string;
  name: string;
  level: number;
  xp: number;
  needs: Needs;
  /** Smallest and largest base max hit. Null when the table has no such column, or no figure. */
  hits: [number, number] | null;
  /** The name carries an asterisk: on the Lunar page, "requires Dream Mentor". */
  starred: boolean;
}

/** The spell a name cell links to: `{{plinkt|Bind}}`, `[[Hunter Kit (spell)|Hunter Kit]]*`. */
function spellLink(cell: string): { page: string; name: string } | null {
  const m =
    /^\{\{\s*plinkt\s*\|([^{}|]+)(?:\|[^{}]*?\btxt=([^{}|]+))?[^{}]*\}\}/i.exec(cell) ??
    /^\[\[(?!File:)([^\]|#]+)(?:\|([^\]]+))?\]\]/i.exec(cell);
  return m && { page: pageName(m[1]!), name: (m[2] ?? m[1]!).trim() };
}

/** Every spell in the page's tables that have level, rune and XP columns. */
export function parseSpellTables(wikitext: string, where: string): ListedSpell[] {
  const out: ListedSpell[] = [];
  for (const table of parseGridTables(extractFootnotes(wikitext).text, where)) {
    const headers = (table.headers.at(-1) ?? []).map((h) => plain(unmarked(h)));
    const at = (re: RegExp) => headers.findIndex((h) => re.test(h));
    const nameAt = headers.findLastIndex((h) => /^Spell( Name)?$/.test(h));
    const [levelAt, runesAt, xpAt, hitAt] = [
      at(/^Level$/),
      at(/^Runes$/),
      at(/^(XP|Experience)$/),
      at(/^Base max hit$/),
    ];
    if (nameAt < 0 || levelAt < 0 || runesAt < 0 || xpAt < 0) continue;
    for (const row of table.rows) {
      const cell = (i: number) => unmarked(row[i]!).trim();
      const link = spellLink(cell(nameAt));
      if (!link) throw new Error(`${where}: no spell in "${cell(nameAt).slice(0, 60)}"`);
      const here = `${where}: ${link.page}`;
      // "60 (80)": the second level is Charge's. "53<sup>(Smithing 6.2-50)</sup>": the other
      // skill's XP.
      const number = (text: string) => (isNone(text) ? 0 : parseNumber(text));
      const level = number(cell(levelAt).replace(/\s*\(\d+\)$/, ''));
      const xp = number(cell(xpAt).replace(/<sup>[\s\S]*<\/sup>/, ''));
      if (level == null || xp == null) throw new Error(`${here}: cannot read the level or XP`);
      const hits = hitAt < 0 ? [] : (cell(hitAt).match(/\d+/g) ?? []).map(Number);
      out.push({
        ...link,
        level,
        xp,
        needs: parseNeeds(cell(runesAt), here),
        hits: hits.length ? [hits[0]!, hits.at(-1)!] : null,
        starred: cell(nameAt).endsWith('*'),
      });
    }
  }
  if (out.length === 0) throw new Error(`${where}: no spell tables`);
  return out;
}

export interface ListEntry extends ListedSpell {
  books: Book[];
}

/** `List of spells`, with the books each spell is listed under. */
export function parseSpellList(wikitext: string): ListEntry[] {
  const spells = new Map<string, ListEntry>();
  for (const book of BOOKS) {
    const text = sectionText(wikitext, SPELLBOOK_PAGES[book]);
    if (text == null) throw new Error(`${LIST_PAGE}: no "${SPELLBOOK_PAGES[book]}" section`);
    for (const spell of parseSpellTables(text, `${LIST_PAGE}, ${SPELLBOOK_PAGES[book]}`)) {
      const seen = spells.get(spell.page);
      if (seen) seen.books.push(book);
      else spells.set(spell.page, { ...spell, books: [book] });
    }
  }
  return [...spells.values()];
}

/** The current spells on a spellbook page: its discontinued and unused ones are cut. */
export function parseSpellbookPage(wikitext: string, page: string): ListedSpell[] {
  return parseSpellTables(wikitext.split(/^==\s*(?:Discontinued|Unused) spells\s*==/m)[0]!, page);
}

/* ---------- A spell's own page ---------- */

export type ParsedSpell = Omit<
  MagicSpellRow,
  'id' | 'name' | 'runes' | 'alsoNeeds' | 'conflicts' | 'wikiPage'
> & { needs: Needs; hits: [number, number] | null };

const BOOK_IDS: Readonly<Record<string, MagicSpellbook>> = {
  normal: 'standard',
  ancient: 'ancient',
  lunar: 'lunar',
  arceuus: 'arceuus',
  all: 'all',
};
const TYPES: readonly MagicSpellType[] = ['combat', 'teleport', 'utility'];

type MaxHit = Pick<MagicSpellRow, 'maxHit' | 'maxHitTop' | 'maxHitNote'>;

/** "30"; "2, 4, 6, or 8"; "{{*}} 20 <br/>'''Charged & ... worn:''' {{*}} 30"; a formula. */
export function parseMaxHit(value: string, where: string): MaxHit {
  const none: MaxHit = { maxHit: null, maxHitTop: null, maxHitNote: null };
  if (!value) return none;
  const text = plain(value.replace(/<br\s*\/?>\s*(?=''')/g, '. '));
  if (/^\d+(?:(?:,? or |, )\d+)*$/.test(text)) {
    const n = text.match(/\d+/g)!.map(Number);
    return n.at(-1) === 0 ? none : { maxHit: n[0]!, maxHitTop: n.at(-1)!, maxHitNote: null };
  }
  const cases = /^(\d+)\. (\D.*: \d+)$/.exec(text);
  if (cases) {
    const n = Number(cases[1]);
    return { maxHit: n, maxHitTop: n, maxHitNote: cases[2]! };
  }
  // Magic Dart: a share of the caster's level.
  if (/^[\d.]+% of level \+ \d+/.test(text)) return { ...none, maxHitNote: text };
  throw new Error(`${where}: cannot read the max hit "${text}"`);
}

function questsOf(value: string, spellbook: MagicSpellbook): string[] {
  const text = plain(value);
  const own = !text || text === 'No' ? null : (QUEST_NAMES[text] ?? text);
  return [BOOK_QUEST[spellbook], own].filter((q) => q != null);
}

export function parseSpellPage(wikitext: string, page: string): ParsedSpell {
  const [body] = templateBodies(wikitext, 'Infobox Spell');
  if (!body) throw new Error(`${page}: no {{Infobox Spell}}`);
  const params = namedParams(body, page);
  const get = (key: string) => params.get(key) ?? '';
  const spellbook = BOOK_IDS[get('spellbook').toLowerCase()];
  const type = TYPES.find((t) => t === get('type').toLowerCase());
  const level = parseNumber(get('level'));
  const xp = parseNumber(get('exp'));
  const members = /^yes$/i.test(get('members'))
    ? true
    : /^no$/i.test(get('members'))
      ? false
      : null;
  const slayerLevel = get('slayerlevel') ? parseNumber(get('slayerlevel')) : null;
  if (!spellbook || !type || level == null || xp == null || members == null)
    throw new Error(`${page}: no spellbook, type, level, XP or members status in the infobox`);
  if (get('slayerlevel') && slayerLevel == null)
    throw new Error(`${page}: cannot read the Slayer level`);
  const hit = parseMaxHit(get('damage'), page);
  const noted = /: (\d+)$/.exec(hit.maxHitNote ?? '');
  return {
    spellbook,
    type,
    // The home teleports say level 0 or 1: either way anyone can cast them.
    level: Math.max(1, level),
    slayerLevel,
    xp,
    members,
    ...hit,
    quests: questsOf(get('quest'), spellbook),
    needs: parseNeeds(get('cost'), page),
    hits: hit.maxHit == null ? null : [hit.maxHit, noted ? Number(noted[1]) : hit.maxHitTop!],
  };
}

/* ---------- Putting the pages together ---------- */

const runeText = (runes: Needs['runes']) =>
  runes.map((r) => `${r.quantity} ${r.item.replace(/ rune$/, '').toLowerCase()}`).join(', ');

export interface SpellSources {
  list: readonly ListEntry[];
  /** Spellbook page -> its spells. */
  books: ReadonlyMap<string, readonly ListedSpell[]>;
  /** Linked title -> the page it resolves to. */
  pages: ReadonlyMap<string, { title: string; text: string }>;
}

export function buildSpells({ list, books, pages }: SpellSources, items: ItemIndex) {
  const errors: string[] = [];
  const rows: MagicSpellRow[] = [];
  for (const entry of list) {
    const found = pages.get(entry.page);
    if (!found) throw new Error(`${LIST_PAGE}: "${entry.page}" has no page`);
    const { needs, hits, ...spell } = parseSpellPage(found.text, found.title);
    const conflicts: MagicSpellConflict[] = [];
    const inBooks = spell.spellbook === 'all' ? BOOKS : [spell.spellbook];
    if (entry.books.join() !== inBooks.join())
      errors.push(`${entry.page}: listed under ${entry.books.join()}, not ${inBooks.join()}`);

    const compare = (page: string, other: ListedSpell) => {
      if (Math.max(1, other.level) !== spell.level)
        errors.push(`${entry.page}: level ${spell.level}, but ${other.level} on ${page}`);
      if (other.xp !== spell.xp) conflicts.push({ page, field: 'xp', says: String(other.xp) });
      const theirs = runeText(other.needs.runes);
      if (theirs !== runeText(needs.runes)) conflicts.push({ page, field: 'runes', says: theirs });
      if (hits && other.hits && other.hits.join() !== hits.join())
        conflicts.push({ page, field: 'maxHit', says: [...new Set(other.hits)].join(' to ') });
    };
    compare(LIST_PAGE, entry);
    for (const [page, spells] of books)
      for (const s of spells) if (s.page === entry.page) compare(page, s);

    const alsoNeeds = [...needs.items];
    for (const i of entry.needs.items) {
      const same = alsoNeeds.findIndex((a) => a.item === i.item);
      if (same < 0) alsoNeeds.push(i);
      else if (alsoNeeds[same]!.quantity == null) alsoNeeds[same] = i;
    }
    rows.push({
      id: slugify(found.title),
      name: entry.name,
      ...spell,
      runes: needs.runes.map((r) => resolveItem(items, r.item, r.quantity)),
      alsoNeeds,
      conflicts,
      wikiPage: found.title,
    });
  }
  if (errors.length) throw new Error(`The spell pages disagree:\n  ${errors.join('\n  ')}`);
  return rows.sort(
    (a, b) =>
      BOOK_ORDER.indexOf(a.spellbook) - BOOK_ORDER.indexOf(b.spellbook) ||
      a.level - b.level ||
      cmpStr(a.id, b.id),
  );
}

/** The Lunar page stars the spells that need Dream Mentor. Returns where that and the rows differ. */
export function crossCheckStars(
  spells: readonly MagicSpellRow[],
  lunar: readonly ListedSpell[],
): string[] {
  const starred = new Set(lunar.filter((s) => s.starred).map((s) => s.page));
  return spells
    .filter(
      (s) =>
        s.spellbook === 'lunar' && s.quests.includes('Dream Mentor') !== starred.has(s.wikiPage),
    )
    .map((s) => `${s.wikiPage}: its page and the Lunar spellbook disagree on Dream Mentor`);
}

/** Compares every row with the `infobox_spell` bucket, and names the bucket's other spells. */
export function crossCheckBucket(
  spells: readonly MagicSpellRow[],
  bucket: readonly BucketRow[],
): { errors: string[]; leftOut: string[] } {
  const errors: string[] = [];
  const byPage = new Map(bucket.map((b) => [String(b.page_name), b]));
  for (const s of spells) {
    const row = byPage.get(s.wikiPage);
    if (!row) {
      errors.push(`${s.wikiPage}: not in the infobox_spell bucket`);
      continue;
    }
    const json = JSON.parse(String(row.json)) as Record<string, string>;
    if (Math.max(1, Number(json.level)) !== s.level || Number(json.exp) !== s.xp)
      errors.push(`${s.wikiPage}: the bucket says level ${json.level} and ${json.exp} XP`);
    const uses = (Array.isArray(row.uses_material) ? row.uses_material : []).map(String);
    const theirs = uses.filter((u) => RUNES.has(u)).sort(cmpStr);
    if (theirs.join() !== s.runes.map((r) => r.item).join())
      errors.push(`${s.wikiPage}: the bucket says ${theirs.join(', ') || 'no runes'}`);
  }
  const known = new Set(spells.map((s) => s.wikiPage));
  const leftOut = [...byPage.keys()].filter((p) => !known.has(p) && !p.includes(':')).sort(cmpStr);
  return { errors, leftOut };
}

export function validateSpells(
  { spells }: MagicSpellsSnapshot,
  questNames: ReadonlySet<string>,
): string[] {
  const errors: string[] = [];
  if (spells.length < 190) errors.push(`only ${spells.length} spells; the Wiki lists about 196`);
  const ids = new Set<string>();
  for (const s of spells) {
    const at = `spell ${s.id}`;
    if (ids.has(s.id)) errors.push(`${at}: duplicate id`);
    ids.add(s.id);
    if (!Number.isInteger(s.level) || s.level < 1 || s.level > 99)
      errors.push(`${at}: level ${s.level}`);
    if (s.xp < 0 || s.xp > 200) errors.push(`${at}: ${s.xp} XP`);
    if (s.xp > 0 && s.runes.length === 0) errors.push(`${at}: gives XP but uses no runes`);
    for (const r of s.runes) if (r.itemId == null) errors.push(`${at}: no GE id for ${r.item}`);
    for (const q of s.quests) if (!questNames.has(q)) errors.push(`${at}: unknown quest "${q}"`);
    const texts = [s.name, s.maxHitNote ?? '', ...s.alsoNeeds.map((i) => i.item), ...s.quests];
    for (const t of texts) if (MARKUP.test(t)) errors.push(`${at}: markup left in "${t}"`);
  }
  return errors;
}

/* ---------- High alchemy ---------- */

/** "it is possible to alch around 1,200 items per hour". */
export function parseCastsPerHour(wikitext: string): number {
  const m = /possible to alch around ([\d,]+) items per hour/i.exec(wikitext);
  const n = m && parseNumber(m[1]);
  if (!n) throw new Error(`${ALCHEMY_PAGE}: no sentence with the items alched per hour`);
  return n;
}

export function buildAlchemy(
  spells: readonly MagicSpellRow[],
  castsPerHour: number,
): Pick<MagicAlchemySnapshot, 'level' | 'xp' | 'castsPerHour' | 'runes' | 'wikiPage'> {
  const spell = spells.find((s) => s.wikiPage === ALCHEMY_PAGE);
  if (!spell) throw new Error(`${LIST_PAGE}: no ${ALCHEMY_PAGE}`);
  const runes: ItemQty[] = spell.runes;
  return { level: spell.level, xp: spell.xp, castsPerHour, runes, wikiPage: spell.wikiPage };
}
