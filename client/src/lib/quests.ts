/**
 * Whether the active profile can start a quest or meets a diary tier's requirements.
 * Pure functions: the pages pass in levels and ticked quests from the store.
 */

export type ReqStatus = 'done' | 'available' | 'missing';

export interface SkillRequirement {
  skill: string;
  level: number;
  /** The requirement can be met with a temporary boost. Still checked against the real level. */
  boostable?: boolean;
  /** Applies to ironman accounts only (they cannot buy the item the level makes). */
  ironmanOnly?: boolean;
}

export interface Requirements {
  skillReqs: readonly SkillRequirement[];
  questReqs: readonly string[];
}

export interface QuestLike extends Requirements {
  name: string;
  questPoints?: number | null;
  xpRewards: readonly { skill: string; xp: number }[];
}

export interface PlayerContext {
  /** Level per skill id; null or missing when the level is not known. */
  levels: Readonly<Record<string, number | null | undefined>>;
  /** Ticked quest names. */
  questsDone: Readonly<Record<string, true>>;
  /** Every quest name in the data, to tell a real prerequisite from one that cannot be ticked. */
  questNames: ReadonlySet<string>;
  /** True for ironman, hardcore and ultimate accounts. */
  ironman: boolean;
}

export interface SkillShortfall {
  skill: string;
  /** Null when the level is not known. */
  have: number | null;
  need: number;
  boostable: boolean;
}

export interface Evaluation {
  status: ReqStatus;
  /** Skill requirements not met, in the order the data lists them. */
  missingSkills: SkillShortfall[];
  /** Prerequisite quests not ticked. A "started" prerequisite reads "X (started)". */
  missingQuests: string[];
  /**
   * Prerequisites that are not quests in the data (Barbarian Training, …). They cannot be
   * ticked, so they never block; the pages list them as things to check by hand.
   */
  untracked: string[];
}

const STARTED = 'Started:';
const IRONMAN_TYPES = new Set(['IRONMAN', 'HARDCORE_IRONMAN', 'ULTIMATE_IRONMAN']);

export const isIronman = (accountType: string) => IRONMAN_TYPES.has(accountType);

/** The skill requirements that apply to this account (ironman-only ones dropped for mains). */
export function applicableSkillReqs<T extends SkillRequirement>(
  reqs: readonly T[],
  ironman: boolean,
): T[] {
  return reqs.filter((r) => ironman || !r.ironmanOnly);
}

/**
 * Status of one quest or diary tier.
 *  - done: ticked.
 *  - available: every applicable skill requirement is met by the real level and every
 *    prerequisite quest is ticked.
 *  - missing: anything else. A skill whose level is unknown counts as not met.
 * "Started:X" prerequisites only need X started; that is not recorded, so they count as met once
 * X is ticked done and are listed as "X (started)" until then.
 */
export function evaluate(req: Requirements, ctx: PlayerContext, done: boolean): Evaluation {
  const missingSkills: SkillShortfall[] = [];
  for (const r of applicableSkillReqs(req.skillReqs, ctx.ironman)) {
    const have = ctx.levels[r.skill] ?? null;
    if (have == null ? r.level > 1 : have < r.level) {
      missingSkills.push({ skill: r.skill, have, need: r.level, boostable: !!r.boostable });
    }
  }
  const missingQuests: string[] = [];
  const untracked: string[] = [];
  for (const raw of req.questReqs) {
    const started = raw.startsWith(STARTED);
    const name = started ? raw.slice(STARTED.length) : raw;
    if (!ctx.questNames.has(name)) untracked.push(started ? `${name} (started)` : name);
    else if (!ctx.questsDone[name]) missingQuests.push(started ? `${name} (started)` : name);
  }
  const status: ReqStatus = done
    ? 'done'
    : missingSkills.length === 0 && missingQuests.length === 0
      ? 'available'
      : 'missing';
  return { status, missingSkills, missingQuests, untracked };
}

/**
 * The snapshot has "Recipe for Disaster" twice over: a parent row worth 10 quest points and ten
 * "Recipe for Disaster/…" subquest rows worth 1 each. Quest points are counted from the
 * subquests (so partial progress counts) and the parent row is left out of every total.
 */
export const RFD_PARENT = 'Recipe for Disaster';
export const countsForQuestPoints = (name: string) => name !== RFD_PARENT;

export function questPoints(
  quests: readonly Pick<QuestLike, 'name' | 'questPoints'>[],
  questsDone: Readonly<Record<string, true>>,
): { earned: number; total: number } {
  let earned = 0;
  let total = 0;
  for (const q of quests) {
    if (!countsForQuestPoints(q.name)) continue;
    const qp = q.questPoints ?? 0;
    total += qp;
    if (questsDone[q.name]) earned += qp;
  }
  return { earned, total };
}

/** The `count` lowest skills by level (ties: skill-tab order). Unknown levels count as 1. */
export function lowestSkills(
  levels: Readonly<Record<string, number | null | undefined>>,
  skillIds: readonly string[],
  count = 5,
): string[] {
  return skillIds
    .map((id, i) => ({ id, i, level: levels[id] ?? 1 }))
    .sort((a, b) => a.level - b.level || a.i - b.i)
    .slice(0, count)
    .map((s) => s.id);
}

export interface Recommendation<Q> {
  quest: Q;
  /** Applicable skill requirements plus prerequisite quests. */
  requirements: number;
  /** XP the quest rewards in the player's lowest skills. */
  lowSkillXp: number;
}

/**
 * "Recommended next": quests that can be started now, fewest requirements first, then most XP
 * rewarded in the player's lowest skills, then name.
 */
export function recommendQuests<Q extends QuestLike>(
  quests: readonly Q[],
  ctx: PlayerContext,
  lowSkills: readonly string[],
  limit = 5,
): Recommendation<Q>[] {
  const low = new Set(lowSkills);
  return quests
    .filter((q) => evaluate(q, ctx, !!ctx.questsDone[q.name]).status === 'available')
    .map((quest) => ({
      quest,
      requirements:
        applicableSkillReqs(quest.skillReqs, ctx.ironman).length + quest.questReqs.length,
      lowSkillXp: quest.xpRewards.reduce((sum, r) => sum + (low.has(r.skill) ? r.xp : 0), 0),
    }))
    .sort(
      (a, b) =>
        a.requirements - b.requirements ||
        b.lowSkillXp - a.lowSkillXp ||
        a.quest.name.localeCompare(b.quest.name),
    )
    .slice(0, limit);
}
