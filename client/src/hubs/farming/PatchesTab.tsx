import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import { FarmingPatchesQuery } from '../../graphql/farming';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { ACCESS_RANK, checkReqs, reqWords, type Player } from './access';
import classes from './farming.module.css';
import {
  countPatches,
  filterPatches,
  patchTypes,
  withAccess,
  type PatchRow,
  type Reach,
} from './patches';
import { AccessStatus, NotSynced, TabSkeleton, usePlayer } from './Shared';

const REACH: { value: Reach; label: string }[] = [
  { value: 'all', label: 'All patches' },
  { value: 'not-locked', label: 'Not locked' },
  { value: 'usable', label: 'Usable' },
  { value: 'locked', label: 'Locked' },
];

function patchColumns(player: Player): DataTableColumn<PatchRow>[] {
  const farming = player.levelOf('farming');
  return [
    {
      id: 'location',
      header: 'Location',
      sortable: true,
      accessor: (p) => p.location,
      render: (p) => (
        <div className={`${tabClasses.nameCell} ${tabClasses.wrapCell}`}>
          {p.location}
          <span className={tabClasses.subline}>
            {p.gardener ? `Gardener: ${p.gardener}` : 'No gardener'}
          </span>
        </div>
      ),
    },
    { id: 'type', header: 'Type', sortable: true, accessor: (p) => p.typeName },
    { id: 'count', header: 'Patches', numeric: true, accessor: (p) => p.count },
    {
      id: 'level',
      header: 'Lowest crop level',
      numeric: true,
      sortable: true,
      accessor: (p) => p.plantLevel,
      render: (p) => (
        <Level
          level={p.plantLevel}
          met={farming == null ? undefined : farming >= p.plantLevel}
          variant="inline"
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      accessor: (p) => ACCESS_RANK[p.access.kind],
      render: (p) => <AccessStatus access={p.access} />,
    },
    {
      id: 'requirements',
      header: 'Requirements',
      render: (p) => (
        <div className={tabClasses.wrapCell}>{reqWords(p.requirements).join(', ') || 'None'}</div>
      ),
    },
    {
      id: 'transport',
      header: 'Closest teleports',
      render: (p) =>
        p.transport.length ? (
          <ul className={`${tabClasses.bulletList} ${tabClasses.wrapCell}`}>
            {p.transport.map((t) => (
              <li key={t.text}>{t.text}</li>
            ))}
          </ul>
        ) : (
          'The Wiki gives none'
        ),
    },
    {
      id: 'bonuses',
      header: 'Disease-free and bonuses',
      render: (p) =>
        p.bonuses.length ? (
          <ul className={`${tabClasses.bulletList} ${tabClasses.wrapCell}`}>
            {p.bonuses.map((b) => (
              <li key={b.text}>
                {b.text}{' '}
                <strong>
                  {checkReqs(b.requirements, player).kind === 'usable' ? 'Unlocked' : 'Not ticked'}
                </strong>
              </li>
            ))}
          </ul>
        ) : (
          '—'
        ),
    },
    {
      id: 'wiki',
      header: 'Link',
      render: (p) => (
        <span className={classes.cellLink}>
          <WikiLink href={p.wikiUrl}>Wiki</WikiLink>
        </span>
      ),
    },
  ];
}

/** Farming → Patches: every patch, what it needs, and the Wiki's closest teleports. */
export default function PatchesTab({ profile }: HubTabProps) {
  const player = usePlayer(profile);
  const [type, setType] = useState<string | null>(null);
  const [reach, setReach] = useState<Reach>('all');

  const q = useQuery(FarmingPatchesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.farmingHub.patches;
  const patches = data?.patches;
  const all = useMemo(() => withAccess(patches ?? [], player), [patches, player]);
  const columns = useMemo(() => patchColumns(player), [player]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="Patches didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading patches" tiles={3} />
    );
  }
  if (all.length === 0) return <NotSynced title="No patch data yet" what="The patch table" />;

  const ofType = filterPatches(all, type, 'all');
  const rows = filterPatches(all, type, reach);
  const count = (r: Reach) => countPatches(filterPatches(ofType, null, r));

  return (
    <div className={tabClasses.stack}>
      {player.levelOf('farming') == null && <LevelUnknownNotice skill="Farming" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh patches"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <div className={classes.tiles}>
        <StatTile label="Usable" value={count('usable')} unit="patches" />
        <StatTile
          label="Not checked"
          value={count('not-locked') - count('usable')}
          unit="patches"
          hint="Depend on something the app cannot see"
        />
        <StatTile
          label="Locked"
          value={count('locked')}
          unit="patches"
          hint="From your levels and ticked quests and diaries"
        />
      </div>

      <Panel title="Patches">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              label="Type"
              data={[{ value: '', label: 'All types' }, ...patchTypes(all)]}
              value={type ?? ''}
              onChange={(v) => setType(v || null)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              label="Show"
              data={REACH}
              value={reach}
              onChange={(v) => v && setReach(v as Reach)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            {countPatches(rows)} of {countPatches(all)} patches
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Farming patches"
            columns={columns}
            rows={rows}
            rowKey={(p) => p.id}
            rowState={(p) => (p.access.kind === 'locked' ? 'muted' : null)}
            minWidth={1480}
            pageSize={20}
            empty={
              <EmptyState
                title="No patches match"
                headingLevel={3}
                description="Choose another type, or show all patches."
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
