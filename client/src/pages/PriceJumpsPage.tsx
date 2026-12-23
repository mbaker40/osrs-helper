import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { SegmentedControl, Select, Switch } from '@mantine/core';
import { BarChart } from '@mantine/charts';
import { botSourcePath, itemPath } from '../app/navigation';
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
import type {
  JumpCause,
  JumpDirection,
  JumpEventFieldsFragment,
  JumpState,
  JumpWindow,
} from '../gql/graphql';
import { PriceJumpsQuery } from '../graphql/ge';
import { abbreviateGp, formatDate, formatNumber, formatPercent } from '../lib/format';
import { timeAgo } from '../lib/ge';
import {
  bucketLabel,
  CAUSES,
  causesFor,
  flip,
  onsetBins,
  SIGNALS,
  sourceGroups,
  STATES,
  type JumpRow,
  type Tone,
} from '../lib/priceJumps';
import { Change } from './botWatchShared';
import { JumpSparkline } from './JumpSparkline';
import { ratingColumn, RatingKey, useItemRatings } from './ratingShared';
import bw from './BotWatchPage.module.css';
import classes from './PriceJumpsPage.module.css';
import shared from './pages.module.css';

const WINDOWS: { value: JumpWindow; label: string; span: string; recent: string }[] = [
  { value: 'HOUR', label: 'Last hour', span: 'the last 24 hours', recent: 'the last hour' },
  { value: 'DAY', label: '24 hours', span: 'the last 24 hours', recent: 'the last 24 hours' },
  { value: 'WEEK', label: '7 days', span: 'the last 14 days', recent: 'the last 7 days' },
];
const CHANGES = ['5', '10', '25', '50'];
const VOLUMES = ['0', '50', '500', '5000'];
const PRICES = ['0', '100', '10000', '1000000'];
const POLL_MS = 5 * 60_000;

/** Token colour per tone, for the chart (CSS classes cover everything else). */
const TONE_COLOR: Record<Tone, string> = {
  success: 'var(--color-success)',
  danger: 'var(--color-danger)',
  info: 'var(--color-info)',
  warning: 'var(--color-warning)',
  muted: 'var(--color-text-disabled)',
};

function CauseTag({ cause }: { cause: JumpCause }) {
  const c = CAUSES[cause];
  return (
    <span className={classes.tag} data-tone={c.tone} title={c.definition}>
      {c.label}
    </span>
  );
}

function StateTag({ state }: { state: JumpState | null | undefined }) {
  if (!state) return <span aria-label="Not known">—</span>;
  const s = STATES[state];
  return (
    <span title={s.definition} className={classes.tag} data-tone="muted">
      {s.label}
    </span>
  );
}

