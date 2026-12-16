import { useMemo } from 'react';
import { Link } from 'react-router';
import { NumberInput, SimpleGrid, Skeleton } from '@mantine/core';
import { ErrorState, Gp, Level, Panel, StatTile, describeLoadError } from '../../components';
import { skillPath } from '../../app/navigation';
import { currentBandIndex, formatHours } from '../../lib/calc';
import { abbreviateGp, formatNumber } from '../../lib/format';
import { currentBand, hoursBetween, useEfficiencyRates } from '../../lib/rates';
import { MAX_LEVEL, MAX_XP, levelForXp, progressToNext, xpForLevel } from '../../lib/xp';
import { goalFor, updateProfile } from '../../state/store';
import type { HubTabProps, SkillHub } from '../types';
import {
  EstMarker,
  LevelUnknownNotice,
  NotResearched,
  SourceLink,
  TRACKS,
  TrackSwitcher,
  formatRate,
  hasTickTrack,
  levelOf,
  playerSkill,
  trackFor,
  type PlayerSkill,
} from './shared';
import classes from './tabs.module.css';

type Step = NonNullable<SkillHub['guide']>['fast'][number];

function StepFacts({ step }: { step: Step }) {
  const rate = formatRate(step.xpPerHourLow, step.xpPerHourHigh);
  return (
    <dl className={classes.facts}>
      <dt>Levels</dt>
      <dd>
        {step.fromLevel}–{step.toLevel}
      </dd>
      <dt>XP/hr</dt>
      <dd>
        {rate ?? <span className={classes.muted}>no figure</span>} {step.estimated && <EstMarker />}
      </dd>
      <dt>GP/hr</dt>
      <dd>
        <Gp value={step.gpPerHour} signed />
      </dd>
    </dl>
  );
}

