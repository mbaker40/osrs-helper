import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox } from '@mantine/core';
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
import type { ConstructionPlanksQuery as PlanksData } from '../../gql/graphql';
import { ConstructionPlanksQuery } from '../../graphql/construction';
import { formatDate, formatNumber } from '../../lib/format';
import { LevelUnknownNotice, playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './construction.module.css';
import {
  bestServant,
  cheapestWay,
  plankCosts,
  runeCost,
  servantCosts,
  WAY_LABEL,
  type PlankCosts,
  type PlankWay,
} from './planks';
import { NotSynced, TabSkeleton } from './Shared';

type Planks = PlanksData['constructionHub']['planks'];
type Servant = Planks['servants'][number];
type PlankRow = Planks['planks'][number] & { costs: PlankCosts; cheapest: PlankWay | null };

const gp = (
  id: string,
  header: string,
  accessor: (p: PlankRow) => number | null | undefined,
  signed = false,
): DataTableColumn<PlankRow> => ({
  id,
  header,
  numeric: true,
  accessor,
  render: (p) => <Gp value={accessor(p)} full signed={signed} />,
});

const PLANK_COLUMNS: DataTableColumn<PlankRow>[] = [
  {
    id: 'name',
    header: 'Plank',
    render: (p) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={p.wikiUrl}>{p.name}</WikiLink>
        <span className={tabClasses.subline}>from {p.log.toLowerCase()}</span>
      </div>
    ),
  },
  {
    id: 'cheapest',
    header: 'Cheapest way',
    render: (p) => (p.cheapest ? <strong>{WAY_LABEL[p.cheapest]}</strong> : '—'),
  },
  gp('buy', 'Buy plank (gp)', (p) => p.costs.cost.buy),
  gp('sawmill', 'Sawmill, log and fee (gp)', (p) => p.costs.cost.sawmill),
  gp('plankMake', 'Plank Make, log, runes and fee (gp)', (p) => p.costs.cost.plankMake),
  gp('sawmillSaving', 'Sawmill saves (gp)', (p) => p.costs.saving.sawmill, true),
  gp('plankMakeSaving', 'Plank Make saves (gp)', (p) => p.costs.saving.plankMake, true),
  gp('sawmillProfit', 'Sold after sawmill (gp)', (p) => p.costs.profit.sawmill, true),
  gp('plankMakeProfit', 'Sold after Plank Make (gp)', (p) => p.costs.profit.plankMake, true),
  gp('log', 'Log (gp)', (p) => p.logPrice?.high),
  gp('sawmillFee', 'Sawmill fee (gp)', (p) => p.sawmillFee),
  gp('spellFee', 'Plank Make fee (gp)', (p) => p.plankMakeFee),
];

