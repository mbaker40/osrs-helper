/**
 * Which tasks a Slayer Master can give a player, and how likely each is. Pure: no React, no store.
 *
 * The Wiki's rule ("Slayer task", Task weighting): a task's chance is its weight divided by the
 * sum of the weights of every task the player can be given. Blocked tasks, tasks that are
 * switched off, and tasks the player lacks the level or quest for are not in the sum.
 */
import { COMBAT_SKILLS, combatLevel, type CombatLevels } from '../../lib/combat';
import { skillName } from '../../lib/skills';

export interface LevelReqLike {
  skill: string;
  level: number;
}
export interface QuestReqLike {
  anyOf: readonly string[];
  partial: boolean;
}
export interface TaskLike {
  id: string;
  name: string;
  weight: number;
  raisedWeight?: number | null;
  raisedBy?: string | null;
  slayerLevel?: number | null;
  combatLevel?: number | null;
  levelReqs: readonly (readonly LevelReqLike[])[];
  questReqs: readonly QuestReqLike[];
  unlockedBy?: string | null;
  removedBy?: string | null;
}
export interface MasterLike {
  id: string;
  combatLevel?: number | null;
  slayerLevel?: number | null;
  ignoresCombatLevel: boolean;
  questReqs: readonly QuestReqLike[];
}

export interface PlayerFacts {
  /** Null when the level is not known: that is not level 1. */
  level(skill: string): number | null;
  /** Null when any of the seven combat skills is not known. */
  combat: number | null;
  quests: Readonly<Record<string, true>>;
}

/** Combat level by the Wiki's formula. Null unless every combat skill is known. */
export function combatFrom(level: (skill: string) => number | null): number | null {
  const levels: Partial<CombatLevels> = {};
  for (const skill of COMBAT_SKILLS) {
    const l = level(skill);
    if (l == null) return null;
    levels[skill] = l;
  }
  return combatLevel(levels as CombatLevels);
}

export interface View {
  /** Rewards counted as bought. */
  rewards: ReadonlySet<string>;
  blocked: ReadonlySet<string>;
  /** The player has asked the masters to ignore combat level. */
  ignoreCombat: boolean;
  /** Tasks with a requirement the app cannot check still count. */
  countUnknown: boolean;
}

export type Miss = 'level' | 'quest' | 'reward';
export interface TaskCheck {
  /** Requirements the player does not meet, levels first. */
  missing: { kind: Miss; text: string }[];
  /** Requirements the app cannot check. */
  unknown: string[];
}

const questText = (q: QuestReqLike) => `${q.partial ? 'Part of ' : ''}${q.anyOf.join(' or ')}`;

function checkQuest(q: QuestReqLike, facts: PlayerFacts, out: TaskCheck) {
  if (q.anyOf.some((name) => facts.quests[name])) return;
  // A tick means the whole quest is done, so an unticked quest may still be far enough along.
  if (q.partial) out.unknown.push(questText(q));
  else out.missing.push({ kind: 'quest', text: questText(q) });
}

function checkLevels(anyOf: readonly LevelReqLike[], facts: PlayerFacts, out: TaskCheck) {
  const text = anyOf.map((r) => `${skillName(r.skill)} ${r.level}`).join(' or ');
  const levels = anyOf.map((r) => facts.level(r.skill));
  if (anyOf.some((r, i) => levels[i] != null && levels[i] >= r.level)) return;
  if (levels.some((l) => l == null)) out.unknown.push(text);
  else out.missing.push({ kind: 'level', text });
}

function checkCombat(needed: number, facts: PlayerFacts, out: TaskCheck) {
  if (facts.combat == null) out.unknown.push(`Combat ${needed}`);
  else if (facts.combat < needed) out.missing.push({ kind: 'level', text: `Combat ${needed}` });
}

