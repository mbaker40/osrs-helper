import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Skeleton, Switch } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { ArmourClass, ArmourSlot } from '../../gql/graphql';
import { DefenceArmourQuery } from '../../graphql/defence';
import { formatDate, formatNumber } from '../../lib/format';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  CLASSES,
  SLOTS,
  classLabel,
  defenceTotal,
  filterArmour,
  nameList,
  slotLabel,
  summariseArmour,
  type Piece,
} from './armour';
import classes from './defence.module.css';

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

function bonusColumn(
  id: 'stab' | 'slash' | 'crush' | 'magic' | 'ranged' | 'prayer',
  header: string,
): DataTableColumn<Piece> {
  return {
    id,
    header,
    numeric: true,
    sortable: true,
    accessor: (p) => p[id],
    render: (p) => signed(p[id]),
  };
}

/** `level` is null when the player's Defence level is not known: no met/unmet marks then. */
function columns(level: number | null): DataTableColumn<Piece>[] {
  return [
    {
      id: 'name',
      header: 'Item',
      sortable: true,
      accessor: (p) => p.name,
      render: (p) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={p.wikiUrl}>{p.name}</WikiLink>
          {(p.set || p.version) && (
            <span className={tabClasses.subline}>
              {[p.set, p.version].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Defence level',
      numeric: true,
      sortable: true,
      accessor: (p) => p.defenceLevel,
      render: (p) => (
        <>
          <Level
            level={p.defenceLevel}
            met={level == null ? undefined : level >= p.defenceLevel}
            variant="inline"
          />
          {p.levelFromItemPage && (
            <span className={tabClasses.subline}>from the item’s page, not its set</span>
          )}
        </>
      ),
    },
    {
      id: 'total',
      header: 'Total defence',
      numeric: true,
      sortable: true,
      accessor: defenceTotal,
      render: (p) => signed(defenceTotal(p)),
    },
    { id: 'slot', header: 'Slot', sortable: true, accessor: (p) => slotLabel(p.slot) },
    {
      id: 'class',
      header: 'Class',
      sortable: true,
      accessor: (p) => p.classes.map(classLabel).join(', '),
      render: (p) =>
        p.classes.length === CLASSES.length ? (
          <span title="No attack bonus or penalty in any style">Any</span>
        ) : (
          p.classes.map(classLabel).join(', ')
        ),
    },
    bonusColumn('stab', 'Stab'),
    bonusColumn('slash', 'Slash'),
    bonusColumn('crush', 'Crush'),
    bonusColumn('magic', 'Magic'),
    bonusColumn('ranged', 'Ranged'),
    bonusColumn('prayer', 'Prayer'),
    {
      id: 'price',
      header: 'Price (gp)',
      numeric: true,
      sortable: true,
      accessor: (p) => p.price?.high,
      render: (p) => <Gp value={p.price?.high} />,
    },
    {
      id: 'requirements',
      header: 'Other requirements',
      render: (p) => <div className={tabClasses.wrapCell}>{p.requirements || '—'}</div>,
    },
  ];
}

function ArmourSkeleton() {
  return (
    <div className={tabClasses.stack} aria-busy="true" aria-label="Loading armour">
      <div className={classes.tiles}>
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className={classes.tileSkeleton} />
        ))}
      </div>
      <DataTable
        caption="Loading armour"
        columns={columns(null)}
        rows={[]}
        rowKey={(p) => p.id}
        loading
        minWidth={1280}
      />
    </div>
  );
}

