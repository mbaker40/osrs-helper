import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { Button, SegmentedControl, Skeleton } from '@mantine/core';
import { BarChart, LineChart } from '@mantine/charts';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  PageHeader,
  Panel,
  StatTile,
  WikiLink,
} from '../components';
import type { ItemQuery as ItemResult, Lookback } from '../gql/graphql';
import { ItemQuery, ItemSeriesQuery } from '../graphql/ge';
import { abbreviateGp, formatNumber } from '../lib/format';
import { GE_TAX_CAP, GE_TAX_RATE, isTaxExempt, margins, summarizeSeries, timeAgo } from '../lib/ge';
import { addRecentItem } from '../state/store';
import { RatingPanel } from './ratingShared';
import classes from './GePage.module.css';
import shared from './pages.module.css';

type Item = NonNullable<ItemResult['item']>;

/** Latest prices are re-read at most this often, and only while the tab is visible. */
const POLL_MS = 60_000;
const MAX_INT = 2_147_483_647;

const LOOKBACKS: { value: Lookback; label: string; long: string }[] = [
  { value: 'SIX_HOURS', label: '6h', long: 'the last 6 hours' },
  { value: 'DAY', label: 'Day', long: 'the last day' },
  { value: 'WEEK', label: 'Week', long: 'the last week' },
  { value: 'MONTH', label: 'Month', long: 'the last month' },
  { value: 'YEAR', label: 'Year', long: 'the last year' },
];

const SERIES_HIGH = 'var(--color-accent)';
const SERIES_LOW = 'var(--color-info)';
const SERIES_VOLUME = 'var(--color-text-muted)';
const LOW_DASH = '6 4';
const Y_AXIS_WIDTH = 56;

function parseItemId(raw: string | undefined): number | null {
  if (!raw || !/^\d{1,10}$/.test(raw)) return null;
  const id = Number(raw);
  return id <= MAX_INT ? id : null;
}

/** The current time, refreshed while mounted, for "x minutes ago". */
function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

const wikiItemUrl = (id: number) =>
  `https://oldschool.runescape.wiki/w/Special:Lookup?type=item&id=${id}`;

/** Exact below 10m (where single coins matter), abbreviated above with the exact figure in the hint. */
const price = (v: number | null | undefined) => (
  <Gp value={v} full={v != null && Math.abs(v) < 10_000_000} />
);
const exactIfAbbreviated = (v: number | null | undefined) =>
  v != null && Math.abs(v) >= 10_000_000 ? `${formatNumber(v)} gp · ` : '';

function NotFound({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title="Item not found" />
      <EmptyState
        title={title}
        description={description}
        action={
          <Button component={Link} to="/ge">
            Back to item search
          </Button>
        }
      />
    </>
  );
}

function PriceTiles({ item }: { item: Item }) {
  const now = useNow(30_000);
  const latest = item.latest;
  const m = margins(latest?.high, latest?.low, item.name);
  const exempt = isTaxExempt(item.name);
  return (
    <div className={`${shared.kpis} ${shared.kpis3}`}>
      <div className={shared.kpiWide}>
        <StatTile
          size="lg"
          label="Instant buy (high)"
          value={price(latest?.high)}
          hint={
            latest?.high == null
              ? 'No recent trade'
              : `${exactIfAbbreviated(latest.high) || 'gp · '}${timeAgo(latest.highTime, now) || 'time unknown'}`
          }
        />
      </div>
      <div className={shared.kpiWide}>
        <StatTile
          size="lg"
          label="Instant sell (low)"
          value={price(latest?.low)}
          hint={
            latest?.low == null
              ? 'No recent trade'
              : `${exactIfAbbreviated(latest.low) || 'gp · '}${timeAgo(latest.lowTime, now) || 'time unknown'}`
          }
        />
      </div>
      <StatTile
        label="Margin"
        value={<Gp value={m?.margin} signed full={m != null && Math.abs(m.margin) < 10_000_000} />}
        unit="gp"
        hint="High − low, per item"
      />
      <StatTile
        label="Margin after tax"
        value={
          <Gp value={m?.afterTax} signed full={m != null && Math.abs(m.afterTax) < 10_000_000} />
        }
        unit="gp"
        hint={
          m == null
            ? 'Needs both prices'
            : exempt
              ? 'This item is exempt from Grand Exchange tax'
              : `After ${formatNumber(m.tax)} gp tax on the sale (${GE_TAX_RATE * 100}%, rounded down, at most ${abbreviateGp(GE_TAX_CAP)})`
        }
      />
      <StatTile
        label="Buy limit"
        value={item.limit != null ? formatNumber(item.limit) : '—'}
        hint={item.limit != null ? 'Per 4 hours' : 'Not known'}
      />
      <StatTile
        label="High alch"
        value={
          <Gp value={item.highAlch} full={item.highAlch != null && item.highAlch < 10_000_000} />
        }
        unit="gp"
        hint={item.highAlch == null ? 'Cannot be alched' : 'Before the cost of the nature rune'}
      />
    </div>
  );
}

