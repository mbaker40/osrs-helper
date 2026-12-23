/**
 * Bot watch detail for one NPC or gathering activity: every tradeable item it gives, with its
 * drop rate, share of supply and this week's metrics. The 12 items worth most per kill or action
 * get a chart each; any other item can be charted from the table.
 */
import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { Button, SegmentedControl, Skeleton } from '@mantine/core';
import { itemPath } from '../app/navigation';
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
import type {
  BotWatchSourceQuery as SourceResult,
  SourceKind,
  TrendLookback,
} from '../gql/graphql';
import { BotMarketHistoryQuery, BotWatchSourceQuery } from '../graphql/ge';
import { formatDate, formatNumber } from '../lib/format';
import { BotItemChart, type ChartMarker } from './BotItemChart';
import {
  Change,
  EvidenceList,
  SignalList,
  WatchButton,
  botScore,
  formatFloorGap,
  formatRank,
  formatShopFloor,
  kindNoun,
  levelLabel,
  useItemHistory,
  withHistory,
  type BotHistorySignals,
} from './botWatchShared';
import {
  RatingCell,
  ratingColumn,
  RatingKey,
  useItemRatings,
  type ItemRatings,
} from './ratingShared';
import classes from './BotWatchPage.module.css';
import shared from './pages.module.css';

type Detail = NonNullable<SourceResult['botWatchSource']>;
type Item = Detail['items'][number] & {
  /** Long-run history, once it has loaded. */
  history?: BotHistorySignals;
};

/** Items charted by default: the most gp per kill or action. */
export const TOP_CHARTS = 12;

const parseKind = (raw: string | undefined): SourceKind | null =>
  raw === 'npc' ? 'NPC' : raw === 'activity' ? 'ACTIVITY' : null;

/** "1 in 128" for a chance; the wiki's word otherwise. */
function rate(item: Item) {
  if (item.chance == null) return item.rarity;
  if (item.chance >= 1) return item.rarity === 'Per action' ? 'Every action' : 'Always';
  return `1 in ${formatNumber(Math.round(1 / item.chance))}`;
}

function gpPer(value: number | null | undefined) {
  if (value == null) return '—';
  if (value < 1) return `${value.toFixed(2)} gp`;
  return <Gp value={value} />;
}

/** "Ali's Discount Wares pays 200 gp, whatever its stock" or the 10% minimum. */
function shopFloorNote(item: Item) {
  if (item.shopFloor == null) return '';
  return item.shopFloorShop
    ? `${item.shopFloorShop} pays ${formatNumber(item.shopFloor)} gp each, whatever its stock`
    : `Any shop pays at least ${formatNumber(item.shopFloor)} gp (10% of value), however overstocked`;
}

function ItemCard({
  item,
  kind,
  markers,
  nowMs,
  ratings,
}: {
  item: Item;
  kind: SourceKind;
  markers: readonly ChartMarker[];
  nowMs: number;
  ratings: ItemRatings;
}) {
  const per = kind === 'NPC' ? 'kill' : 'action';
  return (
    <article
      className={classes.card}
      id={`item-${item.itemId}`}
      aria-labelledby={`item-${item.itemId}-name`}
    >
      <div className={classes.cardHead}>
        <h3 id={`item-${item.itemId}-name`}>
          <Link to={itemPath(item.itemId)}>{item.name}</Link>
        </h3>
        <span className={shared.small}>{item.botted ? 'Botted here' : ''}</span>
      </div>
      <RatingCell ratings={ratings} itemId={item.itemId} />
      <SignalList signals={item.signals} />
      <dl className={classes.facts}>
        <div>
          <dt>Price</dt>
          <dd>{item.price == null ? '—' : <Gp value={item.price} />}</dd>
        </div>
        <div>
          <dt>Change</dt>
          <dd>
            <Change value={item.change} />
          </dd>
        </div>
        <div>
          <dt>Traded per day</dt>
          <dd>{formatNumber(item.dailyVolume)}</dd>
        </div>
        <div>
          <dt>Volume change</dt>
          <dd>
            <Change value={item.volumeChange} />
          </dd>
        </div>
        <div>
          <dt>Rate</dt>
          <dd>
            {rate(item)}
            {item.quantity && item.quantity !== '1' ? ` × ${item.quantity}` : ''}
          </dd>
        </div>
        <div>
          <dt>Per {per}</dt>
          <dd>{gpPer(item.gpPerAction)}</dd>
        </div>
        <div>
          <dt>Above alch floor</dt>
          <dd>{formatFloorGap(item.floorGap)}</dd>
        </div>
        <div>
          <dt>Above shop floor</dt>
          <dd title={item.shopFloor == null ? undefined : shopFloorNote(item)}>
            {formatShopFloor(item)}
          </dd>
        </div>
        <div>
          <dt>3-year range</dt>
          <dd>
            {item.history?.low == null || item.history.high == null ? (
              '—'
            ) : (
              <>
                <Gp value={item.history.low} />–<Gp value={item.history.high} />
              </>
            )}
          </dd>
        </div>
        <div>
          <dt>3-year price rank</dt>
          <dd>{formatRank(item.history?.percentile)}</dd>
        </div>
        <div>
          <dt>Volume vs year</dt>
          <dd>
            {item.history?.volumeRatio == null ? '—' : `${item.history.volumeRatio.toFixed(1)}×`}
          </dd>
        </div>
        <div>
          <dt>Other sources</dt>
          <dd>{formatNumber(item.sourceCount - 1)}</dd>
        </div>
      </dl>
      <BotItemChart itemId={item.itemId} name={item.name} markers={markers} nowMs={nowMs} />
    </article>
  );
}

