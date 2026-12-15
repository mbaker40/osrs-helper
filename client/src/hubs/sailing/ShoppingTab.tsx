import { useQuery } from '@apollo/client/react';
import { NumberInput, Skeleton } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  type DataTableColumn,
} from '../../components';
import type { SailingShoppingQuery as ShoppingData } from '../../gql/graphql';
import { SailingShoppingQuery } from '../../graphql/sailing';
import { updateProfile } from '../../state/store';
import type { HubTabProps } from '../types';
import { LevelGate } from './LevelGate';
import { usePlanInput } from './planInput';
import { Status } from './Status';
import classes from './sailing.module.css';

type Shopping = ShoppingData['sailingPlan']['shopping'];
type Line = Shopping['lines'][number];
type Upgrade = Shopping['upgrades'][number];

export const MAX_LOOKAHEAD = 30;

function setLookahead(levels: number) {
  const lookahead = Math.max(0, Math.min(MAX_LOOKAHEAD, Math.floor(levels) || 0));
  updateProfile((p) => ({ sailing: { ...p.sailing, lookahead } }));
}

/** "12 min", "3 hr", "2 days": how long ago a price was last traded at. */
function age(unixSeconds: number): string {
  const mins = Math.max(0, Math.round((Date.now() / 1000 - unixSeconds) / 60));
  if (mins < 60) return `${mins} min`;
  const hours = Math.round(mins / 60);
  return hours < 48 ? `${hours} hr` : `${Math.round(hours / 24)} days`;
}

const LINE_COLUMNS: DataTableColumn<Line>[] = [
  { id: 'item', header: 'Item', accessor: (l) => l.item, sortable: true },
  { id: 'quantity', header: 'Amount', numeric: true, sortable: true, accessor: (l) => l.quantity },
  {
    id: 'each',
    header: 'Each (gp)',
    numeric: true,
    sortable: true,
    accessor: (l) => l.price?.high,
    render: (l) => <Gp value={l.price?.high} full />,
  },
  {
    id: 'total',
    header: 'Total (gp)',
    numeric: true,
    sortable: true,
    accessor: (l) => l.total,
    render: (l) => <Gp value={l.total} />,
  },
  {
    id: 'for',
    header: 'Used by',
    accessor: (l) => l.forUpgrades.length,
    render: (l) => (
      <details className={classes.usedBy}>
        <summary>
          {l.forUpgrades.length} upgrade{l.forUpgrades.length === 1 ? '' : 's'}
        </summary>
        <ul>
          {l.forUpgrades.map((u) => (
            <li key={u}>{u}</li>
          ))}
        </ul>
      </details>
    ),
  },
];

function upgradeColumns(fromLevel: number): DataTableColumn<Upgrade>[] {
  return [
    {
      id: 'sailing',
      header: 'Sailing',
      numeric: true,
      sortable: true,
      accessor: (u) => u.sailing,
      render: (u) => <Level level={u.sailing} variant="inline" />,
    },
    { id: 'label', header: 'Upgrade', accessor: (u) => u.label, sortable: true },
    {
      id: 'when',
      header: 'When',
      accessor: (u) => (u.sailing <= fromLevel ? 0 : u.sailing - fromLevel),
      render: (u) =>
        u.sailing <= fromLevel ? (
          <Status tone="warning">Can build now</Status>
        ) : (
          <Status tone="neutral">
            In {u.sailing - fromLevel} level{u.sailing - fromLevel === 1 ? '' : 's'}
          </Status>
        ),
    },
  ];
}

function ShoppingSkeleton() {
  return (
    <div className={classes.stack} aria-busy="true" aria-label="Loading the shopping list">
      <div className={classes.tiles}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} height={88} />
        ))}
      </div>
      <DataTable
        caption="Loading the shopping list"
        columns={LINE_COLUMNS}
        rows={[]}
        rowKey={(l) => l.item}
        loading
      />
    </div>
  );
}

