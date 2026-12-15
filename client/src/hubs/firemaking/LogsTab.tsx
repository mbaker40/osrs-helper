import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { FiremakingLogsQuery as LogsData } from '../../gql/graphql';
import { FiremakingLogsQuery } from '../../graphql/firemaking';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './firemaking.module.css';
import { bestLog, logGpPerXp, planLogs } from './logs';
import { GoalInput, NotSynced, TabSkeleton } from './Shared';

type Log = LogsData['firemakingHub']['logs']['logs'][number];

const hours = (n: number) =>
  n < 0.1 ? '<0.1' : n.toLocaleString('en-GB', { maximumFractionDigits: n < 10 ? 1 : 0 });

const columns = (level: number | null): DataTableColumn<Log>[] => [
  {
    id: 'name',
    header: 'Log',
    render: (l) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={l.wikiUrl}>{l.name}</WikiLink>
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Firemaking level',
    numeric: true,
    sortable: true,
    accessor: (l) => l.level,
    render: (l) => (
      <Level level={l.level} met={level == null ? undefined : level >= l.level} variant="inline" />
    ),
  },
  { id: 'xp', header: 'XP per log', numeric: true, sortable: true, accessor: (l) => l.xp },
  {
    id: 'price',
    header: 'Price (gp)',
    numeric: true,
    sortable: true,
    accessor: (l) => l.price?.high,
    render: (l) => <Gp value={l.price?.high} full />,
  },
  {
    id: 'gpPerXp',
    header: 'Cost (gp/XP)',
    numeric: true,
    sortable: true,
    accessor: logGpPerXp,
    render: (l) => <Gp value={logGpPerXp(l)} decimals={2} />,
  },
  {
    id: 'campfireLow',
    header: 'Campfire, low effort (XP/hr)',
    numeric: true,
    sortable: true,
    accessor: (l) => l.campfireXpPerHourLow,
    render: (l) => (l.campfireXpPerHourLow == null ? '—' : formatNumber(l.campfireXpPerHourLow)),
  },
  {
    id: 'campfireHigh',
    header: 'Campfire, tended at once (XP/hr)',
    numeric: true,
    sortable: true,
    accessor: (l) => l.campfireXpPerHourHigh,
    render: (l) => (l.campfireXpPerHourHigh == null ? '—' : formatNumber(l.campfireXpPerHourHigh)),
  },
];

/** Firemaking → Log burning costs: what each log costs per XP, and logs to a goal level. */
export default function LogsTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'firemaking');
  const level = me.known ? me.level : null;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(FiremakingLogsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.firemakingHub.logs;
  const cols = useMemo(() => columns(level), [level]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The log list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the log list" tiles={3} />
    );
  }
  const logs = data.logs;
  if (logs.length === 0) return <NotSynced title="No log data yet" what="The log list is" />;

  const log = logs.find((l) => l.id === pickedId) ?? bestLog(logs, level) ?? logs[0]!;
  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const goals = [...new Set([goal, MAX_LEVEL])];
  const plan = planLogs(me.floorXp, goal, log);
  const locked = level != null && level < log.level;

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Firemaking" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the log list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Logs to a goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Log"
              data={logs.map((l) => ({ value: l.id, label: `${l.name} (level ${l.level})` }))}
              value={log.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <GoalInput goal={goal} onChange={setTypedGoal} />
          </div>
          <div className={classes.tiles}>
            {goals.map((g) => {
              const p = planLogs(me.floorXp, g, log);
              return (
                <StatTile
                  key={g}
                  label={`Logs to level ${g}`}
                  value={level == null ? '—' : p.logs === 0 ? 'Done' : formatNumber(p.logs)}
                  hint={
                    level == null ? (
                      'Your Firemaking level is not known'
                    ) : p.logs === 0 ? (
                      'You already have the XP'
                    ) : (
                      <>
                        {formatNumber(p.xpNeeded)} XP · cost: <Gp value={p.cost} unit />
                      </>
                    )
                  }
                />
              );
            })}
            <StatTile
              label={`Campfire time to ${goal}`}
              value={
                level == null || plan.campfireHoursHigh == null
                  ? '—'
                  : plan.logs === 0
                    ? 'Done'
                    : hours(plan.campfireHoursHigh)
              }
              unit={level != null && plan.campfireHoursHigh && plan.logs > 0 ? 'hours' : undefined}
              hint={
                plan.campfireHoursLow == null
                  ? 'The Wiki gives no campfire rate for this log'
                  : level != null && plan.logs > 0
                    ? `Low effort; ${hours(plan.campfireHoursLow)} if you tend it at once each time`
                    : undefined
              }
            />
          </div>
          {locked && (
            <p>
              <Status tone="danger">
                Needs Firemaking {log.level}; you have {level}
              </Status>
            </p>
          )}
          {level != null && me.xp == null && (
            <p className={tabClasses.count}>
              Exact XP not known: counted from the start of level {me.level}.
            </p>
          )}
        </div>
      </Panel>

      <Panel title="Every log">
        <div className={tabClasses.panelBody}>
          {data.campfireLogsPerHourLow != null && data.campfireLogsPerHourHigh != null && (
            <p className={classes.lead}>
              A Forester’s Campfire gives the same XP per log. It burns about{' '}
              {formatNumber(data.campfireLogsPerHourLow)} logs an hour with little effort, or{' '}
              {formatNumber(data.campfireLogsPerHourHigh)} if you tend it at once each time.
            </p>
          )}
          <p className={tabClasses.count}>
            {logs.length} logs
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Prices are the
            latest buy prices; a dash means it is not sold on the Grand Exchange or has no price
          </p>
          <DataTable
            caption="Burnable logs"
            columns={cols}
            rows={logs}
            rowKey={(l) => l.id}
            rowState={(l) => (l.id === log.id ? 'selected' : null)}
            onRowClick={(l) => setPickedId(l.id)}
            minWidth={960}
          />
        </div>
      </Panel>
    </div>
  );
}
