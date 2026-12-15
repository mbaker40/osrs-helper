import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Switch, TextInput } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Level,
  Panel,
  SearchIcon,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { FishingFishQuery as FishData } from '../../gql/graphql';
import { FishingFishQuery } from '../../graphql/fishing';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { cookingGain, filterFish, isUnlocked } from './fish';
import classes from './fishing.module.css';
import { NotSynced, TabSkeleton } from './Shared';

type Fish = FishData['fishingHub']['fish']['fish'][number];

const formatXp = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });

function columns(fishing: number | null, cooking: number | null): DataTableColumn<Fish>[] {
  return [
    {
      id: 'name',
      header: 'Fish',
      sortable: true,
      accessor: (f) => f.name,
      render: (f) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={f.wikiUrl}>{f.name}</WikiLink>
          <span className={tabClasses.subline}>{f.members ? 'Members' : 'Free-to-play'}</span>
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Fishing level',
      numeric: true,
      sortable: true,
      accessor: (f) => f.level,
    },
    {
      id: 'status',
      header: 'Status',
      render: (f) => {
        const unlocked = isUnlocked(f.level, fishing);
        if (unlocked == null) return <Status tone="neutral">Level unknown</Status>;
        return unlocked ? (
          <Status tone="success">Unlocked</Status>
        ) : (
          <Status tone="danger">Locked</Status>
        );
      },
    },
    {
      id: 'xp',
      header: 'Fishing XP',
      numeric: true,
      sortable: true,
      accessor: (f) => f.xp,
      render: (f) => (f.xp == null ? 'Varies' : formatXp(f.xp)),
    },
    {
      id: 'method',
      header: 'Caught with',
      render: (f) => <div className={tabClasses.midCell}>{f.caughtWith.join(', ')}</div>,
    },
    {
      id: 'raw',
      header: 'Raw price (gp)',
      numeric: true,
      sortable: true,
      accessor: (f) => f.rawPrice?.low,
      render: (f) => <Gp value={f.rawPrice?.low} />,
    },
    {
      id: 'cooked',
      header: 'Cooked price (gp)',
      numeric: true,
      sortable: true,
      accessor: (f) => f.cookedPrice?.low,
      render: (f) => <Gp value={f.cookedPrice?.low} />,
    },
    {
      id: 'gain',
      header: 'Gain from cooking (gp)',
      numeric: true,
      sortable: true,
      accessor: cookingGain,
      render: (f) => <Gp value={cookingGain(f)} signed />,
    },
    {
      id: 'cooking',
      header: 'Cooking level',
      numeric: true,
      sortable: true,
      accessor: (f) => f.cookingLevel,
      render: (f) =>
        f.cookingLevel == null ? (
          '—'
        ) : (
          <Level
            level={f.cookingLevel}
            met={isUnlocked(f.cookingLevel, cooking) ?? undefined}
            variant="inline"
          />
        ),
    },
    {
      id: 'product',
      header: 'Turns into',
      render: (f) => (f.product ? `${f.product} (${f.process})` : '—'),
    },
  ];
}

/** Fishing → Fish: every fish by level, with live prices raw and cooked. */
export default function FishTab({ profile }: HubTabProps) {
  const [search, setSearch] = useState('');
  const [unlockedOnly, setUnlockedOnly] = useState(false);
  const fishingSkill = playerSkill(profile, 'fishing');
  const cookingSkill = playerSkill(profile, 'cooking');
  const fishing = fishingSkill.known ? fishingSkill.level : null;
  const cooking = cookingSkill.known ? cookingSkill.level : null;

  const q = useQuery(FishingFishQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.fishingHub.fish;
  const fish = data?.fish;

  // Without a Fishing level nothing can be matched, so the filter does not apply.
  const filterUnlocked = unlockedOnly && fishing != null;
  const rows = useMemo(
    () => filterFish(fish ?? [], { search, unlockedOnly: filterUnlocked }, fishing),
    [fish, search, filterUnlocked, fishing],
  );
  const cols = useMemo(() => columns(fishing, cooking), [fishing, cooking]);

  if (!fish) {
    return q.error ? (
      <ErrorState
        title="The fish list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading fish" tiles={1} />
    );
  }
  if (fish.length === 0) return <NotSynced title="No fish data yet" what="The fish list" />;

  return (
    <div className={tabClasses.stack}>
      {fishing == null && <LevelUnknownNotice skill="Fishing" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the fish list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Fish">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Gain from cooking is the cooked price minus the raw price, both at instant sell. Burnt
            fish and Grand Exchange tax are not counted.
          </p>
          <div className={tabClasses.toolbar}>
            <TextInput
              className={tabClasses.grow}
              label="Search"
              placeholder="Fish or tool"
              leftSection={<SearchIcon />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Can catch at my level"
              checked={filterUnlocked}
              disabled={fishing == null}
              onChange={(e) => setUnlockedOnly(e.currentTarget.checked)}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            Showing {rows.length} of {fish.length} fish
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Fish by Fishing level"
            columns={cols}
            rows={rows}
            rowKey={(f) => f.id}
            maxHeight="70vh"
            minWidth={1200}
            empty={
              <EmptyState
                headingLevel={3}
                title="No fish match"
                description="Clear the search or turn off the level filter."
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
