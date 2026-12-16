/**
 * The What next page's ranking. Pure functions: the page passes in the planner data and the
 * player's levels, ticks and goals. Nothing here invents a figure; when the data has no XP/hr or
 * GP/hr the recommendation says so instead.
 */
import type { WhatNextStrategy } from '../state/store';
import { evaluate, type PlayerContext, type SkillShortfall, type SkillRequirement } from './quests';
import { SKILLS } from './skills';
import { MAX_LEVEL, xpForLevel } from './xp';

export type Mode = 'active' | 'afk';

/* ---------- inputs (structural, so generated query types fit) ---------- */

export interface StepLike {
  fromLevel: number;
  toLevel: number;
  method: string;
  requirements: readonly string[];
  xpPerHourLow?: number | null;
  xpPerHourHigh?: number | null;
  gpPerHour?: number | null;
  notes: string;
  estimated: boolean;
  sourceUrl: string;
}

export type AttentionLevel = 'AFK' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface CombatMethodLike {
  id: string;
  name: string;
  style: string;
  fromLevel: number;
  requirements: readonly string[];
  xpPerHourLow?: number | null;
  xpPerHourHigh?: number | null;
  gpPerHour?: number | null;
  attention: AttentionLevel;
  notes: string;
  estimated: boolean;
  sourceUrl: string;
}

export interface SkillPlanLike {
  skill: { id: string; name: string };
  guide?: {
    fast: readonly StepLike[];
    afk: readonly StepLike[];
    profit: readonly StepLike[];
    /** Tick-manipulation bands; may have gaps. */
    tick?: readonly StepLike[];
  } | null;
  combatMethods: readonly CombatMethodLike[];
}

export interface MoneyMakerLike {
  name: string;
  wikiUrl: string;
  category?: string | null;
  intensity?: string | null;
  members: boolean;
  skillReqs: readonly { skill: string; level: number }[];
  gpPerHour?: number | null;
  live: boolean;
}

export interface QuestRow {
  name: string;
  wikiUrl: string;
  skillReqs: readonly SkillRequirement[];
  questReqs: readonly string[];
}

export interface DiaryRow {
  id: string;
  area: string;
  tier: string;
  wikiUrl: string;
  skillReqs: readonly { skill: string; level: number }[];
  questReqs: readonly string[];
}

/** One skill of the player. `level` is null when the level is not known. */
export interface PlayerSkill {
  id: string;
  name: string;
  level: number | null;
  /** XP now; null when only the level (or nothing) is known. */
  xp: number | null;
  goal: number;
}

export interface Player extends PlayerContext {
  skills: readonly PlayerSkill[];
  diariesDone: Readonly<Record<string, true>>;
}

/* ---------- requirements ---------- */

export interface ParsedRequirements {
  skillReqs: SkillRequirement[];
  /** Quest names; "Started:X" for a quest that only has to be part done. */
  questReqs: string[];
  /** Diary tier ids, e.g. "western-provinces-hard". */
  diaryReqs: string[];
  /** Everything the app cannot check (items, fees, combat level), in the data's own words. */
  other: string[];
}

const SKILL_BY_NAME = new Map(SKILLS.map((s) => [s.name.toLowerCase(), s.id as string]));
const TIERS = ['easy', 'medium', 'hard', 'elite'];
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Reads the free-text requirements of a guide step or combat method. "Thieving 84" and
 * "Agility 25 for The Grand Tree" are skill levels; a known quest name is a quest, "(partial)"
 * after one means started; "Hard Western Provinces Diary" and "Kourend & Kebos Diary (easy)"
 * are diary tiers. Anything else is left for the player to judge.
 */
