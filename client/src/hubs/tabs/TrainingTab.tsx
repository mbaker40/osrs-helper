import { useMemo } from 'react';
import { DataTable, Gp, Panel, type DataTableColumn } from '../../components';
import { bandProgress, bandStatus, currentBandIndex, formatHoursRange } from '../../lib/calc';
import { formatDate, formatNumber } from '../../lib/format';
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
  playerSkill,
  trackFor,
} from './shared';
import classes from './tabs.module.css';

type Step = NonNullable<SkillHub['guide']>['fast'][number];

/** The researched tracks as level bands, with the player's band marked. */
export default function TrainingTab({ hub, profile }: HubTabProps) {
  const id = hub.skill.id;
  const name = hub.skill.name;
  const me = playerSkill(profile, id);
  const hasTick = hasTickTrack(hub.guide);
  const track = trackFor(profile, id, hasTick);
  const trackLabel = TRACKS.find((t) => t.value === track)!.label;
  const steps = useMemo(
    () => [...(hub.guide?.[track] ?? [])].sort((a, b) => a.fromLevel - b.fromLevel),
    [hub.guide, track],
  );
  const hereIndex = me.known ? currentBandIndex(steps, me.level) : -1;
  const here = hereIndex >= 0 ? steps[hereIndex] : undefined;
  const inBand = here && me.level >= here.fromLevel;

  const columns = useMemo<DataTableColumn<Step>[]>(
    () => [
      {
        id: 'levels',
        header: 'Levels',
        accessor: (s) => s.fromLevel,
        render: (s) => {
          const status = me.known ? bandStatus(s, me.level) : null;
          return (
            <span className={classes.nowrap}>
              {s.fromLevel}–{s.toLevel}
              {s === here && inBand && (
                <span className={classes.marker}>
                  {' '}
                  <span aria-hidden="true">◀</span> You are here
                </span>
              )}
              {status === 'done' && <span className={classes.subline}>✓ Done</span>}
            </span>
          );
        },
      },
      {
        id: 'method',
        header: 'Method',
        accessor: (s) => s.method,
        render: (s) => <div className={classes.nameCell}>{s.method}</div>,
      },
      {
        id: 'xp',
        header: 'XP/hr',
        numeric: true,
        accessor: (s) => s.xpPerHourHigh ?? s.xpPerHourLow,
        render: (s) => (
          <span className={classes.nowrap}>
            {formatRate(s.xpPerHourLow, s.xpPerHourHigh) ?? '—'} {s.estimated && <EstMarker />}
          </span>
        ),
      },
      {
        id: 'gp',
        header: 'GP/hr',
        numeric: true,
        accessor: (s) => s.gpPerHour,
        render: (s) => <Gp value={s.gpPerHour} signed />,
      },
      {
        id: 'requirements',
        header: 'Requirements',
        render: (s) => (
          <div className={classes.wrapCell}>
            {s.requirements.length > 0 ? s.requirements.join('; ') : '—'}
          </div>
        ),
      },
      {
        id: 'notes',
        header: 'Notes',
        render: (s) => <div className={classes.wrapCell}>{s.notes || '—'}</div>,
      },
      {
        id: 'source',
        header: 'Source',
        render: (s) => <SourceLink href={s.sourceUrl} />,
      },
    ],
    [me.known, me.level, here, inBand],
  );

  if (!hub.guide) {
    return (
      <NotResearched
        title="No training guide yet"
        command={`Ask Claude: regenerate the ${name} guide`}
      />
    );
  }

  const progress =
    here && inBand ? bandProgress(here, me.floorXp, here.xpPerHourLow, here.xpPerHourHigh) : null;
  const hours = progress ? formatHoursRange(progress.hoursLow, progress.hoursHigh) : null;

  return (
    <div className={classes.stack}>
      {!me.known && <LevelUnknownNotice skill={name} />}

      <div className={classes.toolbar}>
        <TrackSwitcher profile={profile} skillId={id} hasTick={hasTick} />
        <p className={`${classes.count} ${classes.toolbarEnd}`}>
          Editorial: researched, not generated from data. Written {formatDate(hub.guide.writtenAt)}.
        </p>
      </div>
      {track === 'tick' && (
        <p className={classes.muted}>
          Tick manipulation: faster than the Fast track where listed, but it takes constant,
          precise clicking. Only levels with a sourced tick method are listed.
        </p>
      )}

      {me.known && steps.length > 0 && (
        <Panel title="You are here" emphasis>
          {here && progress ? (
            <div className={classes.panelBody}>
              <div className={classes.method}>
                <h3>{here.method}</h3>
                <span className={classes.muted}>
                  levels {here.fromLevel}–{here.toLevel}
                </span>
              </div>
              <dl className={classes.facts}>
                <dt>XP left in this band</dt>
                <dd>
                  {formatNumber(progress.xpRemaining)}
                  {me.xp == null && <span className={classes.muted}> at most</span>}
                </dd>
                <dt>Time left in this band</dt>
                <dd>
                  {hours ?? <span className={classes.muted}>no XP/hr figure for this band</span>}{' '}
                  {hours && here.estimated && <EstMarker />}
                </dd>
              </dl>
            </div>
          ) : here ? (
            <p>
              Nothing in the {trackLabel} track covers level {me.level}. The next step starts at
              level {here.fromLevel}: <strong>{here.method}</strong>.
            </p>
          ) : (
            <p>You are past the last step of the {trackLabel} track.</p>
          )}
        </Panel>
      )}

      <DataTable
        // A different track is a different table: reset sorting with it.
        key={track}
        caption={`${name} ${trackLabel} track by level band`}
        columns={columns}
        rows={steps}
        rowKey={(s) => `${s.fromLevel}-${s.toLevel}-${s.method}`}
        rowState={(s) =>
          s === here && inBand
            ? 'selected'
            : me.known && bandStatus(s, me.level) === 'done'
              ? 'muted'
              : null
        }
        minWidth={1120}
        empty={
          <NotResearched
            title={`No ${trackLabel} track yet`}
            command={`Ask Claude: regenerate the ${name} guide`}
          />
        }
      />
    </div>
  );
}
