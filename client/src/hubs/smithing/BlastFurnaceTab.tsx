import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Switch } from '@mantine/core';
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
import type { SmithingBlastFurnaceQuery as FurnaceData } from '../../gql/graphql';
import { SmithingBlastFurnaceQuery } from '../../graphql/smithing';
import { formatDate, formatNumber } from '../../lib/format';
import { LevelUnknownNotice, formatRate, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  barsRange,
  bestRate,
  profitOf,
  profitRange,
  xpRange,
  type FurnaceFees,
  type Range,
} from './blastfurnace';
import { GpRange, LevelStatus, NotSynced, TabSkeleton, met } from './Shared';
import classes from './smithing.module.css';

type Furnace = FurnaceData['smithingHub']['blastFurnace'];
type Bar = Furnace['bars'][number];
type Rate = Furnace['rates'][number];

const barColumns = (level: number | null): DataTableColumn<Bar>[] => [
  {
    id: 'name',
    header: 'Bar',
    render: (b) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={b.wikiUrl}>{b.name}</WikiLink>
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Smithing level',
    numeric: true,
    sortable: true,
    accessor: (b) => b.level,
    render: (b) => <Level level={b.level} met={met(level, b.level)} variant="inline" />,
  },
  {
    id: 'inputs',
    header: 'Ore and coal per bar',
    render: (b) => b.inputs.map((i) => `${i.quantity} × ${i.item}`).join(', '),
  },
  { id: 'xp', header: 'XP per bar', numeric: true, sortable: true, accessor: (b) => b.xp },
  {
    id: 'cost',
    header: 'Materials (gp)',
    numeric: true,
    sortable: true,
    accessor: (b) => b.materialCost,
    render: (b) => <Gp value={b.materialCost} full />,
  },
  {
    id: 'value',
    header: 'Bar value (gp)',
    numeric: true,
    sortable: true,
    accessor: (b) => b.value,
    render: (b) => <Gp value={b.value} full />,
  },
  {
    id: 'profit',
    header: 'Profit per bar (gp)',
    numeric: true,
    sortable: true,
    accessor: profitOf,
    render: (b) => <Gp value={profitOf(b)} signed full />,
  },
];

function rateColumns(
  level: number | null,
  coalBag: boolean,
  bars: ReadonlyMap<string, Bar>,
  profit: (r: Rate) => Range | null,
): DataTableColumn<Rate>[] {
  return [
    {
      id: 'name',
      header: 'Method',
      render: (r) => (
        <div className={tabClasses.nameCell}>
          {r.name}
          {r.needs && <span className={tabClasses.subline}>Needs {r.needs}</span>}
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Smithing level',
      numeric: true,
      sortable: true,
      accessor: (r) => r.level,
      render: (r) => <Level level={r.level} met={met(level, r.level)} variant="inline" />,
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) => <LevelStatus level={level} needed={r.level} />,
    },
    {
      id: 'xpPerBar',
      header: 'XP per bar',
      numeric: true,
      sortable: true,
      accessor: (r) => r.xpPerBar,
    },
    {
      id: 'bars',
      header: 'Bars/hr',
      numeric: true,
      render: (r) =>
        r.products.map((p) => {
          const made = barsRange(p, coalBag);
          if (!made) return <div key={p.barId}>Coal bag only</div>;
          return (
            <div key={p.barId}>
              {formatNumber(made.low)}–{formatNumber(made.high)}
              {r.products.length > 1 && ` ${bars.get(p.barId)?.name.toLowerCase() ?? p.barId}s`}
            </div>
          );
        }),
    },
    {
      id: 'xp',
      header: 'XP/hr',
      numeric: true,
      sortable: true,
      accessor: (r) => xpRange(r, coalBag)?.low,
      render: (r) => {
        const xp = xpRange(r, coalBag);
        return (xp && formatRate(xp.low, xp.high)) ?? '—';
      },
    },
    {
      id: 'profit',
      header: 'Profit after fees (gp/hr)',
      numeric: true,
      sortable: true,
      accessor: (r) => profit(r)?.low,
      render: (r) => <GpRange range={profit(r)} />,
    },
  ];
}

