import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Button, Checkbox, NumberInput, Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { PrayerPrayersQuery as PrayersData } from '../../gql/graphql';
import { PrayerPrayersQuery } from '../../graphql/prayer';
import { formatDate } from '../../lib/format';
import { setSkillTick } from '../../state/store';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './prayer.module.css';
import {
  formatDuration,
  nextPrayer,
  poolSeconds,
  prayerStatus,
  prayerTickId,
  secondsPerPoint,
  togglePrayer,
  type DrainFormula,
} from './prayers';
import { NotSynced, TabSkeleton } from './Shared';

type Prayer = PrayersData['prayerHub']['prayers']['prayers'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

const GROUPS: Readonly<Record<string, string>> = {
  defence: 'Defence',
  offence: 'Offence',
  combined: 'Offence and Defence',
  overhead: 'Overhead',
  none: 'No conflicts',
};

const seconds = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });

interface ColumnState {
  level: number | null;
  ticks: Ticks;
  active: readonly string[];
  bonus: number;
  formula: DrainFormula;
  names: ReadonlyMap<string, string>;
  toggle: (p: Prayer) => void;
}

const columns = (s: ColumnState): DataTableColumn<Prayer>[] => [
  {
    id: 'on',
    header: 'Prayer (tick to turn on)',
    render: (p) => (
      <Checkbox
        className={classes.tick}
        label={p.name}
        aria-label={`${p.name}: turn on`}
        checked={s.active.includes(p.id)}
        onChange={() => s.toggle(p)}
      />
    ),
  },
  {
    id: 'level',
    header: 'Level',
    numeric: true,
    sortable: true,
    accessor: (p) => p.level,
    render: (p) => (
      <Level
        level={p.level}
        met={s.level == null ? undefined : s.level >= p.level}
        variant="inline"
      />
    ),
  },
  {
    id: 'effect',
    header: 'Effect',
    render: (p) => (
      <div className={tabClasses.wrapCell}>
        {p.effect}
        {!p.members && <span className={tabClasses.subline}>Free to play</span>}
      </div>
    ),
  },
  {
    id: 'group',
    header: 'Group',
    sortable: true,
    accessor: (p) => GROUPS[p.group] ?? p.group,
  },
  {
    id: 'drain',
    header: 'Drain effect',
    numeric: true,
    sortable: true,
    accessor: (p) => p.drainEffect,
  },
  {
    id: 'point',
    header: 'Seconds per point',
    numeric: true,
    sortable: true,
    accessor: (p) => secondsPerPoint(p.drainEffect, s.bonus, s.formula),
    render: (p) => {
      const n = secondsPerPoint(p.drainEffect, s.bonus, s.formula);
      return n == null ? '—' : seconds(n);
    },
  },
  {
    id: 'pool',
    header: 'Full pool lasts',
    numeric: true,
    sortable: true,
    accessor: (p) => poolSeconds(s.level, p.drainEffect, s.bonus, s.formula),
    render: (p) => {
      const n = poolSeconds(s.level, p.drainEffect, s.bonus, s.formula);
      return n == null ? '—' : formatDuration(n);
    },
  },
  {
    id: 'unlock',
    header: 'Extra unlock (tick when done)',
    render: (p) => {
      const u = p.unlock;
      if (!u) return 'Level only';
      const replaces = u.replaces && s.names.get(u.replaces);
      return (
        <div className={tabClasses.wrapCell}>
          <Checkbox
            className={classes.tick}
            label={u.name}
            aria-label={`${p.name}: ${u.name} done`}
            checked={!!s.ticks[prayerTickId(p.id)]}
            onChange={(e) => setSkillTick('prayer', prayerTickId(p.id), e.currentTarget.checked)}
          />
          {u.from && <span className={tabClasses.subline}>From {u.from}</span>}
          {replaces && <span className={tabClasses.subline}>Replaces {replaces} for good</span>}
          {u.price?.high != null && (
            <span className={tabClasses.subline}>
              <Gp value={u.price.high} unit />
            </span>
          )}
        </div>
      );
    },
  },
  {
    id: 'status',
    header: 'Status',
    render: (p) => {
      const status = prayerStatus(p, s.level, s.ticks);
      if (status === 'ready') return <Status tone="success">Ready</Status>;
      if (status === 'locked') return <Status tone="info">Level met, not unlocked</Status>;
      if (status === 'level') return <Status tone="neutral">Needs level {p.level}</Status>;
      return '—';
    },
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

/** Prayer → Prayers: the prayer book, what is unlocked, and how fast a set of prayers drains. */
export default function PrayersTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'prayer');
  const level = me.known ? me.level : null;
  const ticks = profile.done.prayer ?? NO_TICKS;
  const [active, setActive] = useState<string[]>([]);
  const [bonus, setBonus] = useState(0);
  const [group, setGroup] = useState('all');

  const q = useQuery(PrayerPrayersQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.prayerHub.prayers;

  const cols = useMemo(() => {
    if (data?.baseResistance == null || data.resistancePerBonus == null) return [];
    return columns({
      level,
      ticks,
      active,
      bonus,
      formula: { baseResistance: data.baseResistance, resistancePerBonus: data.resistancePerBonus },
      names: new Map(data.prayers.map((p) => [p.id, p.name])),
      toggle: (p) => setActive((on) => togglePrayer(on, p)),
    });
  }, [data, level, ticks, active, bonus]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The prayer list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the prayer list" tiles={3} />
    );
  }
  if (data.prayers.length === 0 || data.baseResistance == null || data.resistancePerBonus == null)
    return <NotSynced title="No prayer data yet" what="The prayer list is" />;

  const formula = {
    baseResistance: data.baseResistance,
    resistancePerBonus: data.resistancePerBonus,
  };
  const ready = data.prayers.filter((p) => prayerStatus(p, level, ticks) === 'ready').length;
  const next = nextPrayer(data.prayers, level);
  const on = data.prayers.filter((p) => active.includes(p.id));
  const drain = on.reduce((n, p) => n + p.drainEffect, 0);
  const each = secondsPerPoint(drain, bonus, formula);
  const pool = poolSeconds(level, drain, bonus, formula);
  const rows = group === 'all' ? data.prayers : data.prayers.filter((p) => p.group === group);

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Prayer" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the prayer list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <div className={classes.tiles}>
        <StatTile
          label="Prayers ready"
          value={level == null ? '—' : ready}
          unit={level == null ? undefined : `of ${data.prayers.length}`}
          hint="Level met, and any extra unlock ticked"
        />
        <StatTile
          label="Next unlock"
          value={level == null ? '—' : next ? `Level ${next.level}` : 'Done'}
          hint={
            level == null
              ? 'Your Prayer level is not known'
              : next
                ? `${next.name}${next.unlock ? `, with ${next.unlock.name}` : ''}`
                : 'You have the level for every prayer'
          }
        />
        <StatTile
          label="Full pool lasts"
          value={pool == null ? '—' : formatDuration(pool)}
          hint={
            on.length === 0
              ? 'Turn on prayers below'
              : each == null
                ? 'The formula gives no drain time at this bonus'
                : `${on.map((p) => p.name).join(' + ')}: ${seconds(each)} seconds per point`
          }
        />
      </div>

      <Panel title="Prayers and drain">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <NumberInput
              label="Prayer bonus"
              w={112}
              allowDecimal={false}
              value={bonus}
              onChange={(v) => {
                const n = Number(v);
                if (v !== '' && Number.isInteger(n)) setBonus(n);
              }}
            />
            <Select
              label="Group"
              data={[
                { value: 'all', label: 'All prayers' },
                ...Object.entries(GROUPS).map(([value, label]) => ({ value, label })),
              ]}
              value={group}
              onChange={(v) => v && setGroup(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Button variant="default" disabled={on.length === 0} onClick={() => setActive([])}>
              Turn all off
            </Button>
          </div>
          <p className={classes.lead}>
            Prayer bonus is the total from what you wear. Turning on a prayer turns off any that
            cannot be on with it, as in the game.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {on.length === 0 ? 'No prayers on' : `On: ${on.map((p) => p.name).join(', ')}`} · total
            drain effect {drain}
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Prayers"
            columns={cols}
            rows={rows}
            rowKey={(p) => p.id}
            rowState={(p) => (active.includes(p.id) ? 'selected' : null)}
            minWidth={1200}
          />
        </div>
      </Panel>
    </div>
  );
}