/** Name and signals only: the row's link wraps this cell, so it holds no links of its own. */
function ItemCell({ row }: { row: JumpRow }) {
  return (
    <span className={classes.itemCell}>
      <span>{row.name}</span>
      {row.signals.length > 0 && (
        <span className={classes.signals}>
          {row.signals.map((s) => (
            <span key={s} title={SIGNALS[s].definition}>
              {SIGNALS[s].label}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

function SourcesCell({ row }: { row: JumpRow }) {
  if (!row.sources.length) return <span aria-label="None in the snapshots">—</span>;
  const more = row.sourceCount - row.sources.length;
  return (
    <span className={classes.itemMeta}>
      {row.sources.map((s, i) => (
        <span key={`${s.kind}:${s.id}`}>
          {i > 0 && ', '}
          <Link to={botSourcePath(s.kind, s.id)}>{s.name}</Link>
          {s.botted && ' (botted)'}
        </span>
      ))}
      {more > 0 && ` and ${formatNumber(more)} more`}
    </span>
  );
}

function started(row: JumpRow, bucketSeconds: number, nowMs: number): string {
  if (row.startedAt == null) return '—';
  if (row.startedBefore)
    return bucketSeconds < 86_400
      ? 'Over 24 hours ago'
      : `Before ${bucketLabel(row.startedAt, bucketSeconds)}`;
  return bucketSeconds < 86_400
    ? timeAgo(row.startedAt, nowMs)
    : bucketLabel(row.startedAt, bucketSeconds);
}

function EventList({ events }: { events: readonly JumpEventFieldsFragment[] }) {
  return (
    <ul className={classes.events}>
      {events.map((e) => (
        <li key={`${e.kind}${e.date}${e.url}`}>
          <span className={classes.eventDate}>{formatDate(e.date)}</span>
          <span>
            <WikiLink href={e.url}>{e.title}</WikiLink>{' '}
            <span className={shared.small}>
              {e.kind === 'BAN_WAVE'
                ? `Ban wave${e.estimated ? ', community report' : ''}`
                : (e.category ?? 'News')}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function OnsetChart({
  rows,
  buckets,
  bucketSeconds,
  direction,
  events,
  span,
}: {
  rows: readonly JumpRow[];
  buckets: readonly number[];
  bucketSeconds: number;
  direction: JumpDirection;
  events: readonly JumpEventFieldsFragment[];
  span: string;
}) {
  const causes = causesFor(direction);
  const bins = onsetBins(buckets, rows);
  const data = bins.map((b) => ({
    label: b.start == null ? 'Earlier' : bucketLabel(b.start, bucketSeconds),
    ...Object.fromEntries(causes.map((c) => [c, b.counts[c] ?? 0])),
  }));
  const dated = rows.filter((r) => r.startedAt != null).length;
  if (!dated) return <p className={shared.note}>None of these moves can be dated.</p>;

  // Mark a dated event at the start of its UTC day, when that is on the chart. Jagex dates
  // posts by day, so an hourly chart shows the day's start, not the hour of the update.
  const markers = events.flatMap((e) => {
    const day = Date.parse(`${e.date}T00:00:00Z`) / 1000;
    const i = buckets.indexOf(day);
    return i < 0 ? [] : [{ x: data[bins[0]?.start == null ? i + 1 : i]!.label, e }];
  });
  const busiest = bins.reduce((a, b) => (b.total > a.total ? b : a), bins[0]!);

  return (
    <>
      <ul className={classes.legend} aria-label="Chart legend">
        {causes.map((c) => (
          <li key={c}>
            <span className={classes.swatch} style={{ color: TONE_COLOR[CAUSES[c].tone] }} />
            {CAUSES[c].label}
          </li>
        ))}
        {markers.length > 0 && <li>▼ Dated event</li>}
      </ul>
      <BarChart
        h={180}
        data={data}
        dataKey="label"
        type="stacked"
        series={causes.map((c) => ({
          name: c,
          label: CAUSES[c].label,
          color: TONE_COLOR[CAUSES[c].tone],
        }))}
        gridAxis="x"
        withLegend={false}
        valueFormatter={(v) => formatNumber(v)}
        yAxisProps={{ allowDecimals: false, width: 32 }}
        referenceLines={markers.map((m) => ({
          x: m.x,
          color: 'var(--color-accent)',
          strokeDasharray: '4 3',
          label: '▼',
          labelPosition: 'insideTopLeft',
        }))}
        role="img"
        aria-label={`Moves by the ${bucketSeconds < 86_400 ? 'hour' : 'day'} they started, over ${span}. Most started ${
          busiest.start == null
            ? 'before the chart begins'
            : `at ${bucketLabel(busiest.start, bucketSeconds)}`
        } (${formatNumber(busiest.total)}).`}
      />
      <p className={shared.small}>
        {formatNumber(dated)} of {formatNumber(rows.length)} listed moves dated by the{' '}
        {bucketSeconds < 86_400 ? 'hour' : 'day'} the price first stayed past halfway to its new
        level{bucketSeconds < 86_400 ? ', in your time zone' : ' (UTC days)'}. Bunched bars point at
        one shared cause.
      </p>
    </>
  );
}

export function PriceJumpsPage() {
  // Filters live in the URL so Back from an item returns to the same list.
  const [params, setParams] = useSearchParams();
  const win: JumpWindow =
    params.get('window') === 'HOUR' ? 'HOUR' : params.get('window') === 'WEEK' ? 'WEEK' : 'DAY';
  const direction: JumpDirection = params.get('direction') === 'DOWN' ? 'DOWN' : 'UP';
  const change = CHANGES.includes(params.get('change') ?? '') ? params.get('change')! : '10';
  const volume = VOLUMES.includes(params.get('volume') ?? '') ? params.get('volume')! : '50';
  const minPrice = PRICES.includes(params.get('price') ?? '') ? params.get('price')! : '100';
  const steady = params.get('steady') === '1';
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

  const q = useQuery(PriceJumpsQuery, {
    variables: {
      window: win,
      direction,
      minChange: Number(change) / 100,
      minDailyVolume: Number(volume),
      minPrice: Number(minPrice),
    },
    pollInterval: win === 'WEEK' ? 0 : POLL_MS,
  });
  const prev = q.previousData?.priceJumps;
  const data =
    q.data?.priceJumps ?? (prev?.window === win && prev.direction === direction ? prev : undefined);
  const w = WINDOWS.find((x) => x.value === win)!;
  const nowMs = Date.now();
  const up = direction === 'UP';

  const allRows = useMemo(() => data?.rows ?? [], [data?.rows]);
  // Steady markets only: drop moves a handful of trades or extreme offers could make.
  const rows = useMemo(
    () =>
      steady
        ? allRows.filter((r) => !r.signals.some((s) => s === 'THIN_MARKET' || s === 'SPIKY_TRADES'))
        : allRows,
    [allRows, steady],
  );
  const ratings = useItemRatings(useMemo(() => allRows.map((r) => r.itemId), [allRows]));
  const groups = useMemo(() => sourceGroups(rows), [rows]);
  const causeCounts = useMemo(() => {
    const out = new Map<JumpCause, number>();
    for (const r of rows) out.set(r.cause, (out.get(r.cause) ?? 0) + 1);
    return out;
  }, [rows]);

  const columns = useMemo<DataTableColumn<JumpRow>[]>(
    () => [
      {
        id: 'name',
        header: 'Item',
        sortable: true,
        accessor: (r) => r.name,
        render: (r) => <ItemCell row={r} />,
      },
      ratingColumn(ratings, (r) => r.itemId),
      {
        id: 'line',
        header: 'Price line',
        render: (r) => {
          const onset = r.startedAt != null && data ? data.buckets.indexOf(r.startedAt) : -1;
          return (
            <JumpSparkline
              points={r.sparkline}
              baseline={r.baselinePrice}
              onset={onset >= 0 ? onset : null}
              direction={up ? 'up' : 'down'}
              span={w.span}
            />
          );
        },
      },
      {
        id: 'change',
        header: 'Change (%)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.change,
        render: (r) => <Change value={r.change} />,
      },
      {
        id: 'baseline',
        header: 'Week before (gp)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.baselinePrice,
        render: (r) => <Gp value={r.baselinePrice} />,
      },
      {
        id: 'current',
        header: 'Now (gp)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.current,
        render: (r) => <Gp value={r.current} />,
      },
      {
        id: 'started',
        header: 'Started',
        sortable: true,
        accessor: (r) => (r.startedBefore ? 0 : r.startedAt),
        render: (r) => started(r, data?.bucketSeconds ?? 3600, nowMs),
      },
      {
        id: 'state',
        header: 'Now vs peak',
        sortable: true,
        accessor: (r) => r.kept,
        render: (r) => <StateTag state={r.state} />,
      },
      {
        id: 'cause',
        header: 'Likely cause',
        sortable: true,
        accessor: (r) => CAUSES[r.cause].label,
        render: (r) => <CauseTag cause={r.cause} />,
      },
      { id: 'from', header: 'Dropped by or from', render: (r) => <SourcesCell row={r} /> },
      {
        id: 'volume',
        header: 'Traded per day',
        numeric: true,
        sortable: true,
        accessor: (r) => r.dailyVolume,
        render: (r) => formatNumber(r.dailyVolume),
      },
      {
        id: 'gpTraded',
        header: 'Value traded per day (gp)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.price * r.dailyVolume,
        render: (r) => <Gp value={r.price * r.dailyVolume} />,
      },
      {
        id: 'volumeRatio',
        header: 'Volume vs week before (×)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.volumeRatio,
        render: (r) => (r.volumeRatio == null ? '—' : `${r.volumeRatio.toFixed(1)}×`),
      },
      {
        id: 'spread',
        header: 'Spread (%)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.spread,
        render: (r) => (r.spread == null ? '—' : formatPercent(r.spread)),
      },
      {
        id: 'margin',
        header: 'Margin after tax (gp)',
        numeric: true,
        sortable: true,
        accessor: (r) => flip(r)?.afterTax,
        render: (r) => <Gp value={flip(r)?.afterTax} />,
      },
      {
        id: 'perLimit',
        header: 'Per buy limit (gp)',
        numeric: true,
        sortable: true,
        accessor: (r) => flip(r)?.perLimit,
        render: (r) => <Gp value={flip(r)?.perLimit} />,
      },
    ],
    [data, up, w.span, nowMs, ratings],
  );

  const toolbar = (
    <div className={shared.toolbar}>
      <div>
        <p className={shared.small} id="pj-win">
          Compare with the week before
        </p>
        <SegmentedControl
          aria-labelledby="pj-win"
          data={WINDOWS.map((x) => ({ value: x.value, label: x.label }))}
          value={win}
          onChange={(v) => set('window', v === 'DAY' ? null : v)}
        />
      </div>
      <div>
        <p className={shared.small} id="pj-direction">
          Direction
        </p>
        <SegmentedControl
          aria-labelledby="pj-direction"
          data={[
            { value: 'UP', label: 'Jumped' },
            { value: 'DOWN', label: 'Crashed' },
          ]}
          value={direction}
          onChange={(v) => set('direction', v === 'DOWN' ? 'DOWN' : null)}
        />
      </div>
      <Select
        label="Moved by at least"
        w={150}
        data={CHANGES.map((c) => ({ value: c, label: `${c}%` }))}
        value={change}
        onChange={(v) => v && set('change', v === '10' ? null : v)}
        allowDeselect={false}
        comboboxProps={{ withinPortal: true }}
      />
      <Select
        label="Traded per day, at least"
        w={180}
        data={VOLUMES.map((v) => ({ value: v, label: formatNumber(Number(v)) }))}
        value={volume}
        onChange={(v) => v && set('volume', v === '50' ? null : v)}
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
      <div className={shared.toggle}>
        <Switch
          size="md"
          label="Steady markets only"
          description="Hide thin markets and spiky trades"
          checked={steady}
          onChange={(e) => set('steady', e.currentTarget.checked ? '1' : null)}
        />
      </div>
    </div>
  );

  const biggest = rows.reduce<JumpRow | undefined>(
    (a, r) => (!a || Math.abs(r.change) > Math.abs(a.change) ? r : a),
    undefined,
  );
  const sourceDriven = rows.filter((r) =>
    r.signals.some((s) => s === 'BOTTED_SOURCE' || s === 'SOURCE_MOVE'),
  ).length;
  const dated = rows.filter((r) => r.events.length > 0).length;

  let body;
  if (q.error && !data) {
    body = (
      <ErrorState
        headingLevel={3}
        title="Price jumps didn’t load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    );
  } else {
    body = (
      <>
        {data && (
          <p className={shared.small} role="status">
            {formatNumber(data.total)} {data.total === 1 ? 'item' : 'items'}
            {data.total > allRows.length
              ? ` (the ${formatNumber(allRows.length)} most traded listed)`
              : ''}
            {steady ? `, ${formatNumber(rows.length)} in steady markets` : ''} · {w.recent} against{' '}
            {formatDate(data.baselineFrom)} to {formatDate(data.baselineTo)} · median prices
            {win !== 'WEEK' ? ' · refreshes every 5 minutes' : ''}
          </p>
        )}
        <DataTable
          caption={up ? 'Items whose price jumped' : 'Items whose price crashed'}
          columns={columns}
          rows={rows}
          rowKey={(r) => r.itemId}
          rowHref={(r) => itemPath(r.itemId)}
          loading={!data}
          skeletonRows={10}
          maxHeight="70vh"
          minWidth={1920}
          pageSize={50}
          empty={
            <EmptyState
              headingLevel={3}
              title={up ? 'Nothing has jumped that far' : 'Nothing has crashed that far'}
              description="Lower the move, the daily volume or the price, or pick a longer window."
            />
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Price jumps"
        description="Items whose price moved sharply against the week before, when the move started, and the clues to why. Causes are readings of volume, spread and timing, not proof."
      />
      <div className={shared.stack}>
        <div className={shared.kpis}>
          <StatTile
            label={up ? 'Items jumped' : 'Items crashed'}
            value={data ? formatNumber(steady ? rows.length : data.total) : '…'}
            hint={`${change}% or more over ${w.recent}`}
          />
          <StatTile
            label="Biggest move"
            value={biggest ? formatPercent(biggest.change, true) : '—'}
            hint={biggest?.name ?? 'Nothing listed'}
          />
          <StatTile
            label="Source-driven"
            value={data ? formatNumber(sourceDriven) : '…'}
            hint="Botted source or a source moving"
          />
          <StatTile
            label="Near a dated event"
            value={data ? formatNumber(dated) : '…'}
            hint="Started just after an update or a ban wave"
          />
        </div>

        <Panel title={up ? 'Jumps' : 'Crashes'} emphasis>
          {toolbar}
          <div style={{ marginTop: 'var(--space-16)' }}>{body}</div>
        </Panel>

        <div className={shared.columns}>
          <Panel title="When they started">
            {!data ? (
              <p className={shared.note}>Loading…</p>
            ) : rows.length === 0 ? (
              <p className={shared.note}>Nothing to chart with these filters.</p>
            ) : (
              <OnsetChart
                rows={rows}
                buckets={data.buckets}
                bucketSeconds={data.bucketSeconds}
                direction={direction}
                events={data.events}
                span={w.span}
              />
            )}
          </Panel>

          <Panel title="Likely causes">
            {!data ? (
              <p className={shared.note}>Loading…</p>
            ) : (
              <dl className={bw.definitions}>
                {causesFor(direction).map((c) => (
                  <div key={c}>
                    <dt>
                      <CauseTag cause={c} /> ·{' '}
                      <span className={shared.small}>
                        {formatNumber(causeCounts.get(c) ?? 0)} listed
                      </span>
                    </dt>
                    <dd>{CAUSES[c].definition}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Panel>
        </div>

        <div className={shared.columns}>
          <Panel title="Moving together">
            {!data ? (
              <p className={shared.note}>Loading…</p>
            ) : groups.length === 0 ? (
              <EmptyState
                headingLevel={3}
                title="No source is moving as a whole"
                description={
                  data.sourcesSyncedAt
                    ? 'When several drops of one NPC, or products of one activity, move the same way, they are grouped here: a ban wave or an update at that source.'
                    : 'Run pnpm sync:drops to snapshot NPC drops and skilling products, then restart the server.'
                }
              />
            ) : (
              <ul className={bw.npcList}>
                {groups.map((g) => (
                  <li key={`${g.kind}:${g.id}`}>
                    <div className={bw.npcHead}>
                      <Link to={botSourcePath(g.kind, g.id)}>{g.name}</Link>
                      <span className={shared.small}>
                        {formatNumber(g.moved)} of {formatNumber(g.traded)} traded{' '}
                        {g.kind === 'NPC' ? 'drops' : 'products'} {up ? 'up' : 'down'}
                      </span>
                    </div>
                    <ul className={classes.groupItems}>
                      {g.items.map((it) => (
                        <li key={it.itemId}>
                          <Link to={itemPath(it.itemId)}>{it.name}</Link>{' '}
                          <Change value={it.change} />
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="News and ban waves">
            {!data ? (
              <p className={shared.note}>Loading…</p>
            ) : (
              <>
                {!data.newsAvailable && (
                  <p className={shared.small} role="status">
                    Jagex’s news feed could not be read, so updates are missing.
                  </p>
                )}
                {data.events.length === 0 ? (
                  <p className={shared.note}>No news or ban waves in the last three weeks.</p>
                ) : (
                  <EventList events={data.events} />
                )}
                <p className={shared.small} style={{ marginTop: 'var(--space-12)' }}>
                  Jagex news from the last three weeks and researched ban waves from the last 90
                  days. A move that starts the day of a Game Updates post (or the day after) is
                  tagged After update; within 14 days of a ban wave, After ban wave.
                </p>
              </>
            )}
          </Panel>
        </div>

        <Panel title="How ratings work">
          <RatingKey />
        </Panel>

        <Panel title="How to read it">
          <dl className={bw.definitions}>
            {(Object.keys(SIGNALS) as (keyof typeof SIGNALS)[]).map((s) => (
              <div key={s}>
                <dt>{SIGNALS[s].label}</dt>
                <dd>{SIGNALS[s].definition}</dd>
              </div>
            ))}
            {(Object.keys(STATES) as JumpState[]).map((s) => (
              <div key={s}>
                <dt>Now vs peak: {STATES[s].label}</dt>
                <dd>{STATES[s].definition}</dd>
              </div>
            ))}
          </dl>
          <p className={shared.small} style={{ marginTop: 'var(--space-16)' }}>
            Each move compares the median {win === 'WEEK' ? 'daily' : 'hourly'} price over{' '}
            {w.recent} with the median daily price of the seven whole UTC days before it, so a few
            trades at absurd offers are flagged as Spiky trades rather than counted as the move.
            “Now” is the latest 5-minute average (or the latest trade); margins use the latest
            instant prices and the 2% Grand Exchange tax. Sources:{' '}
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