function feeText(fees: FurnaceFees & { foremanFeeCharos: number }, level: number | null) {
  const foreman = `${formatNumber(fees.foremanFee)} gp every ${fees.foremanMinutes} minutes to the foreman (${formatNumber(fees.foremanFeeCharos)} with a Ring of Charos(a))`;
  const coffer = `${formatNumber(fees.cofferPerHour)} gp an hour into the coffer`;
  return level != null && level >= fees.foremanFreeLevel
    ? `You pay ${coffer}. The foreman is free from level ${fees.foremanFreeLevel}.`
    : `You pay ${coffer}, and below level ${fees.foremanFreeLevel} also ${foreman}.`;
}

/** Smithing → Blast Furnace: XP and profit per bar and per hour, after the fees. */
export default function BlastFurnaceTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'smithing');
  const level = me.known ? me.level : null;
  const [coalBag, setCoalBag] = useState(true);

  const q = useQuery(SmithingBlastFurnaceQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.smithingHub.blastFurnace;

  const view = useMemo(() => {
    if (!data?.fees) return null;
    const { fees, rates } = data;
    const bars = new Map(data.bars.map((b) => [b.id, b]));
    const profit = (r: Rate) => profitRange(r, bars, fees, coalBag, level);
    return {
      fees,
      rateCols: rateColumns(level, coalBag, bars, profit),
      barCols: barColumns(level),
      bestProfit: bestRate(rates, level, profit),
      bestXp: bestRate(rates, level, (r) => xpRange(r, coalBag)),
    };
  }, [data, coalBag, level]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The Blast Furnace didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the Blast Furnace" tiles={2} />
    );
  }
  if (!view || data.rates.length === 0)
    return <NotSynced title="No Blast Furnace data yet" what="The Blast Furnace rates are" />;

  const { fees, rateCols, barCols, bestProfit, bestXp } = view;
  const hint = (r: Rate) => (r.needs ? `${r.name} · needs ${r.needs}` : r.name);

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Smithing" />}

      {level != null && (
        <div className={classes.tiles}>
          <StatTile
            label={`Best profit at level ${level}`}
            value={<GpRange range={bestProfit?.range ?? null} />}
            unit={bestProfit ? 'gp/hr' : undefined}
            hint={bestProfit ? hint(bestProfit.rate) : 'No live prices to compare'}
          />
          <StatTile
            label={`Best XP at level ${level}`}
            value={(bestXp && formatRate(bestXp.range.low, bestXp.range.high)) ?? '—'}
            unit={bestXp ? 'XP/hr' : undefined}
            hint={bestXp ? hint(bestXp.rate) : 'Nothing usable yet'}
          />
        </div>
      )}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Blast Furnace"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Rates per hour">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Switch
              className={tabClasses.switch}
              label="I have a coal bag"
              checked={coalBag}
              onChange={(e) => setCoalBag(e.currentTarget.checked)}
            />
          </div>
          <p className={classes.lead}>
            Rates assume ice gloves or smiths gloves (i). {feeText(fees, level)}
          </p>
          <p className={tabClasses.count}>
            {data.rates.length} methods
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Live prices: ore
            at the buy price, bars at the sell price. Grand Exchange tax and stamina potions are not
            included.
          </p>
          <DataTable
            caption="Blast Furnace rates per hour"
            columns={rateCols}
            rows={data.rates}
            rowKey={(r) => r.id}
            rowState={(r) => (level != null && r.level > level ? 'muted' : null)}
            minWidth={960}
          />
        </div>
      </Panel>

      <Panel title="Cost per bar">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            The Blast Furnace needs half the usual coal. Fees are not included here.
          </p>
          <DataTable
            caption="Cost and profit for one bar"
            columns={barCols}
            rows={data.bars}
            rowKey={(b) => b.id}
            rowState={(b) => (level != null && b.level > level ? 'muted' : null)}
            minWidth={880}
          />
        </div>
      </Panel>
    </div>
  );
}