export function parseRequirements(
  texts: readonly string[],
  questNames: ReadonlySet<string>,
  diaryIds: ReadonlySet<string>,
): ParsedRequirements {
  const out: ParsedRequirements = { skillReqs: [], questReqs: [], diaryReqs: [], other: [] };
  for (const raw of texts) {
    const text = raw.trim();
    const skill = /^([A-Za-z]+) (\d{1,2})\b/.exec(text);
    const skillId = skill && SKILL_BY_NAME.get(skill[1]!.toLowerCase());
    if (skill && skillId) {
      out.skillReqs.push({ skill: skillId, level: Number(skill[2]) });
      continue;
    }
    if (questNames.has(text)) {
      out.questReqs.push(text);
      continue;
    }
    const partial = /^(.+) \(partial\)$/.exec(text);
    if (partial && questNames.has(partial[1]!)) {
      out.questReqs.push(`Started:${partial[1]}`);
      continue;
    }
    const diary =
      /^(easy|medium|hard|elite) (.+?) (?:achievement )?diary$/i.exec(text) ??
      /^(.+?) (?:achievement )?diary \((easy|medium|hard|elite)\)$/i.exec(text);
    if (diary) {
      const [tier, area] = TIERS.includes(diary[1]!.toLowerCase())
        ? [diary[1]!, diary[2]!]
        : [diary[2]!, diary[1]!];
      const id = `${slug(area)}-${tier.toLowerCase()}`;
      if (diaryIds.has(id)) {
        out.diaryReqs.push(id);
        continue;
      }
    }
    out.other.push(text);
  }
  return out;
}

export interface RequirementCheck {
  met: boolean;
  missingSkills: SkillShortfall[];
  missingQuests: string[];
  missingDiaries: string[];
  /** Requirements to check by hand. */
  unchecked: string[];
}

export function checkRequirements(
  texts: readonly string[],
  player: Player,
  diaryIds: ReadonlySet<string>,
): RequirementCheck {
  const parsed = parseRequirements(texts, player.questNames, diaryIds);
  const e = evaluate(parsed, player, false);
  const missingDiaries = parsed.diaryReqs.filter((d) => !player.diariesDone[d]);
  return {
    met:
      e.missingSkills.length === 0 && e.missingQuests.length === 0 && missingDiaries.length === 0,
    missingSkills: e.missingSkills,
    missingQuests: e.missingQuests,
    missingDiaries,
    unchecked: [...e.untracked, ...parsed.other],
  };
}

/* ---------- methods ---------- */

export interface MethodOption {
  key: string;
  name: string;
  /** Combat style, when the option is a combat method. */
  style: string | null;
  /**
   * Where it comes from: the guide band for the player's level, an earlier band of the same
   * track, a band of the profit track, the tick-manipulation band for the level, or a combat
   * method.
   */
  source: 'current' | 'earlier' | 'profit' | 'tick' | 'combat';
  fromLevel: number;
  /** Last level of the guide band; null for combat methods. */
  toLevel: number | null;
  xpPerHourLow: number | null;
  xpPerHourHigh: number | null;
  gpPerHour: number | null;
  notes: string;
  estimated: boolean;
  sourceUrl: string;
  check: RequirementCheck;
}

const ACTIVE: ReadonlySet<AttentionLevel> = new Set(['MEDIUM', 'HIGH']);
const AFK: ReadonlySet<AttentionLevel> = new Set(['AFK', 'LOW']);

/** Midpoint of a rate range, or whichever end is known. */
export function rateOf(o: { xpPerHourLow: number | null; xpPerHourHigh: number | null }) {
  const { xpPerHourLow: lo, xpPerHourHigh: hi } = o;
  if (lo != null && hi != null) return (lo + hi) / 2;
  return lo ?? hi ?? null;
}

/**
 * The options a skill offers at a level in a mode.
 * - primary: the band of the guide's fast (active) or AFK track the level falls in, and the
 *   combat methods of the right attention. These compete on XP/hr. With `tick` on, an active
 *   session also lets the tick-manipulation band covering the level compete.
 * - fallbacks: earlier bands of that track, and for an active session the profit track. Only
 *   used when nothing primary is open: an earlier band's rate and notes are for lower levels.
 */
