import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Switch, TextInput } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Level,
  Panel,
  SearchIcon,
  SkillIcon,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { FishingSpotsQuery as SpotsData } from '../../gql/graphql';
import { FishingSpotsQuery } from '../../graphql/fishing';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './fishing.module.css';
import { NotSynced, TabSkeleton } from './Shared';
import {
  filterSpots,
  fishOptions,
  lowestLevel,
  spotStatus,
  type LevelOf,
  type SpotFilter,
} from './spots';

type Spot = SpotsData['fishingHub']['spots']['spots'][number];
type Catch = Spot['catches'][number];

const KINDS = [
  { value: 'all', label: 'Land and boat' },
  { value: 'land', label: 'Land only' },
  { value: 'boat', label: 'Boat only' },
];

function CatchLine({ item, levelOf }: { item: Catch; levelOf: LevelOf }) {
  return (
    <li className={tabClasses.reqs}>
      <span>
        {item.name}
        {item.note && <span className={tabClasses.muted}> ({item.note})</span>}
      </span>
      {item.reqs.map((r) => {
        const mine = levelOf(r.skill);
        return (
          <span key={r.skill} className={tabClasses.req}>
            <SkillIcon skill={r.skill} />
            <Level
              level={r.level}
              met={mine == null ? undefined : mine >= r.level}
              variant="inline"
            />
          </span>
        );
      })}
    </li>
  );
}

const TextList = ({ items }: { items: readonly string[] }) => (
  <ul className={tabClasses.plainList}>
    {items.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
);

function SpotStatus({ spot, levelOf }: { spot: Spot; levelOf: LevelOf }) {
  if (lowestLevel(spot) == null) return <Status tone="neutral">No level listed</Status>;
  const status = spotStatus(spot, levelOf);
  if (status === 'usable') return <Status tone="success">Level met</Status>;
  if (status === 'locked') return <Status tone="danger">Level too low</Status>;
  return <Status tone="neutral">Level unknown</Status>;
}

function columns(levelOf: LevelOf): DataTableColumn<Spot>[] {
  return [
    {
      id: 'spot',
      header: 'Spot',
      sortable: true,
      accessor: (s) => s.name,
      render: (s) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={s.wikiUrl}>{s.name}</WikiLink>
          <span className={tabClasses.subline}>{s.kind === 'boat' ? 'Boat' : 'Land'}</span>
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Lowest level',
      numeric: true,
      sortable: true,
      accessor: lowestLevel,
    },
    {
      id: 'status',
      header: 'Status',
      render: (s) => <SpotStatus spot={s} levelOf={levelOf} />,
    },
    {
      id: 'catches',
      header: 'Catches and levels',
      render: (s) => (
        <ul className={`${tabClasses.plainList} ${tabClasses.wrapCell}`}>
          {s.catches.map((c) => (
            <CatchLine key={`${c.name} ${c.note}`} item={c} levelOf={levelOf} />
          ))}
        </ul>
      ),
    },
    {
      id: 'tools',
      header: 'Tool and bait',
      render: (s) => (
        <div className={tabClasses.wrapCell}>
          <TextList items={s.tools} />
        </div>
      ),
    },
    {
      id: 'locations',
      header: 'Locations',
      render: (s) => (
        <div className={tabClasses.wrapCell}>
          {s.locations
            .map((l) => (l.members === false ? `${l.name} (free-to-play)` : l.name))
            .join(', ')}
        </div>
      ),
    },
    {
      id: 'needs',
      header: 'Quests and boat',
      render: (s) =>
        s.quests.length + s.boats.length === 0 ? (
          '—'
        ) : (
          <div className={tabClasses.midCell}>
            <TextList items={[...s.quests, ...s.boats]} />
          </div>
        ),
    },
  ];
}

/** Fishing → Fishing spots: what each spot gives, and which ones the player's levels open. */
export default function SpotsTab({ profile }: HubTabProps) {
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<SpotFilter['kind']>('all');
  const [fish, setFish] = useState<string | null>(null);
  const [usableOnly, setUsableOnly] = useState(false);
  const levelOf = useMemo<LevelOf>(
    () => (skill) => {
      const s = playerSkill(profile, skill);
      return s.known ? s.level : null;
    },
    [profile],
  );
  const known = levelOf('fishing') != null;

  const q = useQuery(FishingSpotsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.fishingHub.spots;
  const spots = data?.spots;

  // Without a Fishing level nothing can be matched, so the filter does not apply.
  const filterUsable = usableOnly && known;
  const rows = useMemo(
    () => filterSpots(spots ?? [], { search, kind, fish, usableOnly: filterUsable }, levelOf),
    [spots, search, kind, fish, filterUsable, levelOf],
  );
  const options = useMemo(() => fishOptions(spots ?? []), [spots]);
  const cols = useMemo(() => columns(levelOf), [levelOf]);

  if (!spots) {
    return q.error ? (
      <ErrorState
        title="The fishing spots didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading fishing spots" tiles={1} />
    );
  }
  if (spots.length === 0)
    return <NotSynced title="No fishing spot data yet" what="The fishing spot list" />;

  return (
    <div className={tabClasses.stack}>
      {!known && <LevelUnknownNotice skill="Fishing" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the fishing spots"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Fishing spots">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Status checks the levels shown, not quests, items or access. The Wiki names the boat a
            boat spot needs, but no Sailing level.
          </p>
          <div className={tabClasses.toolbar}>
            <TextInput
              className={tabClasses.grow}
              label="Search"
              placeholder="Spot, place, tool or fish"
              leftSection={<SearchIcon />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <Select
              label="Fish"
              placeholder="Any fish"
              data={options}
              value={fish}
              onChange={setFish}
              searchable
              clearable
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              label="Land or boat"
              data={KINDS}
              value={kind}
              onChange={(v) => v && setKind(v as SpotFilter['kind'])}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Can catch at my level"
              checked={filterUsable}
              disabled={!known}
              onChange={(e) => setUsableOnly(e.currentTarget.checked)}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            Showing {rows.length} of {spots.length} spots
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Fishing spots"
            columns={cols}
            rows={rows}
            rowKey={(s) => s.id}
            maxHeight="70vh"
            minWidth={1200}
            empty={
              <EmptyState
                headingLevel={3}
                title="No spots match"
                description="Clear the search or change the filters."
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
