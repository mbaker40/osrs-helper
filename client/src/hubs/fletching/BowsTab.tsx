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
import type { FletchingBowsQuery as BowsData } from '../../gql/graphql';
import { FletchingBowsQuery } from '../../graphql/fletching';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { LevelUnknownNotice, playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  fullWay,
  stepMaterials,
  WAY_LABEL,
  waysToMake,
  type StepKind,
  type Way,
  type WayFigures,
} from './bows';
import classes from './fletching.module.css';
import { GoalInput, NotSynced, TabSkeleton } from './Shared';
import { bestBy, buyCost, materialList, planGoal } from './trade';

type Bow = BowsData['fletchingHub']['bows']['bows'][number];
type Row = Bow & { ways: Partial<Record<Way, WayFigures>> };

const ALL = 'all';
const WAYS: Way[] = ['cut', 'limbs', 'string', 'all'];
const decimal = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });

const stepCost = (r: Row, kind: StepKind) => {
  const bought = stepMaterials(r.steps, kind);
  return bought && buyCost(bought);
};

const num = (
  id: string,
  header: string,
  accessor: (r: Row) => number | null | undefined,
): DataTableColumn<Row> => ({
  id,
  header,
  numeric: true,
  sortable: true,
  accessor,
  render: (r) => {
    const n = accessor(r);
    return n == null ? '—' : decimal(n);
  },
});
const gp = (
  id: string,
  header: string,
  accessor: (r: Row) => number | null | undefined,
  signed = false,
): DataTableColumn<Row> => ({
  id,
  header,
  numeric: true,
  sortable: true,
  accessor,
  render: (r) => <Gp value={accessor(r)} full signed={signed} />,
});

const lead = (level: number | null): DataTableColumn<Row>[] => [
  {
    id: 'name',
    header: 'Item',
    render: (r) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={r.wikiUrl}>{r.name}</WikiLink>
        <span className={tabClasses.subline}>{materialList(r.steps[0]!.inputs)}</span>
        {r.requirement && <span className={tabClasses.subline}>Needs {r.requirement}</span>}
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Fletching level',
    numeric: true,
    sortable: true,
    accessor: (r) => r.level,
    render: (r) => (
      <Level level={r.level} met={level == null ? undefined : level >= r.level} variant="inline" />
    ),
  },
];

const bowColumns = (level: number | null): DataTableColumn<Row>[] => [
  ...lead(level),
  num('cutXp', 'XP: cut', (r) => r.ways.cut?.xp),
  num('stringXp', 'XP: string', (r) => r.ways.string?.xp),
  num('allXp', 'XP: both', (r) => r.ways.all?.xp),
  gp('log', 'Materials to cut (gp)', (r) => stepCost(r, 'cut')),
  gp('string', 'String cost (gp)', (r) => stepCost(r, 'string')),
  gp('cutValue', 'Unstrung value (gp)', (r) => r.ways.cut?.value),
  gp('stringValue', 'Strung value (gp)', (r) => r.ways.all?.value),
  gp('cutProfit', 'Profit: cut only (gp)', (r) => r.ways.cut?.profit, true),
  gp('stringProfit', 'Profit: string only (gp)', (r) => r.ways.string?.profit, true),
  gp('allProfit', 'Profit: both (gp)', (r) => r.ways.all?.profit, true),
];
const crossbowColumns = (level: number | null): DataTableColumn<Row>[] => [
  ...lead(level),
  num('cutXp', 'XP: stock', (r) => r.ways.cut?.xp),
  num('limbsXp', 'XP: limbs', (r) => r.ways.limbs?.xp),
  num('stringXp', 'XP: string', (r) => r.ways.string?.xp),
  num('allXp', 'XP: all', (r) => r.ways.all?.xp),
  gp('log', 'Materials to cut (gp)', (r) => stepCost(r, 'cut')),
  gp('limbs', 'Limbs cost (gp)', (r) => stepCost(r, 'limbs')),
  gp('string', 'String cost (gp)', (r) => stepCost(r, 'string')),
  gp('value', 'Crossbow value (gp)', (r) => r.ways.all?.value),
  gp('cutProfit', 'Profit: stock only (gp)', (r) => r.ways.cut?.profit, true),
  gp('limbsProfit', 'Profit: limbs only (gp)', (r) => r.ways.limbs?.profit, true),
  gp('stringProfit', 'Profit: string only (gp)', (r) => r.ways.string?.profit, true),
  gp('allProfit', 'Profit: all (gp)', (r) => r.ways.all?.profit, true),
];
const shieldColumns = (level: number | null): DataTableColumn<Row>[] => [
  ...lead(level),
  num('xp', 'XP', (r) => r.ways.cut?.xp),
  gp('log', 'Materials to cut (gp)', (r) => stepCost(r, 'cut')),
  gp('value', 'Shield value (gp)', (r) => r.ways.cut?.value),
  gp('profit', 'Profit (gp)', (r) => r.ways.cut?.profit, true),
];