function Averages({ item }: { item: Item }) {
  const rows = [
    { label: 'Last 5 minutes', avg: item.fiveMinute },
    { label: 'Last hour', avg: item.oneHour },
  ];
  return (
    <Panel title="Average prices and volume">
      <div className={classes.scroll}>
        <table className={classes.averages}>
          <caption className="visually-hidden">Average prices and traded volume</caption>
          <thead>
            <tr>
              <th scope="col">Period</th>
              <th scope="col">Avg buy (gp)</th>
              <th scope="col">Avg sell (gp)</th>
              <th scope="col">Bought</th>
              <th scope="col">Sold</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, avg }) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{avg?.avgHigh != null ? formatNumber(avg.avgHigh) : '—'}</td>
                <td>{avg?.avgLow != null ? formatNumber(avg.avgLow) : '—'}</td>
                <td>{avg?.highVolume != null ? formatNumber(avg.highVolume) : '—'}</td>
                <td>{avg?.lowVolume != null ? formatNumber(avg.lowVolume) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={shared.small} style={{ marginTop: 'var(--space-8)' }}>
        Bought = items traded at the instant-buy price, Sold = at the instant-sell price. “—” means
        no trade in the period.
      </p>
    </Panel>
  );
}

const dateTime = (unix: number) =>
  new Date(unix * 1000).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

