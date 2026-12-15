import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, NumberInput, Select } from '@mantine/core';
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
import type { ConstructionHomesQuery as HomesData } from '../../gql/graphql';
import { ConstructionHomesQuery } from '../../graphql/construction';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { setSkillTick } from '../../state/store';
import { formatRate, LevelUnknownNotice, playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './construction.module.css';
import { bestTier, contractGpPerXp, homesTickId, planContracts, rewardSummary } from './homes';
import { NotSynced, TabSkeleton } from './Shared';

type Homes = HomesData['constructionHub']['mahoganyHomes'];
type Tier = Homes['tiers'][number];
type Reward = Homes['rewards'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

function tierColumns(level: number | null, outfit: boolean): DataTableColumn<Tier>[] {
  return [
    {
      id: 'name',
      header: 'Contract',
      render: (t) => (
        <div className={tabClasses.nameCell}>
          {t.name}
          <span className={tabClasses.subline}>{t.plank}</span>
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Level',
      numeric: true,
      render: (t) => (
        <Level
          level={t.level}
          met={level == null ? undefined : level >= t.level}
          variant="inline"
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (t) =>
        level == null ? (
          '—'
        ) : level >= t.level ? (
          <Status tone="success">Usable</Status>
        ) : (
          <Status tone="danger">Needs {t.level}</Status>
        ),
    },
    {
      id: 'xp',
      header: 'XP per contract',
      numeric: true,
      accessor: (t) => (outfit ? t.avgXpWithOutfit : t.avgXp),
    },
    { id: 'planks', header: 'Planks per contract', numeric: true, accessor: (t) => t.avgPlanks },
    { id: 'bars', header: 'Steel bars per contract', numeric: true, accessor: (t) => t.avgBars },
    { id: 'points', header: 'Points per contract', numeric: true, accessor: (t) => t.points },
    {
      id: 'cost',
      header: 'Cost per contract (gp)',
      numeric: true,
      render: (t) => <Gp value={t.costPerContract} full />,
    },
    {
      id: 'gpPerXp',
      header: 'Cost per XP (gp)',
      numeric: true,
      render: (t) => <Gp value={contractGpPerXp(t, outfit)} decimals={2} />,
    },
    {
      id: 'rate',
      header: 'XP/hr',
      numeric: true,
      render: (t) => formatRate(t.xpPerHourLow, t.xpPerHourHigh),
    },
    {
      id: 'sackRate',
      header: 'XP/hr with plank sack',
      numeric: true,
      render: (t) => formatRate(t.sackXpPerHourLow, t.sackXpPerHourHigh),
    },
  ];
}

function rewardColumns(owned: Ticks): DataTableColumn<Reward>[] {
  return [
    {
      id: 'name',
      header: 'Reward (tick the ones you have)',
      render: (r) => (
        <Checkbox
          className={classes.tick}
          label={r.name}
          aria-label={`${r.name}: I have this`}
          checked={!!owned[homesTickId(r.id)]}
          onChange={(e) => setSkillTick('construction', homesTickId(r.id), e.currentTarget.checked)}
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) => (owned[homesTickId(r.id)] ? 'Owned' : 'Still to get'),
    },
    {
      id: 'cost',
      header: 'Cost (points)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.cost,
    },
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
}

/** Construction → Mahogany Homes: contract tiers, contracts to a goal, and the reward shop. */
export default function MahoganyHomesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'construction');
  const level = me.known ? me.level : null;
  const owned = profile.done.construction ?? NO_TICKS;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);
  const [outfit, setOutfit] = useState(false);

  const q = useQuery(ConstructionHomesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.constructionHub.mahoganyHomes;
  const rewards = data?.rewards;
  const tierCols = useMemo(() => tierColumns(level, outfit), [level, outfit]);
  const rewardCols = useMemo(() => rewardColumns(owned), [owned]);
  const summary = useMemo(() => rewardSummary(rewards ?? [], owned), [rewards, owned]);

  if (!data || !rewards) {
    return q.error ? (
      <ErrorState
        title="Mahogany Homes didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading Mahogany Homes" tiles={3} />
    );
  }
  const tiers = data.tiers;
  if (tiers.length === 0)
    return <NotSynced title="No Mahogany Homes data yet" what="The contract table" />;

  const tier = tiers.find((t) => t.id === pickedId) ?? bestTier(tiers, level) ?? tiers[0]!;
  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const plan = planContracts(me.floorXp, goal, tier, outfit);
  const left = summary.total - summary.owned;

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Construction" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh Mahogany Homes"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Contracts to a goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Contract"
              data={tiers.map((t) => ({ value: t.id, label: `${t.name} (level ${t.level})` }))}
              value={tier.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <NumberInput
              label="Goal level"
              aria-label="Construction goal level"
              w={112}
              min={2}
              max={MAX_LEVEL}
              allowDecimal={false}
              clampBehavior="strict"
              value={goal}
              onChange={(v) => {
                const n = Number(v);
                if (v !== '' && Number.isInteger(n) && n >= 2 && n <= MAX_LEVEL) setTypedGoal(n);
              }}
            />
            <Checkbox
              className={classes.tick}
              label="Full carpenter’s outfit"
              checked={outfit}
              onChange={(e) => setOutfit(e.currentTarget.checked)}
            />
          </div>
          <div className={classes.tiles}>
            <StatTile
              label={`Contracts to level ${goal}`}
              value={
                level == null ? '—' : plan.contracts === 0 ? 'Done' : formatNumber(plan.contracts)
              }
              hint={
                level == null
                  ? 'Your Construction level is not known'
                  : plan.contracts === 0
                    ? 'You already have the XP'
                    : `${formatNumber(plan.xpNeeded)} XP, earning ${formatNumber(plan.points)} points`
              }
            />
            <StatTile
              label="Cost to the goal"
              value={level == null ? '—' : <Gp value={plan.cost} />}
              unit={level == null || plan.cost == null ? undefined : 'gp'}
              hint="Planks and steel bars; teleports are extra"
            />
            <StatTile
              label="Points still needed"
              value={left ? formatNumber(summary.pointsNeeded) : 'Done'}
              unit={left ? 'points' : undefined}
              hint={
                left
                  ? `${formatNumber(Math.ceil(summary.pointsNeeded / tier.points))} ${tier.name} contracts for the ${left} unticked reward${left === 1 ? '' : 's'}, from 0 points`
                  : 'Every reward is ticked'
              }
            />
          </div>
          {level != null && me.xp == null && (
            <p className={tabClasses.count}>
              Exact XP not known: counted from the start of level {me.level}.
            </p>
          )}
          {level != null && level < tier.level && (
            <p>
              <Status tone="danger">Needs Construction {tier.level}</Status>
            </p>
          )}
        </div>
      </Panel>

      <Panel title="Contract tiers">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Planks, bars and XP are the Wiki’s averages: each contract differs. You need a house of
            your own to take contracts.
          </p>
          <p className={tabClasses.count}>
            {tiers.length} tiers
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Costs use the
            latest buy prices
          </p>
          <DataTable
            caption="Mahogany Homes contract tiers"
            columns={tierCols}
            rows={tiers}
            rowKey={(t) => t.id}
            rowState={(t) => (t.id === tier.id ? 'selected' : null)}
            onRowClick={(t) => setPickedId(t.id)}
            minWidth={1280}
          />
        </div>
      </Panel>

      <Panel title="Reward shop">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Tick anything you have, or do not want, to take it out of the points still needed. Each
            row counts once, including supply crates, which are used up.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {summary.owned} of {summary.total} rewards owned
          </p>
          <DataTable
            caption="Mahogany Homes rewards"
            columns={rewardCols}
            rows={rewards}
            rowKey={(r) => r.id}
            rowState={(r) => (owned[homesTickId(r.id)] ? 'muted' : null)}
            minWidth={800}
          />
        </div>
      </Panel>
    </div>
  );
}
