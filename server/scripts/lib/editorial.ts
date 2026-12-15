/**
 * Checks for the hand-researched files (guide.json, methods.json). These are the only
 * non-generated data in a hub, so the rules that keep them short and sourced live here.
 */
import {
  SKILL_IDS,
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

export function validateGuide(guide: GuideSnapshot, skill: SkillId): string[] {
  const errors: string[] = [];
  if (guide.skill !== skill) errors.push(`skill is "${guide.skill}", expected "${skill}"`);
  if (!isDate(guide.writtenAt)) errors.push('writtenAt must be an ISO date');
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
      if (
        !Number.isInteger(s.fromLevel) ||
        !Number.isInteger(s.toLevel) ||
        s.fromLevel >= s.toLevel
      )
        errors.push(`${where}: fromLevel must be below toLevel`);
      if (s.fromLevel !== expected)
        errors.push(
          `${where}: starts at ${s.fromLevel}, expected ${expected} (no gaps or overlaps)`,
        );
      expected = s.toLevel;
      if (typeof s.method !== 'string' || !s.method.trim())
        errors.push(`${where}: method is empty`);
      else if (words(s.method) > MAX_METHOD_WORDS)
        errors.push(`${where}: method is over ${MAX_METHOD_WORDS} words`);
      checkRates(where, s, errors);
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
