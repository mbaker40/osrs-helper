import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Button, Checkbox, Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { SlayerMastersQuery as MastersData } from '../../gql/graphql';
import { SlayerMastersQuery } from '../../graphql/slayer';
import { formatDate, formatNumber } from '../../lib/format';
import { LevelUnknownNotice, playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  checkMaster,
  combatFrom,
  defaultMaster,
  formatChance,
  formatChange,
  listRewards,
  taskChances,
  type PlayerFacts,
  type TaskChance,
  type View,
} from './masters';
import { rewardTickId } from './rewards';
import { NotSynced, TabSkeleton } from './Shared';
import classes from './slayer.module.css';

type Master = MastersData['slayerHub']['masters']['masters'][number];
type Task = Master['tasks'][number];
type Row = TaskChance<Task>;
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};
const NONE: ReadonlySet<string> = new Set();

const range = (low: number, high: number) =>
  low === high ? formatNumber(low) : `${formatNumber(low)}–${formatNumber(high)}`;

function Name({ task }: { task: Task }) {
  return (
    <div className={tabClasses.nameCell}>
      <span className={classes.cellLink}>
        <WikiLink href={task.wikiUrl}>{task.name}</WikiLink>
      </span>
      {task.locations.length > 0 && (
        <span className={tabClasses.subline}>{task.locations.join(', ')}</span>
      )}
    </div>
  );
}

function taskColumns(
  before: ReadonlyMap<string, number | null>,
  rewards: ReadonlySet<string>,
  onBlock: (id: string, on: boolean) => void,
  full: boolean,
): DataTableColumn<Row>[] {
  return [
    {
      id: 'name',
      header: 'Task',
      accessor: (r) => r.task.name,
      sortable: true,
      render: (r) => <Name task={r.task} />,
    },
    {
      id: 'block',
      header: 'Block',
      render: (r) => (
        <Checkbox
          className={classes.tick}
          label="Block"
          aria-label={`Block ${r.task.name}`}
          checked={r.blocked}
          disabled={full && !r.blocked}
          onChange={(e) => onBlock(r.task.id, e.currentTarget.checked)}
        />
      ),
    },
    {
      id: 'chance',
      header: 'Chance (%)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.chance,
      render: (r) => (r.chance == null ? '—' : formatChance(r.chance).replace('%', '')),
    },
    {
      id: 'change',
      header: 'Change (points)',
      numeric: true,
      render: (r) => formatChange(before.get(r.task.id) ?? null, r.chance),
    },
    { id: 'weight', header: 'Weight', numeric: true, sortable: true, accessor: (r) => r.weight },
    {
      id: 'amount',
      header: 'Amount (kills)',
      numeric: true,
      render: ({ task: t }) =>
        t.extendedBy && rewards.has(t.extendedBy) && t.extendedLow != null && t.extendedHigh != null
          ? range(t.extendedLow, t.extendedHigh)
          : range(t.amountLow, t.amountHigh),
    },
    {
      id: 'extended',
      header: 'If extended (kills)',
      numeric: true,
      render: ({ task: t }) =>
        t.extendedLow != null && t.extendedHigh != null
          ? range(t.extendedLow, t.extendedHigh)
          : '—',
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) => (
        <div className={tabClasses.wrapCell}>
          {r.blocked ? (
            <Status tone="neutral">Blocked</Status>
          ) : r.check.unknown.length ? (
            <Status tone="info">Not known: {r.check.unknown.join(', ')}</Status>
          ) : (
            <Status tone="success">Can be assigned</Status>
          )}
        </div>
      ),
    },
  ];
}

const LEFT_OUT_COLUMNS: DataTableColumn<Row>[] = [
  { id: 'name', header: 'Task', render: (r) => <Name task={r.task} /> },
  {
    id: 'why',
    header: 'Why',
    render: (r) => (
      <div className={tabClasses.wrapCell}>
        {r.check.missing.map((m) => (
          <div key={m.text}>
            <Status tone="danger">
              {m.kind === 'level'
                ? `Needs ${m.text}`
                : m.kind === 'quest'
                  ? `Quest not ticked: ${m.text}`
                  : m.text}
            </Status>
          </div>
        ))}
      </div>
    ),
  },
  { id: 'weight', header: 'Weight', numeric: true, accessor: (r) => r.weight },
];
const WHY_ORDER = { level: 0, quest: 1, reward: 2 } as const;

