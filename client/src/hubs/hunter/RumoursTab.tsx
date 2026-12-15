import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select } from '@mantine/core';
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
import type { HunterRumoursQuery as RumoursData } from '../../gql/graphql';
import { HunterRumoursQuery } from '../../graphql/hunter';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './hunter.module.css';
import { canCatch, creaturesOf, defaultHunter, tierStatus, type TierStatus } from './rumours';
import { NotSynced, TabSkeleton } from './Shared';

type Rumours = RumoursData['hunterHub']['rumours'];
type Tier = Rumours['tiers'][number];
type Creature = Rumours['creatures'][number];
type DropRate = Rumours['dropRates'][number];
interface GuildHunter {
  id: string;
  name: string;
  wikiUrl: string;
  tier: Tier;
  status: TierStatus | null;
  assigned: number;
  catchable: number | null;
}

function TierStatusLabel({ status }: { status: TierStatus | null }) {
  if (!status) return <>—</>;
  if (status.kind === 'open') return <Status tone="success">Open</Status>;
  if (status.kind === 'quest') return <Status tone="info">Needs {status.quest}</Status>;
  return <Status tone="danger">Needs level {status.level}</Status>;
}

const hunterColumns = (level: number | null): DataTableColumn<GuildHunter>[] => [
  {
    id: 'name',
    header: 'Guild hunter',
    render: (h) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={h.wikiUrl}>{h.name}</WikiLink>
      </div>
    ),
  },
  { id: 'tier', header: 'Tier', accessor: (h) => h.tier.name },
  {
    id: 'level',
    header: 'Hunter level',
    numeric: true,
    render: (h) => (
      <Level
        level={h.tier.level}
        met={level == null ? undefined : level >= h.tier.level}
        variant="inline"
      />
    ),
  },
  { id: 'quest', header: 'Quest', accessor: (h) => h.tier.quest },
  { id: 'status', header: 'Status', render: (h) => <TierStatusLabel status={h.status} /> },
  { id: 'assigned', header: 'Creatures', numeric: true, accessor: (h) => h.assigned },
  {
    id: 'catchable',
    header: 'At your level',
    numeric: true,
    accessor: (h) => h.catchable,
  },
];

const creatureColumns = (
  level: number | null,
  rates: ReadonlyMap<string, DropRate>,
): DataTableColumn<Creature>[] => [
  {
    id: 'name',
    header: 'Creature',
    sortable: true,
    accessor: (c) => c.name,
    render: (c) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={c.wikiUrl}>{c.name}</WikiLink>
        {c.note && <span className={tabClasses.subline}>{c.note}</span>}
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Hunter level',
    numeric: true,
    sortable: true,
    accessor: (c) => c.level,
    render: (c) => <Level level={c.level} met={canCatch(c, level) ?? undefined} variant="inline" />,
  },
  {
    id: 'status',
    header: 'Status',
    render: (c) => {
      const ok = canCatch(c, level);
      if (ok == null) return '—';
      return ok ? (
        <Status tone="success">Level met</Status>
      ) : (
        <Status tone="danger">Needs level {c.level}</Status>
      );
    },
  },
  {
    id: 'method',
    header: 'Method',
    sortable: true,
    accessor: (c) => rates.get(c.dropRateId)?.method ?? c.method,
  },
  {
    id: 'pity',
    header: 'Pity threshold (catches)',
    numeric: true,
    sortable: true,
    accessor: (c) => rates.get(c.dropRateId)?.pity,
  },
  {
    id: 'locations',
    header: 'Locations',
    render: (c) => (
      <div className={tabClasses.wrapCell}>
        {c.locations.map((l) => (
          <span key={l.name} className={tabClasses.subline}>
            {l.name}
            {l.note && ` (${l.note.replace(/\.$/, '')})`}
          </span>
        ))}
      </div>
    ),
  },
];

