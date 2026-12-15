import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Switch } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type {
  FletchingProjectileKind,
  FletchingProjectilesQuery as ProjectilesData,
} from '../../gql/graphql';
import { FletchingProjectilesQuery } from '../../graphql/fletching';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { LevelUnknownNotice, playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './fletching.module.css';
import { setFigures, type SetFigures } from './projectiles';
import { GoalInput, NotSynced, TabSkeleton } from './Shared';
import { bestBy, materialList, planGoal } from './trade';

type Projectile = ProjectilesData['fletchingHub']['projectiles']['projectiles'][number];
type Row = Projectile & { set: SetFigures };

const ALL = 'all';
const KINDS: { value: FletchingProjectileKind; label: string }[] = [
  { value: 'arrow', label: 'Arrows' },
  { value: 'ogre_arrow', label: 'Ogre and brutal arrows' },
  { value: 'bolt', label: 'Bolts' },
  { value: 'tipped_bolt', label: 'Tipped bolts' },
  { value: 'dart', label: 'Darts' },
  { value: 'javelin', label: 'Javelins' },
  { value: 'other', label: 'Other' },
];
const kindLabel = (kind: FletchingProjectileKind) =>
  KINDS.find((k) => k.value === kind)?.label ?? kind;
const decimal = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });

const columns = (level: number | null): DataTableColumn<Row>[] => [
  {
    id: 'name',
    header: 'Item',
    render: (p) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={p.wikiUrl}>{p.name}</WikiLink>
        <span className={tabClasses.subline}>{kindLabel(p.kind)}</span>
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Fletching level',
    numeric: true,
    sortable: true,
    accessor: (p) => p.level,
    render: (p) => (
      <Level level={p.level} met={level == null ? undefined : level >= p.level} variant="inline" />
    ),
  },
  {
    id: 'materials',
    header: 'Materials for a set',
    render: (p) => (
      <div className={tabClasses.wrapCell}>
        {materialList(p.inputs)}
        {p.requirement && <span className={tabClasses.subline}>Needs {p.requirement}</span>}
        {p.note && <span className={tabClasses.subline}>{p.note}</span>}
      </div>
    ),
  },
  {
    id: 'setSize',
    header: 'Set size',
    numeric: true,
    accessor: (p) => p.output.quantity,
  },
  {
    id: 'xpEach',
    header: 'XP each',
    numeric: true,
    sortable: true,
    accessor: (p) => p.set.xpEach,
    render: (p) => decimal(p.set.xpEach),
  },
  {
    id: 'xpPerSet',
    header: 'XP per set',
    numeric: true,
    sortable: true,
    accessor: (p) => p.xpPerSet,
    render: (p) => decimal(p.xpPerSet),
  },
  {
    id: 'cost',
    header: 'Cost per set (gp)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.set.cost,
    render: (p) => <Gp value={p.set.cost} full />,
  },
  {
    id: 'value',
    header: 'Value per set (gp)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.set.value,
    render: (p) => <Gp value={p.set.value} full />,
  },
  {
    id: 'profit',
    header: 'Profit per set (gp)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.set.profit,
    render: (p) => <Gp value={p.set.profit} full signed />,
  },
  {
    id: 'gpPerXp',
    header: 'Profit (gp/XP)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.set.profitPerXp,
    render: (p) => <Gp value={p.set.profitPerXp} decimals={2} signed />,
  },
  {
    id: 'rate',
    header: 'Wiki rate (XP/hr)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.xpPerHour,
    render: (p) =>
      p.xpPerHour == null ? (
        '—'
      ) : (
        <span title={p.rateNote || undefined}>{formatNumber(p.xpPerHour)}</span>
      ),
  },
];

