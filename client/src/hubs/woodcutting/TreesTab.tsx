import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { WoodcuttingTreesQuery as TreesData } from '../../gql/graphql';
import { WoodcuttingTreesQuery } from '../../graphql/woodcutting';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { NotSynced, TabSkeleton } from './Shared';
import { treeLocked, treeProgress } from './trees';
import classes from './woodcutting.module.css';

type Tree = TreesData['woodcuttingHub']['trees']['trees'][number];

function columns(level: number | null): DataTableColumn<Tree>[] {
  return [
    {
      id: 'name',
      header: 'Tree',
      sortable: true,
      accessor: (t) => t.name,
      render: (t) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={t.wikiUrl}>{t.name}</WikiLink>
          <span className={tabClasses.subline}>{t.item}</span>
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Level',
      numeric: true,
      sortable: true,
      accessor: (t) => t.level,
      render: (t) => (
        <Level
          level={t.level}
          met={level == null ? undefined : !treeLocked(t, level)}
          variant="inline"
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (t) =>
        level == null ? (
          '—'
        ) : treeLocked(t, level) ? (
          <Status tone="danger">Locked: needs level {t.level}</Status>
        ) : (
          <Status tone="success">Can cut</Status>
        ),
    },
    { id: 'xp', header: 'XP per log', numeric: true, sortable: true, accessor: (t) => t.xp },
    {
      id: 'price',
      header: 'Log price (gp)',
      numeric: true,
      sortable: true,
      accessor: (t) => t.price?.low,
      render: (t) => <Gp value={t.price?.low} full />,
    },
    {
      id: 'gpPerXp',
      header: 'GP per XP',
      numeric: true,
      sortable: true,
      accessor: (t) => t.gpPerXp,
      render: (t) => <Gp value={t.gpPerXp} decimals={2} />,
    },
    {
      id: 'members',
      header: 'Members',
      sortable: true,
      accessor: (t) => (t.members ? 'Members' : 'Free to play'),
    },
  ];
}

/** Woodcutting → Trees: each tree's level, XP and what its logs sell for. */
export default function TreesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'woodcutting');
  const level = me.known ? me.level : null;

  const q = useQuery(WoodcuttingTreesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.woodcuttingHub.trees;
  const trees = data?.trees;

  const progress = useMemo(
    () => (trees && level != null ? treeProgress(trees, level) : null),
    [trees, level],
  );
  const cols = useMemo(() => columns(level), [level]);

  if (!trees) {
    return q.error ? (
      <ErrorState
        title="The tree list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading trees" tiles={2} />
    );
  }
  if (trees.length === 0) return <NotSynced title="No tree data yet" what="The tree list" />;

  const unknownHint = 'Your Woodcutting level is not known';
  const nextLevel = progress?.next[0]?.level;

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Woodcutting" />}

      <div className={classes.tiles}>
        <StatTile
          label="Trees you can cut"
          value={progress ? progress.unlocked : '—'}
          unit={progress ? `of ${progress.total}` : undefined}
          hint={
            progress
              ? progress.highest
                ? `Highest: ${progress.highest.name} (level ${progress.highest.level})`
                : 'Nothing in the list is unlocked at your level'
              : unknownHint
          }
        />
        <StatTile
          label="Next tree"
          value={progress ? (nextLevel != null ? `Level ${nextLevel}` : 'None') : '—'}
          hint={
            progress
              ? progress.next.length
                ? [...new Set(progress.next.map((t) => t.name))].join(', ')
                : 'You can cut every tree in the list'
              : unknownHint
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the tree list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Trees">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            One row for each thing the Wiki lists as cut for Woodcutting XP that gives a single
            item, named under the tree: mostly logs, though a few give something else. Trees the
            Wiki’s data gives no item for are on the Actions tab only. The price is what one of that
            item sells for right now, and GP per XP is that price divided by the XP for cutting it.
            It says nothing about how fast a tree is to cut.
          </p>
          <p className={tabClasses.count}>
            {trees.length} trees
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Prices are the
            latest Grand Exchange sell prices
          </p>
          <DataTable
            caption="Trees"
            columns={cols}
            rows={trees}
            rowKey={(t) => t.id}
            rowState={(t) => (treeLocked(t, level) ? 'muted' : null)}
            defaultSort={{ columnId: 'level', direction: 'asc' }}
            minWidth={960}
          />
        </div>
      </Panel>
    </div>
  );
}
