import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Switch } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { FiremakingShadesQuery as ShadesData } from '../../gql/graphql';
import { FiremakingShadesQuery } from '../../graphql/firemaking';
import { formatDate, formatNumber } from '../../lib/format';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './firemaking.module.css';
import {
  FIREMAKING_DIARY,
  PRAYER_DIARY,
  bestPairs,
  buildPairs,
  canBurn,
  filterPairs,
  type Pair,
} from './shades';
import { NotSynced, TabSkeleton } from './Shared';

type Shades = ShadesData['firemakingHub']['shades'];
type Remains = Shades['remains'][number];
type Row = Pair<Shades['logs'][number], Remains>;

const decimal = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });

const pairColumns = (level: number | null): DataTableColumn<Row>[] => [
  {
    id: 'log',
    header: 'Pyre log',
    render: (p) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={p.log.wikiUrl}>{p.log.name}</WikiLink>
      </div>
    ),
  },
  {
    id: 'remains',
    header: 'Remains',
    render: (p) => <WikiLink href={p.remains.wikiUrl}>{p.remains.name}</WikiLink>,
  },
  {
    id: 'level',
    header: 'Firemaking level',
    numeric: true,
    sortable: true,
    accessor: (p) => p.log.level,
    render: (p) => (
      <Level level={p.log.level} met={canBurn(p.log, level) ?? undefined} variant="inline" />
    ),
  },
  {
    id: 'firemakingXp',
    header: 'Firemaking XP',
    numeric: true,
    sortable: true,
    accessor: (p) => p.firemakingXp,
  },
  {
    id: 'prayerXp',
    header: 'Prayer XP',
    numeric: true,
    sortable: true,
    accessor: (p) => p.prayerXp,
  },
  { id: 'oil', header: 'Sacred oil (doses)', numeric: true, accessor: (p) => p.log.oilDoses },
  {
    id: 'logPrice',
    header: 'Pyre log (gp)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.log.price?.high,
    render: (p) => <Gp value={p.log.price?.high} full />,
  },
  {
    id: 'materials',
    header: 'Log and oil (gp)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.log.materialsCost,
    render: (p) => <Gp value={p.log.materialsCost} full />,
  },
  {
    id: 'remainsPrice',
    header: 'Remains (gp)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.remains.price?.high,
    render: (p) => <Gp value={p.remains.price?.high} full />,
  },
  {
    id: 'cost',
    header: 'Pyre log and remains (gp)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.cost,
    render: (p) => <Gp value={p.cost} full />,
  },
  {
    id: 'gpPerXp',
    header: 'Cost (gp/Firemaking XP)',
    numeric: true,
    sortable: true,
    accessor: (p) => p.gpPerXp,
    render: (p) => <Gp value={p.gpPerXp} decimals={1} />,
  },
];