/** Fletching → Projectiles: what a set costs and gives, and sets to a goal level. */
export default function ProjectilesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'fletching');
  const level = me.known ? me.level : null;
  const [kind, setKind] = useState<string>(ALL);
  const [usableOnly, setUsableOnly] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(FletchingProjectilesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.fletchingHub.projectiles;
  const rows = useMemo<Row[]>(
    () =>
      (data?.projectiles ?? [])
        .map((p) => ({ ...p, set: setFigures(p) }))
        .sort((a, b) => a.level - b.level),
    [data],
  );
  const cols = useMemo(() => columns(level), [level]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The projectile tables didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the projectile tables" tiles={3} />
    );
  }
  if (rows.length === 0)
    return <NotSynced title="No projectile data yet" what="The projectile tables are" />;

  const picked =
    rows.find((p) => p.id === pickedId) ??
    bestBy(
      rows.filter((p) => p.kind === 'dart' && p.level <= (level ?? 0) && p.set.cost != null),
      (p) => p.xpPerSet,
    ) ??
    rows[0]!;
  const action = { xp: picked.xpPerSet, cost: picked.set.cost, profit: picked.set.profit };
  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const shown = rows.filter(
    (p) => (kind === ALL || p.kind === kind) && (!usableOnly || level == null || p.level <= level),
  );

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Fletching" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the projectile tables"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Sets to a goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Item"
              data={rows.map((p) => ({ value: p.id, label: `${p.name} (level ${p.level})` }))}
              value={picked.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              searchable
              comboboxProps={{ withinPortal: true }}
            />
            <GoalInput goal={goal} onChange={setTypedGoal} />
          </div>
          <div className={classes.tiles}>
            {[...new Set([goal, MAX_LEVEL])].map((g) => {
              const plan = planGoal(me.floorXp, g, action);
              return (
                <StatTile
                  key={g}
                  label={`Sets to level ${g}`}
                  value={
                    level == null ? '—' : plan.actions === 0 ? 'Done' : formatNumber(plan.actions)
                  }
                  hint={
                    level == null ? (
                      'Your Fletching level is not known'
                    ) : plan.actions === 0 ? (
                      'You already have the XP'
                    ) : (
                      <>
                        {formatNumber(plan.actions * picked.output.quantity)} items · cost:{' '}
                        <Gp value={plan.cost} unit /> · profit:{' '}
                        <Gp value={plan.profit} signed unit />
                      </>
                    )
                  }
                />
              );
            })}
            <StatTile
              label={`A set of ${picked.output.quantity}`}
              value={decimal(picked.xpPerSet)}
              unit="XP"
              hint={
                <>
                  {materialList(picked.inputs)} · cost: <Gp value={picked.set.cost} unit />
                </>
              }
            />
          </div>
          {level != null && level < picked.level && (
            <p>
              <Status tone="danger">
                Needs Fletching {picked.level}; you have {level}
              </Status>
            </p>
          )}
          {picked.requirement && <p className={classes.lead}>Needs {picked.requirement}.</p>}
          {picked.kind === 'dart' && data.dartTipQuest && (
            <p className={classes.lead}>
              {data.dartTipQuest} is needed to smith dart tips, not to fletch darts from bought
              tips.
            </p>
          )}
          {level != null && me.xp == null && (
            <p className={tabClasses.count}>
              Exact XP not known: counted from the start of level {me.level}.
            </p>
          )}
        </div>
      </Panel>

      <Panel title="Every projectile">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              label="Kind"
              data={[{ value: ALL, label: 'All kinds' }, ...KINDS]}
              value={kind}
              onChange={(v) => v && setKind(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Switch
              className={tabClasses.switch}
              label="Only what I can make"
              checked={usableOnly && level != null}
              disabled={level == null}
              onChange={(e) => setUsableOnly(e.currentTarget.checked)}
            />
          </div>
          <p className={classes.lead}>
            Most Wiki rates assume 3,000 sets an hour. The Wiki gives none for darts, which depend
            on how fast you click.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {shown.length} of {rows.length} items
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Materials at the
            latest buy price, sold at the latest sell price less the 2% tax; a dash means no price
          </p>
          <DataTable
            caption="Projectiles"
            columns={cols}
            rows={shown}
            rowKey={(p) => p.id}
            rowState={(p) => (p.id === picked.id ? 'selected' : null)}
            onRowClick={(p) => setPickedId(p.id)}
            minWidth={1280}
            empty={
              <EmptyState
                headingLevel={3}
                title="Nothing matches"
                description="Pick another kind, or show items above your level."
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
