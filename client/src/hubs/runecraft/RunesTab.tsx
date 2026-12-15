import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Switch } from '@mantine/core';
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
import type { RunecraftRunesQuery as RunesData } from '../../gql/graphql';
import { RunecraftRunesQuery } from '../../graphql/runecraft';
import { formatDate, formatNumber } from '../../lib/format';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { INVENTORY_SLOTS, bestLoadout, loadoutSum } from './pouches';
import classes from './runecraft.module.css';
import {
  PURE_ESSENCE,
  RUNE_ESSENCE,
  nextExtraRune,
  profitPerEssence,
  runesPerEssence,
  scalesByInventory,
  type EssenceProfit,
  type NextRune,
} from './runes';
import { NotSynced, TabSkeleton } from './Shared';

type Rune = RunesData['runecraftHub']['runes']['runes'][number];
const NO_TICKS: Readonly<Record<string, true>> = {};

interface Row {
  rune: Rune;
  /** Runes per essence at the player's level; 0 when not craftable, null when the level is unknown. */
  perEssence: number | null;
  next: NextRune | null;
  /** The essence the main profit figure is for: pure when the rune takes it, else its own. */
  essence: string;
  profit: EssenceProfit | null;
  /** Profit per rune essence, for the runes that can be made from it. */
  runeEssenceProfit: EssenceProfit | null;
  /** Profit per essence that can be multiplied by an inventory or a trip; null otherwise. */
  scalable: number | null;
}

function buildRows(
  runes: readonly Rune[],
  level: number | null,
  price: (essence: string) => number | null | undefined,
): Row[] {
  return runes.map((rune) => {
    const essence = rune.essence.includes(PURE_ESSENCE) ? PURE_ESSENCE : (rune.essence[0] ?? '');
    const profit = level == null ? null : profitPerEssence(rune, level, essence, price(essence));
    return {
      rune,
      perEssence: level == null ? null : runesPerEssence(rune, level),
      next: level == null ? null : nextExtraRune(rune, level),
      essence,
      profit,
      runeEssenceProfit:
        level == null ? null : profitPerEssence(rune, level, RUNE_ESSENCE, price(RUNE_ESSENCE)),
      scalable: profit && scalesByInventory(rune, profit) ? profit.gp : null,
    };
  });
}

function columns(level: number | null, tripEssence: number | null): DataTableColumn<Row>[] {
  const cols: DataTableColumn<Row>[] = [
    {
      id: 'name',
      header: 'Rune',
      sortable: true,
      accessor: (r) => r.rune.name,
      render: ({ rune }) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={rune.wikiUrl}>{rune.name}</WikiLink>
          {rune.variant && <span className={tabClasses.subline}>{rune.variant}</span>}
        </div>
      ),
    },
    {
      id: 'altar',
      header: 'Altar',
      sortable: true,
      accessor: (r) => r.rune.altars.join(', '),
      render: (r) => (
        <>
          {r.rune.altars.map((a) => (
            <span key={a} className={tabClasses.subline}>
              {a}
            </span>
          ))}
        </>
      ),
    },
    {
      id: 'level',
      header: 'Level to craft',
      numeric: true,
      sortable: true,
      accessor: (r) => r.rune.level,
      render: (r) => (
        <Level
          level={r.rune.level}
          met={level == null ? undefined : level >= r.rune.level}
          variant="inline"
        />
      ),
    },
    {
      id: 'perEssence',
      header: 'Runes per essence at my level',
      numeric: true,
      sortable: true,
      accessor: (r) => r.perEssence || null,
    },
    {
      id: 'next',
      header: 'Next extra rune (level)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.next?.level,
      render: (r) =>
        r.next ? (
          <>
            {r.next.level}
            <span className={tabClasses.subline}>
              {r.next.runes} per essence{r.next.boost && ', needs a boost'}
            </span>
          </>
        ) : level == null ? (
          '—'
        ) : (
          'None'
        ),
    },
    {
      id: 'levels',
      header: 'Levels for 1, 2, 3… runes',
      render: (r) => <div className={tabClasses.wrapCell}>{r.rune.multipleLevels.join(', ')}</div>,
    },
    {
      id: 'xp',
      header: 'XP per essence',
      numeric: true,
      sortable: true,
      accessor: (r) => r.rune.xpHigh,
      render: ({ rune }) =>
        rune.xpLow === rune.xpHigh ? rune.xpHigh : `${rune.xpLow}–${rune.xpHigh}`,
    },
    {
      id: 'price',
      header: 'Rune price (gp)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.rune.price?.low,
      render: (r) => <Gp value={r.rune.price?.low} full />,
    },
    {
      id: 'profit',
      header: 'Profit per pure essence (gp)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.profit?.gp,
      render: (r) => (
        <>
          <Gp value={r.profit?.gp} signed full />
          {r.profit && !r.profit.netted && (
            <span className={tabClasses.subline}>
              per {r.essence.toLowerCase()}, which has no price: nothing subtracted
            </span>
          )}
        </>
      ),
    },
    {
      id: 'runeEssence',
      header: 'Profit per rune essence (gp)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.runeEssenceProfit?.gp,
      render: (r) => <Gp value={r.runeEssenceProfit?.gp} signed full />,
    },
    {
      id: 'inventory',
      header: `Profit per inventory of ${INVENTORY_SLOTS} pure essence (gp)`,
      numeric: true,
      sortable: true,
      accessor: (r) => (r.scalable == null ? null : r.scalable * INVENTORY_SLOTS),
      render: (r) => <Gp value={r.scalable == null ? null : r.scalable * INVENTORY_SLOTS} signed />,
    },
  ];
  if (tripEssence != null)
    cols.push({
      id: 'trip',
      header: `Profit per trip of ${tripEssence} pure essence with pouches (gp)`,
      numeric: true,
      sortable: true,
      accessor: (r) => (r.scalable == null ? null : r.scalable * tripEssence),
      render: (r) => <Gp value={r.scalable == null ? null : r.scalable * tripEssence} signed />,
    });
  cols.push({
    id: 'notes',
    header: 'Notes',
    render: ({ rune }) =>
      rune.alsoUses.length || rune.note ? (
        <div className={tabClasses.wrapCell}>
          {rune.alsoUses.length > 0 && (
            <span>
              Also uses, depending on the altar: {rune.alsoUses.join(', ')}. Not subtracted.
            </span>
          )}
          {rune.note && <span className={tabClasses.subline}>{rune.note}</span>}
        </div>
      ) : (
        '—'
      ),
  });
  return cols;
}

