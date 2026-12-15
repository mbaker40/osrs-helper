/**
 * Pure parsing behind `pnpm sync:agility`. Nothing here touches the network.
 *
 * Where each fact comes from:
 * - Courses: the "Full list" table on `Agility`, joined to the "Marks of grace per hour" table
 *   on `Mark of Grace`.
 * - Shortcuts: the "List of shortcuts" table on `Shortcuts`. Its "Agility Areas" and "Other
 *   obstacles" tables are not read.
 * - Sepulchre rewards: the "Reward shop" table on `Hallowed Sepulchre`.
 * Required cells that cannot be read throw; Grand Exchange prices are joined live by the server.
 */
import type {
  AgilityCoursesSnapshot,
  AgilitySepulchreSnapshot,
  AgilityShortcutsSnapshot,
  CourseRow,
  MarksRate,
  SepulchreRewardRow,
  ShortcutRequirement,
  ShortcutRow,
} from '../../src/snapshots/types.js';
import { firstLinkTarget, parseNumber, slugify, type ItemIndex } from './normalize.js';
import {
  extractFootnotes,
  parseWikiTable,
  plain,
  sectionText,
  type Footnotes,
} from './runecraft.js';
import { parseSkillReqs } from './woodcutting.js';

// Canonical titles. "Mark of grace", "Shortcut" and "Agility Shortcuts" only redirect here.
export const AGILITY_PAGE = 'Agility';
export const MARKS_PAGE = 'Mark of Grace';
export const SHORTCUTS_PAGE = 'Shortcuts';
export const SEPULCHRE_PAGE = 'Hallowed Sepulchre';

const COURSES_SECTION = 'Full list';
const MARKS_SECTION = 'Marks of grace per hour';
const SHORTCUTS_SECTION = 'List of shortcuts';
const SHOP_SECTION = 'Reward shop';

const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
const MARKUP = /[{}[\]]|''|<\/?\w|[]/;

/* ---------- shared table reading ---------- */

// extractFootnotes replaces each footnote with its index between these private-use characters.
const MARKER = /(\d+)/g;
const unmarked = (cell: string) => cell.replace(MARKER, '').trim();

/** Distinct footnote texts on a cell, in order. */
function notesOn(cell: string, notes: Footnotes['notes']): string[] {
  const texts = [...cell.matchAll(MARKER)].map((m) => notes[Number(m[1])]?.text ?? '');
  return [...new Set(texts.filter(Boolean))];
}

const ORDINAL = new Intl.PluralRules('en', { type: 'ordinal' });
const SUFFIX: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' };

/** Templates whose content `plain` would drop from a sentence, written out as words. */
function expandTemplates(text: string): string {
  return text
    .replace(/\{\{\s*coins\s*\|\s*([\d,]+)\s*\}\}/gi, (_m, n: string) => {
      const value = Number(n.replaceAll(',', ''));
      return `${value.toLocaleString('en-GB')} coins`;
    })
    .replace(/\{\{\s*Fairycode\s*\|\s*([A-Z]{3})\s*\}\}/gi, '$1')
    .replace(
      /\{\{\s*FloorNumber\s*\|\s*uk\s*=\s*([1-9])\s*\}\}/gi,
      (_m, n: string) => `${n}${SUFFIX[ORDINAL.select(Number(n))]} floor (UK)`,
    );
}

/** Templates that are read by a parser or are only an icon. Any other one fails the sync. */
const KNOWN_TEMPLATES = new Set(['scp', 'plinkt', 'plinkp', 'na', 'sic', 'clear', 'currency']);

interface Table {
  rows: string[][];
  headerNotes: string[];
  notes: Footnotes['notes'];
}

