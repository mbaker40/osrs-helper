import type { ReactNode } from 'react';
import { SegmentedControl } from '@mantine/core';
import {
  CheckIcon,
  CloseIcon,
  EmptyState,
  InfoIcon,
  Level,
  SkillIcon,
  WikiLink,
} from '../../components';
import { abbreviateGp } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { xpForLevel } from '../../lib/xp';
import { updateProfile, type Profile, type Track } from '../../state/store';
import classes from './tabs.module.css';

/* ---------- the player's state for one skill ---------- */

export interface PlayerSkill {
  level: number;
  /** Exact XP, or null when only the level is known (typed in) or nothing is. */
  xp: number | null;
  /** XP to calculate from: the exact figure, or the least XP the level can have. */
  floorXp: number;
  /** False for a profile that has never had this level fetched or typed: it is not "level 1". */
  known: boolean;
}

export function playerSkill(profile: Profile, skillId: string): PlayerSkill {
  const s = profile.skills[skillId] ?? { level: 1, xp: null, rank: null };
  return {
    level: s.level,
    xp: s.xp,
    floorXp: s.xp ?? xpForLevel(s.level),
    known: s.xp != null || s.level > 1 || !!s.manual,
  };
}

export const levelOf = (profile: Profile, skillId: string): number =>
  profile.skills[skillId]?.level ?? 1;

/** Shown wherever a tab would otherwise pretend the player is level 1. */
export function LevelUnknownNotice({ skill }: { skill: string }) {
  return (
    <p className={classes.notice} role="note">
      <InfoIcon className={classes.noticeIcon} />
      <span>
        Your {skill} level is not known yet, so nothing here is matched to it. Use{' '}
        <strong>Fetch levels</strong> in the top bar, or type it into <strong>Your level</strong>{' '}
        above.
      </span>
    </p>
  );
}

/* ---------- training track ---------- */

export const TRACKS: { value: Track; label: string }[] = [
  { value: 'fast', label: 'Fast' },
  { value: 'afk', label: 'AFK' },
  { value: 'profit', label: 'Profit' },
  { value: 'tick', label: 'Tick' },
];

/** The tick track is offered only when the guide has one; a saved choice of it falls back to fast. */
export const trackFor = (profile: Profile, skillId: string, hasTick: boolean): Track => {
  const t = profile.track[skillId] ?? 'fast';
  return t === 'tick' && !hasTick ? 'fast' : t;
};

export const hasTickTrack = (guide: { tick?: readonly unknown[] } | null | undefined) =>
  (guide?.tick?.length ?? 0) > 0;

export function TrackSwitcher({
  profile,
  skillId,
  hasTick,
}: {
  profile: Profile;
  skillId: string;
  hasTick: boolean;
}) {
  return (
    <SegmentedControl
      aria-label="Training track"
      data={hasTick ? TRACKS : TRACKS.filter((t) => t.value !== 'tick')}
      value={trackFor(profile, skillId, hasTick)}
      onChange={(v) => updateProfile((p) => ({ track: { ...p.track, [skillId]: v as Track } }))}
    />
  );
}

/* ---------- small display helpers ---------- */

/** "45k–60k", or one figure; null when the guide gives no rate. Unit goes in the header. */
export function formatRate(low: number | null | undefined, high: number | null | undefined) {
  const a = low ?? high;
  const b = high ?? low;
  if (a == null || b == null) return null;
  const lo = abbreviateGp(Math.min(a, b));
  const hi = abbreviateGp(Math.max(a, b));
  return lo === hi ? lo : `${lo}–${hi}`;
}

/** Marks a researched figure that is an estimate, in text (not colour) with a spoken expansion. */
export function EstMarker() {
  return (
    <span className={classes.est} title="Estimated: not a wiki or measured figure">
      <span aria-hidden="true">est.</span>
      <span className="visually-hidden">estimated</span>
    </span>
  );
}

/** Status as icon + words, so it never relies on colour. */
export function Status({
  tone,
  children,
}: {
  tone: 'success' | 'danger' | 'neutral' | 'info';
  children: ReactNode;
}) {
  return (
    <span className={classes.status} data-tone={tone}>
      {tone === 'success' ? (
        <CheckIcon size={12} />
      ) : tone === 'danger' ? (
        <CloseIcon size={12} />
      ) : (
        <InfoIcon size={12} />
      )}
      <span>{children}</span>
    </span>
  );
}

/** Skill requirements as icon + level, each ticked or crossed against the profile. */
export function SkillReqs({
  reqs,
  profile,
  empty = '—',
}: {
  reqs: readonly { skill: string; level: number; boostable?: boolean }[];
  profile: Profile;
  empty?: ReactNode;
}) {
  if (reqs.length === 0) return <>{empty}</>;
  return (
    <span className={classes.reqs}>
      {reqs.map((r) => (
        <span key={r.skill} className={classes.req}>
          <SkillIcon skill={r.skill} />
          <Level level={r.level} met={levelOf(profile, r.skill) >= r.level} variant="inline" />
          {r.boostable && (
            <span className={classes.est} title={`${skillName(r.skill)} can be boosted for this`}>
              <span aria-hidden="true">b</span>
              <span className="visually-hidden">boostable</span>
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

export function SourceLink({ href }: { href: string }) {
  return (
    <span className={classes.nowrap}>
      <WikiLink href={href}>Source</WikiLink>
    </span>
  );
}

/** The "no editorial content yet" state for guides and combat methods. */
export function NotResearched({ title, command }: { title: string; command: string }) {
  return (
    <EmptyState
      title={title}
      headingLevel={3}
      description={
        <>
          <p>
            This part is researched and written by hand, not generated from wiki data. To add it:
          </p>
          <p className={classes.command}>
            <code>{command}</code>
          </p>
        </>
      }
    />
  );
}
