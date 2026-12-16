import { useState } from 'react';
import { Button, NativeSelect } from '@mantine/core';
import { notificationsSupported, useNow } from '../../app/useRunAlerts';
import { CheckIcon, InfoIcon, Panel, WikiLink } from '../../components';
import { formatNumber } from '../../lib/format';
import { skillName } from '../../lib/skills';
import {
  bestRunOption,
  formatDuration,
  runStatus,
  type Player,
  type RunStatus,
} from '../../lib/whatNext';
import { clearRun, startRun, type Profile } from '../../state/store';
import shared from '../pages.module.css';
import type { PlannerData } from './usePlanner';
import classes from './WhatNext.module.css';

type Run = PlannerData['planner']['runs'][number];

const timeOfDay = (d: Date) =>
  d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function StateLabel({ status }: { status: RunStatus }) {
  return (
    <span className={classes.runState} data-state={status.state}>
      {status.state === 'ready' ? <CheckIcon size={14} /> : <InfoIcon size={14} />}
      {status.state === 'ready' ? 'Ready' : status.state === 'growing' ? 'Growing' : 'Not started'}
    </span>
  );
}

function RunCard({
  run,
  level,
  timer,
  now,
}: {
  run: Run;
  level: number | null;
  timer: NonNullable<Profile['runs']>[string] | undefined;
  now: Date;
}) {
  const eligible = run.options.filter((o) => level != null && o.level <= level);
  const fallback = bestRunOption(run.options, level);
  const [choice, setChoice] = useState<string | null>(null);
  const selectedId = choice ?? timer?.option ?? fallback?.id ?? '';
  const selected = run.options.find((o) => o.id === selectedId) ?? fallback;
  const status = runStatus(timer, now);
  const timerOption = timer && run.options.find((o) => o.id === timer.option);
  const minLevel = run.options[0]?.level;

  return (
    <Panel title={run.name} headingLevel={3} layer={1} actions={<StateLabel status={status} />}>
      <div className={classes.runBody}>
        {status.state !== 'idle' && status.readyAt && (
          <p>
            {status.state === 'growing' ? (
              <>
                <span className={classes.countdown}>{formatDuration(status.remainingMs)}</span>{' '}
                <span className={shared.small}>
                  left · ready at {timeOfDay(status.readyAt)}
                  {timerOption ? ` · ${timerOption.name}` : ''}
                </span>
              </>
            ) : (
              <span className={shared.small}>
                Ready since {timeOfDay(status.readyAt)}
                {timerOption ? ` · ${timerOption.name}` : ''}
              </span>
            )}
          </p>
        )}
        {level == null ? (
          <p className={shared.note}>
            Your {skillName(run.skill)} level isn’t known. Fetch it to see what you can plant.
          </p>
        ) : eligible.length === 0 ? (
          <p className={shared.note}>
            Needs {skillName(run.skill)} {minLevel}; you have {level}.
          </p>
        ) : (
          <>
            <div className={classes.runActions}>
              <NativeSelect
                className={classes.runSelect}
                label={run.skill === 'hunter' ? 'Bird house' : 'Crop'}
                value={selected?.id ?? ''}
                onChange={(e) => setChoice(e.currentTarget.value)}
                data={eligible
                  .slice()
                  .reverse()
                  .map((o) => ({
                    value: o.id,
                    label: `${o.name} (level ${o.level}, ${formatDuration(o.minutes * 60_000)})`,
                  }))}
              />
              <Button
                onClick={() =>
                  selected &&
                  startRun(run.id, {
                    id: selected.id,
                    minutes: selected.minutes,
                    label: `${run.name} (${selected.name})`,
                  })
                }
                disabled={!selected}
              >
                {status.state === 'idle' ? 'Done: start timer' : 'Done again: restart'}
              </Button>
              {status.state !== 'idle' && (
                <Button variant="default" onClick={() => clearRun(run.id)}>
                  Clear
                </Button>
              )}
            </div>
            {selected && (
              <p className={shared.small}>
                {selected.xp != null
                  ? `${formatNumber(selected.xp)} ${skillName(run.skill)} XP per ${run.xpPer}. `
                  : ''}
                <WikiLink href={selected.wikiUrl}>{selected.name}</WikiLink> ·{' '}
                <WikiLink href={run.wikiUrl}>
                  {run.skill === 'hunter' ? 'Bird houses' : 'Patches'}
                </WikiLink>
              </p>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}

function AlertsControl() {
  const supported = notificationsSupported();
  const [permission, setPermission] = useState(() =>
    supported ? Notification.permission : 'denied',
  );
  if (!supported) {
    return <p className={shared.small}>This browser can’t show notifications.</p>;
  }
  if (permission === 'granted') {
    return (
      <p className={shared.small}>
        Browser alerts are on. They fire while a tab of this app is open, on any page.
      </p>
    );
  }
  if (permission === 'denied') {
    return (
      <p className={shared.small}>
        Notifications are blocked for this site. Allow them in your browser’s site settings to get
        alerts.
      </p>
    );
  }
  return (
    <div className={classes.controls}>
      <Button
        variant="default"
        onClick={() => void Notification.requestPermission().then(setPermission)}
      >
        Turn on browser alerts
      </Button>
      <span className={shared.small}>Alerts fire while a tab of this app is open.</span>
    </div>
  );
}

const ORDER: Record<RunStatus['state'], number> = { ready: 0, growing: 1, idle: 2 };

export function RunsTab({
  data,
  player,
  profile,
}: {
  data: PlannerData;
  player: Player;
  profile: Profile;
}) {
  const now = useNow();
  const runs = [...data.planner.runs].sort((a, b) => {
    const sa = runStatus(profile.runs?.[a.id], now);
    const sb = runStatus(profile.runs?.[b.id], now);
    return ORDER[sa.state] - ORDER[sb.state] || sa.remainingMs - sb.remainingMs;
  });

  return (
    <div className={shared.stack}>
      <p className={shared.note}>
        Do a run, then press Done to time the next one. Growth and fill times are from the Wiki;
        disease, compost and payments aren’t counted. Timers are saved with this profile.
      </p>
      <AlertsControl />
      {runs.length === 0 ? (
        <p className={shared.note}>No run data. Run the Farming and Hunter syncs on the server.</p>
      ) : (
        <div className={classes.runs}>
          {runs.map((r) => (
            <RunCard
              key={r.id}
              run={r}
              level={player.levels[r.skill] ?? null}
              timer={profile.runs?.[r.id]}
              now={now}
            />
          ))}
        </div>
      )}
    </div>
  );
}
