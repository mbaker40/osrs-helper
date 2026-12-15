import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, NumberInput, Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Panel,
  StatTile,
  type DataTableColumn,
} from '../../components';
import type { SlayerPointsQuery as PointsData } from '../../gql/graphql';
import { SlayerPointsQuery } from '../../graphql/slayer';
import { formatDate, formatNumber } from '../../lib/format';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  basePoints,
  MAX_TASKS,
  pointsForTask,
  strategiesFor,
  tasksToGoal,
  type PointPlan,
  type Strategy,
} from './points';
import { rewardSummary } from './rewards';
import { NotSynced, TabSkeleton } from './Shared';
import classes from './slayer.module.css';

type Points = PointsData['slayerHub']['points'];
type Milestone = Points['milestones'][number];
type PointMaster = Points['masters'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};
const MAX_POINTS = 100_000;

interface PlanRow {
  strategy: Strategy;
  plan: PointPlan | null;
}

const PLAN_COLUMNS: DataTableColumn<PlanRow>[] = [
  {
    id: 'strategy',
    header: 'Where the tasks come from',
    render: (r) => <div className={tabClasses.wrapCell}>{r.strategy.label}</div>,
  },
  {
    id: 'tasks',
    header: 'Tasks',
    numeric: true,
    sortable: true,
    accessor: (r) => r.plan?.tasks,
  },
  {
    id: 'split',
    header: 'Split',
    render: (r) => (
      <div className={tabClasses.wrapCell}>
        {r.plan?.byMaster.map((m) => `${formatNumber(m.tasks)} ${m.master}`).join(', ') || '—'}
      </div>
    ),
  },
  { id: 'earned', header: 'Points earned', numeric: true, accessor: (r) => r.plan?.earned },
  {
    id: 'average',
    header: 'Points per task',
    numeric: true,
    render: (r) => (r.plan?.tasks ? (r.plan.earned / r.plan.tasks).toFixed(1) : '—'),
  },
];

function milestoneColumns(milestones: readonly Milestone[]): DataTableColumn<PointMaster>[] {
  const cell = (m: PointMaster, multiplier: number) =>
    m.modifierMax != null
      ? `0–${m.modifierMax}`
      : m.diaryPoints != null
        ? `${formatNumber(m.points * multiplier)} (${formatNumber(m.diaryPoints * multiplier)})`
        : formatNumber(m.points * multiplier);
  return [
    {
      id: 'name',
      header: 'Master',
      render: (m) => (
        <div className={tabClasses.nameCell}>
          {m.name}
          {m.diary && <span className={tabClasses.subline}>Brackets: {m.diary.name}</span>}
          {m.streak === 'own' && <span className={tabClasses.subline}>Has a separate streak</span>}
          {m.streak === 'none' && (
            <span className={tabClasses.subline}>Only with a points modifier; no streak</span>
          )}
        </div>
      ),
    },
    { id: 'base', header: 'Points per task', numeric: true, render: (m) => cell(m, 1) },
    ...milestones.map((s): DataTableColumn<PointMaster> => ({
      id: `every-${s.every}`,
      header: `Every ${formatNumber(s.every)}th`,
      numeric: true,
      render: (m) => cell(m, s.multiplier),
    })),
  ];
}

function WholeNumber({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <NumberInput
      label={label}
      w={144}
      min={0}
      max={max}
      allowDecimal={false}
      allowNegative={false}
      clampBehavior="strict"
      thousandSeparator=","
      value={value}
      onChange={(v) => {
        const n = Number(v);
        if (v !== '' && Number.isInteger(n) && n >= 0 && n <= max) onChange(n);
      }}
    />
  );
}

