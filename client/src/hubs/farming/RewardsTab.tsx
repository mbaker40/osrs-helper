import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { FarmingRewardsQuery as RewardsData } from '../../gql/graphql';
import { FarmingRewardsQuery } from '../../graphql/farming';
import { formatDate, formatNumber } from '../../lib/format';
import { setSkillTick } from '../../state/store';
import { LevelUnknownNotice, playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { formatDecimal } from './crops';
import classes from './farming.module.css';
import { highestFor, rewardSummary, rewardTickId, tasksByPack } from './rewards';
import { NotSynced, TabSkeleton } from './Shared';

type Rewards = RewardsData['farmingHub']['rewards'];
type Plant = Rewards['plants'][number];
type Reward = Rewards['rewards'][number];
type Contract = Rewards['contracts'][number];
type Task = Contract['tasks'][number];
type SeedPack = Rewards['seedPacks'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

const levelCell = (needed: number, level: number | null) => (
  <Level level={needed} met={level == null ? undefined : level >= needed} variant="inline" />
);
const statusCell = (needed: number, level: number | null) =>
  level == null ? (
    '—'
  ) : level >= needed ? (
    <Status tone="success">Usable</Status>
  ) : (
    <Status tone="danger">Needs {needed}</Status>
  );

const plantColumns = (level: number | null): DataTableColumn<Plant>[] => [
  {
    id: 'name',
    header: 'Plant',
    render: (p) => <div className={tabClasses.nameCell}>{p.name}</div>,
  },
  { id: 'level', header: 'Level', numeric: true, render: (p) => levelCell(p.level, level) },
  { id: 'status', header: 'Status', render: (p) => statusCell(p.level, level) },
  { id: 'harvest', header: 'Harvest XP each', numeric: true, accessor: (p) => p.harvestXp },
  { id: 'bonus', header: 'Bonus XP at 75 fruit', numeric: true, accessor: (p) => p.bonusXp },
  { id: 'rate', header: 'XP/hr', numeric: true, accessor: (p) => p.xpPerHour },
  {
    id: 'outfitRate',
    header: 'XP/hr with farmer’s outfit',
    numeric: true,
    accessor: (p) => p.xpPerHourWithOutfit,
  },
];

const rewardColumns = (owned: Ticks): DataTableColumn<Reward>[] => [
  {
    id: 'name',
    header: 'Reward (tick the ones you have)',
    render: (r) =>
      r.permanent ? (
        <Checkbox
          className={classes.tick}
          label={r.name}
          aria-label={`${r.name}: I have this`}
          checked={!!owned[rewardTickId(r.id)]}
          onChange={(e) => setSkillTick('farming', rewardTickId(r.id), e.currentTarget.checked)}
        />
      ) : (
        <div className={tabClasses.nameCell}>{r.name}</div>
      ),
  },
  {
    id: 'status',
    header: 'Status',
    render: (r) =>
      !r.permanent ? 'Repeat buy' : owned[rewardTickId(r.id)] ? 'Owned' : 'Still to get',
  },
  { id: 'cost', header: 'Cost (points)', numeric: true, sortable: true, accessor: (r) => r.cost },
  {
    id: 'description',
    header: 'What it is',
    render: (r) => <div className={tabClasses.wrapCell}>{r.description}</div>,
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

const tierColumns = (
  level: number | null,
  packs: readonly number[],
): DataTableColumn<Contract>[] => [
  {
    id: 'name',
    header: 'Contract',
    render: (c) => <div className={tabClasses.nameCell}>{c.name}</div>,
  },
  { id: 'level', header: 'Level', numeric: true, render: (c) => levelCell(c.level, level) },
  { id: 'status', header: 'Status', render: (c) => statusCell(c.level, level) },
  { id: 'tasks', header: 'Possible tasks', numeric: true, accessor: (c) => c.tasks.length },
  ...packs.map((tier, i): DataTableColumn<Contract> => ({
    id: `pack-${tier}`,
    header: `Tier ${tier} pack (tasks)`,
    numeric: true,
    accessor: (c) => tasksByPack(c.tasks, packs)[i],
  })),
];

const taskColumns = (level: number | null): DataTableColumn<Task>[] => [
  {
    id: 'name',
    header: 'Crop',
    sortable: true,
    accessor: (t) => t.name,
    render: (t) => <div className={tabClasses.nameCell}>{t.name}</div>,
  },
  { id: 'patch', header: 'Patch', sortable: true, accessor: (t) => t.patchType },
  {
    id: 'level',
    header: 'Level to be given it',
    numeric: true,
    sortable: true,
    accessor: (t) => t.level,
    render: (t) => levelCell(t.level, level),
  },
  {
    id: 'pack',
    header: 'Seed pack tier',
    numeric: true,
    sortable: true,
    accessor: (t) => t.packTier,
  },
];

const PACK_COLUMNS: DataTableColumn<SeedPack>[] = [
  { id: 'tier', header: 'Seed pack tier', numeric: true, accessor: (p) => p.tier },
  { id: 'low', header: 'Low-level seeds (rolls)', numeric: true, accessor: (p) => p.low },
  { id: 'medium', header: 'Medium-level seeds (rolls)', numeric: true, accessor: (p) => p.medium },
  { id: 'high', header: 'High-level seeds (rolls)', numeric: true, accessor: (p) => p.high },
  { id: 'total', header: 'Total rolls', numeric: true, accessor: (p) => p.total },
];

/** Farming → Tithe Farm and contracts: the reward shop, the minigame's rates, and contracts. */
export default function RewardsTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'farming');
  const level = me.known ? me.level : null;
  const owned = profile.done.farming ?? NO_TICKS;
  const [pickedTier, setPickedTier] = useState<string | null>(null);

  const q = useQuery(FarmingRewardsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.farmingHub.rewards;
  const packs = useMemo(() => (data?.seedPacks ?? []).map((p) => p.tier), [data]);
  const plantCols = useMemo(() => plantColumns(level), [level]);
  const rewardCols = useMemo(() => rewardColumns(owned), [owned]);
  const tierCols = useMemo(() => tierColumns(level, packs), [level, packs]);
  const taskCols = useMemo(() => taskColumns(level), [level]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="Tithe Farm and contracts didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading Tithe Farm and contracts" tiles={3} />
    );
  }
  if (data.rewards.length === 0)
    return <NotSynced title="No Tithe Farm data yet" what="The reward shop" />;

  const summary = rewardSummary(data.rewards, owned);
  const plant = highestFor(data.plants, level);
  const bestTier = highestFor(data.contracts, level);
  const tier = data.contracts.find((c) => c.id === pickedTier) ?? bestTier ?? data.contracts[0];
  const { sackFruit, sackPoints, pointsPerHour } = data;

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Farming" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh Tithe Farm and contracts"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <div className={classes.tiles}>
        <StatTile
          label="Points still needed"
          value={summary.pointsNeeded ? formatNumber(summary.pointsNeeded) : 'Done'}
          unit={summary.pointsNeeded ? 'points' : undefined}
          hint={`${summary.owned} of ${summary.total} permanent rewards ticked, from 0 points`}
        />
        {sackPoints != null && sackFruit != null && (
          <StatTile
            label="Sacks of fruit for them"
            value={formatNumber(Math.ceil(summary.pointsNeeded / sackPoints))}
            hint={`${sackPoints} points for ${sackFruit} fruit, whichever plant you grow`}
          />
        )}
        {pointsPerHour != null && (
          <StatTile
            label="Time for them"
            value={formatDecimal(summary.pointsNeeded / pointsPerHour, 1)}
            unit="hours"
            hint={`At the Wiki’s ${pointsPerHour} points an hour`}
          />
        )}
      </div>

      <Panel title="Tithe Farm rewards">
        <div className={tabClasses.panelBody}>
          <p className={tabClasses.count}>
            {data.rewards.length} rewards
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Tithe Farm reward shop"
            columns={rewardCols}
            rows={data.rewards}
            rowKey={(r) => r.id}
            rowState={(r) => (r.permanent && owned[rewardTickId(r.id)] ? 'muted' : null)}
            minWidth={800}
          />
        </div>
      </Panel>

      <Panel title="Tithe Farm plants">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Rates are for the Wiki’s combo method, per hour of active play.
            {plant && ` ${plant.name} is the best plant at your level.`}
          </p>
          <DataTable
            caption="Tithe Farm plants"
            columns={plantCols}
            rows={data.plants}
            rowKey={(p) => p.id}
            rowState={(p) => (p.id === plant?.id ? 'selected' : null)}
            minWidth={880}
          />
        </div>
      </Panel>

      <Panel title="Farming contracts">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            A contract asks for one crop in the Farming Guild and pays a seed pack.
            {bestTier && ` You can take ${bestTier.name.toLowerCase()} contracts and below.`}
          </p>
          <DataTable
            caption="Farming contract tiers"
            columns={tierCols}
            rows={data.contracts}
            rowKey={(c) => c.id}
            rowState={(c) => (c.id === tier?.id ? 'selected' : null)}
            onRowClick={(c) => setPickedTier(c.id)}
            minWidth={1080}
          />
          <DataTable
            caption="Seed pack rolls"
            columns={PACK_COLUMNS}
            rows={data.seedPacks}
            rowKey={(p) => p.tier}
            minWidth={880}
          />
        </div>
      </Panel>

      {tier && (
        <Panel title="Contract tasks">
          <div className={tabClasses.panelBody}>
            <div className={tabClasses.toolbar}>
              <Select
                label="Contract tier"
                data={data.contracts.map((c) => ({
                  value: c.id,
                  label: `${c.name} (level ${c.level})`,
                }))}
                value={tier.id}
                onChange={(v) => v && setPickedTier(v)}
                allowDeselect={false}
                comboboxProps={{ withinPortal: true }}
              />
            </div>
            <p className={tabClasses.count} aria-live="polite">
              {tier.tasks.length} possible tasks
            </p>
            <DataTable
              caption={`${tier.name} contract tasks`}
              columns={taskCols}
              rows={tier.tasks}
              rowKey={(t) => `${t.patchType} ${t.name}`}
              rowState={(t) => (level != null && t.level > level ? 'muted' : null)}
              defaultSort={{ columnId: 'level', direction: 'asc' }}
              minWidth={640}
            />
          </div>
        </Panel>
      )}
    </div>
  );
}
