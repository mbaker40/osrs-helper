import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { RunecraftRiftQuery as RiftData } from '../../gql/graphql';
import { RunecraftRiftQuery } from '../../graphql/runecraft';
import { formatDate, formatNumber } from '../../lib/format';
import { setSkillTick } from '../../state/store';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { expectedSearches, probability, rateText } from './rift';
import classes from './runecraft.module.css';
import { NotSynced, TabSkeleton } from './Shared';

type Reward = RiftData['runecraftHub']['rift']['rewards'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

const quantityText = (r: Reward) =>
  `${
    r.quantityMin === r.quantityMax
      ? formatNumber(r.quantityMin)
      : `${formatNumber(r.quantityMin)}–${formatNumber(r.quantityMax)}`
  }${r.noted ? ' (noted)' : ''}`;

const Notes = ({ reward }: { reward: Reward }) =>
  reward.notes.length ? (
    <div className={tabClasses.wrapCell}>{reward.notes.join(' ')}</div>
  ) : (
    <>—</>
  );

const priceColumn: DataTableColumn<Reward> = {
  id: 'price',
  header: 'Price each (gp)',
  numeric: true,
  sortable: true,
  accessor: (r) => r.price?.high,
  render: (r) => <Gp value={r.price?.high} />,
};

function uniqueColumns(owned: Ticks): DataTableColumn<Reward>[] {
  return [
    {
      id: 'name',
      header: 'Unique (tick the ones you have)',
      render: (r) => (
        <Checkbox
          className={classes.tick}
          label={r.name}
          aria-label={`${r.name}: I have this`}
          checked={!!owned[r.id]}
          onChange={(e) => setSkillTick('runecraft', r.id, e.currentTarget.checked)}
        />
      ),
    },
    {
      id: 'rate',
      header: 'Rate per search',
      numeric: true,
      sortable: true,
      accessor: (r) => probability(r.rarity),
      render: (r) => rateText(r.rarity),
    },
    {
      id: 'expected',
      header: 'Expected searches',
      numeric: true,
      sortable: true,
      accessor: (r) => 1 / probability(r.rarity),
      render: (r) => formatNumber(1 / probability(r.rarity)),
    },
    { id: 'status', header: 'Status', render: (r) => (owned[r.id] ? 'Owned' : 'Still to get') },
    priceColumn,
    { id: 'notes', header: 'Wiki notes', render: (r) => <Notes reward={r} /> },
    {
      id: 'wiki',
      header: 'Link',
      render: (r) => (
        <span className={classes.cellLink}>
          <WikiLink href={r.wikiUrl}>Wiki</WikiLink>
        </span>
      ),
    },
  ];
}

const REWARD_COLUMNS: DataTableColumn<Reward>[] = [
  {
    id: 'name',
    header: 'Reward',
    sortable: true,
    accessor: (r) => r.name,
    render: (r) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={r.wikiUrl}>{r.name}</WikiLink>
      </div>
    ),
  },
  { id: 'section', header: 'Table', sortable: true, accessor: (r) => r.section },
  {
    id: 'quantity',
    header: 'Quantity',
    numeric: true,
    sortable: true,
    accessor: (r) => r.quantityMax,
    render: quantityText,
  },
  {
    id: 'rate',
    header: 'Rate per search',
    numeric: true,
    sortable: true,
    accessor: (r) => probability(r.rarity),
    render: (r) => rateText(r.rarity),
  },
  {
    id: 'altRate',
    header: 'Rate with every pouch owned',
    numeric: true,
    sortable: true,
    accessor: (r) => (r.altRarity ? probability(r.altRarity) : null),
    render: (r) => (r.altRarity ? rateText(r.altRarity) : '—'),
  },
  priceColumn,
  { id: 'notes', header: 'Wiki notes', render: (r) => <Notes reward={r} /> },
];