export function optionsAt(
  plan: SkillPlanLike,
  level: number,
  mode: Mode,
  player: Player,
  diaryIds: ReadonlySet<string>,
  tick = false,
): { current: MethodOption | null; primary: MethodOption[]; fallbacks: MethodOption[] } {
  const bands = (track: readonly StepLike[] | undefined, name: string) =>
    [...(track ?? [])]
      .filter((s) => s.fromLevel <= level)
      .sort((a, b) => b.fromLevel - a.fromLevel)
      .map((s, i): MethodOption => ({
        key: `${name}-${s.fromLevel}-${i}`,
        name: s.method,
        style: null,
        source: name === 'profit' || name === 'tick' ? name : i === 0 ? 'current' : 'earlier',
        fromLevel: s.fromLevel,
        toLevel: s.toLevel,
        xpPerHourLow: s.xpPerHourLow ?? null,
        xpPerHourHigh: s.xpPerHourHigh ?? null,
        gpPerHour: s.gpPerHour ?? null,
        notes: s.notes,
        estimated: s.estimated,
        sourceUrl: s.sourceUrl,
        check: checkRequirements(s.requirements, player, diaryIds),
      }));
  const [current = null, ...earlier] =
    mode === 'active' ? bands(plan.guide?.fast, 'fast') : bands(plan.guide?.afk, 'afk');
  // The profit track is hands-on too, so an active session can fall back to it.
  const profit = mode === 'active' ? bands(plan.guide?.profit, 'profit') : [];
  // The tick track has gaps, so only a band that covers the level counts: never an earlier one.
  const [tickBand = null] =
    mode === 'active' && tick
      ? bands(plan.guide?.tick, 'tick').filter((o) => level < o.toLevel!)
      : [];
  const attention = mode === 'active' ? ACTIVE : AFK;
  const combat = plan.combatMethods
    .filter((m) => m.fromLevel <= level && attention.has(m.attention))
    .map((m): MethodOption => ({
      key: `combat-${m.id}`,
      name: m.name,
      style: m.style,
      source: 'combat',
      fromLevel: m.fromLevel,
      toLevel: null,
      xpPerHourLow: m.xpPerHourLow ?? null,
      xpPerHourHigh: m.xpPerHourHigh ?? null,
      gpPerHour: m.gpPerHour ?? null,
      notes: m.notes,
      estimated: m.estimated,
      sourceUrl: m.sourceUrl,
      check: checkRequirements(m.requirements, player, diaryIds),
    }));
  return {
    current,
    primary: [...(current ? [current] : []), ...(tickBand ? [tickBand] : []), ...combat],
    fallbacks: [...earlier, ...profit],
  };
}

/** The doable option with the best XP/hr; earlier options win ties and unknown rates. */
export function bestOption(options: readonly MethodOption[]): MethodOption | null {
  let best: MethodOption | null = null;
  for (const o of options) {
    if (!o.check.met) continue;
    if (!best) {
      best = o;
      continue;
    }
    const a = rateOf(o);
    const b = rateOf(best);
    if (a != null && (b == null || a > b)) best = o;
  }
  return best;
}

/**
 * What to recommend: the best open primary option; failing that, the nearest open earlier band
 * of the track or the nearest open profit band, whichever is faster.
 */
export function chooseMethod(options: {
  primary: readonly MethodOption[];
  fallbacks: readonly MethodOption[];
}): MethodOption | null {
  const primary = bestOption(options.primary);
  if (primary) return primary;
  // Fallbacks are nearest band first within each track; take the first open one of each.
  const nearest = (src: MethodOption['source']) =>
    options.fallbacks.find((o) => o.source === src && o.check.met);
  return bestOption([nearest('earlier'), nearest('profit')].filter((o) => o != null));
}

/* ---------- skill picks ---------- */

export interface Milestone {
  level: number;
  /** What the level opens, e.g. "Herb run: Ranarr" or "quest: Monkey Madness I". */
  label: string;
}

export interface SkillPick {
  skill: PlayerSkill & { level: number };
  method: MethodOption;
  /** XP per hour of the method, midpoint of its range. Null when the data gives none. */
  rate: number | null;
  /** Hours to the goal (or 99) at the method's rate. */
  hoursToGoal: number | null;
  /**
   * Hours to the goal at Wise Old Man's max-efficiency rates, when given: how big the grind
   * really is, whatever method is open now. The goals strategy orders by it.
   */
  effortHours: number | null;
  /** True when the level's own method is locked and this is an earlier or other one. */
  fallback: boolean;
  milestone: Milestone | null;
  hoursToMilestone: number | null;
  /** One line on why this skill is where it is in the order. */
  reason: string;
}

export interface BlockedMethod {
  skill: PlayerSkill & { level: number };
  method: MethodOption;
}

export interface SkillRanking {
  picks: SkillPick[];
  /** Current-band methods the player cannot do yet: what to unlock next. */
  blocked: BlockedMethod[];
  /** Skills skipped because their level is not known. */
  unknown: PlayerSkill[];
  /** Known skills below the target with no method in this mode. */
  noMethod: PlayerSkill[];
}

