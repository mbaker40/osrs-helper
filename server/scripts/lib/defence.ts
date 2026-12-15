/**
 * Pure parsing behind `pnpm sync:defence`: the Defence level-up table, armour set pages, the
 * `infobox_bonuses` bucket and the armour categories become armour.json and milestones.json.
 * Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Defence level, members-only and other requirements: `Defence/Level up table`, the only
 *   structured place the wiki records Defence requirements. It lists sets ("rune armour") and
 *   single items ("rune defender").
 * - A set's pieces: the `{{Infotable Bonuses}}` (else `{{CostLine}}`) templates on the set page.
 * - Bonuses and slot: the `infobox_bonuses` bucket.
 * - Combat class: the wiki's Melee/Ranged/Magic armour categories, else the item's own bonuses.
 */
import {
  ARMOUR_CLASSES,
  ARMOUR_SLOTS,
  type ArmourClass,
  type ArmourPiece,
  type ArmourSlot,
  type DefenceArmourSnapshot,
  type DefenceMilestoneRow,
  type DefenceMilestonesSnapshot,
} from '../../src/snapshots/types.js';
import { cmpStr, parseNumber, slugify, toSkillId, type ItemIndex } from './normalize.js';
import type { BucketRow } from './wiki.js';

export const LEVEL_TABLE_PAGE = 'Defence/Level up table';

export const BONUS_FIELDS = [
  'page_name',
  'page_name_sub',
  'equipment_slot',
  'stab_attack_bonus',
  'slash_attack_bonus',
  'crush_attack_bonus',
  'range_attack_bonus',
  'magic_attack_bonus',
  'stab_defence_bonus',
  'slash_defence_bonus',
  'crush_defence_bonus',
  'range_defence_bonus',
  'magic_defence_bonus',
  'strength_bonus',
  'ranged_strength_bonus',
  'magic_damage_bonus',
  'prayer_bonus',
];

export const CLASS_CATEGORIES: Record<ArmourClass, string> = {
  melee: 'Melee armour',
  ranged: 'Ranged armour',
  magic: 'Magic armour',
};

/**
 * Level-table entries that are not expanded. Ancient Warriors' equipment is usable only in
 * Bounty Hunter and its one page mixes the level 20 and level 78 tiers.
 */
export const SKIPPED_SET_PAGES: readonly string[] = ["Ancient Warriors' equipment"];

/**
 * Pages whose pieces are never taken from another set. The metal equipment pages list the
 * Culinaromancer's gloves of the same metal, but those are gated by Recipe for Disaster
 * progress, not by the metal's Defence tier.
 */
export const EXCLUDED_PIECE_PAGES: readonly string[] = ["Culinaromancer's gloves"];

/* ---------- wikitext ---------- */

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const pageName = (s: string) => cap(s.replaceAll('_', ' ').replace(/\s+/g, ' ').trim());

function renderTemplate(body: string): string {
  const parts = body.split('|').map((p) => p.trim());
  const name = (parts[0] ?? '').toLowerCase();
  if (name === 'scp') {
    const skill = toSkillId(parts[1]);
    const level = parts[2] ?? '';
    // Non-skill icons (Quest, Diary, Minigame, Combat) keep only their number, if any.
    return skill ? `${cap(skill)}${level ? ` ${level}` : ''}` : level;
  }
  if (name === 'plink' || name === 'plinkp' || name === 'plinkt') {
    const txt = parts.find((p) => p.startsWith('txt='));
    return txt ? txt.slice(4).trim() : (parts[1] ?? '');
  }
  return '';
}

/** Wikitext of one short line as plain text: templates, links and markup resolved. */
export function plainText(wikitext: string): string {
  let s = wikitext.replace(/<ref[^>]*\/>/g, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '');
  for (let n = 0; n < 5 && /\{\{[^{}]*\}\}/.test(s); n++)
    s = s.replace(/\{\{([^{}]*)\}\}/g, (_m, body: string) => renderTemplate(body));
  return s
    .replace(/\[\[([^\]|]*)(?:\|([^\]]*))?\]\]/g, (_m, target: string, label?: string) =>
      (label ?? target.split('#')[0]!).replaceAll('_', ' '),
    )
    .replace(/<[^>]+>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;)])/g, '$1')
    .replace(/\(\s+/g, '(')
    .trim();
}

