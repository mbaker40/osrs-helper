/**
 * Pure logic behind `pnpm sync:gear`: the `infobox_bonuses` and `infobox_item` buckets and the
 * skills' level-up tables become server/data/shared/gear.json, which the Strength, Ranged and
 * Magic hubs share. Nothing here touches the network.
 *
 * Which items are kept:
 * 1. Obtainable: see `excludedReason`.
 * 2. One row per Wiki page: the usable infobox version with the best bonuses (`gearVersion`).
 * 3. One row per set of cosmetic copies: an item whose name contains another item's name and
 *    whose slot, bonuses, speed and requirements are the same is listed under it (`foldVariants`).
 * 4. Depth: for each hub, slot and level tier, the best few for every bonus the hub cares about
 *    (`pickDepth`).
 */
import {
  GEAR_SKILLS,
  GEAR_SLOTS,
  type GearBonuses,
  type GearItem,
  type GearRequirements,
  type GearSkill,
  type GearSlot,
  type GearSnapshot,
  type SkillId,
} from '../../src/snapshots/types.js';
import {
  BONUS_FIELDS,
  parseBonusRow,
  parseLevelUpTable,
  setPieceRefs,
  type BonusRow,
  type LevelTableEntry,
} from './defence.js';
import { cmpStr, parseNumber, slugify, toSkillId } from './normalize.js';
import type { BucketRow } from './wiki.js';

export const GEAR_BONUS_FIELDS = [...BONUS_FIELDS, 'weapon_attack_speed'];
export const GEAR_ITEM_FIELDS = [
  'page_name',
  'page_name_sub',
  'item_name',
  'item_id',
  'is_members_only',
  'removal_date',
  'default_version',
];

/** Items kept for each hub, slot, level tier and bonus. */
export const PER_TIER = 3;
/**
 * The same for items no level-up table lists. They are one tier from level 1 to 99 (most amulets
 * and rings have no requirement at all), so more are kept.
 */
export const PER_UNKNOWN_TIER = 8;
/** A weapon under this Magic attack is not a Magic weapon: plain daggers have +1. */
const MIN_MAGIC_WEAPON = 5;

/* ---------- obtainable items ---------- */

/** Wiki categories whose items a player cannot get, or cannot use in the normal game. */
export const EXCLUDED_CATEGORIES = [
  'Beta items',
  'Discontinued content',
  'Deadman seasonal items',
  'Last Man Standing in-game items',
  'Unobtainable items',
  // Usable only in Bounty Hunter. Defence's sync skips the same equipment.
  "Ancient Warriors' equipment",
  // Quest props that cannot leave their quest.
  'Unbankable items',
  // Holiday events that have ended.
  'Event rewards',
  // League weapons, and cosmetic copies made with league ornament kits.
  'Demonic Pacts League',
  'Raging Echoes League',
  'Trailblazer Reloaded League',
  'Trailblazer League',
  'Shattered Relics League',
  'Twisted League',
  'Grid Master',
] as const;

/** Categories that mix real rewards with gear that exists only inside the activity. */
export const MIXED_CATEGORIES = [
  'The Gauntlet',
  "Emir's Arena",
  'Barbarian Assault',
  'Arrows',
] as const;

/** Items that exist only inside one fight and that no category tells apart. */
export const FIGHT_ONLY_PAGES: readonly string[] = ['Dawnbringer'];

/** Unfinished stages of one item ("Lunar staff - pt1"). */
const UNFINISHED = / - pt\d+$/;