const fmtHours = (h: number) =>
  h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : `${h < 10 ? h.toFixed(1) : Math.round(h)} h`;
const fmtRate = (r: number) =>
  r >= 1000 ? `${(r / 1000).toFixed(r >= 10_000 ? 0 : 1)}k XP/h` : `${Math.round(r)} XP/h`;

/**
 * The nearest level above `level` that opens something on its own: the next band of either
 * guide track, or a quest, diary tier or money maker whose only missing requirement is this
 * skill. Null when nothing is in the data.
 */
export function nextMilestone(
  skill: string,
  level: number,
  plan: SkillPlanLike | undefined,
  player: Player,
  quests: readonly QuestRow[],
  diaries: readonly DiaryRow[],
  makers: readonly MoneyMakerLike[],
  tick = false,
): Milestone | null {
  let best: Milestone | null = null;
  const offer = (lvl: number, label: string) => {
    if (lvl <= level || lvl > MAX_LEVEL) return;
    if (!best || lvl < best.level) best = { level: lvl, label };
  };
  for (const track of tick ? (['fast', 'afk', 'tick'] as const) : (['fast', 'afk'] as const)) {
    for (const s of plan?.guide?.[track] ?? []) offer(s.fromLevel, s.method);
  }
  const onlyThisSkill = (
    skillReqs: readonly { skill: string; level: number }[],
    questReqs: readonly string[],
    done: boolean,
  ) => {
    if (done) return null;
    const e = evaluate({ skillReqs, questReqs }, player, false);
    if (e.missingQuests.length) return null;
    if (e.missingSkills.length !== 1 || e.missingSkills[0]!.skill !== skill) return null;
    return e.missingSkills[0]!.need;
  };
  for (const q of quests) {
    const need = onlyThisSkill(q.skillReqs, q.questReqs, !!player.questsDone[q.name]);
    if (need != null) offer(need, `quest: ${q.name}`);
  }
  for (const d of diaries) {
    const need = onlyThisSkill(d.skillReqs, d.questReqs, !!player.diariesDone[d.id]);
    if (need != null) offer(need, `${d.area} ${d.tier.toLowerCase()} diary`);
  }
  for (const m of makers) {
    const need = onlyThisSkill(m.skillReqs, [], false);
    if (need != null) offer(need, `money maker: ${m.name}`);
  }
  return best;
}