export function BotWatchSourcePage() {
  const params = useParams();
  const kind = parseKind(params.kind);
  const id = params.id ?? '';
  const [search, setSearch] = useSearchParams();
  const lookback: TrendLookback = search.get('lookback') === 'QUARTER' ? 'QUARTER' : 'MONTH';
  const [extra, setExtra] = useState<number[]>([]);
  // One clock per page so every chart crops "90 days" at the same moment.
  const [nowMs] = useState(() => Date.now());

  const q = useQuery(BotWatchSourceQuery, {
    variables: { kind: kind ?? 'NPC', id, lookback },
    skip: kind == null || !id,
  });
  const history = useQuery(BotMarketHistoryQuery);
  const markers = useMemo<ChartMarker[]>(
    () =>
      (history.data?.botMarketHistory.banWaves ?? []).map((w) => ({
        date: w.date,
        label: w.title,
      })),
    [history.data],
  );
  const d = (q.data ?? q.previousData)?.botWatchSource;
  const per = kind === 'NPC' ? 'kill' : 'action';

  const charted = useMemo(() => {
    if (!d) return [];
    const top = d.items.filter((i) => i.gpPerAction != null).slice(0, TOP_CHARTS);
    const ids = new Set(top.map((i) => i.itemId));
    const more = extra.flatMap((x) => d.items.find((i) => i.itemId === x && !ids.has(x)) ?? []);
    return [...top, ...more];
  }, [d, extra]);
  const chartedIds = new Set(charted.map((i) => i.itemId));

  // Long-run history: charted items first, then the rest of the table, up to the cap.
  const historyIds = useMemo(
    () => [...new Set([...charted, ...(d?.items ?? [])].map((i) => i.itemId))],
    [charted, d],
  );
  const longRun = useItemHistory(historyIds);
  const ratings = useItemRatings(historyIds);
  const withLongRun = (i: Detail['items'][number]): Item => {
    const h = longRun.byId.get(i.itemId);
    return { ...i, history: h, signals: withHistory(i.signals, h) };
  };

  const columns = useMemo<DataTableColumn<Item>[]>(
    () => [
      { id: 'name', header: 'Item', sortable: true, accessor: (r) => r.name },
      ratingColumn(ratings, (r) => r.itemId),
      { id: 'rate', header: 'Rate', sortable: true, accessor: (r) => r.chance, render: rate },
      { id: 'qty', header: 'Quantity', accessor: (r) => r.quantity },
      {
        id: 'gp',
        header: `Per ${per} (gp)`,
        numeric: true,
        sortable: true,
        accessor: (r) => r.gpPerAction,
        render: (r) => gpPer(r.gpPerAction),
      },
      {
        id: 'price',
        header: 'Price (gp)',
        numeric: true,
        sortable: true,
        accessor: (r) => r.price,
        render: (r) => (r.price == null ? '—' : <Gp value={r.price} />),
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
        id: 'volume',
        header: 'Traded per day',
        numeric: true,
        sortable: true,
        accessor: (r) => r.dailyVolume,
        render: (r) => formatNumber(r.dailyVolume),
      },
      {
        id: 'signals',
        header: 'Signals',
        sortable: true,
        accessor: (r) => botScore(r.signals),
        render: (r) => <SignalList signals={r.signals} />,
      },
      {
        id: 'chart',
        header: 'Chart',
        render: (r) =>
          chartedIds.has(r.itemId) ? (
            <a href={`#item-${r.itemId}`} className={shared.inlineTarget}>
              View
            </a>
          ) : (
            <Button
              size="compact-sm"
              variant="default"
              aria-label={`Chart ${r.name}`}
              onClick={() => {
                setExtra((e) => [...e, r.itemId]);
                requestAnimationFrame(() =>
                  document.getElementById(`item-${r.itemId}`)?.scrollIntoView({ block: 'center' }),
                );
              }}
            >
              Chart
            </Button>
          ),
      },
    ],
    // chartedIds is derived from `charted`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [per, charted, ratings],
  );

  if (kind == null || !id) {
    return (
      <>
        <PageHeader title="Not a Bot watch page" />
        <EmptyState
          title="That address is not an NPC or activity"
          description="Detail pages live at /ge/bot-watch/npc/<name> or /ge/bot-watch/activity/<name>. Search from Bot watch instead."
          action={
            <Button component={Link} to="/ge/bot-watch">
              Bot watch
            </Button>
          }
        />
      </>
    );
  }

  const back = (
    <Button component={Link} to="/ge/bot-watch" variant="default">
      Bot watch
    </Button>
  );

  if (q.error && !d) {
    return (
      <>
        <PageHeader title={id} actions={back} />
        <ErrorState
          title="This page didn’t load"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      </>
    );
  }
  if (!q.data && !q.previousData) {
    return (
      <>
        <PageHeader title={id} actions={back} />
        <div className={shared.stack} aria-busy="true" aria-label="Loading">
          <Skeleton height={120} />
          <Skeleton height={400} />
        </div>
      </>
    );
  }
  if (!d) {
    return (
      <>
        <PageHeader title={id} actions={back} />
        <EmptyState
          title={`No ${kindNoun(kind)} called ${id}`}
          description="It is not in the drops or skilling snapshots, or it gives nothing tradeable. Search from Bot watch for the wiki's page name."
          action={back}
        />
      </>
    );
  }

  const facts = [
    kind === 'NPC' ? 'NPC' : 'Gathering activity',
    levelLabel(d),
    d.slayerLevel ? `Slayer ${d.slayerLevel}` : '',
    d.members == null ? '' : d.members ? 'Members' : 'Free-to-play',
  ].filter(Boolean);
  const unrated = d.items.filter((i) => i.gpPerAction == null).length;

  return (
    <>
      <PageHeader
        title={d.name}
        description={
          <>
            {facts.join(' · ')} ·{' '}
            <WikiLink href={d.wikiUrl} className={shared.inlineTarget}>
              OSRS Wiki
            </WikiLink>
          </>
        }
        actions={
          <div className={classes.headActions}>
            <WatchButton kind={d.kind} id={d.id} name={d.name} />
            {back}
          </div>
        }
      />
      <div className={shared.stack}>
        {d.evidence.length > 0 && (
          <Panel title="Botting evidence">
            <EvidenceList
              evidence={[...d.evidence].sort((a, b) => Number(a.historical) - Number(b.historical))}
              showFalling={false}
            />
          </Panel>
        )}

        <Panel
          title={`Most valuable per ${per}`}
          emphasis
          actions={
            <SegmentedControl
              aria-label="Compare this week with"
              value={lookback}
              onChange={(v) =>
                setSearch(v === 'QUARTER' ? { lookback: 'QUARTER' } : {}, { replace: true })
              }
              data={[
                { value: 'MONTH', label: '30 days ago' },
                { value: 'QUARTER', label: '90 days ago' },
              ]}
            />
          }
        >
          <p className={shared.small} role="status">
            Metrics compare this week (from {formatDate(d.recentFrom)}) with the week from{' '}
            {formatDate(d.baselineFrom)}. Per {per} is chance × average quantity × this week’s
            price.
            {markers.length > 0 && ' ▼ marks a sourced ban wave or anti-bot change.'}
          </p>
          {charted.length === 0 ? (
            <EmptyState
              headingLevel={3}
              title={`No item has a known rate per ${per}`}
              description="Its drops use word rarities such as Common, so gp per kill cannot be worked out. Chart any item from the table below."
            />
          ) : (
            <div className={classes.cards} style={{ marginTop: 'var(--space-16)' }}>
              {charted.map((i) => (
                <ItemCard
                  key={i.itemId}
                  item={withLongRun(i)}
                  kind={d.kind}
                  markers={markers}
                  nowMs={nowMs}
                  ratings={ratings}
                />
              ))}
            </div>
          )}
        </Panel>

        <Panel title={`Everything it gives (${formatNumber(d.items.length)})`}>
          <DataTable
            caption={`Tradeable items from ${d.name}`}
            columns={columns}
            rows={d.items.map(withLongRun)}
            rowKey={(r) => r.itemId}
            maxHeight="70vh"
            minWidth={1260}
            pageSize={50}
            empty={
              <EmptyState
                headingLevel={3}
                title="Nothing tradeable"
                description="None of its drops or products is on the Grand Exchange."
              />
            }
          />
          <p className={shared.small} style={{ marginTop: 'var(--space-8)' }}>
            {unrated > 0 &&
              `${formatNumber(unrated)} ${unrated === 1 ? 'item has' : 'items have'} a word rarity and no per-${per} value. `}
            Rates are from the wiki
            {d.syncedAt ? ` (synced ${formatDate(d.syncedAt)})` : ''}; drops rarer than 1 in 10,000
            are left out. Sources:{' '}
            {d.sources.map((s, i) => (
              <span key={s.url + s.label}>
                {i > 0 && ', '}
                <WikiLink href={s.url}>{s.label}</WikiLink>
              </span>
            ))}
            .
          </p>
        </Panel>

        <Panel title="How ratings work">
          <RatingKey />
        </Panel>
      </div>
    </>
  );
}