/** The `{{...}}` template starting at `start`: its body and the index just past it. */
function readTemplate(text: string, start: number): { body: string; end: number } | null {
  if (!text.startsWith('{{', start)) return null;
  let depth = 0;
  for (let i = start; i < text.length - 1; i++) {
    if (text.startsWith('{{', i)) {
      depth++;
      i++;
    } else if (text.startsWith('}}', i)) {
      depth--;
      if (depth === 0) return { body: text.slice(start + 2, i), end: i + 2 };
      i++;
    }
  }
  return null;
}

/* ---------- level-up table ---------- */

export interface LevelTableEntry {
  level: number;
  /** True when the line is under `members<N>`, false under `freeplay<N>`. */
  members: boolean;
  /**
   * `equip`: "Wear/Wield {{plink|X}}"; `prayer`: "Use {{plink|X}}"; `requirement`: a quest or
   * diary that needs the level (the shared snapshots cover those); `other`: anything else.
   */
  kind: 'equip' | 'prayer' | 'requirement' | 'other';
  /** Linked page as written in the table ("rune armour"). Null for lines with no leading link. */
  page: string | null;
  /** The plink's `pic`: for a set, one of its pieces. */
  pic: string | null;
  /** Display name: the page, capitalised; for `other` lines the whole line as plain text. */
  label: string;
  /** The line's other requirements as plain text, without the leading "with". */
  requirements: string;
  /** Other pages an `equip` line links before its requirements ("X and its [[X (max)|...]]"). */
  also?: string[];
}

/** "(with Prayer 10 and X completed)" or "- Tiers 2-5 require ..." after the item link. */
function requirementText(plain: string): string {
  let inner = '';
  if (plain.endsWith(')')) {
    let depth = 0;
    for (let i = plain.length - 1; i >= 0; i--) {
      if (plain[i] === ')') depth++;
      else if (plain[i] === '(' && --depth === 0) {
        inner = plain.slice(i + 1, -1);
        break;
      }
    }
  } else if (/^[-–—]/.test(plain)) inner = plain.slice(1);
  return cap(inner.trim().replace(/^with\s+/i, ''));
}

