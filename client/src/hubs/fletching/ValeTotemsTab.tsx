import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, Select } from '@mantine/core';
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
import type { FletchingValeTotemsQuery as ValeData } from '../../gql/graphql';
import { FletchingValeTotemsQuery } from '../../graphql/fletching';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { setSkillTick } from '../../state/store';
import { LevelUnknownNotice, playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './fletching.module.css';
import { GoalInput, NotSynced, TabSkeleton } from './Shared';
import { planGoal } from './trade';
import {
  bestTier,
  offeringsForReward,
  offeringsFrom,
  usableDecorations,
  valeTotemsTickId,
} from './vale';

type Vale = ValeData['fletchingHub']['valeTotems'];
type Tier = Vale['tiers'][number];
type Reward = Vale['rewards'][number];
type Ticks = Record<string, boolean>;

const NO_TICKS: Ticks = {};
const decimal = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });

function tierColumns(level: number | null, logsPerTotem: number): DataTableColumn<Tier>[] {
  return [
    { id: 'name', header: 'Totem', render: (t) => <strong>{t.name}</strong> },
    {
      id: 'level',
      header: 'Fletching level',
      numeric: true,
      accessor: (t) => t.level,
      render: (t) => (
        <Level
          level={t.level}
          met={level == null ? undefined : level >= t.level}
          variant="inline"
        />
      ),
    },
    { id: 'xp', header: 'XP per totem', numeric: true, accessor: (t) => t.xpPerTotem },
    {
      id: 'xpPerLog',
      header: `XP per log (${logsPerTotem} logs)`,
      numeric: true,
      accessor: (t) => t.xpPerTotem / logsPerTotem,
      render: (t) => decimal(t.xpPerTotem / logsPerTotem),
    },
    { id: 'build', header: 'XP: build or carve', numeric: true, accessor: (t) => t.buildXp },
    { id: 'decorate', header: 'XP: decoration', numeric: true, accessor: (t) => t.decorationXp },
    { id: 'offerings', header: 'Offerings', numeric: true, accessor: (t) => t.offerings },
    { id: 'visits', header: 'Ent visits', numeric: true, accessor: (t) => t.visits },
    {
      id: 'decorations',
      header: level == null ? 'Decorations (level)' : 'Decorations you can make (level)',
      render: (t) => {
        const usable =
          level != null && level < t.level ? [] : usableDecorations(t.decorations, level);
        return (
          <div className={tabClasses.wrapCell}>
            {usable.length === 0 ? '—' : usable.map((d) => `${d.item} (${d.level})`).join(', ')}
          </div>
        );
      },
    },
  ];
}

function uniqueColumns(owned: Ticks, perRoll: number): DataTableColumn<Reward>[] {
  return [
    {
      id: 'name',
      header: 'Reward (tick the ones you have)',
      render: (r) => (
        <div className={tabClasses.nameCell}>
          <Checkbox
            className={classes.tick}
            label={r.name}
            aria-label={`${r.name}: I have this`}
            checked={!!owned[valeTotemsTickId(r.id)]}
            onChange={(e) =>
              setSkillTick('fletching', valeTotemsTickId(r.id), e.currentTarget.checked)
            }
          />
          <span className={tabClasses.subline}>{r.description}</span>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) => (owned[valeTotemsTickId(r.id)] ? 'Owned' : 'Still to get'),
    },
    {
      id: 'oneIn',
      header: 'Chance per rummage (1 in)',
      numeric: true,
      sortable: true,
      accessor: (r) => 1 / r.chance,
      render: (r) => decimal(1 / r.chance),
    },
    {
      id: 'average',
      header: 'Average offerings for one',
      numeric: true,
      accessor: (r) => Math.round(offeringsForReward(r, perRoll).average),
    },
    { id: 'cost', header: 'Cost (research points)', numeric: true, accessor: (r) => r.cost },
    {
      id: 'toBuy',
      header: 'Offerings to buy it',
      numeric: true,
      accessor: (r) => offeringsForReward(r, perRoll).toBuy,
    },
    {
      id: 'wiki',
      header: 'Link',
      render: (r) => (
        <span className={classes.cellLink}>
          <WikiLink href={r.wikiUrl}>Wiki</WikiLink>
        </span>
      ),
    },
  ];
}

const LOOT_COLUMNS: DataTableColumn<Reward>[] = [
  {
    id: 'name',
    header: 'Reward',
    render: (r) => (
      <span className={classes.cellLink}>
        <WikiLink href={r.wikiUrl}>{r.name}</WikiLink>
      </span>
    ),
  },
  {
    id: 'quantity',
    header: 'Quantity',
    numeric: true,
    render: (r) =>
      r.quantityLow === r.quantityHigh
        ? formatNumber(r.quantityLow)
        : `${formatNumber(r.quantityLow)}–${formatNumber(r.quantityHigh)}`,
  },
  {
    id: 'oneIn',
    header: 'Chance per loot roll (1 in)',
    numeric: true,
    sortable: true,
    accessor: (r) => 1 / r.chance,
    render: (r) => decimal(1 / r.chance),
  },
  { id: 'cost', header: 'Cost (research points)', numeric: true, accessor: (r) => r.cost },
];

