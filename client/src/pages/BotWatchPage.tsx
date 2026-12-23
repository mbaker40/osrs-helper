import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { SegmentedControl, Select, Switch, Tabs } from '@mantine/core';
import { botSourcePath, itemPath } from '../app/navigation';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  PageHeader,
  Panel,
  WikiLink,
  type DataTableColumn,
} from '../components';
import type { BotWatchKind, BotWatchQuery as BotWatchResult, TrendLookback } from '../gql/graphql';
import { BotMarketHistoryQuery, BotWatchQuery } from '../graphql/ge';
import { formatDate, formatNumber } from '../lib/format';
import { useActiveProfile } from '../state/store';
import {
  Change,
  EvidenceList,
  SIGNAL_ORDER,
  SIGNALS,
  SignalList,
  SignalTag,
  WatchButton,
  botScore,
  formatFloorGap,
  formatRank,
  formatShopFloor,
  MAX_HISTORY_ITEMS,
  SourceSearch,
  kindNoun,
  useItemHistory,
  withHistory,
} from './botWatchShared';
import { ratingColumn, RatingKey, useItemRatings } from './ratingShared';
import classes from './BotWatchPage.module.css';
import shared from './pages.module.css';

type Row = BotWatchResult['botWatch']['rows'][number] & {
  /** Three-year price percentile, once the row's history has loaded. */
  percentile: number | null;
};

const LOOKBACKS: { value: TrendLookback; label: string }[] = [
  { value: 'MONTH', label: '30 days' },
  { value: 'QUARTER', label: '90 days' },
];
const DECLINES = ['5', '10', '20', '30'];
const VOLUMES = ['0', '50', '500', '5000'];

const COPY: Record<
  BotWatchKind,
  {
    tab: string;
    panel: string;
    caption: string;
    sourcesHeader: string;
    empty: string;
    listTitle: string;
    listFile: string;
  }
> = {
  COMBAT: {
    tab: 'Monster drops',
    panel: 'Falling drops',
    caption: 'Falling items that NPCs drop',
    sourcesHeader: 'Dropped by',
    empty: 'Nothing NPCs drop',
    listTitle: 'Botted NPCs',
    listFile: 'server/data/ge/botted-npcs.json',
  },
  SKILLING: {
    tab: 'Skilling',
    panel: 'Falling skilling products',
    caption: 'Falling items that gathering skills produce',
    sourcesHeader: 'From',
    empty: 'Nothing the gathering skills produce',
    listTitle: 'Botted activities',
    listFile: 'server/data/ge/botted-activities.json',
  },
};

function Sources({ row }: { row: Row }) {
  const more = row.sourceCount - row.sources.length;
  return (
    <ul className={classes.sources}>
      {row.sources.map((s) => (
        <li key={s.id}>
          <Link to={botSourcePath(s.kind, s.id)}>
            <span className={s.botted ? classes.botted : undefined}>{s.name}</span>
          </Link>{' '}
          <span className={classes.rarity}>
            {s.rarity}
            {s.kind === 'ACTIVITY' && s.level != null && ` · lvl ${s.level}`}
            {s.botted && ' · botted'}
          </span>
        </li>
      ))}
      {more > 0 && <li className={classes.more}>and {formatNumber(more)} more</li>}
    </ul>
  );
}

function Watchlist() {
  const list = useActiveProfile().watchlist ?? [];
  if (!list.length)
    return (
      <p className={shared.note}>
        Star an NPC or activity on its page to keep it here. The list is saved per profile in this
        browser.
      </p>
    );
  return (
    <ul className={classes.watchlist}>
      {list.map((w) => (
        <li key={`${w.kind}:${w.id}`}>
          <WatchButton kind={w.kind} id={w.id} name={w.name} />
          <Link to={botSourcePath(w.kind, w.id)}>{w.name}</Link>
          <span className={shared.small}>{kindNoun(w.kind)}</span>
        </li>
      ))}
    </ul>
  );
}

