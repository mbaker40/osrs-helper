/** Pure parsing for shared/quests.json. */
import {
  SKILL_IDS,
  type QuestReqSkill,
  type QuestSnapshotRow,
  type QuestsSnapshot,
  type SkillId,
} from '../../src/snapshots/types.js';
import { isLuaObject, type LuaValue } from './lua.js';
import { cmpStr, firstLinkTarget, parseNumber, toSkillId } from './normalize.js';
import { decodeEntities, scpSpans, templateBody } from './wikitext.js';

export const QUEST_FIELDS = ['page_name', 'official_difficulty', 'official_length', 'requirements'];

export interface QuestListRow {
  name: string;
  wikiPage: string;
  difficulty: string | null;
  length: string | null;
  /** Rendered requirements markup from the bucket (fallback when Questreq has no entry). */
  requirements: string;
}

const clean = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
const skillOrder = (a: { skill: SkillId }, b: { skill: SkillId }) =>
  SKILL_IDS.indexOf(a.skill) - SKILL_IDS.indexOf(b.skill);

/**
 * `quest` bucket rows -> one row per quest page. The bucket repeats "Recipe for Disaster/Full
 * guide" once per subquest; "/Full guide" and "/Quick guide" pages are dropped and pages are
 * de-duplicated. Miniquests are in the bucket too (difficulty "Special") and are kept.
 */
export function parseQuestBucket(rows: Record<string, unknown>[]): QuestListRow[] {
  const byPage = new Map<string, QuestListRow>();
  for (const row of rows) {
    const page = clean(row.page_name);
    if (!page || /\/(Full|Quick) guide$/i.test(page) || byPage.has(page)) continue;
    const length = clean(row.official_length);
    byPage.set(page, {
      name: page,
      wikiPage: page,
      difficulty: clean(row.official_difficulty),
      length: length ? titleCase(length) : null,
      requirements: typeof row.requirements === 'string' ? row.requirements : '',
    });
  }
  return [...byPage.values()].sort((a, b) => cmpStr(a.name, b.name));
}

export interface QuestReqs {
  skillReqs: QuestReqSkill[];
  questReqs: string[];
}

/**
 * Evaluated `Module:Questreq/data`: { [quest]: { quests = {...}, skills = { {'Skill', 40,
 * 'ironman', 'boostable'}, ... } } }. Non-skill entries ("Quest point", "Combat", ...) are dropped.
 * When a skill is listed twice the non-ironman, higher-level entry wins.
 */
export function parseQuestReqs(value: LuaValue): Map<string, QuestReqs> {
  if (!isLuaObject(value)) throw new Error('Questreq data did not return a table');
  const out = new Map<string, QuestReqs>();
  for (const [quest, entry] of Object.entries(value)) {
    if (!isLuaObject(entry)) continue;
    const questReqs = Array.isArray(entry.quests)
      ? [
          ...new Set(
            entry.quests
              .filter((q): q is string => typeof q === 'string' && q.trim() !== '')
              .map((q) => q.trim()),
          ),
        ].sort(cmpStr)
      : [];
    const bySkill = new Map<SkillId, QuestReqSkill>();
    for (const s of Array.isArray(entry.skills) ? entry.skills : []) {
      if (!Array.isArray(s)) continue;
      const skill = toSkillId(s[0]);
      const level = parseNumber(s[1]);
      if (!skill || level == null || !Number.isInteger(level) || level < 1 || level > 99) continue;
      const flags = s.slice(2).map((f) => String(f).toLowerCase());
      const req: QuestReqSkill = {
        skill,
        level,
        boostable: flags.includes('boostable'),
        ironmanOnly: flags.includes('ironman'),
      };
      const prev = bySkill.get(skill);
      if (
        !prev ||
        (prev.ironmanOnly && !req.ironmanOnly) ||
        (prev.ironmanOnly === req.ironmanOnly && req.level > prev.level)
      ) {
        bySkill.set(skill, req);
      }
    }
    out.set(quest, { skillReqs: [...bySkill.values()].sort(skillOrder), questReqs });
  }
  return out;
}