/** Fletching → Vale Totems: XP and offerings by wood, totems to a goal, and the rewards. */
export default function ValeTotemsTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'fletching');
  const level = me.known ? me.level : null;
  const owned = profile.done.fletching ?? NO_TICKS;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(FletchingValeTotemsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.fletchingHub.valeTotems;
  const perRoll = data?.offeringsPerRoll ?? null;
  const logsPerTotem = 1 + (data?.decorationsPerTotem ?? 0);
  const tierCols = useMemo(() => tierColumns(level, logsPerTotem), [level, logsPerTotem]);
  const uniqueCols = useMemo(() => uniqueColumns(owned, perRoll ?? 1), [owned, perRoll]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The Vale Totems data didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading Vale Totems" tiles={3} />
    );
  }
  if (data.tiers.length === 0 || perRoll == null)
    return <NotSynced title="No Vale Totems data yet" what="The Vale Totems tables are" />;

  const tier =
    data.tiers.find((t) => t.id === pickedId) ?? bestTier(data.tiers, level) ?? data.tiers[0]!;
  const logCost = tier.logPrice?.high == null ? null : tier.logPrice.high * logsPerTotem;
  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const locked = level != null && level < tier.level;
  const uniques = data.rewards.filter((r) => r.unique);
  const loot = data.rewards.filter((r) => !r.unique);

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Fletching" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Vale Totems data"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Totems to a goal">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Needs Fletching {data.level}
            {data.miniquest &&
              ` and the ${data.miniquest.replace(/ \(miniquest\)$/, '')} miniquest`}
            , with a knife and logs. Each totem takes one log and {data.decorationsPerTotem}{' '}
            decorations of the same wood.
          </p>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Wood"
              data={data.tiers.map((t) => ({ value: t.id, label: `${t.name} (level ${t.level})` }))}
              value={tier.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <GoalInput goal={goal} onChange={setTypedGoal} />
          </div>
          <div className={classes.tiles}>
            {[...new Set([goal, MAX_LEVEL])].map((g) => {
              const plan = planGoal(me.floorXp, g, {
                xp: tier.xpPerTotem,
                cost: logCost,
                profit: null,
              });
              const { rolls } = offeringsFrom(plan.actions, tier.offerings, perRoll);
              return (
                <StatTile
                  key={g}
                  label={`Totems to level ${g}`}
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
                        {formatNumber(plan.actions * logsPerTotem)} logs, cost:{' '}
                        <Gp value={plan.cost} unit /> · {formatNumber(rolls)} research points
                      </>
                    )
                  }
                />
              );
            })}
            <StatTile
              label="XP per totem"
              value={decimal(tier.xpPerTotem)}
              unit="XP"
              hint={`${tier.offerings} offerings, over ${tier.visits} ent visits`}
            />
          </div>
          {locked && (
            <p>
              <Status tone="danger">
                Needs Fletching {tier.level}; you have {level}
              </Status>
            </p>
          )}
          <p className={tabClasses.count}>
            Counts one log for each decoration; a shield takes two. XP from making the decorations
            comes on top.
            {level != null &&
              me.xp == null &&
              ` Exact XP not known: counted from the start of level ${me.level}.`}
          </p>
        </div>
      </Panel>

      <Panel title="Totems by wood">
        <DataTable
          caption="Vale totems by wood"
          columns={tierCols}
          rows={data.tiers}
          rowKey={(t) => t.id}
          rowState={(t) => (t.id === tier.id ? 'selected' : null)}
          onRowClick={(t) => setPickedId(t.id)}
          minWidth={1120}
        />
      </Panel>

      <Panel title="Unique rewards">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Rummaging {perRoll} offerings gives one research point and one reward.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {uniques.filter((r) => owned[valeTotemsTickId(r.id)]).length} of {uniques.length} owned
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Vale Totems unique rewards"
            columns={uniqueCols}
            rows={uniques}
            rowKey={(r) => r.id}
            rowState={(r) => (owned[valeTotemsTickId(r.id)] ? 'muted' : null)}
            minWidth={880}
          />
        </div>
      </Panel>

      <Panel title="Other loot">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Rolled when no unique is given. Bird nests and tree seeds are left out, because what
            they give depends on your level.
          </p>
          <DataTable
            caption="Vale Totems loot"
            columns={LOOT_COLUMNS}
            rows={loot}
            rowKey={(r) => r.id}
            minWidth={560}
          />
        </div>
      </Panel>
    </div>
  );
}
