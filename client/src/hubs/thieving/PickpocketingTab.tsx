import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Switch, TextInput } from '@mantine/core';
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
import type { ThievingPickpocketingQuery as PickpocketingData } from '../../gql/graphql';
import { ThievingPickpocketingQuery } from '../../graphql/thieving';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  bestCoins,
  bestXp,
  bonusesFor,
  filterTargets,
  formatChance,
  neverFailsFrom,
  successChance,
  type Bonus,
} from './pickpocketing';
import { LootTable, NotSynced, TabSkeleton, exact, levelColumns } from './Shared';
import classes from './thieving.module.css';

type Pickpocketing = PickpocketingData['thievingHub']['pickpocketing'];
type Target = Pickpocketing['targets'][number];
type Help = Pickpocketing['help'][number];
const NO_TARGETS: Target[] = [];

const needsText = (t: Target) =>
  [t.wilderness && 'Wilderness', ...t.requirements].filter(Boolean).join(', ');

function columns(level: number | null, bonus: Bonus): DataTableColumn<Target>[] {
  return [
    {
      id: 'name',
      header: 'Target',
      sortable: true,
      accessor: (t) => t.name,
      render: (t) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={t.wikiUrl}>{t.name}</WikiLink>
          {needsText(t) && <span className={tabClasses.subline}>{needsText(t)}</span>}
        </div>
      ),
    },
    ...levelColumns<Target>(level),
    { id: 'xp', header: 'XP', numeric: true, sortable: true, accessor: (t) => t.xp },
    {
      id: 'chance',
      header: 'Success at your level',
      numeric: true,
      sortable: true,
      accessor: (t) => successChance(t, bonus, level),
      render: (t) => {
        const chance = successChance(t, bonus, level);
        return chance == null ? '—' : formatChance(chance);
      },
    },
    {
      id: 'safe',
      header: 'Never fails from level',
      numeric: true,
      sortable: true,
      accessor: (t) => {
        const from = neverFailsFrom(t, bonus);
        return typeof from === 'number' ? from : null;
      },
      render: (t) => {
        const from = neverFailsFrom(t, bonus);
        if (from === 'never') return 'Can always fail';
        return from === 'unknown' ? 'Not known' : from;
      },
    },
    {
      id: 'damage',
      header: 'Damage',
      numeric: true,
      sortable: true,
      accessor: (t) => t.damageMax,
      render: (t) => (t.damageMin === t.damageMax ? t.damageMax : `${t.damageMin}–${t.damageMax}`),
    },
    {
      id: 'stun',
      header: 'Stun (seconds)',
      numeric: true,
      sortable: true,
      accessor: (t) => t.stunSeconds,
    },
    {
      id: 'coins',
      header: 'Coins each',
      numeric: true,
      sortable: true,
      accessor: (t) => t.coins,
    },
  ];
}

const HELP_COLUMNS: DataTableColumn<Help>[] = [
  {
    id: 'name',
    header: 'Bonus',
    render: (h) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={h.wikiUrl}>{h.name}</WikiLink>
        <span className={tabClasses.subline}>{h.needs}</span>
      </div>
    ),
  },
  {
    id: 'effect',
    header: 'Effect',
    render: (h) => {
      if (h.successPercent != null) return `${h.successPercent}% better success rate`;
      if (h.avoidStunPercent != null)
        return `${h.avoidStunPercent}% chance to avoid the stun and damage`;
      return h.doubleLoot ? 'Double loot' : '—';
    },
  },
];

/** Thieving → Pickpocketing: who you can pickpocket, how often it works, and what they carry. */
export default function PickpocketingTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'thieving');
  const level = me.known ? me.level : null;
  const [search, setSearch] = useState('');
  const [usableOnly, setUsableOnly] = useState(false);
  const [bonusPick, setBonus] = useState<Bonus>('diary');
  const [picked, setPicked] = useState<string | null>(null);

  const q = useQuery(ThievingPickpocketingQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.thievingHub.pickpocketing;
  const targets = data?.targets ?? NO_TARGETS;

  const bonuses = bonusesFor(level);
  const bonus = bonuses.some((b) => b.value === bonusPick) ? bonusPick : 'diary';
  const rows = useMemo(
    () => filterTargets(targets, { search, level, usableOnly }),
    [targets, search, level, usableOnly],
  );
  const cols = useMemo(() => columns(level, bonus), [level, bonus]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The pickpocket targets didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading pickpocket targets" tiles={2} />
    );
  }
  if (targets.length === 0)
    return <NotSynced title="No pickpocket targets yet" what="The list of targets" />;

  const xp = bestXp(targets, level);
  const coins = bestCoins(targets, level);
  const shown = targets.find((t) => t.id === picked) ?? xp ?? targets[0]!;

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Thieving" />}

      <div className={classes.tiles}>
        <StatTile
          label="Best XP per pickpocket"
          value={xp?.name ?? '—'}
          hint={xp ? `${exact(xp.xp)} XP each` : 'Your Thieving level is not known'}
        />
        <StatTile
          label="Most coins per pickpocket"
          value={coins?.name ?? '—'}
          hint={
            coins
              ? `${coins.coins} coins each, among targets that give only coins`
              : 'Your Thieving level is not known'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the pickpocket targets"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <div className={tabClasses.toolbar}>
        <TextInput
          className={tabClasses.grow}
          label="Search"
          placeholder="Target, place or loot"
          leftSection={<SearchIcon />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
        <Select
          className={tabClasses.grow}
          label="Success bonus"
          data={bonuses}
          value={bonus}
          onChange={(v) => v && setBonus(v as Bonus)}
          allowDeselect={false}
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

      <Panel title="Targets">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            The medium Ardougne Diary’s bonus works only in Ardougne; the hard diary’s works
            everywhere. Damage and the stun are for a failed attempt.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            Showing {rows.length} of {targets.length} targets
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Pickpocket targets"
            columns={cols}
            rows={rows}
            rowKey={(t) => t.id}
            onRowClick={(t) => setPicked(t.id)}
            rowState={(t) => (t.id === shown.id ? 'selected' : null)}
            maxHeight="70vh"
            minWidth={1120}
            empty={
              <EmptyState
                headingLevel={3}
                title="No targets match"
                description="Clear the search or turn off the level filter."
              />
            }
          />
        </div>
      </Panel>

      <Panel title="Loot and places">
        <div className={tabClasses.panelBody}>
          <Select
            label="Target"
            data={targets.map((t) => ({ value: t.id, label: `${t.name} (level ${t.level})` }))}
            value={shown.id}
            onChange={(v) => v && setPicked(v)}
            allowDeselect={false}
            searchable
          />
          {shown.note && <p className={classes.lead}>{shown.note}</p>}
          {shown.locations.length > 0 && (
            <p className={classes.lead}>
              <strong>Found at:</strong> {shown.locations.join('; ')}
            </p>
          )}
          <LootTable of={shown.name} loot={shown.loot} />
        </div>
      </Panel>

      <Panel title="What helps">
        <DataTable
          caption="Pickpocketing bonuses"
          columns={HELP_COLUMNS}
          rows={data.help}
          rowKey={(h) => h.id}
        />
      </Panel>
    </div>
  );
}