/**
 * Fallback for quests that `Module:Questreq/data` does not list: the bucket's rendered
 * requirements. Top-level bullets with an SCP span are skill requirements ("boostable" unless
 * annotated "not boostable"); second-level bullets under "Completion of the following quests"
 * are the direct quest requirements (deeper levels are transitive and skipped).
 */
export function parseBucketRequirements(markup: string): QuestReqs {
  const bySkill = new Map<SkillId, QuestReqSkill>();
  const quests = new Set<string>();
  let inQuestList = false;
  for (const line of markup.split('\n')) {
    const m = /^(\*+)\s*(.*)$/.exec(line.trim());
    if (!m) continue;
    const depth = m[1]!.length;
    const rest = m[2]!;
    if (depth === 1) {
      inQuestList = /completion of the following quests/i.test(rest);
      const single =
        !inQuestList && /^completion of\s+\[\[/i.test(rest) ? firstLinkTarget(rest) : null;
      if (single) quests.add(single);
      const span = scpSpans(rest)[0];
      if (span && !bySkill.has(span.skill)) {
        bySkill.set(span.skill, {
          ...span,
          boostable: !/not boostable/i.test(rest),
          ironmanOnly: false,
        });
      }
    } else if (depth === 2 && inQuestList) {
      const q = firstLinkTarget(rest);
      if (q) quests.add(q);
    }
  }
  return { skillReqs: [...bySkill.values()].sort(skillOrder), questReqs: [...quests].sort(cmpStr) };
}

export interface QuestPageFacts {
  members: boolean | null;
  questPoints: number | null;
  xpRewards: { skill: SkillId; xp: number }[];
}

/**
 * Reads a quest page: `members` from {{Infobox Quest}} / {{Infobox Miniquest}}, `qp` and fixed
 * XP rewards from {{Quest rewards}}. An XP reward is a top-level bullet that starts with
 * {{SCP|Skill|amount}}; further SCPs on the same bullet count when followed by "experience".
 * Nested bullets, lamps and "choice of skill" rewards are not fixed XP and are ignored.
 */
export function parseQuestPage(wikitext: string): QuestPageFacts {
  const infobox =
    templateBody(wikitext, 'Infobox Quest') ?? templateBody(wikitext, 'Infobox Miniquest');
  const membersRaw = infobox && /\|\s*members\s*=\s*(yes|no)\b/i.exec(infobox)?.[1];
  const rewards = templateBody(wikitext, 'Quest rewards');
  let questPoints: number | null = null;
  const totals = new Map<SkillId, number>();
  if (rewards) {
    const qp = /\|\s*qp\s*=\s*(\d+)/.exec(rewards);
    if (qp) questPoints = Number(qp[1]);
    const at = /\|\s*rewards\s*=/.exec(rewards);
    const list = at ? rewards.slice(at.index + at[0].length) : '';
    for (const line of list.split('\n')) {
      if (!/^\s*\*(?!\*)\s*\{\{SCP\|/i.test(line)) continue;
      const scps = [...line.matchAll(/\{\{SCP\|([^|}]+)\|([^|}]+)[^}]*\}\}/gi)];
      scps.forEach((m, i) => {
        const after = line.slice(m.index + m[0].length, scps[i + 1]?.index ?? line.length);
        if (i > 0 && !/^\s*(\[\[[^\]]*\]\]\s*)?(\[\[)?(experience|xp)\b/i.test(after)) return;
        const skill = toSkillId(m[1]);
        const xp = parseNumber(m[2]);
        if (skill && xp != null && xp > 0) totals.set(skill, (totals.get(skill) ?? 0) + xp);
      });
    }
  }
  return {
    members: membersRaw ? membersRaw.toLowerCase() === 'yes' : null,
    questPoints,
    xpRewards: [...totals].map(([skill, xp]) => ({ skill, xp })).sort(skillOrder),
  };
}

/**
 * The "Set experience" tables of the wiki page "Quest experience rewards":
 * quest page -> fixed XP per skill. Used to cross-check (and fill gaps in) per-page parsing.
 */
export function parseQuestXpTables(
  wikitext: string,
): Map<string, { skill: SkillId; xp: number }[]> {
  const start = wikitext.search(/^==\s*Set experience\s*==\s*$/m);
  if (start < 0) throw new Error('"Set experience" section not found');
  const rest = wikitext.slice(start + 5);
  const end = rest.search(/^==[^=].*==\s*$/m);
  const section = end < 0 ? rest : rest.slice(0, end);
  const out = new Map<string, Map<SkillId, number>>();
  const parts = section.split(/^===\s*(.+?)\s*===\s*$/m);
  for (let i = 1; i + 1 < parts.length; i += 2) {
    const skill = toSkillId(/\{\{plink\|([^|}]+)/i.exec(parts[i]!)?.[1] ?? parts[i]!);
    if (!skill) continue;
    for (const rowText of parts[i + 1]!.split(/^\|-/m).slice(1)) {
      const rowId = /^\s*data-rowid="([^"]+)"/.exec(rowText)?.[1];
      if (!rowId) continue;
      const body = rowText.slice(rowText.indexOf('\n') + 1);
      const cells = body.split(/\|\||\n\|/).map((c) => c.replace(/^\|/, '').trim());
      const quest = firstLinkTarget(cells[0] ?? '') ?? decodeEntities(rowId);
      const cell = cells[2] ?? '';
      const xp = parseNumber(/\{\{\+=\|[^|]*\|([^|}]+)/.exec(cell)?.[1] ?? cell);
      if (xp == null || xp <= 0) continue;
      const m = out.get(quest) ?? new Map<SkillId, number>();
      m.set(skill, (m.get(skill) ?? 0) + xp);
      out.set(quest, m);
    }
  }
  return new Map(
    [...out].map(([q, m]) => [q, [...m].map(([skill, xp]) => ({ skill, xp })).sort(skillOrder)]),
  );
}

export function buildQuests(
  list: QuestListRow[],
  reqs: Map<string, QuestReqs>,
  pages: Map<string, QuestPageFacts>,
): QuestSnapshotRow[] {
  return list.map((q) => {
    const r = reqs.get(q.wikiPage) ?? parseBucketRequirements(q.requirements);
    const p = pages.get(q.wikiPage);
    return {
      name: q.name,
      wikiPage: q.wikiPage,
      difficulty: q.difficulty,
      length: q.length,
      // Every quest page read so far has the flag; a page without one is assumed members-only.
      members: p?.members ?? true,
      questPoints: p?.questPoints ?? null,
      skillReqs: r?.skillReqs ?? [],
      questReqs: r?.questReqs ?? [],
      xpRewards: p?.xpRewards ?? [],
    };
  });
}

export function validateQuests(snap: QuestsSnapshot): string[] {
  const errors: string[] = [];
  if (snap.quests.length < 150) errors.push(`only ${snap.quests.length} quests`);
  const names = new Set<string>();
  for (const q of snap.quests) {
    if (!q.name || !q.wikiPage) errors.push('quest without name/page');
    if (names.has(q.name)) errors.push(`duplicate quest "${q.name}"`);
    names.add(q.name);
    if (typeof q.members !== 'boolean') errors.push(`${q.name}: members`);
    if (
      q.questPoints != null &&
      !(Number.isInteger(q.questPoints) && q.questPoints >= 0 && q.questPoints <= 10)
    )
      errors.push(`${q.name}: questPoints`);
    for (const s of q.skillReqs)
      if (!(s.level >= 1 && s.level <= 99)) errors.push(`${q.name}: level ${s.level}`);
    for (const x of q.xpRewards) if (!(x.xp > 0)) errors.push(`${q.name}: xp reward`);
  }
  if (snap.quests.filter((q) => q.questPoints != null).length < 100)
    errors.push('fewer than 100 quests have quest points');
  if (snap.quests.filter((q) => q.skillReqs.length > 0).length < 50)
    errors.push('fewer than 50 quests have skill requirements');
  return errors;
}
