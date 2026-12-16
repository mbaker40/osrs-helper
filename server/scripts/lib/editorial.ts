/**
 * Checks for the hand-researched files (guide.json, methods.json). These are the only
 * non-generated data in a hub, so the rules that keep them short and sourced live here.
 */
import {
  SKILL_IDS,
  type BottedActivitiesSnapshot,
  type BotMarketHistorySnapshot,
  type BottedNpcsSnapshot,
  GATHERING_SKILLS,
  type CombatMethod,
  type GuideSnapshot,
  type GuideStep,
  type MethodsSnapshot,
  type SkillId,
  type TrackId,
} from '../../src/snapshots/types.js';

export const TRACKS: TrackId[] = ['fast', 'afk', 'profit'];
export const MAX_STEPS = 10;
export const MAX_METHODS = 24;
export const MAX_METHOD_WORDS = 8;

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
/** Counts sentence ends, ignoring dotted abbreviations such as "H.A.M." and "e.g.". */
const sentences = (s: string) =>
  s
    .replace(/\b(?:[A-Za-z]\.){2,}/g, 'x')
    .split(/[.!?](?:\s|$)/)
    .filter((p) => p.trim()).length;
const isUrl = (s: unknown) => typeof s === 'string' && /^https:\/\/\S+$/.test(s);
const isDate = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s);

function checkRates(
  where: string,
  row: Pick<
    GuideStep,
    | 'xpPerHourLow'
    | 'xpPerHourHigh'
    | 'gpPerHour'
    | 'estimated'
    | 'sourceUrl'
    | 'notes'
    | 'requirements'
  >,
  errors: string[],
) {
  const { xpPerHourLow: lo, xpPerHourHigh: hi } = row;
  for (const [k, v] of [
    ['xpPerHourLow', lo],
    ['xpPerHourHigh', hi],
  ] as const) {
    if (v !== null && (!Number.isInteger(v) || v <= 0))
      errors.push(`${where}: ${k} must be a positive integer or null`);
  }
  if ((lo === null) !== (hi === null)) errors.push(`${where}: set both XP/hr bounds or neither`);
  if (lo !== null && hi !== null && lo > hi)
    errors.push(`${where}: xpPerHourLow is above xpPerHourHigh`);
  if (row.gpPerHour !== null && !Number.isFinite(row.gpPerHour))
    errors.push(`${where}: gpPerHour must be a number or null`);
  if (typeof row.estimated !== 'boolean') errors.push(`${where}: estimated must be true or false`);
  if (row.estimated === true && lo === null && hi === null && row.gpPerHour === null)
    errors.push(`${where}: estimated must be false when there are no figures`);
  if (!isUrl(row.sourceUrl)) errors.push(`${where}: sourceUrl must be an https URL`);
  if (typeof row.notes !== 'string' || sentences(row.notes) > 1)
    errors.push(`${where}: notes must be at most one sentence`);
  if (
    !Array.isArray(row.requirements) ||
    row.requirements.some((r) => typeof r !== 'string' || !r.trim())
  )
    errors.push(`${where}: requirements must be an array of non-empty strings`);
}

function checkStep(where: string, s: GuideStep, errors: string[]) {
  if (!Number.isInteger(s.fromLevel) || !Number.isInteger(s.toLevel) || s.fromLevel >= s.toLevel)
    errors.push(`${where}: fromLevel must be below toLevel`);
  if (typeof s.method !== 'string' || !s.method.trim()) errors.push(`${where}: method is empty`);
  else if (words(s.method) > MAX_METHOD_WORDS)
    errors.push(`${where}: method is over ${MAX_METHOD_WORDS} words`);
  checkRates(where, s, errors);
}

/**
 * The optional tick-manipulation track. Unlike the other tracks it may have gaps (only bands
 * where a tick method is sourced), but bands still run upward from level 1 to 99 without
 * overlapping, and every one needs a stated rate: a tick method is only listed for its speed.
 */
function validateTickTrack(steps: unknown, errors: string[]) {
  if (steps === undefined) return;
  if (!Array.isArray(steps)) {
    errors.push('tick: must be an array when present');
    return;
  }
  if (steps.length > MAX_STEPS)
    errors.push(`tick: ${steps.length} steps, the limit is ${MAX_STEPS}`);
  let floor = 1;
  (steps as GuideStep[]).forEach((s, i) => {
    const where = `tick[${i}]`;
    checkStep(where, s, errors);
    if (s.fromLevel < floor)
      errors.push(`${where}: starts at ${s.fromLevel}, before ${floor} (overlap or out of order)`);
    if (s.toLevel > 99) errors.push(`${where}: ends at ${s.toLevel}, past 99`);
    if (s.xpPerHourLow === null) errors.push(`${where}: a tick method needs a stated XP/hr`);
    floor = s.toLevel;
  });
}

