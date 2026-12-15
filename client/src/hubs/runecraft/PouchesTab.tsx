import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { RunecraftPouchesQuery as PouchesData } from '../../gql/graphql';
import { RunecraftPouchesQuery } from '../../graphql/runecraft';
import { formatDate } from '../../lib/format';
import { setSkillTick } from '../../state/store';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  INVENTORY_SLOTS,
  bestLoadout,
  capacityAt,
  loadoutSum,
  nextPouchUnlock,
  type Loadout,
} from './pouches';
import classes from './runecraft.module.css';
import { NotSynced, TabSkeleton } from './Shared';

type Pouch = PouchesData['runecraftHub']['pouches']['pouches'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

const names = (list: readonly string[]) =>
  list.length <= 1
    ? list.join('')
    : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]!}`;

function columns(
  level: number | null,
  owned: Ticks,
  loadout: Loadout<Pouch> | null,
): DataTableColumn<Pouch>[] {
  const carried = new Set(loadout?.carried.map((c) => c.pouch.id));
  return [
    {
      id: 'name',
      header: 'Pouch (tick the ones you have)',
      render: (p) => (
        <Checkbox
          className={classes.tick}
          label={p.name}
          aria-label={`${p.name}: I have this`}
          checked={!!owned[p.id]}
          onChange={(e) => setSkillTick('runecraft', p.id, e.currentTarget.checked)}
        />
      ),
    },
    {
      id: 'level',
      header: 'Runecraft level',
      numeric: true,
      accessor: (p) => p.level,
      render: (p) => (
        <>
          <Level
            level={p.level}
            met={level == null ? undefined : level >= p.level}
            variant="inline"
          />
          {p.levelMax != null && (
            <span className={tabClasses.subline}>full size at {p.levelMax}</span>
          )}
        </>
      ),
    },
    {
      id: 'now',
      header: 'Holds at my level (essence)',
      numeric: true,
      accessor: (p) => (level == null ? null : capacityAt(p, level)),
    },
    {
      id: 'capacity',
      header: 'Holds at most (essence)',
      numeric: true,
      accessor: (p) => p.capacity,
    },
    {
      id: 'status',
      header: 'Status',
      render: (p) => {
        if (level == null) return '—';
        if (capacityAt(p, level) == null)
          return <Status tone="danger">Needs level {p.level}</Status>;
        if (carried.has(p.id)) return <Status tone="success">In your trip</Status>;
        return (
          <Status tone="neutral">
            {loadout?.basis === 'owned' && !owned[p.id]
              ? 'Usable, not ticked'
              : 'Usable, not carried'}
          </Status>
        );
      },
    },
    {
      id: 'decay',
      header: 'Fills before decay',
      numeric: true,
      accessor: (p) => p.usesBeforeDecay,
    },
    {
      id: 'from',
      header: 'How to get it',
      render: (p) => (
        <div className={tabClasses.wrapCell}>
          {p.obtainedBy}
          {p.note && <span className={tabClasses.subline}>{p.note}</span>}
        </div>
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

/** Runecraft → Pouches: what each pouch holds at the player's level and essence per trip. */
export default function PouchesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'runecraft');
  const level = me.known ? me.level : null;
  const owned = profile.done.runecraft ?? NO_TICKS;

  const q = useQuery(RunecraftPouchesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.runecraftHub.pouches;
  const pouches = data?.pouches;

  const loadout = useMemo(
    () => (pouches && level != null ? bestLoadout(pouches, level, owned) : null),
    [pouches, level, owned],
  );
  const next = useMemo(
    () => (pouches && level != null ? nextPouchUnlock(pouches, level) : null),
    [pouches, level],
  );
  const cols = useMemo(() => columns(level, owned, loadout), [level, owned, loadout]);

  if (!pouches) {
    return q.error ? (
      <ErrorState
        title="The pouch list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading pouches" tiles={2} />
    );
  }
  if (pouches.length === 0) return <NotSynced title="No pouch data yet" what="The pouch list" />;

  const together = names(pouches.filter((p) => !p.replacesPrevious).map((p) => p.name));
  const alone = names(pouches.filter((p) => p.replacesPrevious).map((p) => p.name));
  const carriedNames = loadout ? names(loadout.carried.map((c) => c.pouch.name)) : '';
  const basis =
    loadout?.basis === 'owned'
      ? 'the pouches you ticked that your level can use'
      : 'every pouch your level can use (none ticked yet)';

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Runecraft" />}

      <div className={classes.tiles}>
        <StatTile
          label="Essence per trip"
          value={loadout ? loadout.essence : '—'}
          hint={
            loadout
              ? loadout.carried.length
                ? `${loadoutSum(loadout)}, carrying ${carriedNames}. Counting ${basis}.`
                : `No pouch in use: ${INVENTORY_SLOTS} inventory slots. Counting ${basis}.`
              : 'Your Runecraft level is not known'
          }
        />
        <StatTile
          label="Next pouch unlock"
          value={level == null ? '—' : next ? `Level ${next.level}` : 'None'}
          hint={
            level == null
              ? 'Your Runecraft level is not known'
              : next
                ? next.changes
                    .map((c) =>
                      c.from == null
                        ? `${c.name} (holds ${c.capacity})`
                        : `${c.name} grows from ${c.from} to ${c.capacity}`,
                    )
                    .join('; ')
                : 'Every pouch is at full size'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the pouch list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Essence pouches">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            <strong>
              Essence per trip = {INVENTORY_SLOTS} inventory slots − pouches carried + what those
              pouches hold.
            </strong>{' '}
            A pouch takes one slot and gives back its capacity. {together} are carried together.
            {alone.length > 0 &&
              ` ${alone} replaces them (the Wiki counts its capacity on its own) and is carried alone, when that gives more essence.`}{' '}
            Owning a pouch is not something your level or the Hiscores show, so tick the ones you
            have: with any ticked, the trip counts only ticked pouches your level can use; with none
            ticked, it counts every pouch your level can use.
          </p>
          <p className={tabClasses.count}>
            {pouches.length} pouches
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Essence pouches"
            columns={cols}
            rows={pouches}
            rowKey={(p) => p.id}
            minWidth={960}
          />
        </div>
      </Panel>
    </div>
  );
}