function tick(unix: number, lookback: Lookback): string {
  const d = new Date(unix * 1000);
  if (lookback === 'SIX_HOURS' || lookback === 'DAY') {
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }
  if (lookback === 'YEAR') {
    return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
  }
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function LineSample({ color, dash }: { color: string; dash?: string }) {
  return (
    <svg width="24" height="8" aria-hidden="true" focusable="false">
      <line x1="0" y1="4" x2="24" y2="4" stroke={color} strokeWidth="2" strokeDasharray={dash} />
    </svg>
  );
}

function History({ itemId, name }: { itemId: number; name: string }) {
  const [lookback, setLookback] = useState<Lookback>('DAY');
  const q = useQuery(ItemSeriesQuery, { variables: { id: itemId, lookback } });
  const points = q.data?.itemSeries;
  const period = LOOKBACKS.find((l) => l.value === lookback)!;

  const { data, summary, priced } = useMemo(() => {
    const list = points ?? [];
    return {
      data: list.map((p) => ({
        timestamp: p.timestamp,
        avgHigh: p.avgHigh ?? null,
        avgLow: p.avgLow ?? null,
        volume: (p.highVolume ?? 0) + (p.lowVolume ?? 0),
      })),
      summary: summarizeSeries(list),
      priced: list.filter((p) => p.avgHigh != null || p.avgLow != null).length,
    };
  }, [points]);

  const change = summary.change;
  const direction = change == null || change === 0 ? 'flat' : change > 0 ? 'up' : 'down';
  const xAxisProps = {
    tickFormatter: (v: number) => tick(v, lookback),
    minTickGap: 32,
  };
  const tooltipProps = { labelFormatter: (v: unknown) => dateTime(Number(v)) };

  return (
    <Panel
      title="Price history"
      actions={
        <SegmentedControl
          aria-label="Period"
          value={lookback}
          onChange={(v) => setLookback(v as Lookback)}
          data={LOOKBACKS.map(({ value, label }) => ({ value, label }))}
        />
      }
    >
      {q.error && !points ? (
        <ErrorState
          headingLevel={3}
          title="Price history didn’t load"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      ) : !points || (q.loading && q.variables?.lookback !== lookback) ? (
        <div aria-busy="true" aria-label="Loading price history">
          <Skeleton height={40} mb="md" />
          <Skeleton height={240} mb="md" />
          <Skeleton height={120} />
        </div>
      ) : priced === 0 ? (
        <EmptyState
          headingLevel={3}
          title="No trades in this period"
          description={`Nothing was recorded for ${name} in ${period.long}. Try a longer period.`}
        />
      ) : (
        <>
          <dl className={classes.summary}>
            <div>
              <dt>Period high</dt>
              <dd>
                {summary.high ? `${formatNumber(summary.high.price)} gp` : '—'}
                {summary.high && (
                  <div className={shared.small}>{dateTime(summary.high.timestamp)}</div>
                )}
              </dd>
            </div>
            <div>
              <dt>Period low</dt>
              <dd>
                {summary.low ? `${formatNumber(summary.low.price)} gp` : '—'}
                {summary.low && (
                  <div className={shared.small}>{dateTime(summary.low.timestamp)}</div>
                )}
              </dd>
            </div>
            <div>
              <dt>Change</dt>
              <dd>
                {change == null ? (
                  '—'
                ) : (
                  <span className={classes.change} data-direction={direction}>
                    {direction === 'up' && <ArrowUpIcon size={12} />}
                    {direction === 'down' && <ArrowDownIcon size={12} />}
                    {direction === 'flat'
                      ? 'No change'
                      : `${change > 0 ? '+' : '−'}${Math.abs(change * 100).toFixed(1)}%`}
                  </span>
                )}
                {change != null && (
                  <div className={shared.small}>
                    {formatNumber(summary.first!)} → {formatNumber(summary.last!)} gp (mid price)
                  </div>
                )}
              </dd>
            </div>
            <div>
              <dt>Volume</dt>
              <dd>
                {formatNumber(summary.volume)}
                <div className={shared.small}>items traded</div>
              </dd>
            </div>
          </dl>

          <ul className={classes.legend} aria-label="Chart legend">
            <li>
              <LineSample color={SERIES_HIGH} /> Avg buy price (solid)
            </li>
            <li>
              <LineSample color={SERIES_LOW} dash={LOW_DASH} /> Avg sell price (dashed)
            </li>
          </ul>
          <LineChart
            className={classes.chart}
            h={240}
            data={data}
            dataKey="timestamp"
            series={[
              { name: 'avgHigh', label: 'Avg buy price', color: SERIES_HIGH },
              {
                name: 'avgLow',
                label: 'Avg sell price',
                color: SERIES_LOW,
                strokeDasharray: LOW_DASH,
              },
            ]}
            curveType="linear"
            connectNulls={false}
            withDots={data.length <= 60}
            dotProps={{ r: 2 }}
            strokeWidth={2}
            gridAxis="xy"
            valueFormatter={(v) => `${formatNumber(v)} gp`}
            yAxisProps={{
              domain: ['auto', 'auto'],
              tickFormatter: abbreviateGp,
              width: Y_AXIS_WIDTH,
            }}
            xAxisProps={xAxisProps}
            tooltipProps={tooltipProps}
            lineChartProps={{ syncId: 'ge-item' }}
            aria-label={`Average buy and sell price of ${name} over ${period.long}`}
            role="img"
          />
          <h3 className={classes.chartTitle}>Volume (items traded)</h3>
          <BarChart
            className={classes.chart}
            h={120}
            data={data}
            dataKey="timestamp"
            series={[{ name: 'volume', label: 'Items traded', color: SERIES_VOLUME }]}
            gridAxis="y"
            valueFormatter={(v) => formatNumber(v)}
            yAxisProps={{ tickFormatter: abbreviateGp, width: Y_AXIS_WIDTH }}
            xAxisProps={xAxisProps}
            tooltipProps={tooltipProps}
            barChartProps={{ syncId: 'ge-item' }}
            aria-label={`Items of ${name} traded over ${period.long}`}
            role="img"
          />
          <p className={shared.small} style={{ marginTop: 'var(--space-8)' }}>
            Gaps in a line are intervals with no trade at that price. Times are in your time zone.
          </p>
        </>
      )}
    </Panel>
  );
}

export function GeItemPage() {
  const id = parseItemId(useParams().itemId);
  const q = useQuery(ItemQuery, {
    variables: { id: id ?? 0 },
    skip: id == null,
    pollInterval: POLL_MS,
    skipPollAttempt: () => document.visibilityState !== 'visible',
  });
  const item = q.data?.item;

  useEffect(() => {
    if (item) addRecentItem({ id: item.id, name: item.name });
  }, [item?.id, item?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  if (id == null) {
    return (
      <NotFound
        title="That is not an item id"
        description="Item pages are addressed by number, for example /ge/item/4151. Search for the item by name instead."
      />
    );
  }
  if (q.error && !q.data) {
    return (
      <>
        <PageHeader title={`Item ${id}`} />
        <ErrorState
          title="The item didn’t load"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      </>
    );
  }
  if (!q.data) {
    return (
      <>
        <PageHeader title={`Item ${id}`} />
        <div className={shared.stack} aria-busy="true" aria-label="Loading item">
          <div className={`${shared.kpis} ${shared.kpis3}`}>
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={96} />
            ))}
          </div>
          <Skeleton height={400} />
        </div>
      </>
    );
  }
  if (!item) {
    return (
      <NotFound
        title={`No Grand Exchange item has id ${id}`}
        description="It may not be tradeable on the Grand Exchange, or the number is wrong. Search for the item by name instead."
      />
    );
  }

  return (
    <>
      <PageHeader
        title={item.name}
        description={
          <>
            {item.examine && <span className={classes.examine}>{item.examine} </span>}
            {item.members ? 'Members item' : 'Free-to-play item'} · id {item.id} ·{' '}
            <WikiLink href={wikiItemUrl(item.id)} className={shared.inlineTarget}>
              OSRS Wiki
            </WikiLink>
          </>
        }
        actions={
          <Button component={Link} to="/ge">
            Item search
          </Button>
        }
      />
      <div className={shared.stack}>
        <PriceTiles item={item} />
        <RatingPanel itemId={item.id} />
        <History key={item.id} itemId={item.id} name={item.name} />
        <Averages item={item} />
        <p className={shared.note}>
          Prices are from the OSRS Wiki’s real-time prices and refresh every minute while this tab
          is visible. Margin assumes buying at the instant-sell price and selling at the instant-buy
          price.
        </p>
      </div>
    </>
  );
}