/** Slayer → Points planner: tasks to a points goal, by which masters they come from. */
export default function PointsTab({ profile }: HubTabProps) {
  const ticks = profile.done.slayer ?? NO_TICKS;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);
  const [typedDiary, setTypedDiary] = useState<Readonly<Record<string, boolean>>>({});

  const q = useQuery(SlayerPointsQuery, { fetchPolicy: 'cache-and-network' });
  const hub = (q.data ?? q.previousData)?.slayerHub;
  const data = hub?.points;
  const milestoneCols = useMemo(() => milestoneColumns(data?.milestones ?? []), [data]);

  // Turael and Spria give no points, and Mortimer only through a modifier.
  const choices = data?.masters.filter((m) => m.points > 0) ?? [];
  const master =
    choices.find((m) => m.id === pickedId) ?? choices.find((m) => m.id === 'duradel') ?? choices[0];
  const diaryDone = master?.diary
    ? (typedDiary[master.id] ?? !!profile.diaries[master.diary.id])
    : false;
  const unlocks = rewardSummary(hub?.rewards.rewards ?? [], 'unlock', ticks).pointsNeeded;
  const extensions = rewardSummary(hub?.rewards.rewards ?? [], 'extend', ticks).pointsNeeded;
  const goal = typedGoal ?? unlocks + extensions;

  const rows = useMemo((): PlanRow[] => {
    if (!data || !master || data.tasksWithoutPoints == null) return [];
    const rules = { tasksWithoutPoints: data.tasksWithoutPoints, milestones: data.milestones };
    return strategiesFor(master, basePoints(master, diaryDone), data.masters).map((strategy) => ({
      strategy,
      plan: tasksToGoal(strategy, streak, points, goal, rules),
    }));
  }, [data, master, diaryDone, streak, points, goal]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The points planner didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the points planner" tiles={3} />
    );
  }
  if (!master || data.tasksWithoutPoints == null)
    return <NotSynced title="No Slayer point data yet" what="The reward point table" />;

  const base = basePoints(master, diaryDone);
  const rules = { tasksWithoutPoints: data.tasksWithoutPoints, milestones: data.milestones };
  const smallest = Math.min(...data.milestones.map((m) => m.every));
  const nextBonus = (Math.floor(streak / smallest) + 1) * smallest;
  const all = rows[0]?.plan;

  return (
    <div className={tabClasses.stack}>
      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the points planner"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Tasks to a goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Best master you use"
              data={choices.map((m) => ({ value: m.id, label: m.name }))}
              value={master.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <WholeNumber
              label="Tasks in a row"
              value={streak}
              max={MAX_TASKS}
              onChange={setStreak}
            />
            <WholeNumber label="Points now" value={points} max={MAX_POINTS} onChange={setPoints} />
            <WholeNumber
              label="Points goal"
              value={goal}
              max={MAX_POINTS}
              onChange={setTypedGoal}
            />
            {master.diary && (
              <Checkbox
                className={classes.tick}
                label={`${master.diary.name} done`}
                checked={diaryDone}
                onChange={(e) => {
                  const on = e.currentTarget.checked;
                  setTypedDiary((d) => ({ ...d, [master.id]: on }));
                }}
              />
            )}
          </div>
          <div className={classes.tiles}>
            <StatTile
              label={`All from ${master.name}`}
              value={points >= goal ? 'Done' : all ? formatNumber(all.tasks) : '—'}
              unit={points < goal && all ? 'tasks' : undefined}
              hint={
                points >= goal
                  ? 'You already have the points'
                  : `${formatNumber(goal - points)} points to go`
              }
            />
            <StatTile
              label={`Next bonus: task ${formatNumber(nextBonus)}`}
              value={formatNumber(pointsForTask(nextBonus, base, rules))}
              unit="points"
              hint={`${nextBonus - streak} task${nextBonus - streak === 1 ? '' : 's'} from now, from ${master.name}`}
            />
            <StatTile
              label="Unticked rewards"
              value={formatNumber(unlocks + extensions)}
              unit="points"
              hint={`Unlocks ${formatNumber(unlocks)}, extensions ${formatNumber(extensions)}`}
            />
          </div>
          <p className={classes.lead}>
            The first {data.tasksWithoutPoints} tasks of a streak give no points. Swapping a task at
            Turael sets the streak back to 0.
            {master.streak === 'own' &&
              ` ${master.name} counts a separate streak, so it cannot be mixed with other masters.`}
          </p>
          <DataTable
            caption="Tasks needed by strategy"
            columns={PLAN_COLUMNS}
            rows={points >= goal ? [] : rows}
            rowKey={(r) => r.strategy.id}
            minWidth={800}
            empty={
              <EmptyState
                headingLevel={3}
                title="Goal reached"
                description="Raise the points goal to plan more tasks."
              />
            }
          />
          <p className={tabClasses.count}>
            Fewest tasks is not fastest: Turael’s tasks are much shorter. Blocks and skips cost
            extra.
          </p>
        </div>
      </Panel>

      <Panel title="Points by master">
        <div className={tabClasses.panelBody}>
          <p className={tabClasses.count}>
            When one task is several bonuses at once, only the biggest counts
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Slayer reward points by master"
            columns={milestoneCols}
            rows={data.masters}
            rowKey={(m) => m.id}
            rowState={(m) => (m.id === master.id ? 'selected' : null)}
            minWidth={880}
          />
        </div>
      </Panel>
    </div>
  );
}