/** Everything that stops a master from giving this task, blocks aside. */
export function checkTask(
  task: TaskLike,
  master: Pick<MasterLike, 'ignoresCombatLevel'>,
  facts: PlayerFacts,
  view: Pick<View, 'rewards' | 'ignoreCombat'>,
  rewardName: (id: string) => string = (id) => id,
): TaskCheck {
  const out: TaskCheck = { missing: [], unknown: [] };
  if (task.slayerLevel != null)
    checkLevels([{ skill: 'slayer', level: task.slayerLevel }], facts, out);
  if (task.combatLevel != null && !master.ignoresCombatLevel && !view.ignoreCombat)
    checkCombat(task.combatLevel, facts, out);
  for (const anyOf of task.levelReqs) checkLevels(anyOf, facts, out);
  for (const q of task.questReqs) checkQuest(q, facts, out);
  if (task.unlockedBy && !view.rewards.has(task.unlockedBy))
    out.missing.push({ kind: 'reward', text: `${rewardName(task.unlockedBy)} is off` });
  if (task.removedBy && view.rewards.has(task.removedBy))
    out.missing.push({ kind: 'reward', text: `${rewardName(task.removedBy)} is on` });
  return out;
}

/** What the player needs before this master gives tasks at all. */
export function checkMaster(master: MasterLike, facts: PlayerFacts): TaskCheck {
  const out: TaskCheck = { missing: [], unknown: [] };
  const slayer = facts.level('slayer');
  // "The combat level requirements can be bypassed by achieving 99 Slayer" (with the cape).
  if (master.combatLevel != null && !(slayer != null && slayer >= 99))
    checkCombat(master.combatLevel, facts, out);
  if (master.slayerLevel != null)
    checkLevels([{ skill: 'slayer', level: master.slayerLevel }], facts, out);
  for (const q of master.questReqs) checkQuest(q, facts, out);
  return out;
}

/** The master with the highest combat requirement the player meets; the first when none is known. */
export function defaultMaster<M extends MasterLike>(masters: readonly M[], facts: PlayerFacts): M {
  const open = masters.filter(
    // Krystilia's tasks are all in the Wilderness and Mortimer's are a choice of two or three.
    (m) =>
      m.id !== 'krystilia' && m.id !== 'mortimer' && checkMaster(m, facts).missing.length === 0,
  );
  if (facts.combat == null) return masters[0]!;
  return open.reduce(
    (best, m) => ((m.combatLevel ?? 0) > (best.combatLevel ?? 0) ? m : best),
    open[0] ?? masters[0]!,
  );
}

export interface TaskChance<T> {
  task: T;
  check: TaskCheck;
  blocked: boolean;
  /** Weight with the player's rewards. */
  weight: number;
  /** In the sum of weights. */
  counted: boolean;
  /** 0 to 1. Null when the task is not counted. */
  chance: number | null;
}

export interface TaskList<T> {
  rows: TaskChance<T>[];
  totalWeight: number;
}

export function taskChances<T extends TaskLike>(
  tasks: readonly T[],
  master: Pick<MasterLike, 'ignoresCombatLevel'>,
  facts: PlayerFacts,
  view: View,
  rewardName?: (id: string) => string,
): TaskList<T> {
  const rows = tasks.map((task) => {
    const check = checkTask(task, master, facts, view, rewardName);
    const blocked = view.blocked.has(task.id);
    const raised = task.raisedBy && view.rewards.has(task.raisedBy) ? task.raisedWeight : null;
    return {
      task,
      check,
      blocked,
      weight: raised ?? task.weight,
      counted:
        !blocked && check.missing.length === 0 && (view.countUnknown || check.unknown.length === 0),
    };
  });
  const totalWeight = rows.reduce((n, r) => n + (r.counted ? r.weight : 0), 0);
  return {
    totalWeight,
    rows: rows.map((r) => ({ ...r, chance: r.counted ? r.weight / totalWeight : null })),
  };
}

/** Rewards that change which tasks these are, in the order they first appear. */
export function listRewards(tasks: readonly TaskLike[]): string[] {
  return [
    ...new Set(tasks.flatMap((t) => [t.unlockedBy, t.raisedBy, t.removedBy].filter((x) => !!x))),
  ] as string[];
}

/** "31.3%" from 0.3125. */
export const formatChance = (chance: number) => `${(chance * 100).toFixed(1)}%`;

/** "+2.4" percentage points; "0" for no visible change. */
export function formatChange(from: number | null, to: number | null): string {
  const points = ((to ?? 0) - (from ?? 0)) * 100;
  if (Math.abs(points) < 0.05) return '0';
  return `${points > 0 ? '+' : '−'}${Math.abs(points).toFixed(1)}`;
}
