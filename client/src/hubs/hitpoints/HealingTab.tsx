import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, Select } from '@mantine/core';
import { Link } from 'react-router';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Level,
  Panel,
  SkillIcon,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { HitpointsHealingQuery as HealingData } from '../../gql/graphql';
import { HitpointsHealingQuery } from '../../graphql/hitpoints';
import { formatDate, formatNumber } from '../../lib/format';
import type { Profile } from '../../state/store';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  filterKind,
  formatMinutes,
  healAt,
  KIND_LABEL,
  KINDS,
  regenPerMinute,
  type HealingKind,
} from './healing';
import classes from './hitpoints.module.css';
import { NotSynced, TabSkeleton } from './Shared';

type Source = HealingData['hitpointsHub']['healing']['rows'][number];

function Needs({ source, profile }: { source: Source; profile: Profile }) {
  if (source.skillReqs.length === 0 && !source.quest) return <>—</>;
  return (
    <span className={tabClasses.reqs}>
      {source.skillReqs.map((r) => {
        const mine = playerSkill(profile, r.skill);
        return (
          <span key={r.skill} className={tabClasses.req}>
            <SkillIcon skill={r.skill} />
            <Level
              level={r.level}
              met={mine.known ? mine.level >= r.level : undefined}
              variant="inline"
            />
          </span>
        );
      })}
      {source.quest && <span>{source.quest}</span>}
    </span>
  );
}

const columns = (profile: Profile, level: number | null): DataTableColumn<Source>[] => [
  {
    id: 'name',
    header: 'Source',
    sortable: true,
    accessor: (s) => s.name,
    render: (s) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={s.wikiUrl}>{s.name}</WikiLink>
        <span className={tabClasses.subline}>{KIND_LABEL[s.kind]}</span>
      </div>
    ),
  },
  {
    id: 'amount',
    header: 'Hitpoints healed',
    render: (s) => <div className={tabClasses.midCell}>{s.amount || 'Not stated'}</div>,
  },
  {
    id: 'mine',
    header: level == null ? 'Boost (hitpoints)' : `Boost at level ${level} (hitpoints)`,
    numeric: true,
    accessor: (s) => healAt(s.byLevel, level),
  },
  { id: 'needs', header: 'Needs', render: (s) => <Needs source={s} profile={profile} /> },
  {
    id: 'cost',
    header: 'GE price (gp)',
    numeric: true,
    sortable: true,
    accessor: (s) => s.cost,
    render: (s) => (
      <>
        <Gp value={s.cost} full />
        {s.items.length > 1 && (
          <span className={tabClasses.subline}>all {s.items.length} pieces</span>
        )}
      </>
    ),
  },
  {
    id: 'detail',
    header: 'How it works',
    render: (s) => <div className={tabClasses.wrapCell}>{s.detail}</div>,
  },
];

/** Hitpoints → Healing and regeneration: time to full health, and the ways to heal besides food. */
export default function HealingTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'hitpoints');
  const level = me.known ? me.level : null;
  const [kind, setKind] = useState<HealingKind | 'ALL'>('ALL');
  const [rapid, setRapid] = useState(false);
  const [bracelet, setBracelet] = useState(false);
  const [dream, setDream] = useState(false);

  const q = useQuery(HitpointsHealingQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.hitpointsHub.healing;
  const all = data?.rows;
  const rows = useMemo(() => filterKind(all ?? [], kind), [all, kind]);
  const cols = useMemo(() => {
    const boosts = rows.some((r) => r.byLevel);
    return columns(profile, level).filter((c) => boosts || c.id !== 'mine');
  }, [profile, level, rows]);

  if (!data || !all) {
    return q.error ? (
      <ErrorState
        title="The healing list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading healing and regeneration" tiles={2} />
    );
  }
  if (all.length === 0) return <NotSynced title="No healing data yet" what="The healing list is" />;

  const rate = regenPerMinute(data.regenRates, { rapid, bracelet, dream });
  const decay = data.overhealDecayPerMinute;

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Hitpoints" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the healing list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Natural regeneration">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Checkbox
              className={classes.tick}
              label="Rapid Heal or Hitpoints cape"
              checked={rapid}
              onChange={(e) => setRapid(e.currentTarget.checked)}
            />
            <Checkbox
              className={classes.tick}
              label="Regen bracelet"
              checked={bracelet}
              onChange={(e) => setBracelet(e.currentTarget.checked)}
            />
            <Checkbox
              className={classes.tick}
              label="Dream spell"
              checked={dream}
              onChange={(e) => setDream(e.currentTarget.checked)}
            />
          </div>
          <div className={classes.tiles}>
            <StatTile
              label="Regeneration"
              value={rate == null ? '—' : formatNumber(rate)}
              unit={rate == null ? undefined : 'a minute'}
              hint="Rapid Heal and the cape do not stack"
            />
            <StatTile
              label="1 hitpoint to full"
              value={level == null || rate == null ? '—' : formatMinutes((level - 1) / rate)}
              hint={
                level == null
                  ? 'Your Hitpoints level is not known'
                  : `${level - 1} hitpoints at level ${level}`
              }
            />
          </div>
        </div>
      </Panel>

      <Panel title="Ways to heal besides food">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            For food and brews, see <Link to="/skills/cooking/food">Healing food</Link> in the
            Cooking hub.
            {decay != null && ` Hitpoints above your maximum drop by ${decay} a minute.`} A dash
            under Needs means the Wiki page states nothing.
          </p>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Kind"
              data={[
                { value: 'ALL', label: 'All kinds' },
                ...KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] })),
              ]}
              value={kind}
              onChange={(v) => setKind((v ?? 'ALL') as HealingKind | 'ALL')}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            Showing {rows.length} of {all.length}
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Latest buy prices;
            buying has no Grand Exchange tax
          </p>
          <DataTable
            caption="Ways to heal besides food"
            columns={cols}
            rows={rows}
            rowKey={(s) => s.id}
            maxHeight="70vh"
            minWidth={1120}
            empty={
              <EmptyState
                headingLevel={3}
                title="Nothing of this kind"
                description="Choose another kind."
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