/** Runecraft → Runes: runes per essence at the player's level, and what an essence is worth. */
export default function RunesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'runecraft');
  const level = me.known ? me.level : null;
  const owned = profile.done.runecraft ?? NO_TICKS;
  const [craftableOnly, setCraftableOnly] = useState(true);

  const q = useQuery(RunecraftRunesQuery, { fetchPolicy: 'cache-and-network' });
  const hub = (q.data ?? q.previousData)?.runecraftHub;
  const runes = hub?.runes.runes;
  const essences = hub?.runes.essences;
  const pouches = hub?.pouches.pouches;

  const loadout = useMemo(
    () => (pouches?.length && level != null ? bestLoadout(pouches, level, owned) : null),
    [pouches, level, owned],
  );
  const all = useMemo(
    () =>
      buildRows(runes ?? [], level, (name) => essences?.find((e) => e.name === name)?.price?.high),
    [runes, essences, level],
  );
  const rows = useMemo(
    () => (level != null && craftableOnly ? all.filter((r) => r.rune.level <= level) : all),
    [all, level, craftableOnly],
  );
  const cols = useMemo(() => columns(level, loadout?.essence ?? null), [level, loadout]);

  if (!runes) {
    return q.error ? (
      <ErrorState
        title="The rune list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading runes" tiles={3} />
    );
  }
  if (runes.length === 0) return <NotSynced title="No rune data yet" what="The rune list" />;

  const priceOf = (name: string) => essences?.find((e) => e.name === name)?.price?.high;
  const best = all.filter((r) => r.profit?.netted).sort((a, b) => b.profit!.gp - a.profit!.gp)[0];
  const unknownHint = 'Your Runecraft level is not known';

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Runecraft" />}

      <div className={classes.tiles}>
        <StatTile
          label="Best profit per essence"
          value={best ? <Gp value={best.profit!.gp} signed full /> : '—'}
          unit={best ? 'gp' : undefined}
          hint={
            level == null
              ? unknownHint
              : best
                ? `${best.rune.name}${best.rune.variant ? ` (${best.rune.variant})` : ''}: ${best.perEssence} per essence at level ${level}${best.rune.alsoUses.length ? ', before its other inputs' : ''}`
                : 'No rune you can craft has a live price'
          }
        />
        <StatTile
          label="Essence per trip"
          value={loadout ? loadout.essence : '—'}
          hint={
            loadout
              ? `${loadoutSum(loadout)} (slots − pouches + capacity), using ${
                  loadout.basis === 'owned'
                    ? 'the pouches ticked on the Pouches tab'
                    : 'every pouch your level can use'
                }`
              : level == null
                ? unknownHint
                : 'No pouch data'
          }
        />
        <StatTile
          label="Pure essence"
          value={<Gp value={priceOf(PURE_ESSENCE)} full />}
          unit="gp each"
          hint={
            priceOf(RUNE_ESSENCE) != null
              ? `Rune essence: ${formatNumber(priceOf(RUNE_ESSENCE)!)} gp each. Latest buy prices.`
              : 'Latest buy price'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the rune list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Runes per essence">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Runes per essence come from the Wiki’s “Multiple runes” table at your Runecraft level; a
            rune the table does not list gives one. Profit is the runes from one essence at the
            rune’s latest sell price, minus the essence at its latest buy price. Other items a craft
            uses, and dark essence (which has no Grand Exchange price), are not subtracted, so those
            rows have no inventory or trip figure. Outfit, lantern and runic extract bonuses are not
            counted.
          </p>
          <div className={tabClasses.toolbar}>
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Craftable at my level"
              checked={level != null && craftableOnly}
              disabled={level == null}
              onChange={(e) => setCraftableOnly(e.currentTarget.checked)}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            {formatNumber(rows.length)} of {formatNumber(runes.length)} runes
            {hub.runes.syncedAt && ` · Wiki data from ${formatDate(hub.runes.syncedAt)}`} · Prices
            are the latest Grand Exchange prices
          </p>
          <DataTable
            caption="Runes per essence"
            columns={cols}
            rows={rows}
            rowKey={(r) => r.rune.id}
            defaultSort={
              level == null
                ? { columnId: 'level', direction: 'asc' }
                : { columnId: 'profit', direction: 'desc' }
            }
            minWidth={1440}
            empty={
              <EmptyState
                headingLevel={3}
                title="No runes match"
                description={`Nothing is craftable at Runecraft ${level ?? ''}. Turn off "Craftable at my level" to see every rune.`}
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