export function rankSkills(
  plans: readonly SkillPlanLike[],
  player: Player,
  mode: Mode,
  strategy: WhatNextStrategy,
  extra: {
    quests: readonly QuestRow[];
    diaries: readonly DiaryRow[];
    makers: readonly MoneyMakerLike[];
    /** Hours between two XP figures at max efficiency for a skill (Wise Old Man); null if unknown. */
    effortHours?: (skill: string, fromXp: number, toXp: number) => number | null;
    /** Let tick-manipulation methods compete in an active session. */
    tick?: boolean;
  },
): SkillRanking {
  const diaryIds = new Set(extra.diaries.map((d) => d.id));
  const byId = new Map(plans.map((p) => [p.skill.id, p]));
  const picks: SkillPick[] = [];
  const blocked: BlockedMethod[] = [];
  const unknown: PlayerSkill[] = [];
  const noMethod: PlayerSkill[] = [];

  for (const s of player.skills) {
    if (s.level == null) {
      unknown.push(s);
      continue;
    }
    const target = strategy === 'goals' ? s.goal : MAX_LEVEL;
    if (s.level >= target) continue;
    const skill = { ...s, level: s.level };
    const plan = byId.get(s.id);
    const options = plan
      ? optionsAt(plan, s.level, mode, player, diaryIds, extra.tick)
      : { current: null, primary: [], fallbacks: [] };
    const { current } = options;
    if (current && !current.check.met) blocked.push({ skill, method: current });
    const method = chooseMethod(options);
    if (!method) {
      noMethod.push(s);
      continue;
    }
    const rate = rateOf(method);
    const xp = s.xp ?? xpForLevel(s.level);
    const hoursTo = (lvl: number) =>
      rate != null && rate > 0 ? Math.max(0, xpForLevel(lvl) - xp) / rate : null;
    const milestone =
      strategy === 'milestone'
        ? nextMilestone(
            s.id,
            s.level,
            plan,
            player,
            extra.quests,
            extra.diaries,
            extra.makers,
            mode === 'active' && extra.tick,
          )
        : null;
    const hoursToGoal = hoursTo(target);
    const hoursToMilestone = milestone ? hoursTo(milestone.level) : null;
    const effortHours = extra.effortHours?.(s.id, xp, xpForLevel(target)) ?? null;
    const fallback = !!current && !current.check.met;
    const reason = reasonFor(
      strategy,
      skill,
      target,
      rate,
      hoursToGoal,
      effortHours,
      milestone,
      hoursToMilestone,
    );
    picks.push({
      skill,
      method,
      rate,
      hoursToGoal,
      effortHours,
      fallback,
      milestone,
      hoursToMilestone,
      reason: fallback
        ? `${reason} Your level's usual method is locked (see Unlock next), so this is the best open one.`
        : reason,
    });
  }

  const order = SKILLS.map((s) => s.id as string);
  const idx = (p: SkillPick) => order.indexOf(p.skill.id);
  const nullsLast = (a: number | null, b: number | null, dir: 1 | -1) =>
    a == null ? (b == null ? 0 : 1) : b == null ? -1 : (a - b) * dir;
  picks.sort((a, b) => {
    const by =
      strategy === 'goals'
        ? nullsLast(a.effortHours ?? a.hoursToGoal, b.effortHours ?? b.hoursToGoal, -1)
        : strategy === 'milestone'
          ? nullsLast(a.hoursToMilestone, b.hoursToMilestone, 1)
          : strategy === 'lowest'
            ? a.skill.level - b.skill.level
            : nullsLast(a.rate, b.rate, -1);
    return by || idx(a) - idx(b);
  });
  return { picks, blocked, unknown, noMethod };
}

function reasonFor(
  strategy: WhatNextStrategy,
  skill: { name: string; level: number },
  target: number,
  rate: number | null,
  hoursToGoal: number | null,
  effortHours: number | null,
  milestone: Milestone | null,
  hoursToMilestone: number | null,
): string {
  switch (strategy) {
    case 'goals':
      if (effortHours != null)
        return `About ${fmtHours(effortHours)} to level ${target} at max efficiency${hoursToGoal != null ? `; about ${fmtHours(hoursToGoal)} at this method's rate` : ''}.`;
      return hoursToGoal != null
        ? `About ${fmtHours(hoursToGoal)} to level ${target} at this method's rate.`
        : `Level ${skill.level} of ${target}; the method lists no XP rate, so hours are unknown.`;
    case 'milestone':
      if (!milestone) return 'Nothing in the data unlocks at a nearer level.';
      return `Level ${milestone.level} opens ${milestone.label}${hoursToMilestone != null ? `, about ${fmtHours(hoursToMilestone)} away` : ''}.`;
    case 'lowest':
      return `Level ${skill.level}: among your lowest skills.`;
    case 'xphr':
      return rate != null ? `About ${fmtRate(rate)} at your level.` : 'No XP rate in the data.';
  }
}

/* ---------- money ---------- */

/** Wiki intensities: Low is AFK, Moderate and High are active. Unrated guides are in neither. */
export function moneyMode(intensity: string | null | undefined): Mode | null {
  if (intensity === 'Low') return 'afk';
  if (intensity === 'Moderate' || intensity === 'High') return 'active';
  return null;
}

export interface MoneyPick<M extends MoneyMakerLike = MoneyMakerLike> {
  maker: M;
  missing: SkillShortfall[];
}

export function moneyShortfall(
  m: MoneyMakerLike,
  levels: Readonly<Record<string, number | null | undefined>>,
): SkillShortfall[] {
  return m.skillReqs
    .filter((r) => {
      const have = levels[r.skill] ?? null;
      return have == null ? r.level > 1 : have < r.level;
    })
    .map((r) => ({
      skill: r.skill,
      have: levels[r.skill] ?? null,
      need: r.level,
      boostable: false,
    }));
}

/**
 * Money makers for a mode: the ones the player's levels meet, best GP/hr first, and the
 * best-paying ones within `nearLevels` total levels of being met. Guides with no GP/hr are left
 * out: there is nothing to rank them by.
 */