function CaseStudies() {
  const q = useQuery(BotMarketHistoryQuery);
  const h = q.data?.botMarketHistory;
  if (q.error && !h)
    return (
      <ErrorState
        headingLevel={3}
        title="Case studies didn’t load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    );
  if (!h) return <p className={shared.note}>Loading…</p>;
  if (!h.caseStudies.length)
    return (
      <EmptyState
        headingLevel={3}
        title="No case studies yet"
        description="They come from server/data/ge/bot-market-history.json, where every entry needs a source."
      />
    );
  return (
    <>
      {h.patterns.length > 0 && (
        <>
          <h3 className={classes.subhead}>What they have in common</h3>
          <ul className={classes.patterns}>
            {h.patterns.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </>
      )}
      <h3 className={classes.subhead}>Cases</h3>
      <ul className={classes.npcList}>
        {h.caseStudies.map((c) => (
          <li key={c.sourceUrl + c.title}>
            <div className={classes.npcHead}>
              <strong>{c.title}</strong>
              <span className={shared.small}>{formatDate(c.date)}</span>
            </div>
            <p className={classes.npcMeta}>
              {c.items.join(', ')}
              {c.activity ? ` · ${c.activity}` : ''}
            </p>
            <p className={classes.evidence}>{c.whatHappened}</p>
            <p className={classes.npcMeta}>
              <WikiLink href={c.sourceUrl}>
                {c.sourceKind === 'reddit'
                  ? 'Reddit thread'
                  : c.sourceKind === 'jagex'
                    ? 'Jagex'
                    : c.sourceKind === 'wiki'
                      ? 'OSRS Wiki'
                      : c.sourceKind === 'forum'
                        ? 'Forum post'
                        : 'News report'}
              </WikiLink>
              {c.estimated ? ' · player account, not verified against price data' : ''}
            </p>
          </li>
        ))}
      </ul>
      <p className={shared.small} style={{ marginTop: 'var(--space-12)' }}>
        Researched {h.writtenAt ? formatDate(h.writtenAt) : ''}. Past moves do not promise future
        ones; most bans thin supply for weeks, not years.
      </p>
    </>
  );
}

export function BotWatchPage() {
  // Filters live in the URL so Back from an item returns to the same list.
  const [params, setParams] = useSearchParams();
  const kind: BotWatchKind = params.get('tab') === 'skilling' ? 'SKILLING' : 'COMBAT';
  const lookback: TrendLookback = params.get('lookback') === 'QUARTER' ? 'QUARTER' : 'MONTH';
  const decline = DECLINES.includes(params.get('decline') ?? '') ? params.get('decline')! : '10';
  const volume = VOLUMES.includes(params.get('volume') ?? '') ? params.get('volume')! : '50';
  const confirmedOnly = params.get('confirmed') === '1';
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

  const q = useQuery(BotWatchQuery, {
    variables: {
      kind,
      lookback,
      minDecline: Number(decline) / 100,
      minDailyVolume: Number(volume),
      confirmedOnly,
    },
  });
  const prev = q.previousData?.botWatch;
  const data = q.data?.botWatch ?? (prev?.kind === kind ? prev : undefined);
  const days = lookback === 'QUARTER' ? 90 : 30;
  const copy = COPY[kind];

  // Long-run signals cost two history requests per item, so only the top rows get them.
  const baseRows = useMemo(() => data?.rows ?? [], [data?.rows]);
  const itemIds = useMemo(() => baseRows.map((r) => r.itemId), [baseRows]);
  const history = useItemHistory(itemIds);
  const ratings = useItemRatings(itemIds);
  const rows = useMemo<Row[]>(
    () =>
      baseRows.map((r) => {
        const h = history.byId.get(r.itemId);
        return { ...r, signals: withHistory(r.signals, h), percentile: h?.percentile ?? null };
      }),
    [baseRows, history.byId],
  );
  const evidence = useMemo(
    () => [...(data?.evidence ?? [])].sort((a, b) => Number(a.historical) - Number(b.historical)),
    [data?.evidence],
  );

  const columns = useMemo<DataTableColumn<Row>[]>(
    () => [
      { id: 'name', header: 'Item', sortable: true, accessor: (r) => r.name },
      ratingColumn(ratings, (r) => r.itemId),
      {
        id: 'price',
        header: 'Price (gp)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.price,
        render: (r) => <Gp value={r.price} />,
      },
      {
        id: 'change',
        header: `Change, ${days} days (%)`,
        numeric: true,
        sortable: true,
        accessor: (r) => r.change,
        render: (r) => <Change value={r.change} />,
      },
      {
        id: 'volume',
        header: 'Traded per day',
        numeric: true,
        sortable: true,
        accessor: (r) => r.dailyVolume,
        render: (r) => formatNumber(r.dailyVolume),
      },
      {
        id: 'volumeChange',
        header: 'Volume change (%)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.volumeChange,
        render: (r) => <Change value={r.volumeChange} />,
      },
      {
        id: 'floor',
        header: 'Above alch floor (%)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.floorGap,
        render: (r) => formatFloorGap(r.floorGap),
      },
      {
        id: 'shopFloor',
        header: 'Above shop floor (%)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.shopFloorGap,
        render: (r) => formatShopFloor(r),
      },
      {
        id: 'rank',
        header: '3-year price rank (%)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.percentile,
        render: (r) => formatRank(r.percentile),
      },
      {
        id: 'signals',
        header: 'Signals',
        sortable: true,
        accessor: (r) => botScore(r.signals),
        render: (r) => <SignalList signals={r.signals} />,
      },
      { id: 'sources', header: copy.sourcesHeader, render: (r) => <Sources row={r} /> },
    ],
    [days, copy.sourcesHeader, ratings],
  );

  const toolbar = (
    <div className={shared.toolbar}>
      <div>
        <p className={shared.small} id="bw-lookback">
          Compare this week with
        </p>
        <SegmentedControl
          aria-labelledby="bw-lookback"
          data={LOOKBACKS.map((l) => ({ ...l, label: `${l.label} ago` }))}
          value={lookback}
          onChange={(v) => set('lookback', v === 'QUARTER' ? 'QUARTER' : null)}
        />
      </div>
      <Select
        label="Fallen by at least"
        w={160}
        data={DECLINES.map((d) => ({ value: d, label: `${d}%` }))}
        value={decline}
        onChange={(v) => v && set('decline', v === '10' ? null : v)}
        allowDeselect={false}
        comboboxProps={{ withinPortal: true }}
      />
      <Select
        label="Traded per day, at least"
        w={200}
        data={VOLUMES.map((v) => ({ value: v, label: formatNumber(Number(v)) }))}
        value={volume}
        onChange={(v) => v && set('volume', v === '50' ? null : v)}
        allowDeselect={false}
        comboboxProps={{ withinPortal: true }}
      />
      <div className={shared.toggle}>
        <Switch
          size="md"
          label="Confirmed botted sources only"
          checked={confirmedOnly}
          onChange={(e) => set('confirmed', e.currentTarget.checked ? '1' : null)}
        />
      </div>
    </div>
  );

  let body;
  if (q.error && !data) {
    body = (
      <ErrorState
        headingLevel={3}
        title="Bot watch didn’t load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    );
  } else if (data && !data.syncedAt) {
    body = (
      <EmptyState
        headingLevel={3}
        title="No source data yet"
        description="Run pnpm sync:drops to snapshot NPC drops and gathering-skill products from the OSRS Wiki, then restart the server."
      />
    );
  } else {
    body = (
      <>
        {data && (
          <p className={shared.small} role="status">
            {formatNumber(data.rows.length)} {data.rows.length === 1 ? 'item' : 'items'} · this week
            (from {formatDate(data.recentFrom)}) against the week from{' '}
            {formatDate(data.baselineFrom)} · prices are volume-weighted daily averages
          </p>
        )}
        {data && data.rows.length > 0 && (
          <p className={shared.small} role="status">
            {history.loading
              ? `Loading three years of history for the top ${formatNumber(Math.min(data.rows.length, MAX_HISTORY_ITEMS))} rows…`
              : history.error
                ? 'Long-run history could not be loaded, so Multi-year low, Volume glut and Supply gone are missing.'
                : `Long-run signals and the 3-year rank cover the top ${formatNumber(Math.min(data.rows.length, MAX_HISTORY_ITEMS))} rows; open an item’s source for the rest.`}
          </p>
        )}
        <DataTable
          caption={copy.caption}
          columns={columns}
          rows={rows}
          rowKey={(r) => r.itemId}
          rowHref={(r) => itemPath(r.itemId)}
          loading={!data}
          skeletonRows={10}
          maxHeight="70vh"
          minWidth={1600}
          pageSize={50}
          empty={
            <EmptyState
              headingLevel={3}
              title="No item matches these filters"
              description={`${copy.empty} has fallen that far on that volume. Lower the fall or the daily volume, or turn off confirmed sources only.`}
            />
          }
        />
      </>
    );
  }

  const signals = SIGNAL_ORDER.filter((s) => kind === 'COMBAT' || s !== 'EASY_SOURCE');

  return (
    <>
      <PageHeader
        title="Bot watch"
        description="Items from monsters and gathering skills whose price is falling, with signs that bots may be supplying them. Signals are hints, not proof, and a falling price can keep falling."
      />
      <div className={shared.stack}>
        <div className={shared.columns}>
          <Panel title="Look up">
            <SourceSearch />
          </Panel>
          <Panel title="Your watchlist">
            <Watchlist />
          </Panel>
        </div>

        <Tabs
          value={kind}
          onChange={(v) => set('tab', v === 'SKILLING' ? 'skilling' : null)}
          keepMounted={false}
        >
          <Tabs.List mb="lg">
            <Tabs.Tab value="COMBAT">{COPY.COMBAT.tab}</Tabs.Tab>
            <Tabs.Tab value="SKILLING">{COPY.SKILLING.tab}</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value={kind}>
            <div className={shared.stack}>
              <Panel title={copy.panel} emphasis>
                {toolbar}
                <div style={{ marginTop: 'var(--space-16)' }}>{body}</div>
              </Panel>

              <div className={shared.columns}>
                <Panel title={copy.listTitle}>
                  {!data ? (
                    <p className={shared.note}>Loading…</p>
                  ) : evidence.length === 0 ? (
                    <EmptyState
                      headingLevel={3}
                      title="No researched list yet"
                      description={`Confirmed sources come from ${copy.listFile}, where every entry needs a source. Until it exists, only the computed signals are shown.`}
                    />
                  ) : (
                    <>
                      <p className={shared.small}>
                        Researched{' '}
                        {data.evidenceWrittenAt ? formatDate(data.evidenceWrittenAt) : ''}. Each
                        entry links the source that says it is botted; only sources from the last
                        three years confirm anything.
                      </p>
                      <EvidenceList evidence={evidence} />
                    </>
                  )}
                </Panel>

                <Panel title="How to read it">
                  <dl className={classes.definitions}>
                    {signals.map((s) => (
                      <div key={s}>
                        <dt>
                          <SignalTag signal={s} />
                        </dt>
                        <dd>{SIGNALS[s].definition}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className={shared.small} style={{ marginTop: 'var(--space-16)' }}>
                    The 3-year price rank is the share of the last three years’ guide prices at or
                    below today’s: 0% is the cheapest it has been. Shop floors come from the wiki’s
                    shop tables.
                  </p>
                  <p className={shared.small} style={{ marginTop: 'var(--space-16)' }}>
                    Rows with more bot signals come first, then the steepest fall.{' '}
                    {kind === 'COMBAT'
                      ? 'Drops come from the wiki’s drop tables'
                      : 'Products come from the wiki’s skilling drop tables and each gathering skill’s actions'}
                    {data?.syncedAt ? ` (synced ${formatDate(data.syncedAt)})` : ''}; anything rarer
                    than 1 in 10,000 is left out. Sources:{' '}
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
            </div>
          </Tabs.Panel>
        </Tabs>

        <Panel title="How ratings work">
          <RatingKey />
        </Panel>

        <Panel title="After past ban waves">
          <CaseStudies />
        </Panel>
      </div>
    </>
  );
}