function servantColumns(level: number | null, trips: number): DataTableColumn<Servant>[] {
  return [
    {
      id: 'name',
      header: 'Servant',
      render: (s) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={s.wikiUrl}>{s.name}</WikiLink>
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Level',
      numeric: true,
      render: (s) => (
        <Level
          level={s.level}
          met={level == null ? undefined : level >= s.level}
          variant="inline"
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (s) =>
        level == null ? (
          '—'
        ) : level >= s.level ? (
          <Status tone="success">Usable</Status>
        ) : (
          <Status tone="danger">Needs {s.level}</Status>
        ),
    },
    {
      id: 'wage',
      header: `Wage per ${trips} trips (gp)`,
      numeric: true,
      accessor: (s) => s.wage,
    },
    {
      id: 'perTrip',
      header: 'Cost per trip (gp)',
      numeric: true,
      render: (s) => <Gp value={servantCosts(s, trips).perTrip} full />,
    },
    { id: 'capacity', header: 'Items per trip', numeric: true, accessor: (s) => s.capacity },
    {
      id: 'perItem',
      header: 'Cost per item, full load (gp)',
      numeric: true,
      render: (s) => <Gp value={servantCosts(s, trips).perItem} decimals={1} />,
    },
    { id: 'trip', header: 'Trip (seconds)', numeric: true, accessor: (s) => s.tripSeconds },
    { id: 'sawmill', header: 'Goes to the sawmill', render: (s) => (s.sawmill ? 'Yes' : 'No') },
    { id: 'food', header: 'Serves', accessor: (s) => s.food },
  ];
}

/** Construction → Planks and servants: the cheapest way to get each plank, and who to hire. */
export default function PlanksTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'construction');
  const level = me.known ? me.level : null;
  const myMagic = playerSkill(profile, 'magic');
  const magic = myMagic.known ? myMagic.level : null;
  const [earthStaff, setEarthStaff] = useState(true);

  const q = useQuery(ConstructionPlanksQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.constructionHub.planks;
  const spell = data?.plankMake;
  const trips = data?.tripsPerPayment;
  const canCast = magic == null || !spell || magic >= spell.magicLevel;

  const rows = useMemo((): PlankRow[] => {
    const runes = spell ? runeCost(spell.runes, earthStaff) : null;
    const ways: PlankWay[] = canCast ? ['buy', 'sawmill', 'plankMake'] : ['buy', 'sawmill'];
    return (data?.planks ?? []).map((p) => {
      const costs = plankCosts(p, runes);
      return { ...p, costs, cheapest: cheapestWay(costs.cost, ways) };
    });
  }, [data, spell, earthStaff, canCast]);
  const servantCols = useMemo(
    () => (trips == null ? [] : servantColumns(level, trips)),
    [level, trips],
  );

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The planks didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading planks and servants" tiles={2} />
    );
  }
  if (rows.length === 0 || !spell || trips == null)
    return <NotSynced title="No plank data yet" what="The plank and servant data" />;

  const servant = bestServant(data.servants, level);

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Construction" />}

      <div className={classes.tiles}>
        <StatTile
          label="Best servant for you"
          value={level == null ? '—' : (servant?.name ?? 'None yet')}
          hint={
            level == null
              ? 'Your Construction level is not known'
              : servant
                ? `${servant.capacity} items in ${servant.tripSeconds} seconds`
                : `The first needs level ${Math.min(...data.servants.map((s) => s.level))}`
          }
        />
        <StatTile
          label="Plank Make"
          value={magic == null ? '—' : canCast ? 'Level met' : 'Locked'}
          hint={`Needs Magic ${spell.magicLevel} and ${spell.quest}`}
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the planks"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Planks">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Every figure is for one plank.{' '}
            {canCast
              ? `Plank Make counts towards the cheapest way${magic == null ? ', as your Magic level is not known' : `; it also needs ${spell.quest}`}.`
              : `The cheapest way leaves out Plank Make until Magic ${spell.magicLevel}.`}
          </p>
          <Checkbox
            className={classes.tick}
            label="Earth staff for Plank Make (no earth runes)"
            checked={earthStaff}
            onChange={(e) => setEarthStaff(e.currentTarget.checked)}
          />
          <p className={tabClasses.count}>
            {rows.length} planks
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Bought at the
            latest buy price, sold at the latest sell price less the 2% tax; servants are extra
          </p>
          <DataTable
            caption="Ways to get each plank"
            columns={PLANK_COLUMNS}
            rows={rows}
            rowKey={(p) => p.id}
            minWidth={1680}
          />
        </div>
      </Panel>

      <Panel title="Servants">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Hire one at the Servants’ Guild in East Ardougne, with two bedrooms with beds in your
            house. Each wage covers {formatNumber(trips)} trips, then they stop until you pay.
          </p>
          <DataTable
            caption="Servants"
            columns={servantCols}
            rows={data.servants}
            rowKey={(s) => s.id}
            rowState={(s) => (s.id === servant?.id ? 'selected' : null)}
            minWidth={1120}
          />
        </div>
      </Panel>
    </div>
  );
}
