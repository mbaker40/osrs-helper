import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, NumberInput, SegmentedControl } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { MagicAlchemyQuery as AlchemyData } from '../../gql/graphql';
import { MagicAlchemyQuery } from '../../graphql/magic';
import { formatNumber } from '../../lib/format';
import { timeAgo } from '../../lib/ge';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  filterAlch,
  priceCheck,
  profitPerCast,
  profitPerLimit,
  runeCost,
  type AlchFilter,
  type PriceCheck,
} from './alchemy';
import classes from './magic.module.css';
import { NotSynced, TabSkeleton } from './Shared';

type Item = NonNullable<AlchemyData['magicHub']['alchemy']['items']>[number];
type Row = Item & { profit: number | null; limitProfit: number | null; check: PriceCheck };

const MEMBERS: { value: AlchFilter['members']; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'free', label: 'Free to play' },
  { value: 'members', label: 'Members' },
];

/** Worst first when sorted ascending, so the prices to distrust can be brought together. */
const CHECK_ORDER: Readonly<Record<PriceCheck, number>> = {
  unknown: 0,
  old: 1,
  thin: 2,
  recent: 3,
};

const columns = (nowMs: number): DataTableColumn<Row>[] => [
  { id: 'name', header: 'Item', sortable: true, accessor: (i) => i.name },
  {
    id: 'profit',
    header: 'Profit (gp/cast)',
    numeric: true,
    sortable: true,
    accessor: (i) => i.profit,
    render: (i) => <Gp value={i.profit} signed full />,
  },
  {
    id: 'check',
    header: 'Price check',
    sortable: true,
    accessor: (i) => CHECK_ORDER[i.check],
    render: (i) =>
      i.check === 'recent' ? (
        <Status tone="success">Recent</Status>
      ) : i.check === 'old' ? (
        <Status tone="danger">Old price</Status>
      ) : i.check === 'thin' ? (
        <Status tone="info">Few trades</Status>
      ) : (
        <Status tone="neutral">{i.buyPrice == null ? 'No price' : 'No volume'}</Status>
      ),
  },
  {
    id: 'bought',
    header: 'Last bought',
    sortable: true,
    accessor: (i) => i.buyTime,
    render: (i) => timeAgo(i.buyTime, nowMs) || '—',
  },
  {
    id: 'volume',
    header: 'Traded, last hour',
    numeric: true,
    sortable: true,
    accessor: (i) => i.volume,
  },
  {
    id: 'buy',
    header: 'Buy price (gp)',
    numeric: true,
    sortable: true,
    accessor: (i) => i.buyPrice,
    render: (i) => <Gp value={i.buyPrice} full />,
  },
  {
    id: 'alch',
    header: 'Alchemy value (gp)',
    numeric: true,
    sortable: true,
    accessor: (i) => i.highAlch,
  },
  {
    id: 'limit',
    header: 'Buy limit (per 4 hours)',
    numeric: true,
    sortable: true,
    accessor: (i) => i.limit,
  },
  {
    id: 'limitProfit',
    header: 'Profit per limit (gp)',
    numeric: true,
    sortable: true,
    accessor: (i) => i.limitProfit,
    render: (i) => <Gp value={i.limitProfit} signed full />,
  },
  { id: 'members', header: 'Members', accessor: (i) => (i.members ? 'Yes' : 'No') },
];

const asNumber = (v: string | number): number | null =>
  v === '' || !Number.isFinite(Number(v)) ? null : Number(v);

