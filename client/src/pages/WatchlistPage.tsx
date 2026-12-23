import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { SegmentedControl, Select } from '@mantine/core';
import { itemPath } from '../app/navigation';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  PageHeader,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../components';
import type { WatchReason, WatchView } from '../gql/graphql';
import { WatchlistQuery } from '../graphql/ge';
import { abbreviateGp, formatDate, formatNumber, formatPercent } from '../lib/format';
import { flip } from '../lib/priceJumps';
import { ratingSummary } from '../lib/ratings';
import {
  fromLog,
  percentileLabel,
  reasonDetail,
  REASON_ORDER,
  REASONS,
  seasonSpan,
  seasonSummary,
  sortReasons,
  type WatchRow,
} from '../lib/watchlist';
import { Change } from './botWatchShared';
import { JumpSparkline } from './JumpSparkline';
import { RatingKey, RatingTag } from './ratingShared';
import bw from './BotWatchPage.module.css';
import pj from './PriceJumpsPage.module.css';
import classes from './WatchlistPage.module.css';
import shared from './pages.module.css';

const VOLUMES = ['100', '500', '5000', '50000'];
const PRICES = ['0', '100', '10000', '1000000'];
const POLL_MS = 15 * 60_000;

function ReasonTag({ reason }: { reason: WatchReason }) {
  const r = REASONS[reason];
  // The sign carries the meaning; the colour only repeats it.
  return (
    <span className={pj.tag} data-tone={r.tailwind ? 'success' : 'danger'} title={r.definition}>
      {r.tailwind ? '+' : '−'} {r.label}
    </span>
  );
}

/** Name and reasons only: the row's link wraps this cell, so it holds no links of its own. */
function ItemCell({ row }: { row: WatchRow }) {
  return (
    <span className={pj.itemCell}>
      <span>
        {row.name}
        {row.botted && <span className={pj.itemMeta}> · botted source</span>}
      </span>
      <span className={classes.reasons}>
        {sortReasons(row.reasons).map((r) => (
          <ReasonTag key={r} reason={r} />
        ))}
      </span>
    </span>
  );
}

function Score({ value }: { value: number }) {
  return (
    <span className={classes.score} data-tone={value > 0 ? 'success' : 'danger'}>
      {value > 0 ? `+${value}` : `−${Math.abs(value)}`}
    </span>
  );
}

function RangeCell({ row }: { row: WatchRow }) {
  const pos = row.relativePosition;
  if (pos == null) return <span aria-label="Under two years of history">—</span>;
  const label = `${percentileLabel(pos)} percentile`;
  const gp =
    row.rangeLow != null && row.rangeHigh != null
      ? `In gp: ${abbreviateGp(row.rangeLow)} to ${abbreviateGp(row.rangeHigh)}${
          row.rangePosition != null ? `, ${percentileLabel(row.rangePosition)} percentile` : ''
        }.`
      : '';
  return (
    <span className={classes.range} title={gp}>
      <span
        className={classes.track}
        role="img"
        aria-label={`${label} of three years once the market's drift is taken out. ${gp}`}
      >
        <span className={classes.marker} style={{ left: `${pos * 100}%` }} />
      </span>
      <span>{label}</span>
    </span>
  );
}

function WhyCell({ row, seasonDays }: { row: WatchRow; seasonDays: number }) {
  const lines = sortReasons(row.reasons).flatMap((r) => {
    const detail = reasonDetail(row, r, seasonDays);
    return detail ? [{ r, detail }] : [];
  });
  if (!lines.length) return <span aria-label="Nothing to add">—</span>;
  return (
    <span className={classes.why}>
      {lines.map(({ r, detail }) => (
        <span key={r}>
          <strong>{REASONS[r].label}:</strong>{' '}
          {r === 'RELATED_RISING' || r === 'RELATED_FALLING'
            ? row.related.map((m, i) => (
                <span key={m.itemId}>
                  {i > 0 && ', '}
                  <Link to={itemPath(m.itemId)}>{m.name}</Link> {formatPercent(m.change, true)}
                </span>
              ))
            : detail}
        </span>
      ))}
    </span>
  );
}