export function validateGuide(guide: GuideSnapshot, skill: SkillId): string[] {
  const errors: string[] = [];
  if (guide.skill !== skill) errors.push(`skill is "${guide.skill}", expected "${skill}"`);
  if (!isDate(guide.writtenAt)) errors.push('writtenAt must be an ISO date');
  validateTickTrack(guide.tracks?.tick, errors);
  for (const track of TRACKS) {
    const steps = guide.tracks?.[track];
    if (!Array.isArray(steps) || steps.length === 0) {
      errors.push(`${track}: track is missing or empty`);
      continue;
    }
    if (steps.length > MAX_STEPS)
      errors.push(`${track}: ${steps.length} steps, the limit is ${MAX_STEPS}`);
    let expected = 1;
    steps.forEach((s, i) => {
      const where = `${track}[${i}]`;
      checkStep(where, s, errors);
      if (s.fromLevel !== expected)
        errors.push(
          `${where}: starts at ${s.fromLevel}, expected ${expected} (no gaps or overlaps)`,
        );
      expected = s.toLevel;
    });
    if (expected !== 99) errors.push(`${track}: ends at ${expected}, must end at 99`);
  }
  return errors;
}

const ATTENTION = ['afk', 'low', 'medium', 'high'];

export function validateMethods(snapshot: MethodsSnapshot, skill: SkillId): string[] {
  const errors: string[] = [];
  if (snapshot.skill !== skill) errors.push(`skill is "${snapshot.skill}", expected "${skill}"`);
  if (!isDate(snapshot.writtenAt)) errors.push('writtenAt must be an ISO date');
  const methods: CombatMethod[] = Array.isArray(snapshot.methods) ? snapshot.methods : [];
  if (methods.length === 0) errors.push('methods is empty');
  if (methods.length > MAX_METHODS)
    errors.push(`${methods.length} methods, the limit is ${MAX_METHODS}`);
  const seen = new Set<string>();
  methods.forEach((m, i) => {
    const where = `methods[${i}]`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.id ?? ''))
      errors.push(`${where}: id must be a lowercase slug`);
    if (seen.has(m.id)) errors.push(`${where}: duplicate id "${m.id}"`);
    seen.add(m.id);
    if (!m.name?.trim() || !m.style?.trim()) errors.push(`${where}: name and style are required`);
    if (!Array.isArray(m.trains) || m.trains[0] !== skill)
      errors.push(`${where}: trains must list "${skill}" first`);
    else if (m.trains.some((t) => !SKILL_IDS.includes(t)))
      errors.push(`${where}: trains has an unknown skill`);
    if (!Number.isInteger(m.fromLevel) || m.fromLevel < 1 || m.fromLevel > 99)
      errors.push(`${where}: fromLevel must be 1 to 99`);
    if (!ATTENTION.includes(m.attention))
      errors.push(`${where}: attention must be one of ${ATTENTION.join(', ')}`);
    checkRates(where, m, errors);
  });
  return errors;
}

export const MAX_EVIDENCE_WORDS = 30;

/**
 * Checks ge/botted-npcs.json. `npcPages` is the set of NPC pages in the drops snapshot; an NPC
 * that drops nothing tradeable would never show on the Bot watch page, so it is an error.
 */
export function validateBottedNpcs(snap: BottedNpcsSnapshot, npcPages: Set<string>): string[] {
  const errors: string[] = [];
  if (!isDate(snap.writtenAt)) errors.push('writtenAt must be an ISO date');
  if (!Array.isArray(snap.npcs) || snap.npcs.length === 0) return [...errors, 'npcs is empty'];
  const seen = new Set<string>();
  for (const [i, n] of snap.npcs.entries()) {
    const where = `npcs[${i}] ${n.wikiPage}`;
    if (typeof n.wikiPage !== 'string' || !n.wikiPage.trim())
      errors.push(`${where}: wikiPage is empty`);
    else if (npcPages.size && !npcPages.has(n.wikiPage))
      errors.push(`${where}: not an NPC in shared/drops.json (check the wiki page name)`);
    if (seen.has(n.wikiPage)) errors.push(`${where}: listed twice`);
    seen.add(n.wikiPage);
    if (typeof n.evidence !== 'string' || !n.evidence.trim())
      errors.push(`${where}: evidence is empty`);
    else if (words(n.evidence) > MAX_EVIDENCE_WORDS)
      errors.push(`${where}: evidence is over ${MAX_EVIDENCE_WORDS} words`);
    if (!isUrl(n.sourceUrl)) errors.push(`${where}: sourceUrl must be an https URL`);
    if (n.sourceDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(n.sourceDate)))
      errors.push(`${where}: sourceDate must be YYYY-MM-DD or null`);
    if (typeof n.estimated !== 'boolean') errors.push(`${where}: estimated must be true or false`);
  }
  return errors;
}

/**
 * Checks ge/botted-activities.json against shared/skilling.json: `activities` maps each activity
 * page to its skill, `products` holds every "page\u0000itemId" and `itemIds` every product id.
 */