/** Magic → High alchemy: what casting High Level Alchemy on each item makes at live prices. */
export default function AlchemyTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'magic');
  const level = me.known ? me.level : null;
  const [members, setMembers] = useState<AlchFilter['members']>('all');
  const [minLimit, setMinLimit] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [recentOnly, setRecentOnly] = useState(false);
  const [fireStaff, setFireStaff] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const q = useQuery(MagicAlchemyQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.magicHub.alchemy;
  const runes = useMemo(() => runeCost(data?.runes ?? [], fireStaff), [data, fireStaff]);
  const castsPerHour = data?.castsPerHour;
  const cols = useMemo(() => columns(now), [now]);
  const rows = useMemo(
    () =>
      castsPerHour == null
        ? []
        : filterAlch(data?.items ?? [], { members, minLimit, maxPrice })
            .map((i): Row => ({
              ...i,
              profit: profitPerCast(i, runes),
              limitProfit: profitPerLimit(i, runes),
              check: priceCheck(i, castsPerHour, now),
            }))
            .filter((i) => !recentOnly || i.check === 'recent'),
    [data, castsPerHour, members, minLimit, maxPrice, recentOnly, runes, now],
  );

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The alchemy prices didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the alchemy prices" tiles={3} />
    );
  }
  if (castsPerHour == null || data.level == null || data.xp == null)
    return <NotSynced title="No High Level Alchemy data yet" what="Its runes and rate are" />;
  if (!data.items) {
    return (
      <ErrorState
        title="No live prices"
        error="The OSRS Wiki prices API could not be reached. Try again shortly."
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    );
  }

  const best = rows.reduce<Row | null>(
    (top, i) =>
      i.check === 'recent' && i.profit != null && i.profit > (top?.profit ?? 0) ? i : top,
    null,
  );
  const natures = data.runes.find((r) => r.item === 'Nature rune');

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Magic" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the alchemy prices"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <div className={classes.tiles}>
        <StatTile
          label="High Level Alchemy"
          value={level == null ? '—' : level >= data.level ? 'Unlocked' : 'Locked'}
          hint={
            level == null
              ? `Needs Magic ${data.level}; your level is not known`
              : `Needs Magic ${data.level}; you have ${level}`
          }
        />
        <StatTile
          label="Best with a recent price"
          value={best?.name ?? '—'}
          hint={
            best ? (
              <>
                <Gp value={best.profit} signed full unit /> per cast
              </>
            ) : (
              'Nothing here with a recent price makes a profit'
            )
          }
        />
        <StatTile
          label="An hour of casting"
          value={formatNumber(castsPerHour * data.xp)}
          unit="XP"
          hint={`Around ${formatNumber(castsPerHour)} casts at ${data.xp} XP each`}
        />
        <StatTile
          label="Nature rune"
          value={<Gp value={natures?.price?.high} full />}
          unit={natures?.price?.high == null ? undefined : 'gp'}
          hint={
            <>
              Runes per cast: <Gp value={runes} full unit />
            </>
          }
        />
      </div>

      <Panel title="Items to alch">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <SegmentedControl
              aria-label="Members or free-to-play items"
              data={MEMBERS}
              value={members}
              onChange={(v) => setMembers(v as AlchFilter['members'])}
            />
            <NumberInput
              label="Minimum buy limit"
              placeholder="Any"
              min={0}
              allowDecimal={false}
              allowNegative={false}
              thousandSeparator=","
              value={minLimit ?? ''}
              onChange={(v) => setMinLimit(asNumber(v))}
            />
            <NumberInput
              label="Maximum price (gp)"
              placeholder="Any"
              min={0}
              allowDecimal={false}
              allowNegative={false}
              thousandSeparator=","
              value={maxPrice ?? ''}
              onChange={(v) => setMaxPrice(asNumber(v))}
            />
          </div>
          <div className={classes.ticks}>
            <Checkbox
              className={classes.tick}
              label="Fire staff (no fire runes)"
              checked={fireStaff}
              onChange={(e) => setFireStaff(e.currentTarget.checked)}
            />
            <Checkbox
              className={classes.tick}
              label="Recent prices only"
              checked={recentOnly}
              onChange={(e) => setRecentOnly(e.currentTarget.checked)}
            />
          </div>
          <p className={classes.lead}>
            Check the price before buying in bulk. “Old price” means nobody has bought it for a day;
            “Few trades” means fewer changed hands in the last hour than you would use.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {formatNumber(rows.length)} of {formatNumber(data.items.length)} items · Profit is the
            alchemy value less the latest buy price and runes; alching pays no Grand Exchange tax
            {data.wikiUrl && (
              <>
                {' '}
                · Rate from <WikiLink href={data.wikiUrl}>High Level Alchemy</WikiLink>
              </>
            )}
          </p>
          <DataTable
            caption="Items to cast High Level Alchemy on"
            columns={cols}
            rows={rows}
            rowKey={(i) => i.itemId}
            rowHref={(i) => `/ge/item/${i.itemId}`}
            defaultSort={{ columnId: 'profit', direction: 'desc' }}
            pageSize={50}
            minWidth={1280}
            empty={<p>No items match these filters.</p>}
          />
        </div>
      </Panel>
    </div>
  );
}
