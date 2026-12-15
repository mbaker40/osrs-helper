import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, SegmentedControl, Switch } from '@mantine/core';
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
import type { SmithingFoundryQuery as FoundryData } from '../../gql/graphql';
import { SmithingFoundryQuery } from '../../graphql/smithing';
import { formatDate, formatNumber } from '../../lib/format';
import { setSkillTick } from '../../state/store';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { foundrySummary, foundryTickId, mouldStatus, type FoundrySummary } from './foundry';
import { NotSynced, TabSkeleton, met } from './Shared';
import classes from './smithing.module.css';

type Foundry = FoundryData['smithingHub']['foundry'];
type Mould = Foundry['moulds'][number];
type Reward = Foundry['rewards'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

const TYPES = ['All', 'Forte', 'Blade', 'Tip'];
const STYLES = [
  ['broad', 'Broad'],
  ['narrow', 'Narrow'],
  ['heavy', 'Heavy'],
  ['light', 'Light'],
  ['spiked', 'Spiked'],
  ['flat', 'Flat'],
] as const;

function Tick({ row, ticks }: { row: { id: string; name: string }; ticks: Ticks }) {
  const id = foundryTickId(row.id);
  return (
    <Checkbox
      className={classes.tick}
      label={row.name}
      aria-label={`${row.name}: I have this`}
      checked={!!ticks[id]}
      onChange={(e) => setSkillTick('smithing', id, e.currentTarget.checked)}
    />
  );
}

function MouldStatusCell({
  mould,
  level,
  ticks,
}: {
  mould: Mould;
  level: number | null;
  ticks: Ticks;
}) {
  switch (mouldStatus(mould, level, ticks)) {
    case 'usable':
      return <Status tone="success">Usable</Status>;
    case 'locked':
      return <Status tone="danger">Needs level {mould.level}</Status>;
    case 'buy':
      return <Status tone="neutral">Level met, not bought</Status>;
    case 'owned':
      return <Status tone="neutral">Bought</Status>;
    default:
      return <>—</>;
  }
}

const mouldColumns = (level: number | null, ticks: Ticks): DataTableColumn<Mould>[] => [
  {
    id: 'name',
    header: 'Mould (tick the ones you bought)',
    render: (m) =>
      m.cost == null ? (
        <span className={tabClasses.nameCell}>{m.name}</span>
      ) : (
        <Tick row={m} ticks={ticks} />
      ),
  },
  { id: 'type', header: 'Type', sortable: true, accessor: (m) => m.type },
  {
    id: 'level',
    header: 'Smithing level',
    numeric: true,
    sortable: true,
    accessor: (m) => m.level,
    render: (m) => <Level level={m.level} met={met(level, m.level)} variant="inline" />,
  },
  {
    id: 'status',
    header: 'Status',
    render: (m) => <MouldStatusCell mould={m} level={level} ticks={ticks} />,
  },
  {
    id: 'cost',
    header: 'Cost (reputation)',
    numeric: true,
    sortable: true,
    accessor: (m) => m.cost ?? 0,
    render: (m) => (m.cost == null ? 'Free' : formatNumber(m.cost)),
  },
  ...STYLES.map(([key, header]): DataTableColumn<Mould> => ({
    id: key,
    header,
    numeric: true,
    sortable: true,
    accessor: (m) => m[key],
  })),
];

const rewardColumns = (ticks: Ticks): DataTableColumn<Reward>[] => [
  {
    id: 'name',
    header: 'Reward (tick the ones you have)',
    render: (r) => <Tick row={r} ticks={ticks} />,
  },
  {
    id: 'status',
    header: 'Status',
    render: (r) => (ticks[foundryTickId(r.id)] ? 'Owned' : 'Still to get'),
  },
  {
    id: 'cost',
    header: 'Cost (reputation)',
    numeric: true,
    sortable: true,
    accessor: (r) => r.cost,
  },
  {
    id: 'price',
    header: 'GE price (gp)',
    numeric: true,
    sortable: true,
    accessor: (r) => r.price?.high,
    render: (r) => <Gp value={r.price?.high} full />,
  },
  {
    id: 'note',
    header: 'Note',
    render: (r) => (r.note ? <div className={tabClasses.wrapCell}>{r.note}</div> : '—'),
  },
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

function ReputationTile({ what, sum }: { what: string; sum: FoundrySummary }) {
  const left = sum.total - sum.owned;
  return (
    <StatTile
      label={`Reputation for ${what}`}
      value={left ? formatNumber(sum.reputation) : 'Done'}
      hint={`${sum.owned} of ${sum.total} ticked`}
    />
  );
}

/** Smithing → Giants' Foundry: mould scores by type, and reputation still needed. */
export default function FoundryTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'smithing');
  const level = me.known ? me.level : null;
  const ticks = profile.done.smithing ?? NO_TICKS;
  const [type, setType] = useState('All');
  const [usableOnly, setUsableOnly] = useState(false);

  const q = useQuery(SmithingFoundryQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.smithingHub.foundry;
  const mouldCols = useMemo(() => mouldColumns(level, ticks), [level, ticks]);
  const rewardCols = useMemo(() => rewardColumns(ticks), [ticks]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The Giants' Foundry didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the Giants' Foundry" tiles={3} />
    );
  }
  if (data.moulds.length === 0)
    return <NotSynced title="No Giants' Foundry data yet" what="The moulds and rewards are" />;

  const moulds = data.moulds.filter(
    (m) =>
      (type === 'All' || m.type === type) &&
      (!usableOnly || level == null || mouldStatus(m, level, ticks) === 'usable'),
  );

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Smithing" />}

      <div className={classes.tiles}>
        <ReputationTile what="moulds" sum={foundrySummary(data.moulds, ticks)} />
        <ReputationTile what="rewards" sum={foundrySummary(data.rewards, ticks)} />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Giants' Foundry"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Moulds">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <SegmentedControl
              aria-label="Mould type"
              data={TYPES}
              value={type}
              onChange={setType}
            />
            {level != null && (
              <Switch
                className={tabClasses.switch}
                label="Only moulds I can use"
                checked={usableOnly}
                onChange={(e) => setUsableOnly(e.currentTarget.checked)}
              />
            )}
          </div>
          <p className={classes.lead}>
            Each commission asks for two of the six styles. Pick the forte, blade and tip that score
            highest in them.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {moulds.length} of {data.moulds.length} moulds
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Giants' Foundry moulds"
            columns={mouldCols}
            rows={moulds}
            rowKey={(m) => m.id}
            rowState={(m) => (level != null && m.level > level ? 'muted' : null)}
            minWidth={1040}
            empty={
              <EmptyState
                headingLevel={3}
                title="No moulds match"
                description="Choose another type, or turn off the filter."
              />
            }
          />
        </div>
      </Panel>

      <Panel title="Rewards">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Tick anything you have, or do not want, to take it out of the reputation still needed.
            Each row counts once, including the items that are used up.
          </p>
          <DataTable
            caption="Giants' Foundry rewards"
            columns={rewardCols}
            rows={data.rewards}
            rowKey={(r) => r.id}
            rowState={(r) => (ticks[foundryTickId(r.id)] ? 'muted' : null)}
            minWidth={880}
          />
        </div>
      </Panel>
    </div>
  );
}