export function rankMoney<M extends MoneyMakerLike>(
  makers: readonly M[],
  levels: Readonly<Record<string, number | null | undefined>>,
  mode: Mode | 'any',
  nearLevels = 10,
): { eligible: MoneyPick<M>[]; almost: MoneyPick<M>[] } {
  const eligible: MoneyPick<M>[] = [];
  const almost: MoneyPick<M>[] = [];
  for (const maker of makers) {
    if (maker.gpPerHour == null || maker.gpPerHour <= 0) continue;
    if (mode !== 'any' && moneyMode(maker.intensity) !== mode) continue;
    const missing = moneyShortfall(maker, levels);
    if (missing.length === 0) eligible.push({ maker, missing });
    else if (
      missing.every((s) => s.have != null) &&
      missing.reduce((n, s) => n + (s.need - s.have!), 0) <= nearLevels
    )
      almost.push({ maker, missing });
  }
  const byGp = (a: MoneyPick<M>, b: MoneyPick<M>) =>
    b.maker.gpPerHour! - a.maker.gpPerHour! || a.maker.name.localeCompare(b.maker.name);
  return { eligible: eligible.sort(byGp), almost: almost.sort(byGp) };
}

/* ---------- goals ---------- */

export interface NearUnlock<T> {
  item: T;
  missing: SkillShortfall[];
  /** Total levels short. */
  levels: number;
}

/**
 * Quests or diary tiers not done whose prerequisite quests are all ticked and whose missing
 * skill levels are all known: fewest levels short first.
 */
export function nearestUnlocks<
  T extends { skillReqs: readonly SkillRequirement[]; questReqs: readonly string[] },
>(items: readonly T[], player: Player, isDone: (t: T) => boolean, limit = 5): NearUnlock<T>[] {
  const out: NearUnlock<T>[] = [];
  for (const item of items) {
    if (isDone(item)) continue;
    const e = evaluate(item, player, false);
    if (e.missingQuests.length || e.missingSkills.length === 0) continue;
    if (e.missingSkills.some((s) => s.have == null)) continue;
    out.push({
      item,
      missing: e.missingSkills,
      levels: e.missingSkills.reduce((n, s) => n + (s.need - s.have!), 0),
    });
  }
  return out.sort((a, b) => a.levels - b.levels).slice(0, limit);
}

/* ---------- runs ---------- */

export interface RunOptionLike {
  id: string;
  name: string;
  level: number;
  minutes: number;
  xp?: number | null;
  wikiUrl: string;
}

export interface RunLike {
  id: string;
  name: string;
  skill: string;
  xpPer: string;
  wikiUrl: string;
  options: readonly RunOptionLike[];
}

/** The highest-level option the player can do; null when none, or the level is unknown. */
export function bestRunOption<O extends RunOptionLike>(
  options: readonly O[],
  level: number | null,
): O | null {
  if (level == null) return null;
  let best: O | null = null;
  for (const o of options) if (o.level <= level && (!best || o.level >= best.level)) best = o;
  return best;
}

export type RunState = 'idle' | 'growing' | 'ready';

export interface RunStatus {
  state: RunState;
  /** When it is ready; null when idle. */
  readyAt: Date | null;
  /** Milliseconds until ready (0 once ready). */
  remainingMs: number;
}

export function runStatus(timer: { readyAt: string } | undefined, now: Date): RunStatus {
  if (!timer) return { state: 'idle', readyAt: null, remainingMs: 0 };
  const readyAt = new Date(timer.readyAt);
  const remainingMs = Math.max(0, readyAt.getTime() - now.getTime());
  return { state: remainingMs === 0 ? 'ready' : 'growing', readyAt, remainingMs };
}

/** "1 h 05 min", "12 min", "under 1 min". */
export function formatDuration(ms: number): string {
  const mins = Math.ceil(ms / 60_000);
  if (ms <= 0) return 'now';
  if (mins < 1) return 'under 1 min';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h >= 24) {
    const d = Math.floor(h / 24);
    return `${d} d ${h % 24} h`;
  }
  return m ? `${h} h ${String(m).padStart(2, '0')} min` : `${h} h`;
}

export { fmtHours as formatHoursShort, fmtRate as formatRate };
