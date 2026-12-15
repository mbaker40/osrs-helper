import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Panel,
  StatTile,
  type DataTableColumn,
} from '../../components';
import type { SlayerRewardsQuery as RewardsData } from '../../gql/graphql';
import { SlayerRewardsQuery } from '../../graphql/slayer';
import { formatDate, formatNumber } from '../../lib/format';
import { setSkillTick } from '../../state/store';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  rewardSummary,
  rewardTickId,
  taskEffect,
  taskMasters,
  TICKED_SECTIONS,
  type RewardSection,
} from './rewards';
import { NotSynced, TabSkeleton } from './Shared';
import classes from './slayer.module.css';

type Reward = RewardsData['slayerHub']['rewards']['rewards'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

const SECTIONS: readonly { id: RewardSection; title: string; lead: string }[] = [
  {
    id: 'unlock',
    title: 'Unlock',
    lead: 'Unlocks that turn on a task also change the Masters and tasks tab.',
  },
  {
    id: 'extend',
    title: 'Extend',
    lead: 'Longer tasks, from every master that gives them. Buying all that are left at once is 5% cheaper.',
  },
  { id: 'cosmetics', title: 'Cosmetics', lead: 'Looks for the Slayer helmet.' },
  { id: 'buy', title: 'Buy', lead: 'Items you can buy again, so they have no tick.' },
  { id: 'tasks', title: 'Tasks', lead: 'Paid for each time. The cost depends on the master.' },
];
const TOGGLE_WORDS = {
  permanent: 'Permanent',
  free: 'On or off for free',
  paid: 'Pay again after turning off',
} as const;

function columns(
  section: RewardSection,
  owned: Ticks,
  masterName: (id: string) => string,
): DataTableColumn<Reward>[] {
  const ticked = TICKED_SECTIONS.includes(section);
  const cols: DataTableColumn<Reward>[] = [
    ticked
      ? {
          id: 'name',
          header: 'Reward (tick the ones you have)',
          render: (r) => (
            <Checkbox
              className={classes.tick}
              label={r.name}
              aria-label={`${r.name}: I have this`}
              checked={!!owned[rewardTickId(r.id)]}
              onChange={(e) => setSkillTick('slayer', rewardTickId(r.id), e.currentTarget.checked)}
            />
          ),
        }
      : { id: 'name', header: 'Reward', accessor: (r) => r.name },
    {
      id: 'points',
      header: 'Cost (points)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.points,
      render: (r) =>
        r.pointsHigh > r.points
          ? `${formatNumber(r.points)}–${formatNumber(r.pointsHigh)}`
          : formatNumber(r.points),
    },
  ];
  if (ticked)
    cols.splice(1, 0, {
      id: 'status',
      header: 'Status',
      render: (r) => (owned[rewardTickId(r.id)] ? 'Owned' : 'Still to get'),
    });
  cols.push({
    id: 'effect',
    header: 'What it does',
    render: (r) => <div className={tabClasses.wrapCell}>{r.effect}</div>,
  });
  if (section === 'unlock' || section === 'extend')
    cols.push(
      {
        id: 'tasks',
        header: 'Tasks it changes',
        render: (r) =>
          r.tasks.length ? (
            <div className={tabClasses.wrapCell}>
              {taskEffect(r.tasks)}
              <span className={tabClasses.subline}>
                {taskMasters(r.tasks).map(masterName).join(', ')}
              </span>
            </div>
          ) : (
            '—'
          ),
      },
      {
        id: 'toggle',
        header: 'Turning it off',
        render: (r) => (r.toggle ? TOGGLE_WORDS[r.toggle] : '—'),
      },
    );
  return cols;
}

/** Slayer → Rewards: the reward shop, what is bought, and the points still needed. */
export default function RewardsTab({ profile }: HubTabProps) {
  const owned = profile.done.slayer ?? NO_TICKS;
  const q = useQuery(SlayerRewardsQuery, { fetchPolicy: 'cache-and-network' });
  const hub = (q.data ?? q.previousData)?.slayerHub;
  const rewards = hub?.rewards.rewards;
  const masters = hub?.masters.masters;

  const masterName = useMemo(() => {
    const names = new Map((masters ?? []).map((m) => [m.id, m.name]));
    return (id: string) => names.get(id) ?? id;
  }, [masters]);

  if (!hub || !rewards) {
    return q.error ? (
      <ErrorState
        title="The Slayer rewards didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the Slayer rewards" tiles={3} />
    );
  }
  if (rewards.length === 0)
    return <NotSynced title="No Slayer reward data yet" what="The reward shop" />;

  return (
    <div className={tabClasses.stack}>
      <div className={classes.tiles}>
        {SECTIONS.filter((s) => TICKED_SECTIONS.includes(s.id)).map((s) => {
          const sum = rewardSummary(rewards, s.id, owned);
          const left = sum.total - sum.owned;
          return (
            <StatTile
              key={s.id}
              label={`${s.title}: points needed`}
              value={left ? formatNumber(sum.pointsNeeded) : 'Done'}
              unit={left ? 'points' : undefined}
              hint={`${sum.owned} of ${sum.total} ticked`}
            />
          );
        })}
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Slayer rewards"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <p className={classes.lead}>
        Tick what you have turned on. The Masters and tasks tab counts those unlocks and extensions.
        {hub.rewards.syncedAt && ` Wiki data from ${formatDate(hub.rewards.syncedAt)}.`}
      </p>

      {SECTIONS.map((s) => {
        const rows = rewards.filter((r) => r.section === s.id);
        return (
          <Panel key={s.id} title={s.title}>
            <div className={tabClasses.panelBody}>
              <p className={classes.lead}>{s.lead}</p>
              <DataTable
                caption={`Slayer rewards: ${s.title}`}
                columns={columns(s.id, owned, masterName)}
                rows={rows}
                rowKey={(r) => r.id}
                rowState={(r) =>
                  TICKED_SECTIONS.includes(s.id) && owned[rewardTickId(r.id)] ? 'muted' : null
                }
                minWidth={s.id === 'unlock' || s.id === 'extend' ? 1120 : 640}
              />
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
