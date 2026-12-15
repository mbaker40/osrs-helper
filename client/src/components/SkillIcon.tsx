import { useState } from 'react';
import { skillName } from '../lib/skills';
import classes from './SkillIcon.module.css';

/** Native size of the skill icons in public/icons/skills. */
export const SKILL_ICON_PX = 23;

export interface SkillIconProps {
  /** Skill id, e.g. "mining". The image is /icons/skills/<id>.png. */
  skill: string;
  /** Integer multiple of the 23px native size, so pixels stay square. */
  scale?: 1 | 2 | 3 | 4;
  /**
   * Alt text. Defaults to the skill's name; pass "" when the name is written right next to the
   * icon, so it is not read twice.
   */
  alt?: string;
}

/** A skill's icon, pixel-perfect at 23px × scale. Falls back to the skill's initial if missing. */
export function SkillIcon({ skill, scale = 1, alt }: SkillIconProps) {
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const size = SKILL_ICON_PX * scale;
  const text = alt ?? skillName(skill);
  if (failedFor === skill) {
    return (
      <span
        className={classes.fallback}
        style={{ width: size, height: size }}
        role={text ? 'img' : undefined}
        aria-label={text || undefined}
        aria-hidden={text ? undefined : true}
      >
        {skill.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      className={classes.icon}
      src={`/icons/skills/${skill}.png`}
      width={size}
      height={size}
      alt={text}
      decoding="async"
      onError={() => setFailedFor(skill)}
    />
  );
}