/** The first table under a heading. Throws unless its header cells are exactly `columns`. */
function readTable(wikitext: string, heading: string, columns: readonly RegExp[]): Table {
  const where = `"${heading}" table`;
  const section = sectionText(wikitext, heading);
  if (section == null) throw new Error(`No "${heading}" section`);
  const start = section.indexOf('{|');
  const end = start < 0 ? -1 : section.indexOf('\n|}', start);
  if (end < 0) throw new Error(`No table under "${heading}"`);
  const text = expandTemplates(section.slice(start, end + 3).replace(/<!--[\s\S]*?-->/g, ''));
  for (const m of text.matchAll(/\{\{\s*([^|{}]+?)\s*(?=[|}])/g))
    if (!KNOWN_TEMPLATES.has(m[1]!.toLowerCase()))
      throw new Error(`${where}: unknown template {{${m[1]}}}`);
  const footnotes = extractFootnotes(text);
  const table = parseWikiTable(footnotes.text);
  if (!table || table.rows.length === 0) throw new Error(`No rows under "${heading}"`);
  const raw = table.headers.length === 1 ? table.headers[0]! : [];
  const headers = raw.map(unmarked);
  if (headers.length !== columns.length || !columns.every((c, i) => c.test(headers[i]!)))
    throw new Error(`${where}: the columns have changed (${headers.join(' | ')})`);
  return {
    rows: table.rows,
    headerNotes: raw.flatMap((h) => notesOn(h, footnotes.notes)),
    notes: footnotes.notes,
  };
}

/** "10,000", "10-12" and "8,000–9,500" -> low and high; anything else -> null. */
export function parseRange(text: string): { low: number; high: number } | null {
  const parts = text.split(/\s*[-–—]\s*/);
  if (parts.length > 2) return null;
  const [low, high = low] = parts.map((p) => parseNumber(p));
  if (low == null || high == null || low > high) return null;
  return { low, high };
}

/* ---------- courses ---------- */

export type ParsedCourse = Omit<CourseRow, 'id' | 'marks'>;

/** The rows of the "Full list" table, in page order. */
export function parseCourses(wikitext: string): ParsedCourse[] {
  const { rows, headerNotes, notes } = readTable(wikitext, COURSES_SECTION, [
    /^\{\{SCP\|Agility\}\}$/i,
    /^Course$/i,
    /^Category$/i,
    /^Experience per hour$/i,
    /^Reward item$/i,
    /^Notes$/i,
  ]);
  // The tab says this about every rate, so the page must still say it.
  if (!headerNotes.some((n) => /highest possible .*perfect laps/i.test(n)))
    throw new Error('"Full list" table: the XP column no longer says it assumes perfect laps');

  return rows.map((cells, i) => {
    const row = `"Full list" table: row ${i + 1}`;
    if (cells.length !== 6) throw new Error(`${row} has ${cells.length} cells, expected 6`);
    const [levelCell, courseCell, category, xpCell, rewardCell, noteCell] = cells as [
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    const course = /^\{\{\s*plinkt\s*\|([^|{}]+)(?:\|[^{}]*)?\}\}$/i.exec(unmarked(courseCell));
    if (!course) throw new Error(`${row} has no {{plinkt}} course`);
    const name = course[1]!.trim();
    const level = parseNumber(unmarked(levelCell));
    if (level == null) throw new Error(`${row} (${name}) has no level`);
    if (!plain(category)) throw new Error(`${row} (${name}) has no category`);
    const xp = parseRange(unmarked(xpCell));
    const rewardText = unmarked(rewardCell);
    const rewards = [...rewardText.matchAll(/\{\{\s*plinkp\s*\|([^|{}]+)\}\}/gi)].map((m) =>
      m[1]!.trim(),
    );
    const rest = rewardText.replace(/\{\{\s*plinkp\s*\|[^{}]*\}\}/gi, '').trim();
    if (rewards.length ? rest !== '' : !/^none$/i.test(rest))
      throw new Error(`${row} (${name}): cannot read reward "${rewardText}"`);
    return {
      name,
      level,
      category: plain(category),
      xpPerHourLow: xp?.low ?? null,
      xpPerHourHigh: xp?.high ?? null,
      rewards,
      rewardNote: notesOn(rewardCell, notes).join(' '),
      note: plain(unmarked(noteCell)),
      wikiPage: name,
    };
  });
}

export interface ParsedMarks extends MarksRate {
  /** The course as the table words it: "Colossal Wyrm Course (Basic)". */
  course: string;
  level: number;
}

/**
 * The rows of the "Marks of grace per hour" table. A course with several rates (diary tiers)
 * spans its name and level over the rows below, which then hold only a rate.
 */
export function parseMarks(wikitext: string): ParsedMarks[] {
  const { rows, headerNotes, notes } = readTable(wikitext, MARKS_SECTION, [
    /^Course$/i,
    /^Level$/i,
    /^Marks\/h$/i,
  ]);
  if (!headerNotes.some((n) => /not 20 levels or more above .*5 times lower/i.test(n)))
    throw new Error('"Marks of grace per hour" table: the 20-level rule has changed');

  // parseWikiTable drops cell attributes, so the spans are counted from the raw course cells.
  const section = sectionText(wikitext, MARKS_SECTION)!;
  const spans = new Map<string, number>();
  for (const m of section.matchAll(/^\|\s*rowspan="?(\d+)"?\s*\|\s*(\[\[.*)$/gm))
    spans.set(plain(m[2]!), Number(m[1]));

  let course = '';
  let level: number | null = null;
  let left = 0;
  return rows.map((cells, i) => {
    const row = `"Marks of grace per hour" table: row ${i + 1}`;
    if (cells.length === 3 && left === 0) {
      course = plain(unmarked(cells[0]!));
      level = parseNumber(unmarked(cells[1]!));
      left = spans.get(course) ?? 1;
    } else if (cells.length !== 1 || left === 0)
      throw new Error(`${row} has ${cells.length} cells, which does not fit the row spans`);
    left--;
    if (!course || level == null) throw new Error(`${row} has no course or level`);
    const cell = cells.at(-1)!;
    const m = /^([\d.,\s–-]+?)\s*(?:\(([^()]+)\))?$/.exec(plain(unmarked(cell)));
    const rate = m ? parseRange(m[1]!) : null;
    if (!m || !rate) throw new Error(`${row} (${course}): cannot read "${plain(unmarked(cell))}"`);
    const qualifier = m[2]?.trim() ?? '';
    const approximate = /^approx\.?$/i.test(qualifier);
    const texts = notesOn(cell, notes);
    const constant = texts.filter((t) => /rate stays the same through all levels/i.test(t));
    return {
      course,
      level,
      variant: !qualifier || approximate || /^base$/i.test(qualifier) ? null : qualifier,
      ...rate,
      approximate,
      constant: constant.length > 0,
      // The trailing "See more here." is a link whose words mean nothing as plain text.
      note: texts
        .filter((t) => !constant.includes(t))
        .join(' ')
        .replace(/ See more here\.$/, ''),
    };
  });
}

/**
 * Marks rows whose wording is not the course's name in the full list. Every other marks row
 * must match a course by name and level, or the sync fails.
 */
export const MARKS_COURSE_MAP: Readonly<
  Record<string, { course: string; level: number; variant?: string }>
> = {
  // The two routes are one Wiki page, "Shayzien Agility Course", but two rows in the full list.
  'Basic Shayzien Agility Course': { course: 'Shayzien Basic Course', level: 1 },
  'Advanced Shayzien Agility Course': { course: 'Shayzien Advanced Course', level: 45 },
  // The full list gives both routes the same name and tells them apart by level.
  'Colossal Wyrm Course (Basic)': { course: 'Colossal Wyrm Agility Course', level: 50 },
  'Colossal Wyrm Course (Advanced)': { course: 'Colossal Wyrm Agility Course', level: 62 },
  // A way of playing the course, kept as the rate's variant.
  'Prison of Ræun (high-intensity)': {
    course: 'Prison of Ræun',
    level: 65,
    variant: 'high-intensity',
  },
};

/** Joins the marks rows to the courses. Throws on a marks row that fits no course. */
export function buildCourses(
  courses: readonly ParsedCourse[],
  marks: readonly ParsedMarks[],
): CourseRow[] {
  const rates = new Map<ParsedCourse, MarksRate[]>(courses.map((c) => [c, []]));
  for (const { course, level, ...rate } of marks) {
    const mapped = MARKS_COURSE_MAP[course];
    const name = mapped?.course ?? course;
    const found = courses.filter((c) => c.name === name && c.level === level);
    if (found.length !== 1 || (mapped && mapped.level !== level))
      throw new Error(`Marks row "${course}" (level ${level}) matches no course in the full list`);
    rates.get(found[0]!)!.push({ ...rate, variant: rate.variant ?? mapped?.variant ?? null });
  }
  return courses.map((c) => {
    const repeated = courses.filter((o) => o.name === c.name).length > 1;
    return {
      id: slugify(repeated ? `${c.name} ${c.level}` : c.name),
      name: c.name,
      level: c.level,
      category: c.category,
      xpPerHourLow: c.xpPerHourLow,
      xpPerHourHigh: c.xpPerHourHigh,
      rewards: c.rewards,
      rewardNote: c.rewardNote,
      note: c.note,
      marks: rates.get(c)!,
      wikiPage: c.wikiPage,
    };
  });
}

/** Errors for ids that repeat. */
function duplicateIds(rows: readonly { id: string }[], kind: string): string[] {
  const seen = new Set<string>();
  return rows.flatMap(({ id }) => {
    const repeat = seen.has(id);
    seen.add(id);
    return repeat ? [`${kind} ${id}: duplicate id`] : [];
  });
}

export function validateCourses({ courses }: AgilityCoursesSnapshot): string[] {
  const errors = duplicateIds(courses, 'course');
  if (courses.length < 20) errors.push(`only ${courses.length} courses; the Wiki lists more`);
  for (const c of courses) {
    const where = `course ${c.id}`;
    if (!validLevel(c.level)) errors.push(`${where}: level ${c.level} is not 1 to 99`);
    if (c.xpPerHourLow != null && !(c.xpPerHourLow > 0)) errors.push(`${where}: bad XP per hour`);
    if (c.marks.some((m) => !(m.low > 0) || m.high < m.low)) errors.push(`${where}: bad marks`);
    if (new Set(c.marks.map((m) => m.variant)).size !== c.marks.length)
      errors.push(`${where}: two marks rates for the same variant`);
    const text = [c.name, c.category, c.rewardNote, c.note, ...c.rewards];
    for (const m of c.marks) text.push(m.variant ?? '', m.note);
    if (MARKUP.test(text.join(' '))) errors.push(`${where}: unparsed wiki markup`);
  }
  if (!courses.some((c) => c.xpPerHourHigh != null)) errors.push('no course has an XP rate');
  if (!courses.some((c) => c.marks.length)) errors.push('no course has a marks rate');
  return errors;
}

/* ---------- shortcuts ---------- */

/**
 * The "Level(s)" cell. `{{SCP}}`s joined by `<br>` are needed together; a line break in the
 * wikitext starts an alternative, and alternatives must each carry a label ("(grapple)").
 */
export function parseRequirements(cell: string, where: string): ShortcutRequirement[] {
  const sets = cell
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line): ShortcutRequirement => {
      const label = /\(([^()]+)\)$/.exec(line);
      const reqs = parseSkillReqs(label ? line.slice(0, label.index) : line, where);
      if (!reqs.some((r) => r.skill === 'agility'))
        throw new Error(`${where}: no Agility level in "${line}"`);
      return { label: label?.[1]!.trim() ?? null, reqs };
    });
  if (sets.length === 0) throw new Error(`${where}: no level`);
  if (sets.length > 1 && sets.some((s) => !s.label))
    throw new Error(`${where}: alternative levels without a label`);
  return sets;
}

/**
 * The XP cell: "8.5", "3 (1 on failure)", "3 or 1 (if failed)", "10 (5 on fail)" and "5 × 2"
 * (kept as written, with the product as the XP). `{{NA}}` is no XP. Throws on anything else.
 */
export function parseShortcutXp(
  cell: string,
  where: string,
): Pick<ShortcutRow, 'xp' | 'xpOnFailure' | 'xpText'> {
  if (/^\{\{\s*NA\s*\}\}$/i.test(cell.trim())) return { xp: null, xpOnFailure: null, xpText: '' };
  const text = plain(cell);
  const single = parseNumber(text);
  if (single != null) return { xp: single, xpOnFailure: null, xpText: '' };
  const failure =
    /^([\d.,]+) \(([\d.,]+) on fail(?:ure)?\)$/i.exec(text) ??
    /^([\d.,]+) or ([\d.,]+) \(if failed\)$/i.exec(text);
  const product = /^([\d.,]+) [×x] (\d+)$/.exec(text);
  const m = failure ?? product;
  const a = m ? parseNumber(m[1]!) : null;
  const b = m ? parseNumber(m[2]!) : null;
  if (a == null || b == null) throw new Error(`${where}: cannot read XP "${text}"`);
  return failure
    ? { xp: a, xpOnFailure: b, xpText: '' }
    : { xp: a * b, xpOnFailure: null, xpText: text };
}

/** The rows of the "List of shortcuts" table, in page order. */
export function parseShortcuts(wikitext: string): ShortcutRow[] {
  const { rows } = readTable(wikitext, SHORTCUTS_SECTION, [
    /^Level\(s\)$/i,
    /^Icon$/i,
    /^Shortcut$/i,
    /^Location$/i,
    /^Notes$/i,
    /^XP$/i,
  ]);
  const used = new Map<string, number>();
  return rows.map((cells, i) => {
    const row = `"List of shortcuts" table: row ${i + 1}`;
    if (cells.length !== 6) throw new Error(`${row} has ${cells.length} cells, expected 6`);
    const [levels, , nameCell, location, note, xp] = cells as [
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    const name = plain(nameCell);
    const page = firstLinkTarget(nameCell)?.replaceAll('_', ' ');
    if (!name || !page) throw new Error(`${row} has no linked shortcut`);
    const where = `${row} (${page})`;
    const requirements = parseRequirements(levels, where);
    const agility = requirements.flatMap((s) =>
      s.reqs.filter((r) => r.skill === 'agility').map((r) => r.level),
    );
    const base = slugify(`${page} ${Math.min(...agility)}`);
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    return {
      id: n === 1 ? base : `${base}-${n}`,
      name,
      location: plain(location),
      note: plain(note),
      requirements,
      ...parseShortcutXp(xp, where),
      wikiPage: page,
    };
  });
}

export function validateShortcuts({ shortcuts }: AgilityShortcutsSnapshot): string[] {
  const errors = duplicateIds(shortcuts, 'shortcut');
  if (shortcuts.length < 120)
    errors.push(`only ${shortcuts.length} shortcuts; the Wiki lists more`);
  for (const s of shortcuts) {
    const where = `shortcut ${s.id}`;
    const reqs = s.requirements.flatMap((r) => r.reqs);
    if (reqs.length === 0 || reqs.some((r) => !validLevel(r.level)))
      errors.push(`${where}: bad level`);
    if ((s.xp != null && s.xp < 0) || (s.xpOnFailure != null && s.xpOnFailure < 0))
      errors.push(`${where}: bad XP`);
    if (!s.location) errors.push(`${where}: no location`);
    if (MARKUP.test([s.name, s.location, s.note, s.xpText].join(' ')))
      errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}

/* ---------- Sepulchre shop ---------- */

export type ParsedSepulchreReward = Omit<SepulchreRewardRow, 'itemId'>;

/** The rows of the "Reward shop" table, in page order. */
export function parseSepulchreShop(wikitext: string): ParsedSepulchreReward[] {
  const { rows } = readTable(wikitext, SHOP_SECTION, [
    /^Reward$/i,
    /^Cost in \{\{plinkp\|Hallowed mark\}\}$/i,
    /^Description$/i,
  ]);
  return rows.map((cells, i) => {
    const row = `"Reward shop" table: row ${i + 1}`;
    if (cells.length !== 3) throw new Error(`${row} has ${cells.length} cells, expected 3`);
    const item = /^\{\{\s*plinkt\s*\|([^|{}]+)(?:\|[^{}]*)?\}\}$/i.exec(unmarked(cells[0]!));
    if (!item) throw new Error(`${row} has no {{plinkt}} item`);
    const name = item[1]!.trim();
    const currency = /^\{\{\s*Currency\s*\|\s*Hallowed mark\s*\|\s*([\d,]+)\s*\}\}$/i.exec(
      unmarked(cells[1]!),
    );
    const cost = currency ? parseNumber(currency[1]!) : null;
    if (cost == null) throw new Error(`${row} (${name}) has no cost in hallowed marks`);
    return {
      id: slugify(name),
      name,
      cost,
      description: plain(unmarked(cells[2]!)),
      wikiPage: name,
    };
  });
}

export function buildSepulchre(
  parsed: readonly ParsedSepulchreReward[],
  items: ItemIndex,
): SepulchreRewardRow[] {
  return parsed.map(({ wikiPage, ...r }) => ({
    ...r,
    itemId: items.get(r.name)?.id ?? null,
    wikiPage,
  }));
}

export function validateSepulchre({ rewards }: AgilitySepulchreSnapshot): string[] {
  const errors = duplicateIds(rewards, 'reward');
  if (rewards.length < 8)
    errors.push(`only ${rewards.length} Sepulchre rewards; the shop has more`);
  for (const r of rewards) {
    const where = `reward ${r.id}`;
    if (!Number.isInteger(r.cost) || r.cost < 1) errors.push(`${where}: bad cost`);
    if (!r.description) errors.push(`${where}: no description`);
    if (MARKUP.test(`${r.name} ${r.description}`)) errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}
