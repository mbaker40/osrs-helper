import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { SegmentedControl, Select, Switch, TextInput } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Panel,
  SearchIcon,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { ThievingStallsQuery as StallsData } from '../../gql/graphql';
import { ThievingStallsQuery } from '../../graphql/thieving';
import { formatDate, formatNumber } from '../../lib/format';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { bestXp } from './pickpocketing';
import { LootTable, NotSynced, TabSkeleton, exact, levelColumns } from './Shared';
import { KIND_FILTERS, KIND_LABEL, filterSteals, lootSummary, type Kind } from './stalls';
import classes from './thieving.module.css';

type Steal = StallsData['thievingHub']['stalls']['rows'][number];
const NO_ROWS: Steal[] = [];

const needsText = (r: Steal) =>
  [
    r.wilderness === 'all' && 'Wilderness',
    r.wilderness === 'some' && 'Some are in the Wilderness',
    ...r.requirements,
  ]
    .filter(Boolean)
    .join(', ');

function columns(level: number | null): DataTableColumn<Steal>[] {
  return [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      accessor: (r) => r.name,
      render: (r) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={r.wikiUrl}>{r.name}</WikiLink>
          {needsText(r) && <span className={tabClasses.subline}>{needsText(r)}</span>}
        </div>
      ),
    },
    { id: 'kind', header: 'Kind', accessor: (r) => KIND_LABEL[r.kind as Kind] },
    ...levelColumns<Steal>(level),
    { id: 'xp', header: 'XP', numeric: true, sortable: true, accessor: (r) => r.xp },
    {
      id: 'respawn',
      header: 'Respawn (seconds)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.respawnSeconds,
      render: (r) => (
        <>
          {r.respawnSeconds ?? '—'}
          {r.respawnNote && <span className={tabClasses.subline}>{r.respawnNote}</span>}
        </>
      ),
    },
    {
      id: 'rate',
      header: 'Stall XP per hour, at most',
      numeric: true,
      sortable: true,
      accessor: (r) => r.xpPerHour,
      render: (r) => (r.xpPerHour == null ? '—' : formatNumber(r.xpPerHour)),
    },
    {
      id: 'loot',
      header: 'Loot',
      render: (r) => <div className={tabClasses.wrapCell}>{lootSummary(r.loot) || '—'}</div>,
    },
    {
      id: 'locations',
      header: 'Places',
      render: (r) => <div className={tabClasses.wrapCell}>{r.locations.join(', ')}</div>,
    },
  ];
}

/** Thieving → Stalls and chests: what you can steal from or unlock, and what it gives. */
export default function StallsTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'thieving');
  const level = me.known ? me.level : null;
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [search, setSearch] = useState('');
  const [usableOnly, setUsableOnly] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const q = useQuery(ThievingStallsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.thievingHub.stalls;
  const all = data?.rows ?? NO_ROWS;
  const rows = useMemo(
    () => filterSteals(all, { kind, search, level, usableOnly }),
    [all, kind, search, level, usableOnly],
  );
  const cols = useMemo(() => columns(level), [level]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The stalls and chests didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading stalls and chests" tiles={2} />
    );
  }
  if (all.length === 0)
    return <NotSynced title="No stalls or chests yet" what="The list of stalls and chests" />;

  const best = (k: Kind) =>
    bestXp(
      all.filter((r) => r.kind === k),
      level,
    );
  const withLoot = all.filter((r) => r.loot.length > 0);
  const shown =
    withLoot.find((r) => r.id === picked) ?? best('stall') ?? best('chest') ?? withLoot[0];
  const tile = (k: Kind, label: string) => {
    const r = best(k);
    return (
      <StatTile
        label={label}
        value={r?.name ?? (level == null ? '—' : 'None yet')}
        hint={
          r
            ? `${exact(r.xp)} XP each`
            : level == null
              ? 'Your Thieving level is not known'
              : 'Your level is too low for the first one'
        }
      />
    );
  };

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Thieving" />}

      <div className={classes.tiles}>
        {tile('stall', 'Best XP per stall')}
        {tile('chest', 'Best XP per chest')}
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the stalls and chests"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <div className={tabClasses.toolbar}>
        <SegmentedControl
          aria-label="Kind"
          data={KIND_FILTERS}
          value={kind}
          onChange={(v) => setKind(v as Kind | 'all')}
        />
        <TextInput
          className={tabClasses.grow}
          label="Search"
          placeholder="Name, place or loot"
          leftSection={<SearchIcon />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
        <Switch
          size="md"
          className={tabClasses.switch}
          label="Usable at my level"
          checked={level != null && usableOnly}
          disabled={level == null}
          onChange={(e) => setUsableOnly(e.currentTarget.checked)}
        />
      </div>

      <Panel title="Stalls, chests and doors">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Level met means Thieving only; check the quests, tools and Sailing levels under each
            name. The hourly rate is the Wiki’s calculation for one stall, and market guards lower
            it in Port Roberts.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            Showing {rows.length} of {all.length}
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Stalls, chests and doors"
            columns={cols}
            rows={rows}
            rowKey={(r) => r.id}
            onRowClick={(r) => r.loot.length > 0 && setPicked(r.id)}
            rowState={(r) => (r.id === shown?.id ? 'selected' : null)}
            maxHeight="70vh"
            minWidth={1440}
            empty={
              <EmptyState
                headingLevel={3}
                title="Nothing matches"
                description="Pick another kind, clear the search or turn off the level filter."
              />
            }
          />
        </div>
      </Panel>

      {shown && (
        <Panel title="Loot">
          <div className={tabClasses.panelBody}>
            <Select
              label="Stall or chest"
              data={withLoot.map((r) => ({ value: r.id, label: `${r.name} (level ${r.level})` }))}
              value={shown.id}
              onChange={(v) => v && setPicked(v)}
              allowDeselect={false}
              searchable
            />
            <LootTable of={shown.name} loot={shown.loot} />
          </div>
        </Panel>
      )}
    </div>
  );
}