/** Defence → Armour: what each Defence level lets you wear, with bonuses and live prices. */
export default function ArmourTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'defence');
  const level = me.known ? me.level : null;
  const [armourClass, setArmourClass] = useState<ArmourClass | null>(null);
  const [slot, setSlot] = useState<ArmourSlot | null>(null);
  const [wearableOnly, setWearableOnly] = useState(true);

  const q = useQuery(DefenceArmourQuery, { fetchPolicy: 'cache-and-network' });
  const armour = (q.data ?? q.previousData)?.defenceHub.armour;
  const pieces = armour?.pieces;

  // Class and slot narrow the tiles too; the level toggle only narrows the table.
  const inScope = useMemo(
    () => filterArmour(pieces ?? [], { armourClass, slot, maxLevel: null }),
    [pieces, armourClass, slot],
  );
  const rows = useMemo(
    () =>
      level != null && wearableOnly ? inScope.filter((p) => p.defenceLevel <= level) : inScope,
    [inScope, level, wearableOnly],
  );
  const summary = useMemo(
    () => (level == null ? null : summariseArmour(inScope, level)),
    [inScope, level],
  );
  const cols = useMemo(() => columns(level), [level]);

  if (!pieces) {
    return q.error ? (
      <ErrorState
        title="The armour list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <ArmourSkeleton />
    );
  }
  if (pieces.length === 0) {
    return (
      <EmptyState
        title="No armour data yet"
        description={
          <>
            <p>The armour list is generated from the OSRS Wiki. To create it:</p>
            <p className={tabClasses.command}>
              <code>pnpm sync:defence</code>
            </p>
          </>
        }
      />
    );
  }

  const scope = [armourClass && classLabel(armourClass), slot && slotLabel(slot)]
    .filter(Boolean)
    .join(', ')
    .toLowerCase();
  const unknownHint = 'Your Defence level is not known';

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Defence" />}

      <div className={classes.tiles}>
        <StatTile
          label="Wearing now"
          value={summary ? (summary.current ? `Level ${summary.current.level}` : 'Nothing') : '—'}
          hint={
            summary
              ? summary.current
                ? `Highest tier unlocked: ${nameList(summary.current.names)}`
                : `No ${scope || 'armour'} at Defence ${level} or below`
              : unknownHint
          }
        />
        <StatTile
          label="Next unlock"
          value={summary ? (summary.next ? `Level ${summary.next.level}` : 'None') : '—'}
          hint={
            summary
              ? summary.next
                ? `In ${summary.next.levelsAway} level${summary.next.levelsAway === 1 ? '' : 's'}: ${nameList(summary.next.names)}`
                : 'Everything listed here is unlocked'
              : unknownHint
          }
        />
        <StatTile
          label="Pieces wearable"
          value={summary ? formatNumber(summary.wearable) : '—'}
          unit={summary ? `of ${formatNumber(summary.total)}` : undefined}
          hint={summary ? `By Defence level${scope ? `, ${scope} only` : ''}` : unknownHint}
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the armour list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Armour by Defence level">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Armour the Wiki’s Defence level-up table gates behind a Defence level, sorted by total
            defence so the best piece you can wear is first. Total defence adds the five defence
            bonuses: a way to rank pieces, not how the game rolls a hit. Other requirements are the
            Wiki’s notes for the piece or its set and are not checked against your account.
          </p>
          <div className={tabClasses.toolbar}>
            <Select
              className={classes.control}
              label="Class"
              placeholder="Any class"
              data={CLASSES}
              value={armourClass}
              onChange={(v) => setArmourClass(v as ArmourClass | null)}
              clearable
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              className={classes.control}
              label="Slot"
              placeholder="Any slot"
              data={SLOTS}
              value={slot}
              onChange={(v) => setSlot(v as ArmourSlot | null)}
              clearable
              comboboxProps={{ withinPortal: true }}
            />
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Wearable at my level"
              checked={level != null && wearableOnly}
              disabled={level == null}
              onChange={(e) => setWearableOnly(e.currentTarget.checked)}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            {formatNumber(rows.length)} of {formatNumber(pieces.length)} pieces
            {armour.syncedAt && ` · Wiki data from ${formatDate(armour.syncedAt)}`} · Prices are the
            latest Grand Exchange buy prices
          </p>
          <DataTable
            caption="Armour by Defence level"
            columns={cols}
            rows={rows}
            rowKey={(p) => p.id}
            defaultSort={{ columnId: 'total', direction: 'desc' }}
            minWidth={1280}
            pageSize={50}
            empty={
              <EmptyState
                headingLevel={3}
                title="No armour matches"
                description={
                  level != null && wearableOnly
                    ? `Nothing in this class and slot is wearable at Defence ${level}. Turn off "Wearable at my level" to see what comes later.`
                    : 'Clear the class or slot filter to see more.'
                }
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
