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
import type { ConstructionMilestonesQuery as MilestonesData } from '../../gql/graphql';
import { ConstructionMilestonesQuery } from '../../graphql/construction';
import { formatDate } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { setSkillTick, type Profile } from '../../state/store';
import { LevelUnknownNotice, playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './construction.module.css';
import {
  builtCount,
  milestoneStatus,
  milestoneTickId,
  nextUnlocks,
  type LevelLookup,
} from './milestones';
import { NotSynced, TabSkeleton } from './Shared';

type Section = MilestonesData['constructionHub']['milestones']['sections'][number];
type Milestone = Section['rows'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};
const NO_SECTIONS: Section[] = [];

const lookup =
  (profile: Profile): LevelLookup =>
  (skill) => {
    const s = playerSkill(profile, skill);
    return s.known ? s.level : null;
  };

function MilestoneState({ row, levelOf }: { row: Milestone; levelOf: LevelLookup }) {
  const s = milestoneStatus(row, levelOf);
  if (s.state === 'usable') return <Status tone="success">Usable</Status>;
  if (s.state === 'unknown') return <>—</>;
  return (
    <Status tone="danger">
      Needs {s.needs.map((n) => `${skillName(n.skill)} ${n.level}`).join(', ')}
    </Status>
  );
}

function Lines({ items }: { items: readonly string[] }) {
  if (items.length === 0) return <>—</>;
  return (
    <div className={tabClasses.wrapCell}>
      {items.length === 1 ? (
        items[0]
      ) : (
        <ul className={tabClasses.bulletList}>
          {items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function columns(section: Section, levelOf: LevelLookup, built: Ticks) {
  const has = (f: (r: Milestone) => unknown) => section.rows.some((r) => f(r));
  const cols: (DataTableColumn<Milestone> | false)[] = [
    {
      id: 'name',
      header: 'Built (tick the ones you have)',
      render: (r) => (
        <>
          <Checkbox
            className={classes.tick}
            label={r.name}
            aria-label={`${r.name}: I have built this`}
            checked={!!built[milestoneTickId(r.id)]}
            onChange={(e) =>
              setSkillTick('construction', milestoneTickId(r.id), e.currentTarget.checked)
            }
          />
          {r.room && <span className={tabClasses.subline}>{r.room}</span>}
        </>
      ),
    },
    {
      id: 'level',
      header: 'Level',
      numeric: true,
      sortable: true,
      accessor: (r) => r.level,
      render: (r) => {
        const mine = levelOf('construction');
        return (
          <Level
            level={r.level}
            met={mine == null ? undefined : mine >= r.level}
            variant="inline"
          />
        );
      },
    },
    has((r) => r.boostedLevel) && {
      id: 'boosted',
      header: 'Level with boosts',
      numeric: true,
      accessor: (r) => r.boostedLevel,
      render: (r) =>
        r.boostedLevel == null ? '—' : <span title={r.boostNote}>{r.boostedLevel}</span>,
    },
    has((r) => r.otherReqs.length) && {
      id: 'other',
      header: 'Also needs',
      render: (r) => r.otherReqs.map((o) => `${skillName(o.skill)} ${o.level}`).join(', ') || '—',
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) => <MilestoneState row={r} levelOf={levelOf} />,
    },
    { id: 'gives', header: section.givesLabel, render: (r) => <Lines items={r.gives} /> },
    has((r) => r.materials.length) && {
      id: 'materials',
      header: has((r) => r.room) ? 'Materials' : 'Cost',
      render: (r) => <Lines items={r.materials} />,
    },
    has((r) => r.xp) && {
      id: 'xp',
      header: 'XP',
      numeric: true,
      accessor: (r) => r.xp,
    },
    {
      id: 'wiki',
      header: 'Link',
      render: (r) => (
        <span className={classes.cellLink}>
          <WikiLink href={r.wikiUrl}>Wiki</WikiLink>
        </span>
      ),
    },
  ];
  return cols.filter((c) => c !== false);
}

/** Construction → House milestones: what each level unlocks, by section, and what is built. */
export default function MilestonesTab({ profile }: HubTabProps) {
  const built = profile.done.construction ?? NO_TICKS;
  const levelOf = useMemo(() => lookup(profile), [profile]);
  const construction = levelOf('construction');

  const q = useQuery(ConstructionMilestonesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.constructionHub.milestones;
  const sections = data?.sections ?? NO_SECTIONS;
  const rows = useMemo(() => sections.flatMap((s) => s.rows), [sections]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The house milestones didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading house milestones" tiles={2} />
    );
  }
  if (rows.length === 0)
    return <NotSynced title="No house milestones yet" what="The list of milestones" />;

  const next = nextUnlocks(rows, construction, built);
  const ready = rows.filter(
    (r) => !built[milestoneTickId(r.id)] && milestoneStatus(r, levelOf).state === 'usable',
  ).length;

  return (
    <div className={tabClasses.stack}>
      {construction == null && <LevelUnknownNotice skill="Construction" />}

      <div className={classes.tiles}>
        <StatTile
          label="Built"
          value={builtCount(rows, built)}
          unit={`of ${rows.length}`}
          hint="Ticked by hand"
        />
        <StatTile
          label="Ready to build"
          value={construction == null ? '—' : ready}
          hint={
            construction == null
              ? 'Your Construction level is not known'
              : 'Not ticked, and your levels are high enough'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the house milestones"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      {construction != null && (
        <Panel title="Next to unlock">
          {next.length === 0 ? (
            <p>No unticked milestone is above your level.</p>
          ) : (
            <ul className={tabClasses.plainList}>
              {next.map((r) => (
                <li key={r.id} className={tabClasses.unlock}>
                  <Level level={r.level} met={false} variant="inline" />
                  <span>
                    {r.name}
                    <span className={tabClasses.subline}>{r.gives[0]}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      <p className={tabClasses.count}>
        The Wiki’s notable milestones, not every unlock
        {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Point at a boosted
        level to see which boosts it takes
      </p>

      {sections.map((s) => (
        <Panel key={s.id} title={s.name}>
          <DataTable
            caption={`${s.name} milestones`}
            columns={columns(s, levelOf, built)}
            rows={s.rows}
            rowKey={(r) => r.id}
            rowState={(r) => (built[milestoneTickId(r.id)] ? 'muted' : null)}
            minWidth={s.rows.some((r) => r.room) ? 1280 : 960}
          />
        </Panel>
      ))}
    </div>
  );
}