/** Page-name endings the Wiki uses for another game mode's copy of an item. */
const MODE_SUFFIX =
  /\((?:beta|bh|deadman|deadman mode|last man standing|the gauntlet|pete kayer's challenges)\)$/i;

/**
 * Why a page is left out, or null to keep it.
 * - It is in one of EXCLUDED_CATEGORIES, or in FIGHT_ONLY_PAGES.
 * - Its name ends in another game mode ("Voidwaker (Deadman)", "Barrelchest anchor (bh)").
 * - Gauntlet: "Crystal ..." and "Corrupted ..." stay in the minigame; its rewards have other names.
 * - Emir's Arena: everything but its ornament kits' "(or)" items is loaned for a match.
 * - Barbarian Assault: the arrows are handed out for a wave; the armour is a reward.
 */
export function excludedReason(
  page: string,
  categories: ReadonlyMap<string, ReadonlySet<string>>,
): string | null {
  const isIn = (c: string) => categories.get(c)?.has(page) ?? false;
  for (const c of EXCLUDED_CATEGORIES) if (isIn(c)) return c;
  const mode = MODE_SUFFIX.exec(page);
  if (mode) return `name ends in ${mode[0].toLowerCase()}`;
  if (isIn('The Gauntlet') && /^(?:Crystal|Corrupted) /.test(page)) return 'The Gauntlet';
  if (isIn("Emir's Arena") && !page.endsWith('(or)')) return "Emir's Arena";
  if (isIn('Barbarian Assault') && isIn('Arrows')) return 'Barbarian Assault arrows';
  if (FIGHT_ONLY_PAGES.includes(page)) return 'exists only inside one fight';
  if (UNFINISHED.test(page)) return 'unfinished item';
  return null;
}

/** Infobox versions that are the same item in a worse or unusable state. */
const WORSE_VERSION =
  /^(?:\(?broken\)?|locked|locked \+ uncharged|charged and locked|uncharged|inactive|empty|damaged|deadman mode|0)$/i;

/* ---------- buckets ---------- */

export interface GearBonusRow extends BonusRow {
  speed: number | null;
}

export function parseGearBonusRow(raw: BucketRow): GearBonusRow | null {
  const row = parseBonusRow(raw);
  const speed = parseNumber(raw.weapon_attack_speed);
  return row && { ...row, speed: speed != null && speed > 0 ? speed : null };
}

export interface GearItemRow {
  page: string;
  version: string | null;
  name: string;
  ids: number[];
  members: boolean;
  removed: boolean;
  isDefault: boolean;
}

/** The bucket API sends a true boolean as "" and leaves a false one out. */
const flag = (v: unknown) => v === '' || v === true;

export function parseGearItemRow(raw: BucketRow): GearItemRow | null {
  const page = typeof raw.page_name === 'string' ? raw.page_name.trim() : '';
  if (!page) return null;
  const sub = typeof raw.page_name_sub === 'string' ? raw.page_name_sub : '';
  const hash = sub.indexOf('#');
  const ids = Array.isArray(raw.item_id) ? raw.item_id : [raw.item_id];
  return {
    page,
    version: hash >= 0 ? sub.slice(hash + 1).trim() || null : null,
    name: typeof raw.item_name === 'string' ? raw.item_name.trim() : page,
    ids: ids.map(parseNumber).filter((n): n is number => n != null && Number.isInteger(n)),
    members: flag(raw.is_members_only),
    removed: typeof raw.removal_date === 'string' && raw.removal_date.trim() !== '',
    isDefault: flag(raw.default_version),
  };
}

const BONUS_KEYS = [
  'stab',
  'slash',
  'crush',
  'ranged',
  'magic',
  'strength',
  'rangedStrength',
  'magicDamage',
] as const satisfies readonly (keyof GearBonuses)[];

const gearBonuses = (r: BonusRow): GearBonuses => ({
  stab: r.attack.stab,
  slash: r.attack.slash,
  crush: r.attack.crush,
  ranged: r.attack.ranged,
  magic: r.attack.magic,
  strength: r.strength.melee,
  rangedStrength: r.strength.ranged,
  magicDamage: r.strength.magic,
});
const sumBonuses = (b: GearBonuses) => BONUS_KEYS.reduce((n, k) => n + b[k], 0);
const sameBonuses = (a: GearBonuses, b: GearBonuses) => BONUS_KEYS.every((k) => a[k] === b[k]);

/**
 * The infobox version to list: never a broken, locked or uncharged one unless the page has
 * nothing else, then the highest total of the bonuses shown, then the page's default version.
 */
export function gearVersion(
  rows: readonly GearBonusRow[],
  itemRows: readonly GearItemRow[],
): { row: GearBonusRow; version: string | null } | null {
  const info = (r: GearBonusRow) => itemRows.find((i) => i.version === r.version);
  const live = rows.filter((r) => !info(r)?.removed);
  const good = live.filter((r) => !WORSE_VERSION.test(r.version ?? ''));
  const pool = good.length ? good : live;
  if (pool.length === 0) return null;
  const best = [...pool].sort(
    (a, b) =>
      sumBonuses(gearBonuses(b)) - sumBonuses(gearBonuses(a)) ||
      Number(info(b)?.isDefault ?? false) - Number(info(a)?.isDefault ?? false),
  )[0]!;
  const uniform = pool.every((r) => sameBonuses(gearBonuses(r), gearBonuses(best)));
  return { row: best, version: uniform ? null : best.version };
}

/* ---------- requirements ---------- */

/** One skill's level-up table with the pages its equipment lines link to. */
export interface LevelTable {
  skill: SkillId;
  text: string;
}

const SLOT_WORDS: Record<string, readonly GearSlot[]> = {
  body: ['body'],
  platebody: ['body'],
  coif: ['head'],
  boots: ['feet'],
  shield: ['shield'],
};

const addSkill = (req: GearRequirements, skill: SkillId, level: number) => {
  const have = req.skills.find((s) => s.skill === skill);
  if (!have) req.skills.push({ skill, level });
  else have.level = Math.max(have.level, level);
};
const addText = (list: string[], text: string) => {
  if (!list.includes(text)) list.push(text);
};

/**
 * Requirement text without any "for the platebody" part, e.g. "Attack 60 and Regicide completed".
 * A skill named without a number has the line's own level ("Strength 42, Magic, and Prayer 22").
 */
export function parseRequirementText(
  text: string,
  level: number,
  quests: ReadonlySet<string>,
): GearRequirements {
  const req: GearRequirements = { skills: [], quests: [], other: [] };
  let rest = ` ${text} `;
  // Longest names first, so "Dragon Slayer II" is not read as "Dragon Slayer I".
  for (const quest of [...quests].sort((a, b) => b.length - a.length || cmpStr(a, b))) {
    // The tables sometimes leave out a leading "The" ("Slug Menace completed").
    const name = [quest, quest.replace(/^The /, '')].find((n) => rest.includes(n));
    if (!name) continue;
    const at = rest.indexOf(name);
    const before = rest.slice(0, at);
    const after = rest.slice(at + name.length);
    const lead = /(partial )?completion of $/i.exec(before);
    const done = /^ completed\b/i.exec(after);
    if (!lead && !done) continue;
    req.quests.push(lead?.[1] ? `${quest} (partial)` : quest);
    rest = `${before.slice(0, before.length - (lead?.[0].length ?? 0))},${after.slice(done?.[0].length ?? 0)}`;
  }
  const combat = /\s(\d{1,3}) combat\b/i.exec(rest);
  if (combat) {
    req.other.push(`Combat level ${combat[1]!}`);
    rest = rest.replace(combat[0], ',');
  }
  for (const part of rest.split(/,|\band\b/)) {
    const s = part
      .trim()
      .replace(/[.;]+$/, '')
      .replace(/ completed$/, '');
    if (!s) continue;
    const skill = /^([A-Z][a-z]+)(?: (\d{1,2}))?$/.exec(s);
    const id = skill && toSkillId(skill[1]);
    if (id) addSkill(req, id, skill[2] ? Number(skill[2]) : level);
    else if (!/^with$/i.test(s)) addText(req.other, s);
  }
  return req;
}

/**
 * Splits "A for the platebody" conditions from a line and answers what applies to one piece.
 * Throws on a condition whose target it cannot tell, rather than applying it to every piece.
 */
export function requirementsFor(
  text: string,
  level: number,
  piece: { page: string; slot: string },
  quests: ReadonlySet<string>,
): GearRequirements {
  const marker = / for (?:the )?/;
  if (!marker.test(text)) return parseRequirementText(text, level, quests);
  const out: GearRequirements = { skills: [], quests: [], other: [] };
  // "X for the body, coif and shield" | "X for square shield and Y for platebody".
  const clause =
    /(.+?) for (?:the )?((?:[A-Z][a-z]+ the [A-Z][a-z]+'s equipment)|(?:[a-z'’ ,]+?))(?:(?:,? or |,? and )(?=[A-Z])|$)/g;
  let end = 0;
  for (const m of text.matchAll(clause)) {
    if (m.index !== end) break;
    end = m.index + m[0].length;
    const target = m[2]!;
    const owner = /^([A-Z][a-z]+) the /.exec(target)?.[1];
    let applies: boolean;
    if (owner) applies = piece.page.startsWith(`${owner}'s `);
    else {
      const words = target.split(/,| and /).map((t) => t.trim().split(' ').at(-1)!);
      const slots = words.map((w) => SLOT_WORDS[w]);
      if (slots.some((s) => !s)) throw new Error(`Cannot tell what "${target}" is in "${text}"`);
      applies = slots.some((s) => s!.includes(piece.slot as GearSlot));
    }
    if (!applies) continue;
    const req = parseRequirementText(m[1]!, level, quests);
    for (const s of req.skills) addSkill(out, s.skill, s.level);
    for (const q of req.quests) addText(out.quests, q);
    for (const o of req.other) addText(out.other, o);
  }
  if (end !== text.length) throw new Error(`Cannot split the conditions in "${text}"`);
  return out;
}

/** The part of a page under one heading, subsections included; null when there is no such heading. */
export function pageSection(text: string, heading: string): string | null {
  const heads = [...text.matchAll(/^(={2,6})\s*(.+?)\s*\1\s*$/gm)];
  const i = heads.findIndex((h) => h[2]!.toLowerCase() === heading.toLowerCase());
  if (i < 0) return null;
  const start = heads[i]!;
  const next = heads.slice(i + 1).find((h) => h[1]!.length <= start[1]!.length);
  return text.slice(start.index, next?.index ?? text.length);
}

export interface RequirementStats {
  lines: number;
  setLines: number;
  /** Lines whose page has no bonuses and names no pieces the rules can read. */
  withoutPieces: string[];
  /** Pieces two sets list at different levels of one skill. Left unknown. */
  conflicts: string[];
}

const WEAPON_SLOTS = new Set(['weapon', '2h']);

/** A page without its comparison tables, which list other sets' pieces. */
const withoutComparisons = (text: string) => {
  const heading = /^={2,6}\s*(compar\w*)\s*={2,6}\s*$/im.exec(text);
  return heading ? text.replace(pageSection(text, heading[1]!) ?? '', '') : text;
};

const words = (s: string) => s.toLowerCase().split(' ');
const oneWordApart = (a: string, b: string) => {
  const [x, y] = [words(a), words(b)];
  return x.length === y.length && x.filter((w, i) => w !== y[i]).length <= 1;
};

/**
 * Pieces of a page that lists them without a template:
 * - a kind of weapon: every item named after it ("Godsword" -> "Armadyl godsword");
 * - otherwise the line's picture and the items it stands for, which the page names, share its slot
 *   and bonuses, and differ from it in one word ("God capes": Saradomin, Guthix, Zamorak cape).
 */
export function piecesWithoutTemplate(
  entry: Pick<LevelTableEntry, 'pic'>,
  page: { title: string; text: string },
  bonuses: ReadonlyMap<string, readonly GearBonusRow[]>,
): string[] {
  const named = [...bonuses.keys()].filter((p) =>
    p.toLowerCase().endsWith(` ${page.title.toLowerCase()}`),
  );
  if (named.length) return named;
  const pic = entry.pic && bonuses.get(entry.pic)?.[0];
  if (!pic) return [];
  return [...bonuses].flatMap(([p, [row]]) =>
    p === entry.pic ||
    (row!.slot === pic.slot &&
      oneWordApart(p, entry.pic!) &&
      sameBonuses(gearBonuses(row!), gearBonuses(pic)) &&
      page.text.includes(p))
      ? [p]
      : [],
  );
}

/**
 * What each item needs, from every "Wear/Wield" line in the level-up tables. The line's own skill
 * and level count as well as the requirements in its brackets.
 * - A line that links an item beats a line that links a set holding the item, within one table.
 * - "Page#Section" takes the pieces of that section. A link that redirects to a longer page takes
 *   only the template holding the line's picture, and so does a set listed at several levels.
 * - The Attack and Strength tables' sets are weapons; the footnote "Excluding warhammers" applies
 *   to the Attack table's `#Weapons` lines, which are its "melee weapons".
 * - `excludedPieces` are never taken from a set: the metal sets list the Culinaromancer's gloves,
 *   which are gated by a quest instead.
 */
export function buildRequirements(
  tables: readonly LevelTable[],
  pages: ReadonlyMap<string, { title: string; text: string }>,
  bonuses: ReadonlyMap<string, readonly GearBonusRow[]>,
  quests: ReadonlySet<string>,
  excludedPieces: ReadonlySet<string> = new Set(),
): { requirements: Map<string, GearRequirements>; stats: RequirementStats } {
  const stats: RequirementStats = { lines: 0, setLines: 0, withoutPieces: [], conflicts: [] };
  const out = new Map<string, GearRequirements>();
  const conflicted = new Set<string>();

  for (const table of tables) {
    const entries = parseLevelUpTable(table.text).filter((e) => e.kind === 'equip' && e.page);
    stats.lines += entries.length;
    const excluded = /\{\{efn\|Excluding ([a-z]+?)s?\|/i.exec(table.text)?.[1]?.toLowerCase();
    const times = new Map<string, number>();
    const titleOf = (e: LevelTableEntry) => pages.get(e.page!.split('#')[0]!)?.title ?? null;
    for (const e of entries) {
      const t = titleOf(e);
      if (t) times.set(t, (times.get(t) ?? 0) + 1);
    }
    const direct = new Map<string, LevelTableEntry[]>();
    const fromSet = new Map<string, LevelTableEntry[]>();
    const push = (m: Map<string, LevelTableEntry[]>, page: string, e: LevelTableEntry) =>
      m.set(page, [...(m.get(page) ?? []), e]);

    for (const entry of entries) {
      const [name, section] = entry.page!.split('#');
      const resolved = pages.get(name!);
      if (!resolved) throw new Error(`"${entry.page}" in the ${table.skill} table has no page`);
      for (const page of entry.also ?? []) if (bonuses.has(page)) push(direct, page, entry);
      if (bonuses.has(resolved.title)) {
        push(direct, resolved.title, entry);
        continue;
      }
      const scope = section
        ? pageSection(resolved.text, section)
        : withoutComparisons(resolved.text);
      let groups = setPieceRefs(scope ?? '');
      if (!section && (resolved.title !== name || times.get(resolved.title)! > 1)) {
        const pic = entry.pic?.toLowerCase();
        groups = groups.filter((g) => g.some((r) => r.page.toLowerCase() === pic));
      }
      const refs = new Set(
        groups.length
          ? groups.flat().map((r) => r.page)
          : piecesWithoutTemplate(entry, resolved, bonuses),
      );
      const melee = table.skill === 'attack' || table.skill === 'strength';
      let used = 0;
      for (const page of refs) {
        const row = bonuses.get(page)?.[0];
        if (!row || excludedPieces.has(page)) continue;
        // Void and its like are worn; only a "#Weapons" link names weapons and nothing else.
        if (section === 'Weapons') {
          if (!WEAPON_SLOTS.has(row.slot)) continue;
          if (melee && (row.attack.ranged > 0 || row.strength.ranged > 0)) continue;
          if (table.skill === 'attack' && excluded && page.toLowerCase().includes(excluded))
            continue;
        }
        if (table.skill === 'defence' && WEAPON_SLOTS.has(row.slot)) continue;
        push(fromSet, page, entry);
        used++;
      }
      if (used) stats.setLines++;
      else stats.withoutPieces.push(`${table.skill} ${entry.level}: ${entry.page}`);
    }

    for (const page of new Set([...direct.keys(), ...fromSet.keys()])) {
      const lines = direct.get(page) ?? fromSet.get(page)!;
      if (new Set(lines.map((l) => l.level)).size > 1) {
        stats.conflicts.push(
          `${page}: ${table.skill} ${lines.map((l) => `${l.level} (${l.label})`).join(', ')}`,
        );
        conflicted.add(page);
        continue;
      }
      const slot = bonuses.get(page)![0]!.slot;
      let req = out.get(page);
      if (!req) out.set(page, (req = { skills: [], quests: [], other: [] }));
      for (const line of lines) {
        const extra = requirementsFor(line.requirements, line.level, { page, slot }, quests);
        if (line.level > 1) addSkill(req, table.skill, line.level);
        for (const s of extra.skills) addSkill(req, s.skill, s.level);
        for (const q of extra.quests) addText(req.quests, q);
        for (const o of extra.other) addText(req.other, o);
      }
    }
  }
  for (const page of conflicted) out.delete(page);
  for (const req of out.values()) {
    // The full quest covers its partial completion.
    req.quests = req.quests
      .filter((q) => !q.endsWith(' (partial)') || !req.quests.includes(q.slice(0, -10)))
      .sort(cmpStr);
    req.skills.sort((a, b) => b.level - a.level || cmpStr(a.skill, b.skill));
    req.other.sort(cmpStr);
  }
  return { requirements: out, stats };
}

/* ---------- items ---------- */

export type GearCandidate = Omit<GearItem, 'skills' | 'variants' | 'id'>;

const isGearSlot = (s: string): s is GearSlot => (GEAR_SLOTS as readonly string[]).includes(s);

/** The bonuses each hub ranks by. */
export const GEAR_METRICS: Record<GearSkill, readonly (keyof GearBonuses)[]> = {
  strength: ['strength', 'stab', 'slash', 'crush'],
  ranged: ['rangedStrength', 'ranged'],
  magic: ['magicDamage', 'magic'],
};

/** Whether a hub has a use for the item. */
const usefulTo = (skill: GearSkill, i: GearBonuses & { slot: string }): boolean =>
  skill === 'magic' && WEAPON_SLOTS.has(i.slot)
    ? i.magicDamage > 0 || i.magic >= MIN_MAGIC_WEAPON
    : GEAR_METRICS[skill].some((m) => i[m] > 0);

/** Best row per obtainable page that gives at least one hub a positive bonus. */
export function buildCandidates(
  bonuses: ReadonlyMap<string, readonly GearBonusRow[]>,
  itemRows: ReadonlyMap<string, readonly GearItemRow[]>,
  categories: ReadonlyMap<string, ReadonlySet<string>>,
  requirements: ReadonlyMap<string, GearRequirements>,
  geNames: ReadonlyMap<number, string>,
): { candidates: GearCandidate[]; excluded: Map<string, number>; noItemRow: string[] } {
  const candidates: GearCandidate[] = [];
  const excluded = new Map<string, number>();
  const noItemRow: string[] = [];
  const drop = (why: string) => excluded.set(why, (excluded.get(why) ?? 0) + 1);
  for (const [page, rows] of bonuses) {
    const metrics = GEAR_SKILLS.flatMap((s) => GEAR_METRICS[s]);
    if (!rows.some((r) => metrics.some((m) => gearBonuses(r)[m] > 0))) continue;
    const req = requirements.get(page) ?? null;
    const reason =
      excludedReason(page, categories) ??
      (req?.other.some((o) => /only usable in bounty hunter/i.test(o))
        ? 'only usable in Bounty Hunter'
        : null);
    if (reason) {
      drop(reason);
      continue;
    }
    const infos = itemRows.get(page) ?? [];
    if (infos.length === 0) {
      noItemRow.push(page);
      continue;
    }
    const picked = gearVersion(rows, infos);
    if (!picked) {
      drop('every version has a removal date');
      continue;
    }
    const { row, version } = picked;
    if (!isGearSlot(row.slot)) throw new Error(`${page}: unknown slot "${row.slot}"`);
    const b = gearBonuses(row);
    if (!metrics.some((m) => b[m] > 0)) continue;
    const info =
      infos.find((i) => i.version === row.version) ?? infos.find((i) => i.isDefault) ?? infos[0]!;
    // The listed version's own GE entry, else the page's first tradeable version.
    const ge = [info, ...infos.filter((i) => !i.removed)]
      .flatMap((i) => i.ids)
      .find((id) => geNames.has(id));
    candidates.push({
      name: page,
      wikiPage: page,
      version,
      slot: row.slot,
      members: info.members,
      ...b,
      speed: WEAPON_SLOTS.has(row.slot) ? row.speed : null,
      requirements: req,
      itemId: ge ?? null,
      itemName: ge == null ? null : geNames.get(ge)!,
    });
  }
  candidates.sort((a, b) => cmpStr(a.name, b.name));
  return { candidates, excluded, noItemRow: noItemRow.sort(cmpStr) };
}

/**
 * Folds copies into the item they copy: same slot, speed and bonuses, and a name that contains the
 * other's ("Volcanic abyssal whip", "Dragon boots (g)"). A copy no table lists is folded too; one
 * whose listed requirements differ stays its own row.
 */
export function foldVariants(
  items: readonly GearCandidate[],
): (GearCandidate & { variants: string[] })[] {
  const groups = new Map<string, GearCandidate[]>();
  for (const i of items) {
    const key = JSON.stringify([i.slot, i.speed, ...BONUS_KEYS.map((k) => i[k])]);
    groups.set(key, [...(groups.get(key) ?? []), i]);
  }
  const out: (GearCandidate & { variants: string[] })[] = [];
  for (const group of groups.values()) {
    const bases: (GearCandidate & { variants: string[] })[] = [];
    // Shortest name first: the original is the one without additions.
    const ordered = [...group].sort(
      (a, b) => a.name.length - b.name.length || cmpStr(a.name, b.name),
    );
    for (const item of ordered) {
      const base = bases.find(
        (b) =>
          item.name.toLowerCase().includes(b.name.toLowerCase()) &&
          (item.requirements == null ||
            JSON.stringify(item.requirements) === JSON.stringify(b.requirements)),
      );
      if (base) base.variants.push(item.name);
      else bases.push({ ...item, variants: [] });
    }
    out.push(...bases);
  }
  for (const i of out) i.variants.sort(cmpStr);
  return out.sort((a, b) => cmpStr(a.name, b.name));
}

/** Highest level the item needs in any skill: its tier. 0 when the requirements are unknown. */
export const gearTier = (i: Pick<GearItem, 'requirements'>): number =>
  i.requirements == null ? 0 : Math.max(1, ...i.requirements.skills.map((s) => s.level));

/**
 * Keeps, for each hub, slot and tier, the `perTier` best items by each of the hub's bonuses. Ties
 * go to the item with more of the hub's other bonuses, then to one sold on the GE, then by name. An item with none of a hub's
 * bonuses above zero is not listed there. Items with unknown requirements are a tier of their own.
 */
export function pickDepth(
  items: readonly (GearCandidate & { variants: string[] })[],
  perTier = PER_TIER,
  perUnknownTier = PER_UNKNOWN_TIER,
): GearItem[] {
  const skillsOf = new Map<string, GearSkill[]>();
  for (const skill of GEAR_SKILLS) {
    const metrics = GEAR_METRICS[skill];
    const total = (i: GearBonuses) => metrics.reduce((n, m) => n + i[m], 0);
    const groups = new Map<string, (typeof items)[number][]>();
    for (const i of items) {
      if (!usefulTo(skill, i)) continue;
      const key = `${i.slot}/${gearTier(i)}`;
      groups.set(key, [...(groups.get(key) ?? []), i]);
    }
    const kept = new Set<string>();
    for (const group of groups.values()) {
      const depth = gearTier(group[0]!) === 0 ? perUnknownTier : perTier;
      for (const m of metrics)
        [...group]
          .filter((i) => i[m] > 0)
          .sort(
            (a, b) =>
              b[m] - a[m] ||
              total(b) - total(a) ||
              Number(b.itemId != null) - Number(a.itemId != null) ||
              cmpStr(a.name, b.name),
          )
          .slice(0, depth)
          .forEach((i) => kept.add(i.name));
    }
    for (const name of kept) skillsOf.set(name, [...(skillsOf.get(name) ?? []), skill]);
  }
  return items
    .filter((i) => skillsOf.has(i.name))
    .map(({ variants, ...i }) => ({
      id: slugify(i.name),
      ...i,
      skills: skillsOf.get(i.name)!,
      variants,
    }))
    .sort(
      (a, b) =>
        GEAR_SLOTS.indexOf(a.slot) - GEAR_SLOTS.indexOf(b.slot) ||
        gearTier(a) - gearTier(b) ||
        cmpStr(a.name, b.name),
    );
}

export function validateGear(snapshot: GearSnapshot, quests: ReadonlySet<string>): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const skill of GEAR_SKILLS) {
    const mine = snapshot.items.filter((i) => i.skills.includes(skill));
    if (mine.length < 50) errors.push(`${skill}: only ${mine.length} items`);
    for (const slot of GEAR_SLOTS) {
      if (slot === 'ammo' && skill !== 'ranged') continue;
      if (!mine.some((i) => i.slot === slot)) errors.push(`${skill}: nothing for slot ${slot}`);
    }
  }
  for (const i of snapshot.items) {
    const where = `gear "${i.name}"`;
    if (seen.has(i.id)) errors.push(`${where}: duplicate id ${i.id}`);
    seen.add(i.id);
    for (const k of BONUS_KEYS)
      if (!Number.isFinite(i[k]) || (k !== 'magicDamage' && !Number.isInteger(i[k])))
        errors.push(`${where}: ${k} bonus ${i[k]} is not a whole number`);
    for (const s of i.requirements?.skills ?? [])
      if (!Number.isInteger(s.level) || s.level < 2 || s.level > 99)
        errors.push(`${where}: ${s.skill} ${s.level} is not 2 to 99`);
    for (const q of i.requirements?.quests ?? [])
      if (!quests.has(q.replace(/ \(partial\)$/, ''))) errors.push(`${where}: no quest "${q}"`);
    if (i.requirements?.other.some((o) => /[{}[\]]/.test(o)))
      errors.push(`${where}: unparsed markup in its requirements`);
  }
  return errors;
}