function ShoppingList({ profile }: Pick<HubTabProps, 'profile'>) {
  const input = usePlanInput(profile);
  const q = useQuery(SailingShoppingQuery, {
    variables: { input },
    fetchPolicy: 'cache-and-network',
  });
  const shop = (q.data ?? q.previousData)?.sailingPlan.shopping;

  if (!shop) {
    return q.error ? (
      <ErrorState
        title="The shopping list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <ShoppingSkeleton />
    );
  }

  const total = shop.lines.reduce((sum, l) => sum + (l.total ?? 0), 0);
  const unpriced = shop.lines.filter((l) => l.total == null);
  const times = shop.lines.flatMap((l) => (l.price?.highTime != null ? [l.price.highTime] : []));
  const boats = shop.upgrades.filter((u) => u.id.startsWith('buy-'));
  const builds = shop.upgrades.length - boats.length;

  return (
    <>
      <div className={classes.tiles}>
        <StatTile
          label="Materials cost"
          value={<Gp value={total} />}
          unit="gp"
          hint={
            unpriced.length > 0
              ? `Plus ${unpriced.length} item${unpriced.length === 1 ? '' : 's'} with no GE price`
              : 'At the latest GE buy prices'
          }
        />
        <StatTile
          label="Levels covered"
          value={`${shop.fromLevel}–${shop.toLevel}`}
          hint={`Sailing ${shop.fromLevel} plus ${shop.toLevel - shop.fromLevel} ahead`}
        />
        <StatTile
          label="Items"
          value={shop.lines.length}
          hint="Different things to buy or gather"
        />
        <StatTile
          label="Upgrades"
          value={builds}
          hint={
            boats.length > 0
              ? `Plus ${boats.length} boat${boats.length === 1 ? '' : 's'} to buy, not in the cost`
              : 'Parts and facilities covered'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the shopping list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Materials" flush>
        <div className={classes.panelText}>
          <p className={classes.lead}>
            Everything needed to build the upgrades from Sailing {shop.fromLevel} to {shop.toLevel}{' '}
            that your Construction level allows, leaving out what you have set as built on the Boats
            tab. Hull and keel parts are shown as the planks and bars they are made from.
          </p>
          {unpriced.length > 0 && (
            <p className={classes.lead}>
              No Grand Exchange price (untradeable, or not traded lately), so not in the cost:{' '}
              {unpriced.map((l) => l.item).join(', ')}.
            </p>
          )}
          {times.length > 0 && (
            <p className={classes.lead}>
              Prices are the latest instant-buy trades: the newest was {age(Math.max(...times))}{' '}
              ago, the oldest {age(Math.min(...times))} ago.
            </p>
          )}
        </div>
        <DataTable
          caption={`Materials for upgrades from Sailing ${shop.fromLevel} to ${shop.toLevel}`}
          columns={LINE_COLUMNS}
          rows={shop.lines}
          rowKey={(l) => l.item}
          defaultSort={{ columnId: 'total', direction: 'desc' }}
          minWidth={560}
          empty={
            <div className={classes.panelText}>
              <EmptyState
                headingLevel={3}
                title="Nothing to buy"
                description="Every upgrade in this level range is already built, or needs a higher Construction level. Look further ahead to see more."
              />
            </div>
          }
        />
      </Panel>

      {shop.upgrades.length > 0 && (
        <Panel title="Upgrades covered" flush>
          <DataTable
            caption="Upgrades the shopping list covers, by Sailing level"
            columns={upgradeColumns(shop.fromLevel)}
            rows={shop.upgrades}
            rowKey={(u) => u.id}
            minWidth={480}
          />
        </Panel>
      )}
    </>
  );
}

/** Sailing → Shopping: priced materials for the upgrades in the next few levels. */
export default function ShoppingTab({ profile }: HubTabProps) {
  return (
    <div className={classes.stack}>
      <Panel title="Look ahead">
        <div className={classes.toolbar}>
          <p className={classes.lead}>
            How many Sailing levels past your current one to shop for. Zero lists only what you can
            build today.
          </p>
          <NumberInput
            label="Levels ahead"
            w={144}
            min={0}
            max={MAX_LOOKAHEAD}
            allowDecimal={false}
            allowNegative={false}
            clampBehavior="strict"
            value={profile.sailing.lookahead}
            onChange={(v) => {
              if (v !== '') setLookahead(Number(v));
            }}
          />
        </div>
      </Panel>
      <LevelGate
        profile={profile}
        skills={['sailing', 'construction']}
        what="which upgrades to shop for"
      >
        <ShoppingList profile={profile} />
      </LevelGate>
    </div>
  );
}
