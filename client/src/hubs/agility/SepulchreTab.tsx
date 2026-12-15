import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox } from '@mantine/core';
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
import type { AgilitySepulchreQuery as SepulchreData } from '../../gql/graphql';
import { AgilitySepulchreQuery } from '../../graphql/agility';
import { formatDate, formatNumber } from '../../lib/format';
import { setSkillTick } from '../../state/store';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './agility.module.css';
import { sepulchreSummary, sepulchreTickId } from './sepulchre';
import { NotSynced, TabSkeleton } from './Shared';

type Reward = SepulchreData['agilityHub']['sepulchre']['rewards'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

function columns(owned: Ticks, withPrice: boolean): DataTableColumn<Reward>[] {
  const cols: DataTableColumn<Reward>[] = [
    {
      id: 'name',
      header: 'Reward (tick the ones you have)',
      render: (r) => (
        <Checkbox
          className={classes.tick}
          label={r.name}
          aria-label={`${r.name}: I have this`}
          checked={!!owned[sepulchreTickId(r.id)]}
          onChange={(e) => setSkillTick('agility', sepulchreTickId(r.id), e.currentTarget.checked)}
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) => (owned[sepulchreTickId(r.id)] ? 'Owned' : 'Still to get'),
    },
    {
      id: 'cost',
      header: 'Cost (hallowed marks)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.cost,
    },
    {
      id: 'description',
      header: 'What it does',
      render: (r) => <div className={tabClasses.wrapCell}>{r.description}</div>,
    },
  ];
  if (withPrice)
    cols.push({
      id: 'price',
      header: 'GE price (gp)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.price?.high,
      render: (r) => <Gp value={r.price?.high} />,
    });
  cols.push({
    id: 'wiki',
    header: 'Link',
    render: (r) => (
      <span className={classes.cellLink}>
        <WikiLink href={r.wikiUrl}>Wiki</WikiLink>
      </span>
    ),
  });
  return cols;
}

/** Agility → Sepulchre shop: the Hallowed Sepulchre's rewards and what is still to buy. */
export default function SepulchreTab({ profile }: HubTabProps) {
  const owned = profile.done.agility ?? NO_TICKS;

  const q = useQuery(AgilitySepulchreQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.agilityHub.sepulchre;
  const rewards = data?.rewards;

  const summary = useMemo(() => sepulchreSummary(rewards ?? [], owned), [rewards, owned]);
  // None of the rewards was tradeable when this was written, so the column is usually absent.
  const withPrice = !!rewards?.some((r) => r.price);
  const cols = useMemo(() => columns(owned, withPrice), [owned, withPrice]);

  if (!rewards) {
    return q.error ? (
      <ErrorState
        title="The Sepulchre shop didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the Sepulchre shop" tiles={2} />
    );
  }
  if (rewards.length === 0)
    return <NotSynced title="No Sepulchre shop data yet" what="The Sepulchre shop's stock" />;

  const left = summary.total - summary.owned;

  return (
    <div className={tabClasses.stack}>
      <div className={classes.tiles}>
        <StatTile
          label="Rewards owned"
          value={summary.owned}
          unit={`of ${summary.total}`}
          hint="Ticked by hand"
        />
        <StatTile
          label="Marks still needed"
          value={left ? formatNumber(summary.marksNeeded) : 'Done'}
          unit={left ? 'hallowed marks' : undefined}
          hint={
            left
              ? `For one of each of the ${left} unticked reward${left === 1 ? '' : 's'}`
              : 'Every reward is ticked'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Sepulchre shop"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Sepulchre shop">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Tick anything you have, or do not want, to take it out of the marks still needed. Each
            row counts once, including tokens, crystal shards and sacks, which are used up.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {rewards.length} rewards
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Hallowed Sepulchre shop rewards"
            columns={cols}
            rows={rewards}
            rowKey={(r) => r.id}
            rowState={(r) => (owned[sepulchreTickId(r.id)] ? 'muted' : null)}
            minWidth={960}
          />
        </div>
      </Panel>
    </div>
  );
}