/** Runecraft → Rift rewards: the Rewards Guardian's table, and how far the uniques are. */
export default function RiftTab({ profile }: HubTabProps) {
  const owned = profile.done.runecraft ?? NO_TICKS;
  const [section, setSection] = useState<string | null>(null);

  const q = useQuery(RunecraftRiftQuery, { fetchPolicy: 'cache-and-network' });
  const rift = (q.data ?? q.previousData)?.runecraftHub.rift;
  const rewards = rift?.rewards;

  const uniques = useMemo(() => (rewards ?? []).filter((r) => r.unique), [rewards]);
  const left = useMemo(() => uniques.filter((r) => !owned[r.id]), [uniques, owned]);
  const expected = useMemo(
    () =>
      expectedSearches(left.map((r) => ({ p: probability(r.rarity), group: r.exclusiveGroup }))),
    [left],
  );
  const rows = useMemo(
    () => (section ? (rewards ?? []).filter((r) => r.section === section) : (rewards ?? [])),
    [rewards, section],
  );
  const uniqueCols = useMemo(() => uniqueColumns(owned), [owned]);

  if (!rift || !rewards) {
    return q.error ? (
      <ErrorState
        title="The reward table didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading rewards" tiles={3} />
    );
  }
  if (rewards.length === 0) return <NotSynced title="No reward data yet" what="The reward table" />;

  const uniqueSections = rift.sections.filter((s) => s.unique).map((s) => `“${s.name}”`);
  const shared = uniques.filter((r) => r.exclusiveGroup);
  const rarest = [...left].sort((a, b) => probability(a.rarity) - probability(b.rarity))[0];
  const notedSections = rift.sections.filter((s) => s.note && (!section || s.name === section));

  return (
    <div className={tabClasses.stack}>
      <div className={classes.tiles}>
        <StatTile
          label="Uniques owned"
          value={uniques.length - left.length}
          unit={`of ${uniques.length}`}
          hint="Ticked by hand: the Hiscores do not record them"
        />
        <StatTile
          label="Expected searches for the rest"
          value={left.length ? formatNumber(expected) : 'Done'}
          hint={
            left.length
              ? `Until all ${left.length} unticked unique${left.length === 1 ? ' has' : 's have'} dropped at least once`
              : 'Every unique is ticked'
          }
        />
        <StatTile
          label="Rarest still to get"
          value={rarest ? rateText(rarest.rarity) : '—'}
          hint={rarest ? rarest.name : 'Every unique is ticked'}
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the reward table"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Uniques">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Uniques are the rewards under the Wiki’s {uniqueSections.join(' and ')} headings on the
            Rewards Guardian page. <strong>Assumption:</strong> each rate is an independent chance
            on every search. A row’s expected searches is 1 ÷ its rate. The figure for everything
            left is the expected number of searches until all of them have dropped at least once,
            which is less than adding the rows up because one search can roll more than one.
            {shared.length > 0 &&
              ` The Wiki gives ${shared.map((r) => r.name).join(', ')} one shared rate, so they are treated as a single roll that gives at most one of them.`}{' '}
            The Wiki’s notes are shown as written and are not modelled any further.
          </p>
          <DataTable
            caption="Unique rewards"
            columns={uniqueCols}
            rows={uniques}
            rowKey={(r) => r.id}
            rowState={(r) => (owned[r.id] ? 'muted' : null)}
            minWidth={960}
          />
        </div>
      </Panel>

      <Panel title="Reward table">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={classes.control}
              label="Table"
              placeholder="Every table"
              data={rift.sections.map((s) => s.name)}
              value={section}
              onChange={setSection}
              clearable
              comboboxProps={{ withinPortal: true }}
            />
          </div>
          {notedSections.length > 0 && (
            <ul className={tabClasses.bulletList}>
              {notedSections.map((s) => (
                <li key={s.name} className={classes.lead}>
                  <strong>{s.name}:</strong> {s.note}
                </li>
              ))}
            </ul>
          )}
          <p className={tabClasses.count} aria-live="polite">
            {formatNumber(rows.length)} of {formatNumber(rewards.length)} rewards
            {rift.syncedAt && ` · Wiki data from ${formatDate(rift.syncedAt)}`} · Prices are the
            latest Grand Exchange buy prices
          </p>
          <DataTable
            caption="Rewards Guardian reward table"
            columns={REWARD_COLUMNS}
            rows={rows}
            rowKey={(r) => r.id}
            minWidth={1080}
            empty={
              <EmptyState
                headingLevel={3}
                title="No rewards in this table"
                description="Clear the table filter to see every reward."
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
