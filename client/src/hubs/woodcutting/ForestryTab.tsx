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
import type { WoodcuttingForestryQuery as ForestryData } from '../../gql/graphql';
import { WoodcuttingForestryQuery } from '../../graphql/woodcutting';
import { formatDate, formatNumber } from '../../lib/format';
import { setSkillTick, type Profile } from '../../state/store';
import { SkillReqs } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { forestrySummary, forestryTickId } from './forestry';
import { ItemLines, NotSynced, TabSkeleton } from './Shared';
import classes from './woodcutting.module.css';

type Reward = ForestryData['woodcuttingHub']['forestry']['rewards'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

function columns(owned: Ticks, profile: Profile): DataTableColumn<Reward>[] {
  return [
    {
      id: 'name',
      header: 'Reward (tick the ones you have)',
      render: (r) => (
        <Checkbox
          className={classes.tick}
          label={r.name}
          aria-label={`${r.name}: I have this`}
          checked={!!owned[forestryTickId(r.id)]}
          onChange={(e) =>
            setSkillTick('woodcutting', forestryTickId(r.id), e.currentTarget.checked)
          }
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) => (owned[forestryTickId(r.id)] ? 'Owned' : 'Still to get'),
    },
    {
      id: 'bark',
      header: 'Cost (anima-infused bark)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.barkCost,
    },
    {
      id: 'logs',
      header: 'Logs required',
      render: (r) => <ItemLines entries={[...r.items, ...r.logs]} />,
    },
    {
      id: 'materials',
      header: 'Materials to craft it',
      render: (r) => <ItemLines entries={r.materials} notes={r.materialNotes} />,
    },
    {
      id: 'skills',
      header: 'Skills to craft it',
      render: (r) => <SkillReqs reqs={r.skillReqs} profile={profile} />,
    },
    {
      id: 'members',
      header: 'Members',
      sortable: true,
      accessor: (r) => (r.members ? 'Members' : 'Free to play'),
    },
    {
      id: 'price',
      header: 'GE price (gp)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.price?.high,
      render: (r) => <Gp value={r.price?.high} />,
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
}

/** Woodcutting → Forestry shop: the Friendly Forester's stock and what is still to buy. */
export default function ForestryTab({ profile }: HubTabProps) {
  const owned = profile.done.woodcutting ?? NO_TICKS;

  const q = useQuery(WoodcuttingForestryQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.woodcuttingHub.forestry;
  const rewards = data?.rewards;

  const summary = useMemo(() => forestrySummary(rewards ?? [], owned), [rewards, owned]);
  const cols = useMemo(() => columns(owned, profile), [owned, profile]);

  if (!rewards) {
    return q.error ? (
      <ErrorState
        title="The Forestry shop didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the Forestry shop" tiles={2} />
    );
  }
  if (rewards.length === 0)
    return <NotSynced title="No Forestry shop data yet" what="The Forestry shop's stock" />;

  const left = summary.total - summary.owned;

  return (
    <div className={tabClasses.stack}>
      <div className={classes.tiles}>
        <StatTile
          label="Rewards owned"
          value={summary.owned}
          unit={`of ${summary.total}`}
          hint="Ticked by hand: the Hiscores do not record them"
        />
        <StatTile
          label="Bark still needed"
          value={left ? formatNumber(summary.barkNeeded) : 'Done'}
          unit={left ? 'anima-infused bark' : undefined}
          hint={
            left
              ? `For the ${left} unticked reward${left === 1 ? '' : 's'}${
                  summary.logsNeeded.length
                    ? `, plus ${summary.logsNeeded
                        .map((l) => `${formatNumber(l.quantity)} ${l.item.toLowerCase()}`)
                        .join(', ')}`
                    : ''
                }`
              : 'Every reward is ticked'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Forestry shop"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Forestry shop">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            The Friendly Forester sells each reward for anima-infused bark plus the logs listed,
            handed over as notes. Materials and skills are what it then takes to craft the reward
            into its finished item. <strong>Every row has a tick,</strong> including the ones that
            are used up (the Wiki’s stock table does not say which are): tick anything you have, or
            do not want, to take it out of the bark still needed.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {rewards.length} rewards
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Grand Exchange
            prices are the latest buy prices
          </p>
          <DataTable
            caption="Forestry shop rewards"
            columns={cols}
            rows={rewards}
            rowKey={(r) => r.id}
            rowState={(r) => (owned[forestryTickId(r.id)] ? 'muted' : null)}
            minWidth={1320}
          />
        </div>
      </Panel>
    </div>
  );
}