const keyColumns = (
  coinChance: number | null | undefined,
  lowestLog: ReadonlyMap<string, string>,
): DataTableColumn<Remains>[] => [
  {
    id: 'name',
    header: 'Remains',
    render: (r) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={r.wikiUrl}>{r.name}</WikiLink>
        <span className={tabClasses.subline}>
          {r.shade}, combat level {r.combatLevel}
        </span>
      </div>
    ),
  },
  { id: 'door', header: 'Key to reach the shade', render: (r) => r.keyNeeded ?? 'None' },
  { id: 'lowest', header: 'Lowest pyre log', render: (r) => lowestLog.get(r.id) ?? '—' },
  {
    id: 'keys',
    header: 'Keys (chance)',
    render: (r) => (
      <ul className={tabClasses.plainList}>
        {r.keys.map((k) => (
          <li key={k.metal} className={tabClasses.nowrap}>
            {k.metal} ({k.chance}%): {k.colours.join(', ').toLowerCase()}
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: 'coins',
    header: coinChance == null ? 'Coins (gp)' : `Coins (gp, ${coinChance}% chance)`,
    numeric: true,
    render: (r) => `${formatNumber(r.coinsLow)}–${formatNumber(r.coinsHigh)}`,
  },
];

/** Firemaking → Shades of Mort'ton: what can be cremated with what, the XP, the cost, the keys. */
export default function ShadesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'firemaking');
  const level = me.known ? me.level : null;
  const firemakingDiary = !!profile.diaries[FIREMAKING_DIARY];
  const prayerDiary = !!profile.diaries[PRAYER_DIARY];
  const [remainsId, setRemainsId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const q = useQuery(FiremakingShadesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.firemakingHub.shades;

  const pairs = useMemo(
    () =>
      data ? buildPairs(data, { firemaking: firemakingDiary, prayer: prayerDiary }) : undefined,
    [data, firemakingDiary, prayerDiary],
  );
  const rows = useMemo(
    () => filterPairs(pairs ?? [], { remainsId, maxLevel: showAll ? null : level }),
    [pairs, remainsId, showAll, level],
  );
  const best = useMemo(
    () =>
      level == null ? null : bestPairs(filterPairs(pairs ?? [], { remainsId, maxLevel: level })),
    [pairs, remainsId, level],
  );
  const cols = useMemo(() => pairColumns(level), [level]);
  const keyCols = useMemo(() => {
    const lowest = new Map<string, string>();
    for (const p of pairs ?? [])
      if (!lowest.has(p.remains.id)) lowest.set(p.remains.id, p.log.name);
    return keyColumns(data?.coinChance, lowest);
  }, [pairs, data?.coinChance]);

  if (!data || !pairs) {
    return q.error ? (
      <ErrorState
        title="Shades of Mort'ton didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading Shades of Mort'ton" tiles={3} />
    );
  }
  if (pairs.length === 0)
    return <NotSynced title="No shade data yet" what="The pyre log and key tables are" />;

  const noPair = level == null ? 'Your Firemaking level is not known' : 'Nothing at your level yet';
  const describe = (p: Row | null | undefined) =>
    p ? `${p.log.name} with ${p.remains.name.toLowerCase()}` : noPair;
  const questDone = !!data.quest && !!profile.quests[data.quest];

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Firemaking" />}

      <div className={classes.tiles}>
        <StatTile
          label="Best Firemaking XP"
          value={best?.firemaking ? decimal(best.firemaking.firemakingXp) : '—'}
          unit={best?.firemaking ? 'XP' : undefined}
          hint={describe(best?.firemaking)}
        />
        <StatTile
          label="Best Prayer XP"
          value={best?.prayer ? decimal(best.prayer.prayerXp) : '—'}
          unit={best?.prayer ? 'XP' : undefined}
          hint={describe(best?.prayer)}
        />
        <StatTile
          label="Cheapest Firemaking XP"
          value={<Gp value={best?.cheapest?.gpPerXp} decimals={1} />}
          unit={best?.cheapest ? 'gp/XP' : undefined}
          hint={best?.firemaking && !best.cheapest ? 'No live price' : describe(best?.cheapest)}
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh Shades of Mort'ton"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Pyre logs and remains">
        <div className={tabClasses.panelBody}>
          {data.quest && (
            <p>
              <Status tone={questDone ? 'success' : 'neutral'}>
                {questDone ? `${data.quest} quest done` : `Needs the ${data.quest} quest`}
              </Status>
            </p>
          )}
          <p className={classes.lead}>
            XP is {firemakingDiary ? 'with' : 'without'} the Elite Morytania Diary for Firemaking
            and {prayerDiary ? 'with' : 'without'} the Hard one for Prayer, as ticked on the Quests
            &amp; diaries page. Each adds about 50%.
          </p>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Remains"
              placeholder="All remains"
              data={data.remains.map((r) => ({ value: r.id, label: r.name }))}
              value={remainsId}
              onChange={setRemainsId}
              clearable
              comboboxProps={{ withinPortal: true }}
            />
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Can burn at my level"
              checked={level != null && !showAll}
              disabled={level == null}
              onChange={(e) => setShowAll(!e.currentTarget.checked)}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            {rows.length} of {pairs.length} pairs
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Prices are the
            latest buy prices; coins and keys you get back are not taken off
          </p>
          <DataTable
            caption="Pyre log and shade remains pairs"
            columns={cols}
            rows={rows}
            rowKey={(p) => p.id}
            rowState={(p) => (canBurn(p.log, level) === false ? 'muted' : null)}
            empty={
              <EmptyState
                headingLevel={3}
                title="Nothing to burn at your level"
                description="Turn off the level filter or pick other remains."
              />
            }
            minWidth={1280}
          />
        </div>
      </Panel>

      <Panel title="Keys and coins">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            One cremation gives a key or coins. The remains decide which, not the log. Key colours
            run from worst loot to best.
          </p>
          <DataTable
            caption="Keys and coins from each kind of remains"
            columns={keyCols}
            rows={data.remains}
            rowKey={(r) => r.id}
            minWidth={960}
          />
        </div>
      </Panel>
    </div>
  );
}
