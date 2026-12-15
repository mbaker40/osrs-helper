import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Switch } from '@mantine/core';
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
import type { PrayerEnsouledQuery as EnsouledData } from '../../gql/graphql';
import { PrayerEnsouledQuery } from '../../graphql/prayer';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { canReanimate, cheapestHead, headGpPerXp, planHeads } from './ensouled';
import classes from './prayer.module.css';
import { GoalInput, NotSynced, TabSkeleton, formatHours } from './Shared';

type Head = EnsouledData['prayerHub']['ensouled']['heads'][number];

const SLAYER: Readonly<Record<string, string>> = { yes: 'Yes', partial: 'Partly', no: 'No' };

const columns = (magic: number | null): DataTableColumn<Head>[] => [
  {
    id: 'name',
    header: 'Head',
    render: (h) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={h.wikiUrl}>{h.name}</WikiLink>
      </div>
    ),
  },
  {
    id: 'magic',
    header: 'Magic level',
    numeric: true,
    sortable: true,
    accessor: (h) => h.magicLevel,
    render: (h) => (
      <Level
        level={h.magicLevel}
        met={magic == null ? undefined : magic >= h.magicLevel}
        variant="inline"
      />
    ),
  },
  {
    id: 'prayerXp',
    header: 'Prayer XP',
    numeric: true,
    sortable: true,
    accessor: (h) => h.prayerXp,
  },
  {
    id: 'magicXp',
    header: 'Magic XP',
    numeric: true,
    sortable: true,
    accessor: (h) => h.magicXp,
  },
  {
    id: 'price',
    header: 'Head price (gp)',
    numeric: true,
    sortable: true,
    accessor: (h) => h.price?.high,
    render: (h) => <Gp value={h.price?.high} full />,
  },
  {
    id: 'cost',
    header: 'Head and runes (gp)',
    numeric: true,
    sortable: true,
    accessor: (h) => h.costPerHead,
    render: (h) => <Gp value={h.costPerHead} full />,
  },
  {
    id: 'gpPerXp',
    header: 'Cost (gp/Prayer XP)',
    numeric: true,
    sortable: true,
    accessor: headGpPerXp,
    render: (h) => <Gp value={headGpPerXp(h)} decimals={2} />,
  },
  {
    id: 'spell',
    header: 'Spell and runes',
    render: (h) => (
      <div className={tabClasses.wrapCell}>
        {h.spell}
        <span className={tabClasses.subline}>
          {h.runes.map((r) => `${r.quantity} ${r.item}`).join(', ')}
        </span>
      </div>
    ),
  },
  {
    id: 'slayer',
    header: 'Counts for a Slayer task',
    render: (h) => (
      <div className={tabClasses.wrapCell}>
        {SLAYER[h.slayerTask] ?? h.slayerTask}
        {h.slayerNote && <span className={tabClasses.subline}>{h.slayerNote}</span>}
      </div>
    ),
  },
];

/** Prayer → Ensouled heads: what each head costs per XP, and heads to a goal level. */
export default function EnsouledTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'prayer');
  const level = me.known ? me.level : null;
  const magicSkill = playerSkill(profile, 'magic');
  const magic = magicSkill.known ? magicSkill.level : null;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);
  const [spell, setSpell] = useState('all');
  const [onlyMine, setOnlyMine] = useState(false);

  const q = useQuery(PrayerEnsouledQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.prayerHub.ensouled;
  const cols = useMemo(() => columns(magic), [magic]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The ensouled heads didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the ensouled heads" tiles={3} />
    );
  }
  const heads = data.heads;
  if (heads.length === 0)
    return <NotSynced title="No ensouled head data yet" what="The ensouled head list is" />;

  const head = heads.find((h) => h.id === pickedId) ?? cheapestHead(heads, magic) ?? heads[0]!;
  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const goals = [...new Set([goal, MAX_LEVEL])];
  const plan = planHeads(me.floorXp, goal, head, data.headsPerHour);
  const filterMine = onlyMine && magic != null;
  const rows = heads.filter(
    (h) => (spell === 'all' || h.spell === spell) && (!filterMine || canReanimate(h, magic)),
  );

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Prayer" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the ensouled heads"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Heads to a goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Head"
              data={heads.map((h) => ({ value: h.id, label: `${h.name} (Magic ${h.magicLevel})` }))}
              value={head.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              searchable
              comboboxProps={{ withinPortal: true }}
            />
            <GoalInput goal={goal} onChange={setTypedGoal} />
          </div>
          <div className={classes.tiles}>
            {goals.map((g) => {
              const p = planHeads(me.floorXp, g, head, data.headsPerHour);
              return (
                <StatTile
                  key={g}
                  label={`Heads to level ${g}`}
                  value={level == null ? '—' : p.heads === 0 ? 'Done' : formatNumber(p.heads)}
                  hint={
                    level == null ? (
                      'Your Prayer level is not known'
                    ) : p.heads === 0 ? (
                      'You already have the XP'
                    ) : (
                      <>
                        {formatNumber(p.xpNeeded)} XP · cost: <Gp value={p.cost} unit />
                      </>
                    )
                  }
                />
              );
            })}
            <StatTile
              label={`Time to ${goal}`}
              value={
                level == null || plan.hours == null
                  ? '—'
                  : plan.heads === 0
                    ? 'Done'
                    : formatHours(plan.hours)
              }
              unit={level != null && plan.hours && plan.heads > 0 ? 'hours' : undefined}
              hint={
                data.headsPerHour == null
                  ? undefined
                  : `At best: ${formatNumber(data.headsPerHour)} heads an hour with high combat stats`
              }
            />
          </div>
          {magic != null && magic < head.magicLevel && (
            <p>
              <Status tone="danger">
                Needs Magic {head.magicLevel}; you have {magic}
              </Status>
            </p>
          )}
          {level != null && me.xp == null && (
            <p className={tabClasses.count}>
              Exact XP not known: counted from the start of level {me.level}.
            </p>
          )}
        </div>
      </Panel>

      <Panel title="Every ensouled head">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            The spells are on the Arceuus spellbook. The Prayer XP comes when you kill the creature,
            and Slayer creatures need their Slayer level. Cast bought heads near the Dark Altar.
          </p>
          <div className={tabClasses.toolbar}>
            <Select
              label="Spell"
              data={[
                { value: 'all', label: 'All spells' },
                ...[...new Set(heads.map((h) => h.spell))].map((s) => ({ value: s, label: s })),
              ]}
              value={spell}
              onChange={(v) => v && setSpell(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Switch
              className={tabClasses.switch}
              label={
                magic == null ? 'Only my Magic level (not known)' : `Only my Magic level (${magic})`
              }
              checked={filterMine}
              disabled={magic == null}
              onChange={(e) => setOnlyMine(e.currentTarget.checked)}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            {rows.length} of {heads.length} heads
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Prices are the
            latest buy prices
          </p>
          <DataTable
            caption="Ensouled heads"
            columns={cols}
            rows={rows}
            rowKey={(h) => h.id}
            rowState={(h) => (h.id === head.id ? 'selected' : null)}
            onRowClick={(h) => setPickedId(h.id)}
            defaultSort={{ columnId: 'gpPerXp', direction: 'asc' }}
            empty={
              <EmptyState
                title="No heads match"
                description="Pick another spell, or show every Magic level."
              />
            }
            minWidth={1200}
          />
        </div>
      </Panel>
    </div>
  );
}