/** Every bullet under a `freeplay<N>` or `members<N>` key of `{{Level up table}}`. */
export function parseLevelUpTable(wikitext: string): LevelTableEntry[] {
  const out: LevelTableEntry[] = [];
  let level: number | null = null;
  let members = false;
  for (const raw of wikitext.split('\n')) {
    const key = /^\|\s*(freeplay|members)(\d+|all)\s*=\s*(.*)$/.exec(raw);
    let line = raw;
    if (key) {
      level = key[2] === 'all' ? null : Number(key[2]);
      members = key[1] === 'members';
      line = key[3]!;
    }
    const bullet = /^\*+\s*(.+?)\s*$/.exec(line);
    if (!bullet || level == null || level < 1 || level > 99) continue;
    const text = bullet[1]!;

    if (/^Required (?:for|to complete)\b/i.test(text)) {
      out.push({
        level,
        members,
        kind: 'requirement',
        page: null,
        pic: null,
        label: plainText(text),
        requirements: '',
      });
      continue;
    }
    const lead = /^(Wear|Wield|Use)\s+(?:the\s+)?(?=\{\{plink\|)/i.exec(text);
    const tpl = lead ? readTemplate(text, lead[0].length) : null;
    if (!lead || !tpl) {
      const plink = /\{\{plink\|([^|}]+)/i.exec(text)?.[1];
      const link = /\[\[([^\]|#]+)/.exec(text)?.[1];
      const page = plink ?? link;
      out.push({
        level,
        members,
        kind: 'other',
        page: page ? pageName(page) : null,
        pic: null,
        label: plainText(text).replace(/[.;]+$/, ''),
        requirements: '',
      });
      continue;
    }
    const params = tpl.body.split('|').map((p) => p.trim());
    const page = pageName(params[1] ?? '');
    const pic = params.find((p) => p.startsWith('pic='))?.slice(4);
    // Drop a plural suffix glued to the link ("{{plink|oak shield}}s").
    const rest = text.slice(tpl.end).replace(/^[a-z]+/, '');
    const also = [...rest.split(/ \((?:with|only)\b/)[0]!.matchAll(/\[\[([^\]|#]+)/g)].map((m) =>
      pageName(m[1]!),
    );
    out.push({
      level,
      members,
      kind: lead[1]!.toLowerCase() === 'use' ? 'prayer' : 'equip',
      page,
      pic: pic ? pageName(pic) : null,
      label: page,
      requirements: requirementText(plainText(rest)),
      ...(also.length ? { also } : {}),
    });
  }
  return out;
}

/* ---------- set pages ---------- */

export interface PieceRef {
  page: string;
  /** Infobox version named in the template ("Undamaged" in "Dharok's helm#Undamaged"). */
  version: string | null;
}

function positionalRefs(body: string): PieceRef[] {
  return body
    .split('|')
    .slice(1)
    .filter((a) => !a.includes('=') && a.trim())
    .map((a) => {
      const [name = '', version] = a.split('#');
      return { page: pageName(name), version: version?.trim() || null };
    });
}

/**
 * Pieces a set page lists, one group per `{{Infotable Bonuses}}` template. Pages without one
 * (disambiguation pages such as "Blessed body") fall back to their `{{CostLine}}` rows as a
 * single group.
 */
export function setPieceRefs(wikitext: string): PieceRef[][] {
  const groups: PieceRef[][] = [];
  for (const m of wikitext.matchAll(/\{\{\s*Infotable Bonuses\s*\|([^{}]*)\}\}/gi))
    groups.push(positionalRefs(`x|${m[1]!}`));
  if (groups.length) return groups;
  const lines = [...wikitext.matchAll(/\{\{\s*CostLine\s*\|([^{}]*)\}\}/gi)].flatMap((m) =>
    positionalRefs(`x|${m[1]!}`).slice(0, 1),
  );
  return lines.length ? [lines] : [];
}

/* ---------- bonuses bucket ---------- */

export interface BonusRow {
  page: string;
  version: string | null;
  slot: string;
  attack: { stab: number; slash: number; crush: number; ranged: number; magic: number };
  strength: { melee: number; ranged: number; magic: number };
  stab: number;
  slash: number;
  crush: number;
  ranged: number;
  magic: number;
  prayer: number;
}

/** One `infobox_bonuses` row; null when it has no page or slot. Missing bonuses read as 0. */
export function parseBonusRow(row: BucketRow): BonusRow | null {
  const page = typeof row.page_name === 'string' ? row.page_name.trim() : '';
  const slot = typeof row.equipment_slot === 'string' ? row.equipment_slot.trim() : '';
  if (!page || !slot) return null;
  const sub = typeof row.page_name_sub === 'string' ? row.page_name_sub : '';
  const hash = sub.indexOf('#');
  const n = (key: string) => parseNumber(row[key]) ?? 0;
  return {
    page,
    version: hash >= 0 ? sub.slice(hash + 1).trim() || null : null,
    slot,
    attack: {
      stab: n('stab_attack_bonus'),
      slash: n('slash_attack_bonus'),
      crush: n('crush_attack_bonus'),
      ranged: n('range_attack_bonus'),
      magic: n('magic_attack_bonus'),
    },
    strength: {
      melee: n('strength_bonus'),
      ranged: n('ranged_strength_bonus'),
      magic: n('magic_damage_bonus'),
    },
    stab: n('stab_defence_bonus'),
    slash: n('slash_defence_bonus'),
    crush: n('crush_defence_bonus'),
    ranged: n('range_defence_bonus'),
    magic: n('magic_defence_bonus'),
    prayer: n('prayer_bonus'),
  };
}

export const defenceTotal = (r: Pick<BonusRow, 'stab' | 'slash' | 'crush' | 'ranged' | 'magic'>) =>
  r.stab + r.slash + r.crush + r.ranged + r.magic;

/**
 * The infobox version to show for a page. A version named by the set page wins; otherwise the
 * version with the highest total defence (so "Undamaged" beats "Broken"), ties by name.
 */
export function pickVersion(rows: readonly BonusRow[], version: string | null): BonusRow | null {
  if (rows.length === 0) return null;
  const named = version ? rows.find((r) => r.version === version) : undefined;
  if (named) return named;
  return [...rows].sort(
    (a, b) => defenceTotal(b) - defenceTotal(a) || cmpStr(a.version ?? '', b.version ?? ''),
  )[0]!;
}

/**
 * Combat class from the item's own bonuses, for items in none of the wiki's armour categories:
 * a positive attack or strength bonus in a style puts it in that class; with none, a negative
 * Magic or Ranged attack bonus (the metal armour penalty) makes it melee; with neither it leans
 * no way and is listed under every class.
 */
export function classesFromBonuses(r: Pick<BonusRow, 'attack' | 'strength'>): ArmourClass[] {
  const out: ArmourClass[] = [];
  if (Math.max(r.attack.stab, r.attack.slash, r.attack.crush) > 0 || r.strength.melee > 0)
    out.push('melee');
  if (r.attack.ranged > 0 || r.strength.ranged > 0) out.push('ranged');
  if (r.attack.magic > 0 || r.strength.magic > 0) out.push('magic');
  if (out.length) return out;
  if (r.attack.magic < 0 || r.attack.ranged < 0) return ['melee'];
  return [...ARMOUR_CLASSES];
}

/**
 * The Defence level an item page's lead says it requires ("requires 40 [[Defence]]"), or null.
 * Deliberately strict: the number must directly follow "requires", so other figures in the lead
 * are not picked up.
 */
export function statedDefenceLevel(wikitext: string): number | null {
  const lead = wikitext.split(/\n==/)[0]!;
  const m = /requir\w*\s+(?:(?:a|at least)\s+)?(?:level\s+)?(\d{1,2})\s+\[\[Defence\]\]/i.exec(
    lead,
  );
  return m ? Number(m[1]) : null;
}

/* ---------- armour ---------- */

export interface ArmourCandidate {
  page: string;
  version: string | null;
  entry: LevelTableEntry;
  /** True when the piece came from expanding a set page rather than its own table line. */
  fromSet: boolean;
}

export interface CandidateStats {
  equipEntries: number;
  setEntries: number;
  itemEntries: number;
  skippedEntries: string[];
  unresolvedEntries: string[];
  /** Names on set pages with no row in the bonuses bucket. */
  unknownRefs: string[];
  excludedPieces: number;
  /** Weapons, capes, rings and amulets, which this snapshot does not cover. */
  nonArmour: number;
}

const isArmourSlot = (s: string): s is ArmourSlot =>
  (ARMOUR_SLOTS as readonly string[]).includes(s);

/**
 * Turns level-table entries into pieces. An entry whose page has bonuses is a single item;
 * otherwise it is a set page and every armour-slot piece it lists gets the entry's level.
 * - A piece with its own table line keeps that line, whatever sets also list it.
 * - A set page listed at more than one level (Masori 30, fortified Masori 80) is split by the
 *   template that holds each entry's `pic`.
 * Throws when a piece would get two different levels from two sets.
 */
export function armourCandidates(
  entries: readonly LevelTableEntry[],
  pages: ReadonlyMap<string, { title: string; text: string }>,
  bonuses: ReadonlyMap<string, readonly BonusRow[]>,
  skippedPages: ReadonlySet<string> = new Set(SKIPPED_SET_PAGES),
  excludedPieces: ReadonlySet<string> = new Set(),
): { candidates: ArmourCandidate[]; stats: CandidateStats } {
  const stats: CandidateStats = {
    equipEntries: 0,
    setEntries: 0,
    itemEntries: 0,
    skippedEntries: [],
    unresolvedEntries: [],
    unknownRefs: [],
    excludedPieces: 0,
    nonArmour: 0,
  };
  const equip = entries.filter((e) => e.kind === 'equip' && e.page);
  stats.equipEntries = equip.length;
  const timesListed = new Map<string, number>();
  for (const e of equip) {
    const title = pages.get(e.page!)?.title;
    if (title) timesListed.set(title, (timesListed.get(title) ?? 0) + 1);
  }

  const single = new Map<string, ArmourCandidate>();
  const fromSets = new Map<string, ArmourCandidate>();
  const unknown = new Set<string>();
  for (const entry of equip) {
    const resolved = pages.get(entry.page!);
    if (!resolved) {
      stats.unresolvedEntries.push(entry.page!);
      continue;
    }
    if (skippedPages.has(resolved.title)) {
      stats.skippedEntries.push(`${resolved.title} (${entry.level})`);
      continue;
    }
    if (bonuses.has(resolved.title)) {
      stats.itemEntries++;
      const prev = single.get(resolved.title);
      if (prev && prev.entry.level !== entry.level)
        throw new Error(
          `${resolved.title} is listed at Defence ${prev.entry.level} and ${entry.level}`,
        );
      if (!prev)
        single.set(resolved.title, { page: resolved.title, version: null, entry, fromSet: false });
      continue;
    }
    let groups = setPieceRefs(resolved.text);
    if ((timesListed.get(resolved.title) ?? 0) > 1) {
      const pic = entry.pic?.toLowerCase();
      groups = groups.filter((g) => g.some((r) => r.page.toLowerCase() === pic));
      if (groups.length === 0)
        throw new Error(
          `${resolved.title} is listed at several levels and no template on it holds "${entry.pic}"`,
        );
    }
    if (groups.length === 0) {
      stats.unresolvedEntries.push(entry.page!);
      continue;
    }
    stats.setEntries++;
    for (const ref of groups.flat()) {
      if (!bonuses.has(ref.page)) {
        unknown.add(ref.page);
        continue;
      }
      if (excludedPieces.has(ref.page)) {
        stats.excludedPieces++;
        continue;
      }
      const prev = fromSets.get(ref.page);
      if (prev && prev.entry.level !== entry.level)
        throw new Error(
          `${ref.page} gets Defence ${prev.entry.level} from ${prev.entry.label} and ${entry.level} from ${entry.label}`,
        );
      if (!prev) fromSets.set(ref.page, { ...ref, entry, fromSet: true });
    }
  }
  stats.unknownRefs = [...unknown].sort(cmpStr);

  const candidates: ArmourCandidate[] = [];
  for (const c of [
    ...single.values(),
    ...[...fromSets.values()].filter((c) => !single.has(c.page)),
  ]) {
    const row = pickVersion(bonuses.get(c.page) ?? [], c.version);
    if (row && isArmourSlot(row.slot)) candidates.push(c);
    else stats.nonArmour++;
  }
  candidates.sort((a, b) => cmpStr(a.page, b.page));
  return { candidates, stats };
}

const SHOWN = ['stab', 'slash', 'crush', 'ranged', 'magic', 'prayer'] as const;

export interface PieceStats {
  levelFromItemPage: string[];
  /** Single items whose page states a different level from their own table line. */
  disagreements: string[];
  classFromBonuses: number;
  withoutGeId: string[];
}

export function buildArmourPieces(
  candidates: readonly ArmourCandidate[],
  bonuses: ReadonlyMap<string, readonly BonusRow[]>,
  categories: Readonly<Record<ArmourClass, ReadonlySet<string>>>,
  itemPages: ReadonlyMap<string, string>,
  items: ItemIndex,
): { pieces: ArmourPiece[]; stats: PieceStats } {
  const stats: PieceStats = {
    levelFromItemPage: [],
    disagreements: [],
    classFromBonuses: 0,
    withoutGeId: [],
  };
  const pieces: ArmourPiece[] = [];
  for (const c of candidates) {
    const row = pickVersion(bonuses.get(c.page) ?? [], c.version);
    if (!row || !isArmourSlot(row.slot)) continue;
    const text = itemPages.get(c.page);
    const stated = text == null ? null : statedDefenceLevel(text);
    let level = c.entry.level;
    let levelSource: ArmourPiece['levelSource'] = 'level-table';
    if (stated != null && stated !== level) {
      if (c.fromSet) {
        stats.levelFromItemPage.push(`${c.page}: ${stated} (set ${c.entry.label} is ${level})`);
        level = stated;
        levelSource = 'item-page';
      } else stats.disagreements.push(`${c.page}: table ${level}, page ${stated}`);
    }
    let classes = ARMOUR_CLASSES.filter((k) => categories[k].has(c.page));
    let classSource: ArmourPiece['classSource'] = 'category';
    if (classes.length === 0) {
      classes = classesFromBonuses(row);
      classSource = 'bonuses';
      stats.classFromBonuses++;
    }
    // Versions that differ only in name (a defender's "Broken", "Locked", "Normal") are one item.
    const rows = bonuses.get(c.page) ?? [];
    const sameBonuses = rows.every((r) => SHOWN.every((k) => r[k] === row[k]));
    const ge = items.get(c.page);
    if (!ge) stats.withoutGeId.push(c.page);
    pieces.push({
      id: slugify(c.page),
      name: c.page,
      itemId: ge?.id ?? null,
      version: sameBonuses ? null : row.version,
      slot: row.slot,
      classes,
      classSource,
      defenceLevel: level,
      levelSource,
      members: ge?.members ?? c.entry.members,
      set: c.fromSet ? c.entry.label : null,
      setWikiPage: c.fromSet ? c.entry.page : null,
      requirements: c.entry.requirements,
      stab: row.stab,
      slash: row.slash,
      crush: row.crush,
      ranged: row.ranged,
      magic: row.magic,
      prayer: row.prayer,
    });
  }
  pieces.sort((a, b) => a.defenceLevel - b.defenceLevel || cmpStr(a.name, b.name));
  return { pieces, stats };
}

export function validateArmour(snapshot: DefenceArmourSnapshot): string[] {
  const errors: string[] = [];
  if (snapshot.pieces.length < 100)
    errors.push(`only ${snapshot.pieces.length} armour pieces; the level-up table lists far more`);
  const seen = new Set<string>();
  for (const p of snapshot.pieces) {
    const where = `armour "${p.name}"`;
    if (seen.has(p.id)) errors.push(`${where}: duplicate id ${p.id}`);
    seen.add(p.id);
    if (!Number.isInteger(p.defenceLevel) || p.defenceLevel < 1 || p.defenceLevel > 99)
      errors.push(`${where}: Defence level ${p.defenceLevel} is not 1 to 99`);
    if (!isArmourSlot(p.slot)) errors.push(`${where}: slot "${p.slot}" is not an armour slot`);
    if (p.classes.length === 0) errors.push(`${where}: no combat class`);
    for (const k of SHOWN)
      if (!Number.isInteger(p[k])) errors.push(`${where}: ${k} bonus is not an integer`);
    if (/[{}[\]]/.test(p.requirements))
      errors.push(`${where}: unparsed wiki markup in "${p.requirements}"`);
  }
  return errors;
}

/* ---------- milestones ---------- */

/** Prayers and other content gates: every table line that is not equipment, a quest or a diary. */
export function buildMilestones(entries: readonly LevelTableEntry[]): DefenceMilestoneRow[] {
  const rows: DefenceMilestoneRow[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    if (e.kind !== 'prayer' && e.kind !== 'other') continue;
    const id = `${e.kind}-${slugify(e.label).slice(0, 64).replace(/-+$/, '')}`;
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      id,
      level: e.level,
      kind: e.kind,
      title: e.label,
      detail: e.requirements,
      members: e.members,
      wikiPage: e.page,
    });
  }
  return rows.sort((a, b) => a.level - b.level || cmpStr(a.id, b.id));
}

export function validateMilestones(snapshot: DefenceMilestonesSnapshot): string[] {
  const errors: string[] = [];
  const rows = snapshot.milestones;
  if (!rows.some((r) => r.kind === 'prayer'))
    errors.push('no prayer lines found in the level-up table');
  for (const r of rows) {
    if (!r.title.trim()) errors.push(`milestone ${r.id}: empty title`);
    if (!Number.isInteger(r.level) || r.level < 1 || r.level > 99)
      errors.push(`milestone ${r.id}: level ${r.level} is not 1 to 99`);
    if (/[{}[\]]/.test(`${r.title}${r.detail}`))
      errors.push(`milestone ${r.id}: unparsed wiki markup in "${r.title}"`);
  }
  return errors;
}