/** Fletching → Bows: cutting against stringing at live prices, and items to a goal level. */
export default function BowsTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'fletching');
  const level = me.known ? me.level : null;
  const [log, setLog] = useState(ALL);
  const [usableOnly, setUsableOnly] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [pickedWay, setPickedWay] = useState<Way | null>(null);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(FletchingBowsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.fletchingHub.bows;
  const rows = useMemo<Row[]>(
    () =>
      (data?.bows ?? [])
        .map((b) => ({ ...b, ways: waysToMake(b.steps) }))
        .sort((a, b) => a.level - b.level),
    [data],
  );
  const tables = useMemo(
    () => [
      {
        title: 'Bows',
        columns: bowColumns(level),
        minWidth: 1280,
        has: (r: Row) => r.kind !== 'crossbow' && r.kind !== 'shield',
      },
      {
        title: 'Crossbows',
        columns: crossbowColumns(level),
        minWidth: 1440,
        has: (r: Row) => r.kind === 'crossbow',
      },
      {
        title: 'Shields',
        columns: shieldColumns(level),
        minWidth: 640,
        has: (r: Row) => r.kind === 'shield',
      },
    ],
    [level],
  );

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The bow tables didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the bow tables" tiles={4} />
    );
  }
  if (rows.length === 0) return <NotSynced title="No bow data yet" what="The bow tables are" />;

  // Quests are not tracked by level, so the best picks leave those items out.
  const mine = level == null ? [] : rows.filter((r) => r.level <= level && !r.requirement);
  const bestXp = bestBy(mine, (r) => fullWay(r.ways)?.xp);
  const bestProfit = bestBy(
    mine.flatMap((r) => Object.values(r.ways).map((w) => ({ row: r, figures: w }))),
    (o) => o.figures.profit,
  );
  const picked =
    rows.find((r) => r.id === pickedId) ??
    bestBy(
      mine.filter((r) => r.kind === 'longbow'),
      (r) => r.level,
    ) ??
    rows[0]!;
  const figures = (pickedWay && picked.ways[pickedWay]) || picked.ways.cut!;
  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const locked = level != null && level < picked.level;
  const unknown = level == null ? 'Your Fletching level is not known' : undefined;

  const logs = [...new Set(rows.map((r) => r.log))];
  const shown = rows.filter(
    (r) => (log === ALL || r.log === log) && (!usableOnly || level == null || r.level <= level),
  );

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Fletching" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the bow tables"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Best at your level">
        <div className={tabClasses.panelBody}>
          <div className={classes.tiles}>
            <StatTile
              label="Most XP per item"
              value={bestXp ? decimal(fullWay(bestXp.ways)!.xp) : '—'}
              unit={bestXp ? 'XP' : undefined}
              hint={
                bestXp ? (
                  <>
                    {bestXp.name}, from the log · profit:{' '}
                    <Gp value={fullWay(bestXp.ways)!.profit} signed unit />
                  </>
                ) : (
                  (unknown ?? 'Nothing here can be made yet')
                )
              }
            />
            <StatTile
              label="Most profit per item"
              value={bestProfit ? <Gp value={bestProfit.figures.profit} signed /> : '—'}
              unit={bestProfit ? 'gp' : undefined}
              hint={
                bestProfit
                  ? `${bestProfit.row.name}: ${WAY_LABEL[bestProfit.figures.way].toLowerCase()}, ${decimal(bestProfit.figures.xp)} XP`
                  : (unknown ?? 'No prices for what you can make')
              }
            />
          </div>
          <p className={tabClasses.count}>Items that need a quest are left out.</p>
        </div>
      </Panel>

      <Panel title="Items to a goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Item"
              data={rows.map((r) => ({ value: r.id, label: `${r.name} (level ${r.level})` }))}
              value={picked.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              searchable
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              label="Steps"
              data={WAYS.filter((w) => picked.ways[w]).map((w) => ({
                value: w,
                label: WAY_LABEL[w],
              }))}
              value={figures.way}
              onChange={(v) => v && setPickedWay(v as Way)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <GoalInput goal={goal} onChange={setTypedGoal} />
          </div>
          <div className={classes.tiles}>
            {[...new Set([goal, MAX_LEVEL])].map((g) => {
              const plan = planGoal(me.floorXp, g, figures);
              return (
                <StatTile
                  key={g}
                  label={`Items to level ${g}`}
                  value={
                    level == null ? '—' : plan.actions === 0 ? 'Done' : formatNumber(plan.actions)
                  }
                  hint={
                    unknown ??
                    (plan.actions === 0 ? (
                      'You already have the XP'
                    ) : (
                      <>
                        {formatNumber(plan.xpNeeded)} XP · cost: <Gp value={plan.cost} unit /> ·
                        profit: <Gp value={plan.profit} signed unit />
                      </>
                    ))
                  }
                />
              );
            })}
            <StatTile
              label="Each one"
              value={decimal(figures.xp)}
              unit="XP"
              hint={
                <>
                  {materialList(figures.inputs)} · profit: <Gp value={figures.profit} signed unit />
                </>
              }
            />
          </div>
          {locked && (
            <p>
              <Status tone="danger">
                Needs Fletching {picked.level}; you have {level}
              </Status>
            </p>
          )}
          {picked.requirement && <p className={classes.lead}>Needs {picked.requirement}.</p>}
          {level != null && me.xp == null && (
            <p className={tabClasses.count}>
              Exact XP not known: counted from the start of level {me.level}.
            </p>
          )}
        </div>
      </Panel>

      <div className={tabClasses.toolbar}>
        <Select
          label="Log"
          data={[{ value: ALL, label: 'All logs' }, ...logs.map((l) => ({ value: l, label: l }))]}
          value={log}
          onChange={(v) => v && setLog(v)}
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
      <p className={tabClasses.count} aria-live="polite">
        {shown.length} of {rows.length} items
        {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Materials at the
        latest buy price, sold at the latest sell price less the 2% tax; a dash means no price
      </p>
      {shown.length === 0 && (
        <EmptyState
          headingLevel={3}
          title="Nothing matches"
          description="Pick another log, or show items above your level."
        />
      )}
      {tables.map((t) => {
        const some = shown.filter(t.has);
        return some.length === 0 ? null : (
          <Panel key={t.title} title={t.title}>
            <DataTable
              caption={t.title}
              columns={t.columns}
              rows={some}
              rowKey={(r) => r.id}
              rowState={(r) => (r.id === picked.id ? 'selected' : null)}
              onRowClick={(r) => setPickedId(r.id)}
              minWidth={t.minWidth}
            />
          </Panel>
        );
      })}
    </div>
  );
}
