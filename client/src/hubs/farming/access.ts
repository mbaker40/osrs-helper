/** Patch, teleport and bonus requirements against the player. Pure: no React, no store. */
import type { FarmingReqsFragment } from '../../gql/graphql';
import { skillName } from '../../lib/skills';

export type Reqs = Omit<FarmingReqsFragment, '__typename'>;

/** What the profile knows about the player. */
export interface Player {
  /** Null when the level is not known (never level 1). */
  levelOf: (skill: string) => number | null;
  quests: Readonly<Record<string, true>>;
  diaries: Readonly<Record<string, true>>;
}

export type Access =
  | { kind: 'usable' }
  /** `needs` is what the profile is short of. */
  | { kind: 'locked'; needs: string[] }
  /** `checks` is what the app cannot tell from the profile. */
  | { kind: 'unknown'; checks: string[] };

export const USABLE: Access = { kind: 'usable' };
export const NO_REQS: Reqs = { skills: [], quests: [], diaries: [], other: [] };

/** Everything listed is needed. An unticked quest or diary counts as not done. */
export function checkReqs(reqs: Reqs, player: Player): Access {
  const needs: string[] = [];
  const checks: string[] = [];
  for (const { skill, level } of reqs.skills) {
    const mine = player.levelOf(skill);
    if (mine == null) checks.push(`${skillName(skill)} ${level}`);
    else if (mine < level) needs.push(`${skillName(skill)} ${level}`);
  }
  for (const q of reqs.quests) {
    if (player.quests[q.name]) continue;
    // Only finished quests are ticked, so a started one cannot be seen.
    if (q.partial) checks.push(`${q.name} (started or part done)`);
    else needs.push(q.name);
  }
  for (const d of reqs.diaries) if (!player.diaries[d.id]) needs.push(d.name);
  checks.push(...reqs.other);
  if (needs.length) return { kind: 'locked', needs };
  return checks.length ? { kind: 'unknown', checks } : USABLE;
}

/** Both are needed. */
export function both(a: Access, b: Access): Access {
  if (a.kind === 'locked' || b.kind === 'locked')
    return {
      kind: 'locked',
      needs: [...new Set([a, b].flatMap((x) => (x.kind === 'locked' ? x.needs : [])))],
    };
  if (a.kind === 'usable') return b;
  if (b.kind === 'usable') return a;
  return { kind: 'unknown', checks: [...new Set([...a.checks, ...b.checks])] };
}

export const ACCESS_RANK: Readonly<Record<Access['kind'], number>> = {
  usable: 0,
  unknown: 1,
  locked: 2,
};

/** A patch can be used: its requirements, and a Farming level that can plant something in it. */
export const patchAccess = (
  patch: { requirements: Reqs; plantLevel: number },
  player: Player,
): Access =>
  checkReqs(
    {
      ...patch.requirements,
      skills: [
        ...patch.requirements.skills.filter((s) => s.skill !== 'farming'),
        {
          skill: 'farming',
          level: Math.max(
            patch.plantLevel,
            ...patch.requirements.skills.filter((s) => s.skill === 'farming').map((s) => s.level),
          ),
        },
      ],
    },
    player,
  );

/** Every requirement in words, for a table cell. */
export const reqWords = (reqs: Reqs): string[] => [
  ...reqs.skills.map((s) => `${skillName(s.skill)} ${s.level}`),
  ...reqs.quests.map((q) => (q.partial ? `${q.name} (started or part done)` : q.name)),
  ...reqs.diaries.map((d) => d.name),
  ...reqs.other,
];
