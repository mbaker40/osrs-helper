import { SKILLS } from '../lib/skills';
import { levelForXp, MAX_LEVEL } from '../lib/xp';
import type { Profile, SkillState } from '../state/store';

/** One skill of the active profile, as the Player pages show it. */
export interface SkillView {
  id: string;
  name: string;
  /**
   * False when nothing is known about the skill: never fetched, or unranked on the Hiscores and
   * not typed in. The store holds level 1 for these; the pages show "?" instead.
   */
  known: boolean;
  /** 1…99. 1 when unknown. */
  level: number;
  /** Null when the level was typed in (or is unknown). */
  xp: number | null;
  /** 100…126 once XP passes level 99; otherwise null. */
  virtualLevel: number | null;
}

export function isKnown(s: SkillState | undefined): boolean {
  return !!s && (!!s.manual || s.xp != null || s.rank != null || s.level > 1);
}

export function skillViews(profile: Profile): SkillView[] {
  return SKILLS.map(({ id, name }) => {
    const s = profile.skills[id];
    const known = isKnown(s);
    const xp = known ? (s?.xp ?? null) : null;
    const virtual = xp != null ? levelForXp(xp, { virtual: true }) : 0;
    return {
      id,
      name,
      known,
      level: known ? s!.level : 1,
      xp,
      virtualLevel: virtual > MAX_LEVEL ? virtual : null,
    };
  });
}

/** Levels keyed by skill id; null where unknown. For requirement checks. */
export function knownLevels(profile: Profile): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const s of skillViews(profile)) out[s.id] = s.known ? s.level : null;
  return out;
}