function DoThisNow({ hub, profile, me }: HubTabProps & { me: PlayerSkill }) {
  const id = hub.skill.id;
  const name = hub.skill.name;
  const hasTick = hasTickTrack(hub.guide);
  const track = trackFor(profile, id, hasTick);
  const trackLabel = TRACKS.find((t) => t.value === track)!.label;
  const steps = hub.guide?.[track] ?? [];
  const index = currentBandIndex(steps, me.level);
  // Past every band (level 99 and still training): the last band is still the method to use.
  const past = index < 0 && steps.length > 0;
  const step = past
    ? [...steps].sort((a, b) => b.toLevel - a.toLevel || b.fromLevel - a.fromLevel)[0]
    : steps[index];
  const next = step
    ? steps.filter((s) => s.fromLevel >= step.toLevel).sort((a, b) => a.fromLevel - b.fromLevel)[0]
    : undefined;
  // Combat hubs may have methods but no guide yet: fall back to the quickest usable method.
  const bestMethod = !hub.guide
    ? [...hub.combatMethods]
        .filter((m) => m.fromLevel <= me.level)
        .sort(
          (a, b) =>
            (b.xpPerHourHigh ?? b.xpPerHourLow ?? 0) - (a.xpPerHourHigh ?? a.xpPerHourLow ?? 0),
        )[0]
    : undefined;

  return (
    <Panel
      title="Do this now"
      emphasis
      actions={hub.guide ? <TrackSwitcher profile={profile} skillId={id} hasTick={hasTick} /> : undefined}
    >
      {!hub.guide ? (
        bestMethod ? (
          <div className={classes.panelBody}>
            <div className={classes.method}>
              <h3>{bestMethod.name}</h3>
              {bestMethod.estimated && <EstMarker />}
            </div>
            <dl className={classes.facts}>
              <dt>XP/hr</dt>
              <dd>{formatRate(bestMethod.xpPerHourLow, bestMethod.xpPerHourHigh) ?? '—'}</dd>
              <dt>GP/hr</dt>
              <dd>
                <Gp value={bestMethod.gpPerHour} signed />
              </dd>
            </dl>
            {bestMethod.notes && <p>{bestMethod.notes}</p>}
            <p className={classes.muted}>
              Highest XP/hr method you meet the level for.{' '}
              <Link to={skillPath(id, 'methods')}>All methods</Link>
            </p>
          </div>
        ) : (
          <NotResearched
            title="No training guide yet"
            command={`Ask Claude: regenerate the ${name} guide`}
          />
        )
      ) : !step ? (
        <p className={classes.muted}>
          The {trackLabel} track has no steps for {name}. Try another track.
        </p>
      ) : (
        <div className={classes.panelBody}>
          <div className={classes.method}>
            <h3>{step.method}</h3>
            {me.level < step.fromLevel && (
              <span className={classes.muted}>starts at level {step.fromLevel}</span>
            )}
            {past && (
              <span className={classes.muted}>
                last step of the track: you have reached level {step.toLevel}
              </span>
            )}
          </div>
          <StepFacts step={step} />
          {step.requirements.length > 0 && (
            <div>
              <h4>Requirements</h4>
              <ul className={classes.bulletList}>
                {step.requirements.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          {step.notes && <p className="prose">{step.notes}</p>}
          <p className={classes.method}>
            <SourceLink href={step.sourceUrl} />
            <Link to={skillPath(id, 'training')}>Whole {trackLabel} track</Link>
          </p>
          {next && (
            <p className={classes.muted}>
              Next, at level {next.fromLevel}: <strong>{next.method}</strong>
              {formatRate(next.xpPerHourLow, next.xpPerHourHigh) &&
                ` (${formatRate(next.xpPerHourLow, next.xpPerHourHigh)} XP/hr)`}
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}

function TimeToGoal({ hub, profile, me, goal }: HubTabProps & { me: PlayerSkill; goal: number }) {
  const rates = useEfficiencyRates(profile.accountType);
  const bands = rates.bySkill[hub.skill.id];
  const title = `Time to level ${goal}`;
  if (rates.loading && !bands) {
    return (
      <Panel title={title}>
        <div aria-busy="true" aria-label="Loading Wise Old Man rates" className={classes.panelBody}>
          <Skeleton height={40} width="40%" />
          <Skeleton height={12} />
          <Skeleton height={12} width="70%" />
        </div>
      </Panel>
    );
  }
  if (rates.error && !bands) {
    return (
      <Panel title={title}>
        <ErrorState
          compact
          headingLevel={3}
          title="Wise Old Man rates didn't load"
          error={describeLoadError(rates.error)}
        />
      </Panel>
    );
  }
  // Wise Old Man has no rates for some skills (Magic, Hitpoints, Fletching): show nothing.
  if (!bands || bands.length === 0) return null;
  const goalXp = xpForLevel(goal);
  const hours = hoursBetween(bands, me.floorXp, goalXp);
  const band = currentBand(bands, me.floorXp);
  return (
    <Panel title={title}>
      <div className={classes.panelBody}>
        {!me.known ? (
          <p className={classes.muted}>Set your level to see a time estimate.</p>
        ) : me.floorXp >= goalXp ? (
          <p>
            <span className={classes.kpi}>Goal reached</span>
          </p>
        ) : hours == null ? (
          <p className={classes.muted}>No rate is known for part of this range.</p>
        ) : (
          <p>
            <span className={classes.kpi}>{formatHours(hours)}</span>
            {me.xp == null && <span className={classes.muted}> at most (exact XP not known)</span>}
          </p>
        )}
        <p className={classes.muted}>
          At Wise Old Man <strong>max-efficiency</strong> rates: the fastest known method at every
          XP bracket, played without breaks. Most play is slower.
        </p>
        {band && me.known && me.floorXp < MAX_XP && (
          <dl className={classes.facts}>
            <dt>Method at your XP</dt>
            <dd>{band.description}</dd>
            <dt>XP/hr</dt>
            <dd>{abbreviateGp(band.rate)}</dd>
          </dl>
        )}
      </div>
    </Panel>
  );
}

export default function OverviewTab({ hub, profile }: HubTabProps) {
  const id = hub.skill.id;
  const name = hub.skill.name;
  const me = playerSkill(profile, id);
  const goal = goalFor(profile, id);
  const goalXp = xpForLevel(goal);
  const isVirtual = me.xp != null && me.xp >= xpForLevel(MAX_LEVEL);
  const shownLevel = isVirtual ? levelForXp(me.xp!, { virtual: true }) : me.level;
  const progress = progressToNext(me.floorXp, { virtual: isVirtual });
  const toGoal = Math.max(0, goalXp - me.floorXp);

  const unlocks = useMemo(() => {
    const rows =
      hub.variant === 'COMBAT'
        ? hub.combatMethods.map((m) => ({ level: m.fromLevel, name: m.name, detail: m.style }))
        : hub.actions.map((a) => ({ level: a.level, name: a.name, detail: a.category }));
    const seen = new Set<string>();
    return rows
      .filter((r) => r.level > me.level)
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
      .filter((r) => (seen.has(r.name) ? false : (seen.add(r.name), true)))
      .slice(0, 5);
  }, [hub, me.level]);

  const questsBlocked = hub.quests.filter(
    (q) => !profile.quests[q.name] && q.skillReqs.some((r) => r.skill === id && r.level > me.level),
  ).length;
  const questsNeeding = hub.quests.filter((q) => q.skillReqs.some((r) => r.skill === id)).length;
  const moneyNow = hub.moneyMakers.filter((m) =>
    m.skillReqs.every((r) => levelOf(profile, r.skill) >= r.level),
  ).length;

  return (
    <div className={classes.stack}>
      {!me.known && <LevelUnknownNotice skill={name} />}

      <div className={classes.toolbar}>
        <NumberInput
          label="Goal level"
          aria-label={`${name} goal level`}
          w={112}
          min={2}
          max={MAX_LEVEL}
          allowDecimal={false}
          clampBehavior="strict"
          value={goal}
          onChange={(v) => {
            const n = Number(v);
            if (v !== '' && Number.isInteger(n) && n >= 2 && n <= MAX_LEVEL && n !== goal) {
              updateProfile((p) => ({ goals: { ...p.goals, [id]: n } }));
            }
          }}
        />
      </div>

      <SimpleGrid cols={{ base: 2, md: 4 }} spacing="md">
        <StatTile
          label={isVirtual ? 'Virtual level' : 'Level'}
          value={me.known ? shownLevel : '—'}
          hint={
            !me.known
              ? 'Not known'
              : isVirtual
                ? `Real level ${MAX_LEVEL}`
                : profile.skills[id]?.manual
                  ? 'Typed in'
                  : undefined
          }
        />
        <StatTile
          label="XP"
          value={me.xp != null ? formatNumber(me.xp) : '—'}
          hint={
            me.xp == null
              ? me.known
                ? `At least ${formatNumber(me.floorXp)}`
                : 'Not known'
              : undefined
          }
        />
        <StatTile
          label={
            progress.nextLevel != null ? `XP to level ${progress.nextLevel}` : 'XP to next level'
          }
          value={
            !me.known ? '—' : progress.nextLevel == null ? 'Max' : formatNumber(progress.remaining)
          }
          hint={
            me.known && me.xp == null && progress.nextLevel != null
              ? 'At most: exact XP not known'
              : undefined
          }
        />
        <StatTile
          label={`XP to level ${goal}`}
          value={!me.known ? '—' : toGoal === 0 ? 'Done' : formatNumber(toGoal)}
          hint={
            me.known && toGoal > 0
              ? `${Math.floor((Math.min(me.floorXp, goalXp) / goalXp) * 100)}% of the way${me.xp == null ? ' (at least)' : ''}`
              : undefined
          }
        />
      </SimpleGrid>

      <div className={classes.columns}>
        <DoThisNow hub={hub} profile={profile} me={me} />
        <div className={classes.stack}>
          <TimeToGoal hub={hub} profile={profile} me={me} goal={goal} />

          <Panel title="Next unlocks">
            {unlocks.length === 0 ? (
              <p className={classes.muted}>
                {(hub.variant === 'COMBAT' ? hub.combatMethods : hub.actions).length === 0
                  ? hub.variant === 'COMBAT'
                    ? 'No methods have been researched for this skill yet.'
                    : 'No actions are listed for this skill.'
                  : `Nothing left to unlock: you have the level for everything listed.`}
              </p>
            ) : (
              <ul className={classes.plainList}>
                {unlocks.map((u) => (
                  <li key={u.name} className={classes.unlock}>
                    <Level level={u.level} />
                    <span>
                      {u.name}
                      <span className={classes.subline}>
                        {u.detail}
                        {me.known &&
                          ` · ${u.level - me.level} level${u.level - me.level === 1 ? '' : 's'} to go`}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {unlocks.length > 0 && (
              <p className={classes.linkRow}>
                <Link to={skillPath(id, hub.variant === 'COMBAT' ? 'methods' : 'actions')}>
                  {hub.variant === 'COMBAT' ? 'All methods' : 'All actions'}
                </Link>
              </p>
            )}
          </Panel>

          <Panel title="Also in this hub">
            <ul className={classes.plainList}>
              <li className={classes.linkRow}>
                <strong>{me.known ? questsBlocked : questsNeeding}</strong>
                <Link to={skillPath(id, 'quests')}>
                  {me.known
                    ? `quest${questsBlocked === 1 ? ' needs' : 's need'} a higher ${name} level than yours`
                    : `quest${questsNeeding === 1 ? ' needs' : 's need'} a ${name} level`}
                </Link>
              </li>
              <li className={classes.linkRow}>
                <strong>{me.known ? moneyNow : hub.moneyMakers.length}</strong>
                <Link to={skillPath(id, 'money')}>
                  {me.known
                    ? `money maker${moneyNow === 1 ? '' : 's'} you meet every requirement for`
                    : `money maker${hub.moneyMakers.length === 1 ? ' needs' : 's need'} ${name}`}
                </Link>
              </li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
