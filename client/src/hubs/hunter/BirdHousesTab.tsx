import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { NumberInput, Select } from '@mantine/core';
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
import type { HunterBirdhousesQuery as BirdhousesData } from '../../gql/graphql';
import { HunterBirdhousesQuery } from '../../graphql/hunter';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  bestBirdhouse,
  birdhouseStatus,
  defaultGoal,
  planRuns,
  type BirdhouseStatus,
} from './birdhouses';
import classes from './hunter.module.css';
import { NotSynced, TabSkeleton } from './Shared';

type Tier = BirdhousesData['hunterHub']['birdhouses']['tiers'][number];

const met = (level: number | null, needed: number) => (level == null ? undefined : level >= needed);

function TierStatus({ status }: { status: BirdhouseStatus }) {
  if (status.usable) return <Status tone="success">Usable</Status>;
  const needs = [
    status.needsHunter != null && `Hunter ${status.needsHunter}`,
    status.needsCrafting != null && `Crafting ${status.needsCrafting}`,
  ].filter(Boolean);
  return <Status tone="danger">Needs {needs.join(', ')}</Status>;
}

function columns(hunter: number | null, crafting: number | null): DataTableColumn<Tier>[] {
  return [
    {
      id: 'name',
      header: 'Bird house',
      render: (t) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={t.wikiUrl}>{t.name}</WikiLink>
          <span className={tabClasses.subline}>{t.log}</span>
        </div>
      ),
    },
    {
      id: 'hunter',
      header: 'Hunter level',
      numeric: true,
      render: (t) => (
        <Level level={t.hunterLevel} met={met(hunter, t.hunterLevel)} variant="inline" />
      ),
    },
    {
      id: 'crafting',
      header: 'Crafting level',
      numeric: true,
      render: (t) => (
        <Level level={t.craftingLevel} met={met(crafting, t.craftingLevel)} variant="inline" />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (t) => {
        const s = birdhouseStatus(t, hunter, crafting);
        return s ? <TierStatus status={s} /> : '—';
      },
    },
    {
      id: 'hunterXp',
      header: 'Hunter XP per run',
      numeric: true,
      accessor: (t) => t.hunterXpPerRun,
    },
    {
      id: 'craftingXp',
      header: 'Crafting XP per run',
      numeric: true,
      accessor: (t) => t.craftingXpPerRun,
    },
    {
      id: 'hunterRate',
      header: 'Effective Hunter XP/hr',
      numeric: true,
      accessor: (t) => t.hunterXpPerHour,
    },
    {
      id: 'craftingRate',
      header: 'Effective Crafting XP/hr',
      numeric: true,
      accessor: (t) => t.craftingXpPerHour,
    },
    {
      id: 'logPrice',
      header: 'Log price (gp)',
      numeric: true,
      accessor: (t) => t.logPrice?.high,
      render: (t) => <Gp value={t.logPrice?.high} full />,
    },
    {
      id: 'cost',
      header: 'Logs per run (gp)',
      numeric: true,
      accessor: (t) => t.logCostPerRun,
      render: (t) => <Gp value={t.logCostPerRun} full />,
    },
  ];
}

/** Hunter → Bird houses: tiers, what a run's logs cost, and runs to a goal level. */
export default function BirdHousesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'hunter');
  const hunter = me.known ? me.level : null;
  const myCrafting = playerSkill(profile, 'crafting');
  const crafting = myCrafting.known ? myCrafting.level : null;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(HunterBirdhousesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.hunterHub.birdhouses;
  const cols = useMemo(() => columns(hunter, crafting), [hunter, crafting]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The bird houses didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading bird houses" tiles={3} />
    );
  }
  const tiers = data.tiers;
  if (tiers.length === 0)
    return <NotSynced title="No bird house data yet" what="The bird house table is" />;

  const best = bestBirdhouse(tiers, hunter, crafting);
  const tier = tiers.find((t) => t.id === pickedId) ?? best ?? tiers[0]!;
  const status = birdhouseStatus(tier, hunter, crafting);
  const goal = typedGoal ?? defaultGoal(me.level);
  const goals = [...new Set([goal, MAX_LEVEL])];

  return (
    <div className={tabClasses.stack}>
      {hunter == null && <LevelUnknownNotice skill="Hunter" />}
      {hunter != null && crafting == null && (
        <p className={classes.lead} role="note">
          Your Crafting level is not known, so no tier is marked usable or locked.
        </p>
      )}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the bird houses"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Runs to a goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Bird house"
              data={tiers.map((t) => ({
                value: t.id,
                label: `${t.name} (Hunter ${t.hunterLevel})`,
              }))}
              value={tier.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <NumberInput
              label="Goal level"
              aria-label="Hunter goal level"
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
          </div>
          <div className={classes.tiles}>
            {goals.map((g) => {
              const plan = planRuns(me.floorXp, g, tier);
              return (
                <StatTile
                  key={g}
                  label={`Runs to level ${g}`}
                  value={hunter == null ? '—' : plan.runs === 0 ? 'Done' : formatNumber(plan.runs)}
                  hint={
                    hunter == null ? (
                      'Your Hunter level is not known'
                    ) : plan.runs === 0 ? (
                      'You already have the XP'
                    ) : (
                      <>
                        {formatNumber(plan.xpNeeded)} XP · logs: <Gp value={plan.cost} unit />
                      </>
                    )
                  }
                />
              );
            })}
            <StatTile
              label="Logs for one run"
              value={<Gp value={tier.logCostPerRun} />}
              unit={tier.logCostPerRun == null ? undefined : 'gp'}
              hint={`${data.housesPerRun} × ${tier.log}`}
            />
          </div>
          {hunter != null && me.xp == null && (
            <p className={tabClasses.count}>
              Exact XP not known: counted from the start of level {me.level}.
            </p>
          )}
          {status && !status.usable && (
            <p>
              <TierStatus status={status} />
            </p>
          )}
        </div>
      </Panel>

      <Panel title="Bird houses">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            A run is {data.housesPerRun} houses, possible about every {data.fillMinutes} minutes.{' '}
            <strong>Effective XP/hr is per hour of active play, not real time</strong>
            {data.runSeconds != null && `: it assumes ${data.runSeconds} seconds a run`}. Hunter can
            be boosted to place a house; Crafting is the level to make one.
          </p>
          <p className={tabClasses.count}>
            {tiers.length} tiers
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Log prices are the
            latest buy prices; seeds are not included
          </p>
          <DataTable
            caption="Bird house tiers"
            columns={cols}
            rows={tiers}
            rowKey={(t) => t.id}
            rowState={(t) => (t.id === tier.id ? 'selected' : null)}
            onRowClick={(t) => setPickedId(t.id)}
            minWidth={1200}
          />
        </div>
      </Panel>
    </div>
  );
}