/** Slayer → Masters and tasks: each task's chance, and what blocks and unlocks do to it. */
export default function MastersTab({ profile }: HubTabProps) {
  const ticks = profile.done.slayer ?? NO_TICKS;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [ignoreCombat, setIgnoreCombat] = useState(false);
  const [countUnknown, setCountUnknown] = useState(true);
  // What-ifs for this visit only: blocks by master, and rewards that differ from the ticks.
  const [blocks, setBlocks] = useState<Readonly<Record<string, ReadonlySet<string>>>>({});
  const [switched, setSwitched] = useState<Readonly<Record<string, boolean>>>({});

  const q = useQuery(SlayerMastersQuery, { fetchPolicy: 'cache-and-network' });
  const hub = (q.data ?? q.previousData)?.slayerHub;
  const masters = hub?.masters.masters;
  const rewards = hub?.rewards.rewards;

  const facts = useMemo((): PlayerFacts => {
    const level = (skill: string) => {
      const s = playerSkill(profile, skill);
      return s.known ? s.level : null;
    };
    return { level, combat: combatFrom(level), quests: profile.quests };
  }, [profile]);
  const rewardNames = useMemo(() => new Map((rewards ?? []).map((r) => [r.id, r.name])), [rewards]);

  const master = masters?.length
    ? (masters.find((m) => m.id === pickedId) ?? defaultMaster(masters, facts))
    : null;
  const blocked = (master && blocks[master.id]) ?? NONE;

  const result = useMemo(() => {
    if (!master) return null;
    const ticked = new Set([...rewardNames.keys()].filter((id) => ticks[rewardTickId(id)]));
    const on = new Set([...rewardNames.keys()].filter((id) => switched[id] ?? ticked.has(id)));
    const name = (id: string) => rewardNames.get(id) ?? id;
    const base: View = { rewards: ticked, blocked: NONE, ignoreCombat, countUnknown };
    const before = taskChances(master.tasks, master, facts, base, name);
    const now = taskChances(master.tasks, master, facts, { ...base, rewards: on, blocked }, name);
    return {
      on,
      totalWeight: now.totalWeight,
      before: new Map(before.rows.map((r) => [r.task.id, r.chance])),
      open: now.rows
        .filter((r) => r.check.missing.length === 0)
        .sort((a, b) => (b.chance ?? -1) - (a.chance ?? -1) || b.weight - a.weight),
      leftOut: now.rows
        .filter((r) => r.check.missing.length > 0)
        .sort(
          (a, b) =>
            WHY_ORDER[a.check.missing[0]!.kind] - WHY_ORDER[b.check.missing[0]!.kind] ||
            b.weight - a.weight,
        ),
    };
  }, [master, rewardNames, ticks, switched, blocked, facts, ignoreCombat, countUnknown]);

  if (!masters || !rewards) {
    return q.error ? (
      <ErrorState
        title="The Slayer Masters didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the Slayer Masters" tiles={3} />
    );
  }
  if (!master || !result)
    return <NotSynced title="No Slayer Master data yet" what="The task lists" />;

  const block = (id: string, on: boolean) =>
    setBlocks((all) => {
      const next = new Set(all[master.id] ?? NONE);
      if (on) next.add(id);
      else next.delete(id);
      return { ...all, [master.id]: next };
    });
  const full = blocked.size >= master.blockSlots;
  const access = checkMaster(master, facts);
  const needs = [
    master.combatLevel != null && `Combat ${master.combatLevel}`,
    master.slayerLevel != null && `Slayer ${master.slayerLevel}`,
    ...master.questReqs.map((r) => `${r.partial ? 'part of ' : ''}${r.anyOf.join(' or ')}`),
  ].filter(Boolean);
  const counted = result.open.filter((r) => r.counted);
  const unknown = result.open.filter((r) => !r.blocked && r.check.unknown.length > 0).length;
  const byLevel = result.leftOut.filter((r) => r.check.missing[0]!.kind === 'level').length;
  const changed = blocked.size > 0 || Object.keys(switched).length > 0;
  const toggles = listRewards(master.tasks);
  const noQuests = Object.keys(profile.quests).length === 0;

  return (
    <div className={tabClasses.stack}>
      {facts.level('slayer') == null && <LevelUnknownNotice skill="Slayer" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Slayer Masters"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Slayer Master">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Master"
              data={masters.map((m) => ({
                value: m.id,
                label: m.combatLevel ? `${m.name} (combat ${m.combatLevel})` : m.name,
              }))}
              value={master.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <span className={classes.cellLink}>
              <WikiLink href={master.wikiUrl}>Wiki</WikiLink>
            </span>
          </div>
          <p className={classes.lead}>
            {master.location}. {needs.length ? `Needs ${needs.join(', ')}.` : 'No requirements.'}
          </p>
          <div>
            {access.missing.length ? (
              <Status tone="danger">
                Not available: {access.missing.map((m) => m.text).join(', ')}
              </Status>
            ) : access.unknown.length ? (
              <Status tone="info">Not known: {access.unknown.join(', ')}</Status>
            ) : (
              <Status tone="success">Available to you</Status>
            )}
          </div>
          <div className={classes.tiles}>
            <StatTile
              label="Your combat level"
              value={facts.combat ?? '—'}
              hint={
                facts.combat == null
                  ? 'Needs all seven combat levels'
                  : master.ignoresCombatLevel
                    ? 'This master ignores it'
                    : 'Worked out from your levels'
              }
            />
            <StatTile
              label="Tasks counted"
              value={counted.length}
              unit={`of ${master.tasks.length}`}
              hint={`Total weight ${result.totalWeight}${unknown ? `; ${unknown} not known` : ''}`}
            />
            <StatTile
              label="Blocked here"
              value={blocked.size}
              unit={`of ${master.blockSlots}`}
              hint={
                blocked.size
                  ? `${formatNumber(blocked.size * master.blockCost)} points`
                  : `${master.blockCost} points a block`
              }
            />
          </div>
        </div>
      </Panel>

      <Panel title="Try changes">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Unlocks start from your ticks on the Rewards tab. Changes and blocks here are only a
            what-if and are not saved.{' '}
            {master.id === 'mortimer'
              ? 'Mortimer has his own two block slots.'
              : 'You get a block slot for every 50 quest points, up to six, and one more from the elite Lumbridge & Draynor Diary.'}
          </p>
          {toggles.length > 0 && (
            <fieldset className={classes.ticks}>
              <legend>Rewards that change this list</legend>
              {toggles.map((id) => (
                <Checkbox
                  key={id}
                  className={classes.tick}
                  label={rewardNames.get(id) ?? id}
                  checked={result.on.has(id)}
                  onChange={(e) => {
                    const on = e.currentTarget.checked;
                    setSwitched(({ [id]: _old, ...rest }) =>
                      on === !!ticks[rewardTickId(id)] ? rest : { ...rest, [id]: on },
                    );
                  }}
                />
              ))}
            </fieldset>
          )}
          <fieldset className={classes.ticks}>
            <legend>How to count</legend>
            {!master.ignoresCombatLevel && (
              <Checkbox
                className={classes.tick}
                label="Masters ignore my combat level"
                checked={ignoreCombat}
                onChange={(e) => setIgnoreCombat(e.currentTarget.checked)}
              />
            )}
            <Checkbox
              className={classes.tick}
              label="Count tasks with a requirement that is not known"
              checked={countUnknown}
              onChange={(e) => setCountUnknown(e.currentTarget.checked)}
            />
          </fieldset>
          <div>
            <Button
              variant="default"
              disabled={!changed}
              onClick={() => {
                setBlocks({});
                setSwitched({});
              }}
            >
              Undo changes
            </Button>
          </div>
        </div>
      </Panel>

      <Panel title="Tasks you can get">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Chance is the task’s weight divided by the weight of every task you can get. Change is
            against your saved ticks with nothing blocked. A quest that is only partly needed is not
            known until you tick it.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {counted.length} tasks counted
            {full && ' · Every block slot is used'}
            {hub.masters.syncedAt && ` · Wiki data from ${formatDate(hub.masters.syncedAt)}`}
          </p>
          <DataTable
            caption={`Tasks ${master.name} can give you`}
            columns={taskColumns(result.before, result.on, block, full)}
            rows={result.open}
            rowKey={(r) => r.task.id}
            rowState={(r) => (r.counted ? null : 'muted')}
            minWidth={1040}
            empty={
              <EmptyState
                headingLevel={3}
                title="No tasks"
                description="You do not meet the requirements of any task on this list."
              />
            }
          />
        </div>
      </Panel>

      {result.leftOut.length > 0 && (
        <Panel title="Left out">
          <div className={tabClasses.panelBody}>
            <p className={classes.lead}>
              {noQuests
                ? 'You have not ticked any quests, so every task that needs one is here. Tick them on the Quests page.'
                : 'These are not in the sum. Quests come from your ticks on the Quests page.'}
            </p>
            <p className={tabClasses.count}>
              {result.leftOut.length} tasks, {byLevel} because of a level
            </p>
            <DataTable
              caption={`Tasks ${master.name} cannot give you`}
              columns={LEFT_OUT_COLUMNS}
              rows={result.leftOut}
              rowKey={(r) => r.task.id}
              minWidth={560}
            />
          </div>
        </Panel>
      )}
    </div>
  );
}