const oneIn = (n: number) => `1/${n.toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
const RATE_COLUMNS: DataTableColumn<DropRate>[] = [
  {
    id: 'method',
    header: 'Hunting method',
    sortable: true,
    accessor: (d) => d.method,
    render: (d) => <div className={tabClasses.nameCell}>{d.method}</div>,
  },
  {
    id: 'rate',
    header: 'Drop rate',
    numeric: true,
    sortable: true,
    accessor: (d) => d.oneIn,
    render: (d) => oneIn(d.oneIn),
  },
  {
    id: 'pity',
    header: 'Pity threshold (without outfit)',
    numeric: true,
    sortable: true,
    accessor: (d) => d.pity,
  },
  {
    id: 'pityOutfit',
    header: 'Pity threshold (with outfit)',
    numeric: true,
    sortable: true,
    accessor: (d) => d.pityWithOutfit,
  },
  {
    id: 'adjusted',
    header: 'Adjusted drop rate (without outfit)',
    numeric: true,
    sortable: true,
    accessor: (d) => d.adjustedOneIn,
    render: (d) => oneIn(d.adjustedOneIn),
  },
  {
    id: 'adjustedOutfit',
    header: 'Adjusted drop rate (with outfit)',
    numeric: true,
    sortable: true,
    accessor: (d) => d.adjustedOneInWithOutfit,
    render: (d) => oneIn(d.adjustedOneInWithOutfit),
  },
];

/** Hunter → Rumours: open guild hunters, what each can assign, and rare part rates. */
export default function RumoursTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'hunter');
  const level = me.known ? me.level : null;
  const quests = profile.quests;
  const [pickedId, setPickedId] = useState<string | null>(null);

  const q = useQuery(HunterRumoursQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.hunterHub.rumours;

  const hunters = useMemo<GuildHunter[]>(() => {
    const tiers = new Map(data?.tiers.map((t) => [t.id, t]));
    return (data?.hunters ?? []).flatMap((h) => {
      const tier = tiers.get(h.tier);
      if (!tier) return [];
      const list = creaturesOf(data!.creatures, h.id);
      return [
        {
          id: h.id,
          name: h.name,
          wikiUrl: h.wikiUrl,
          tier,
          status: tierStatus(tier, level, quests),
          assigned: list.length,
          catchable: level == null ? null : list.filter((c) => canCatch(c, level)).length,
        },
      ];
    });
  }, [data, level, quests]);
  const hunterCols = useMemo(() => hunterColumns(level), [level]);
  const creatureCols = useMemo(
    () => creatureColumns(level, new Map(data?.dropRates.map((d) => [d.id, d]))),
    [level, data],
  );

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The rumours didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading rumours" tiles={2} />
    );
  }
  if (hunters.length === 0) return <NotSynced title="No rumour data yet" what="Rumours are" />;

  const suggested = defaultHunter(data.hunters, data.tiers, level, quests);
  const picked = hunters.find((h) => h.id === (pickedId ?? suggested?.id)) ?? hunters[0]!;
  const open = hunters.filter((h) => h.status?.kind === 'open');
  const next = hunters.find((h) => h.status && h.status.kind !== 'open');
  const unknownHint = 'Your Hunter level is not known';

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Hunter" />}

      <div className={classes.tiles}>
        <StatTile
          label="Guild hunters open"
          value={level == null ? '—' : open.length}
          unit={level == null ? undefined : `of ${hunters.length}`}
          hint={
            level == null
              ? unknownHint
              : open.length
                ? `Highest tier: ${open.at(-1)!.tier.name}`
                : 'None at your level'
          }
        />
        <StatTile
          label="Next tier"
          value={level == null ? '—' : next ? next.tier.name : 'None'}
          hint={
            level == null
              ? unknownHint
              : !next
                ? 'Every tier is open'
                : [
                    next.status?.kind === 'level' && `Hunter ${next.tier.level}`,
                    next.tier.quest && !quests[next.tier.quest] && next.tier.quest,
                  ]
                    .filter(Boolean)
                    .join(' and ')
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the rumours"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Guild hunters">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Tier levels <strong>cannot be boosted</strong>. Quests count once ticked on the Quests
            page.
          </p>
          <DataTable
            caption="Guild hunters"
            columns={hunterCols}
            rows={hunters}
            rowKey={(h) => h.id}
            rowState={(h) => (h.id === picked.id ? 'selected' : null)}
            onRowClick={(h) => setPickedId(h.id)}
            minWidth={840}
          />
        </div>
      </Panel>

      <Panel title="Creatures">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Guild hunter"
              data={hunters.map((h) => ({ value: h.id, label: `${h.name} (${h.tier.name})` }))}
              value={picked.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            {picked.assigned} creatures
            {picked.catchable != null && ` · ${picked.catchable} at your level`}
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Only the Hunter
            level is checked
          </p>
          <DataTable
            caption={`Creatures ${picked.name} can assign`}
            columns={creatureCols}
            rows={creaturesOf(data.creatures, picked.id)}
            rowKey={(c) => c.id}
            rowState={(c) => (canCatch(c, level) === false ? 'muted' : null)}
            minWidth={960}
          />
        </div>
      </Panel>

      <Panel title="Rare part drop rates">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            The part is guaranteed at the pity threshold. Adjusted rates include it. The outfit is
            the guild hunter outfit.
          </p>
          <DataTable
            caption="Rare creature part drop rates"
            columns={RATE_COLUMNS}
            rows={data.dropRates}
            rowKey={(d) => d.id}
            minWidth={1080}
          />
        </div>
      </Panel>
    </div>
  );
}