export function validateBottedActivities(
  snap: BottedActivitiesSnapshot,
  skilling: { activities: Map<string, string>; itemIds: Set<number> } | null,
): string[] {
  const errors: string[] = [];
  if (!isDate(snap.writtenAt)) errors.push('writtenAt must be an ISO date');
  if (!Array.isArray(snap.activities) || snap.activities.length === 0)
    return [...errors, 'activities is empty'];
  for (const [i, a] of snap.activities.entries()) {
    const where = `activities[${i}] ${a.name}`;
    if (typeof a.name !== 'string' || !a.name.trim()) errors.push(`${where}: name is empty`);
    if (!(GATHERING_SKILLS as readonly string[]).includes(a.skill))
      errors.push(`${where}: skill must be one of ${GATHERING_SKILLS.join(', ')}`);
    if (a.wikiPage !== null && (typeof a.wikiPage !== 'string' || !a.wikiPage.trim()))
      errors.push(`${where}: wikiPage must be a page name or null`);
    else if (a.wikiPage && skilling) {
      const skill = skilling.activities.get(a.wikiPage);
      if (!skill) errors.push(`${where}: ${a.wikiPage} is not an activity in shared/skilling.json`);
      else if (skill !== a.skill) errors.push(`${where}: ${a.wikiPage} is a ${skill} activity`);
    }
    if (!Array.isArray(a.itemIds) || a.itemIds.length === 0)
      errors.push(`${where}: itemIds is empty`);
    else if (skilling)
      for (const id of a.itemIds)
        if (!skilling.itemIds.has(id))
          errors.push(`${where}: item ${id} is not a skilling product`);
    if (typeof a.evidence !== 'string' || !a.evidence.trim())
      errors.push(`${where}: evidence is empty`);
    else if (words(a.evidence) > MAX_EVIDENCE_WORDS)
      errors.push(`${where}: evidence is over ${MAX_EVIDENCE_WORDS} words`);
    if (!isUrl(a.sourceUrl)) errors.push(`${where}: sourceUrl must be an https URL`);
    if (a.sourceDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(a.sourceDate)))
      errors.push(`${where}: sourceDate must be YYYY-MM-DD or null`);
    if (typeof a.estimated !== 'boolean') errors.push(`${where}: estimated must be true or false`);
  }
  return errors;
}

const MAX_CASE_WORDS = 60;

/** Checks ge/bot-market-history.json: sourced, dated ban waves and case studies. */
export function validateBotMarketHistory(snap: BotMarketHistorySnapshot): string[] {
  const errors: string[] = [];
  if (!isDate(snap.writtenAt)) errors.push('writtenAt must be an ISO date');
  if (!Array.isArray(snap.banWaves)) errors.push('banWaves must be a list');
  if (!Array.isArray(snap.caseStudies)) errors.push('caseStudies must be a list');
  if (!Array.isArray(snap.patterns)) errors.push('patterns must be a list');
  if (errors.length) return errors;
  for (const [i, w] of snap.banWaves.entries()) {
    const where = `banWaves[${i}] ${w.title}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(w.date)))
      errors.push(`${where}: date must be YYYY-MM-DD`);
    if (typeof w.title !== 'string' || !w.title.trim()) errors.push(`${where}: title is empty`);
    else if (words(w.title) > 8) errors.push(`${where}: title is over 8 words`);
    if (!isUrl(w.sourceUrl)) errors.push(`${where}: sourceUrl must be an https URL`);
    if (typeof w.estimated !== 'boolean') errors.push(`${where}: estimated must be true or false`);
  }
  for (const [i, c] of snap.caseStudies.entries()) {
    const where = `caseStudies[${i}] ${c.title}`;
    if (typeof c.title !== 'string' || !c.title.trim()) errors.push(`${where}: title is empty`);
    if (!/^\d{4}-\d{2}(-\d{2})?$/.test(String(c.date)))
      errors.push(`${where}: date must be YYYY-MM-DD or YYYY-MM`);
    if (!Array.isArray(c.items) || c.items.some((x) => typeof x !== 'string' || !x.trim()))
      errors.push(`${where}: items must be item names`);
    if (c.activity !== null && typeof c.activity !== 'string')
      errors.push(`${where}: activity must be a name or null`);
    if (typeof c.whatHappened !== 'string' || !c.whatHappened.trim())
      errors.push(`${where}: whatHappened is empty`);
    else if (words(c.whatHappened) > MAX_CASE_WORDS)
      errors.push(`${where}: whatHappened is over ${MAX_CASE_WORDS} words`);
    if (!isUrl(c.sourceUrl)) errors.push(`${where}: sourceUrl must be an https URL`);
    if (!['reddit', 'news', 'jagex', 'wiki', 'forum'].includes(c.sourceKind))
      errors.push(`${where}: sourceKind must be reddit, news, jagex, wiki or forum`);
    if (typeof c.estimated !== 'boolean') errors.push(`${where}: estimated must be true or false`);
  }
  for (const [i, p] of snap.patterns.entries())
    if (typeof p !== 'string' || !p.trim() || words(p) > 40)
      errors.push(`patterns[${i}]: must be one sentence of 40 words or fewer`);
  return errors;
}