export function WatchlistPage() {
  // Filters live in the URL so Back from an item returns to the same list.
  const [params, setParams] = useSearchParams();
  const view: WatchView = params.get('view') === 'HEADWINDS' ? 'HEADWINDS' : 'TAILWINDS';
  const volume = VOLUMES.includes(params.get('volume') ?? '') ? params.get('volume')! : '500';
  const minPrice = PRICES.includes(params.get('price') ?? '') ? params.get('price')! : '100';
  const set = (key: string, value: string | null) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (value == null) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  const q = useQuery(WatchlistQuery, {
    variables: { view, minDailyVolume: Number(volume), minPrice: Number(minPrice) },
    pollInterval: POLL_MS,
  });
  const prev = q.previousData?.watchlist;
  const data = q.data?.watchlist ?? (prev?.view === view ? prev : undefined);
  const tail = view === 'TAILWINDS';
  const rows = useMemo(() => data?.rows ?? [], [data?.rows]);
  const seasonDays = data?.seasonDays ?? 21;

  const counts = useMemo(() => {
    const out = new Map<WatchReason, number>();
    for (const r of rows) for (const x of r.reasons) out.set(x, (out.get(x) ?? 0) + 1);
    return out;
  }, [rows]);
  const seasonal = rows.filter((r) => r.season).length;

  const columns = useMemo<DataTableColumn<WatchRow>[]>(
    () => [
      {
        id: 'name',
        header: 'Item',
        sortable: true,
        accessor: (r) => r.name,
        render: (r) => <ItemCell row={r} />,
      },
      {
        id: 'rating',
        header: 'Rating',
        sortable: true,
        accessor: (r) => r.score,
        render: (r) => (
          <span className={classes.rating}>
            <RatingTag rating={r.rating} />
            <span>{ratingSummary(r)}</span>
          </span>
        ),
      },
      {
        id: 'score',
        header: 'Score',
        numeric: true,
        sortable: true,
        accessor: (r) => r.score,
        render: (r) => <Score value={r.score} />,
      },
      {
        id: 'line',
        header: 'Price line',
        render: (r) => (
          <JumpSparkline
            points={r.sparkline}
            baseline={r.baselinePrice}
            onset={null}
            direction={r.weekChange >= 0 ? 'up' : 'down'}
            span="the last 14 days"
          />
        ),
      },
      {
        id: 'price',
        header: 'Now (gp)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.price,
        render: (r) => <Gp value={r.price} />,
      },
      {
        id: 'day',
        header: '24 hours (%)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.dayChange,
        render: (r) => (r.dayChange == null ? '—' : <Change value={r.dayChange} />),
      },
      {
        id: 'week',
        header: '7 days (%)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.weekChange,
        render: (r) => <Change value={r.weekChange} />,
      },
      {
        id: 'range',
        header: 'Three-year range, market-adjusted',
        numeric: true,
        sortable: true,
        accessor: (r) => r.relativePosition,
        render: (r) => <RangeCell row={r} />,
      },
      {
        id: 'volume',
        header: 'Volume vs typical day (×)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.volumeVsNormal,
        render: (r) => (r.volumeVsNormal == null ? '—' : `${r.volumeVsNormal.toFixed(1)}×`),
      },
      { id: 'why', header: 'Evidence', render: (r) => <WhyCell row={r} seasonDays={seasonDays} /> },
      {
        id: 'traded',
        header: 'Traded per day',
        numeric: true,
        sortable: true,
        accessor: (r) => r.dailyVolume,
        render: (r) => formatNumber(r.dailyVolume),
      },
      {
        id: 'limit',
        header: 'Buy limit',
        numeric: true,
        sortable: true,
        accessor: (r) => r.limit,
        render: (r) => (r.limit == null ? '—' : formatNumber(r.limit)),
      },
      {
        id: 'margin',
        header: 'Margin after tax (gp)',
        numeric: true,
        sortable: true,
        accessor: (r) => flip(r)?.afterTax,
        render: (r) => <Gp value={flip(r)?.afterTax} />,
      },
    ],
    [seasonDays],
  );

  const toolbar = (
    <div className={shared.toolbar}>
      <div>
        <p className={shared.small} id="wl-view">
          Show
        </p>
        <SegmentedControl
          aria-labelledby="wl-view"
          data={[
            { value: 'TAILWINDS', label: 'More tailwinds' },
            { value: 'HEADWINDS', label: 'More headwinds' },
          ]}
          value={view}
          onChange={(v) => set('view', v === 'HEADWINDS' ? 'HEADWINDS' : null)}
        />
      </div>
      <Select
        label="Traded per day, at least"
        w={180}
        data={VOLUMES.map((v) => ({ value: v, label: formatNumber(Number(v)) }))}
        value={volume}
        onChange={(v) => v && set('volume', v === '500' ? null : v)}
        allowDeselect={false}
        comboboxProps={{ withinPortal: true }}
      />
      <Select
        label="Price, at least (gp)"
        w={160}
        data={PRICES.map((v) => ({ value: v, label: abbreviateGp(Number(v)) }))}
        value={minPrice}
        onChange={(v) => v && set('price', v === '100' ? null : v)}
        allowDeselect={false}
        comboboxProps={{ withinPortal: true }}
      />
    </div>
  );

  let body;
  if (q.error && !data) {
    body = (
      <ErrorState
        headingLevel={3}
        title="The watchlist didn’t load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    );
  } else if (data && !data.historySyncedAt) {
    body = (
      <EmptyState
        headingLevel={3}
        title="No price history yet"
        description="Run pnpm sync:history to snapshot three-year ranges, typical volumes and seasonal windows, then restart the server."
      />
    );
  } else {
    body = (
      <>
        {data && (
          <p className={shared.small} role="status">
            {formatNumber(data.total)} of the {formatNumber(data.historyItems)} most traded items
            {data.total > rows.length ? ` (the top ${formatNumber(rows.length)} listed)` : ''} ·
            this week is {formatDate(data.weekFrom)} to {formatDate(data.weekTo)} · history synced{' '}
            {formatDate(data.historySyncedAt!.slice(0, 10))}
          </p>
        )}
        <DataTable
          caption={
            tail
              ? 'Items with more reasons to rise than to fall'
              : 'Items with more reasons to fall than to rise'
          }
          columns={columns}
          rows={rows}
          rowKey={(r) => r.itemId}
          rowHref={(r) => itemPath(r.itemId)}
          loading={!data}
          skeletonRows={10}
          maxHeight="70vh"
          minWidth={1760}
          pageSize={50}
          empty={
            <EmptyState
              headingLevel={3}
              title={tail ? 'Nothing leans up' : 'Nothing leans down'}
              description="Lower the daily volume or the price."
            />
          }
        />
      </>
    );
  }

  const top = rows[0];
  return (
    <>
      <PageHeader
        title="Watchlist"
        description="Liquid items with more reasons to rise than to fall, or the reverse: where the price sits in three years, moves building or fading, volume, related items, the calendar and botted sources. A list to look into, not a forecast."
      />
      <div className={shared.stack}>
        <div className={shared.kpis}>
          <StatTile
            label={tail ? 'Leaning up' : 'Leaning down'}
            value={data ? formatNumber(data.total) : '…'}
            hint={`Traded ${formatNumber(Number(volume))}+ a day`}
          />
          <StatTile
            label={tail ? 'Strongest case' : 'Weakest case'}
            value={top ? (top.score > 0 ? `+${top.score}` : `−${Math.abs(top.score)}`) : '—'}
            hint={top?.name ?? 'Nothing listed'}
          />
          <StatTile
            label={tail ? 'Low in range' : 'High in range'}
            value={
              data ? formatNumber(counts.get(tail ? 'LOW_IN_RANGE' : 'HIGH_IN_RANGE') ?? 0) : '…'
            }
            hint={tail ? 'Bottom 15% of three years' : 'Top 10% of three years'}
          />
          <StatTile
            label="Market level"
            value={data?.marketLevel != null ? formatPercent(data.marketLevel - 1, true) : '—'}
            hint="Typical item against its three-year median"
          />
          <StatTile
            label="Seasonal now"
            value={data ? formatNumber(seasonal) : '…'}
            hint="A repeating window starts this fortnight"
          />
        </div>

        <Panel title={tail ? 'Leaning up' : 'Leaning down'} emphasis>
          {toolbar}
          <div style={{ marginTop: 'var(--space-16)' }}>{body}</div>
        </Panel>

        <div className={shared.columns}>
          <Panel title="How the score works">
            <p className={shared.note}>
              Each reason counts one: tailwinds +1, headwinds −1. The score is the difference, so
              Rising and Already jumped cancel out. Items with a thin market or spiky trades are
              left out. Ranges are market-adjusted: when the typical item trades below its
              three-year median (Market level), an item only counts as low if it is low beyond that.
            </p>
            <dl className={bw.definitions}>
              {REASON_ORDER.map((r) => (
                <div key={r}>
                  <dt>
                    <ReasonTag reason={r} /> ·{' '}
                    <span className={shared.small}>{formatNumber(counts.get(r) ?? 0)} listed</span>
                  </dt>
                  <dd>{REASONS[r].definition}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel title="Seasonal windows in this list">
            {!data ? (
              <p className={shared.note}>Loading…</p>
            ) : seasonal === 0 ? (
              <p className={shared.note}>
                No listed item has a repeating window starting within a week of today.
              </p>
            ) : (
              <ul className={bw.npcList}>
                {rows
                  .filter((r) => r.season)
                  .map((r) => (
                    <li key={r.itemId}>
                      <div className={bw.npcHead}>
                        <Link to={itemPath(r.itemId)}>{r.name}</Link>
                        <span className={shared.small}>
                          {seasonSpan(r.season!.start, seasonDays)}: {seasonSummary(r.season!)}
                        </span>
                      </div>
                      <p className={shared.small}>
                        {r
                          .season!.perYear.map(
                            (y) => `${y.year} ${formatPercent(fromLog(y.excess), true)}`,
                          )
                          .join(' · ')}
                      </p>
                    </li>
                  ))}
              </ul>
            )}
            <p className={shared.small} style={{ marginTop: 'var(--space-12)' }}>
              Each year’s move over the window, less the median move of the most traded items over
              the same days. With about 12,000 item-and-window pairs tested, a few patterns will
              hold by luck: read the years, not just the average.
            </p>
          </Panel>
        </div>

        <Panel title="How ratings work">
          <RatingKey />
        </Panel>

        <Panel title="Sources">
          <p className={shared.small}>
            Three-year ranges and seasonal windows use Jagex’s daily guide price; this week’s prices
            and volumes use the Wiki’s real-time prices, compared with the week before. Related
            items come from skill recipes, botted sources from Bot watch’s researched lists. Margins
            use the latest instant prices and the 2% Grand Exchange tax. Sources:{' '}
            {(data?.sources ?? []).map((s, i) => (
              <span key={s.url + s.label}>
                {i > 0 && ', '}
                <WikiLink href={s.url}>{s.label}</WikiLink>
              </span>
            ))}
            .
          </p>
        </Panel>
      </div>
    </>
  );
}
