import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Switch } from '@mantine/core';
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
import type { HunterAreasQuery as AreasData } from '../../gql/graphql';
import { HunterAreasQuery } from '../../graphql/hunter';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { areaOptions, creatureProgress, filterAreas } from './areas';
import classes from './hunter.module.css';
import { canCatch } from './rumours';
import { NotSynced, TabSkeleton } from './Shared';

type Row = AreasData['hunterHub']['areas']['rows'][number];

const columns = (level: number | null): DataTableColumn<Row>[] => [
  {
    id: 'creature',
    header: 'Creature',
    sortable: true,
    accessor: (r) => r.creature,
    render: (r) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={r.creatureUrl}>{r.creature}</WikiLink>
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Hunter level',
    numeric: true,
    sortable: true,
    accessor: (r) => r.level,
    render: (r) => <Level level={r.level} met={canCatch(r, level) ?? undefined} variant="inline" />,
  },
  {
    id: 'status',
    header: 'Status',
    render: (r) => {
      const ok = canCatch(r, level);
      if (ok == null) return '—';
      return ok ? (
        <Status tone="success">Level met</Status>
      ) : (
        <Status tone="danger">Needs level {r.level}</Status>
      );
    },
  },
  {
    id: 'area',
    header: 'Area',
    sortable: true,
    accessor: (r) => r.area,
    render: (r) => <WikiLink href={r.areaUrl}>{r.area}</WikiLink>,
  },
  { id: 'guide', header: 'Guide’s name', sortable: true, accessor: (r) => r.guide },
];

/** Hunter → Hunter areas: what lives where, and what the player's level can catch. */
export default function AreasTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'hunter');
  const level = me.known ? me.level : null;
  const [area, setArea] = useState<string | null>(null);
  const [catchableOnly, setCatchableOnly] = useState(false);

  const q = useQuery(HunterAreasQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.hunterHub.areas;
  const all = data?.rows;

  const options = useMemo(() => areaOptions(all ?? []), [all]);
  const rows = useMemo(
    () => filterAreas(all ?? [], { area, maxLevel: catchableOnly ? level : null }),
    [all, area, catchableOnly, level],
  );
  const progress = useMemo(
    () => (all && level != null ? creatureProgress(all, level) : null),
    [all, level],
  );
  const cols = useMemo(() => columns(level), [level]);

  if (!all) {
    return q.error ? (
      <ErrorState
        title="The Hunter areas didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading Hunter areas" tiles={2} />
    );
  }
  if (all.length === 0)
    return <NotSynced title="No Hunter area data yet" what="The area list is" />;

  const unknownHint = 'Your Hunter level is not known';

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Hunter" />}

      <div className={classes.tiles}>
        <StatTile
          label="Creatures at your level"
          value={progress ? progress.catchable : '—'}
          unit={progress ? `of ${progress.total}` : undefined}
          hint={progress ? 'Hunter level only' : unknownHint}
        />
        <StatTile
          label="Next creature"
          value={progress ? (progress.next ? `Level ${progress.next.level}` : 'None') : '—'}
          hint={
            progress
              ? (progress.next?.creatures.join(', ') ?? 'Your level is enough for all of them')
              : unknownHint
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Hunter areas"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Hunter areas">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Area"
              placeholder="All areas"
              data={options}
              value={area}
              onChange={setArea}
              clearable
              searchable
              nothingFoundMessage="No area with that name"
              comboboxProps={{ withinPortal: true }}
            />
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Can catch at my level"
              checked={level != null && catchableOnly}
              disabled={level == null}
              onChange={(e) => setCatchableOnly(e.currentTarget.checked)}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            {rows.length} of {all.length} rows
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Other requirements
            are not checked
          </p>
          <DataTable
            caption="Hunter areas"
            columns={cols}
            rows={rows}
            rowKey={(r) => r.id}
            rowState={(r) => (canCatch(r, level) === false ? 'muted' : null)}
            empty={
              <EmptyState
                headingLevel={3}
                title="Nothing here at your level"
                description="Turn off the level filter or pick another area."
              />
            }
            minWidth={720}
          />
        </div>
      </Panel>
    </div>
  );
}
