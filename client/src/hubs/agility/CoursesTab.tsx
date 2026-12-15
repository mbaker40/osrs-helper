import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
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
import type { AgilityCoursesQuery as CoursesData } from '../../gql/graphql';
import { AgilityCoursesQuery } from '../../graphql/agility';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './agility.module.css';
import { courseProgress, formatRange, marksReduced } from './courses';
import { NotSynced, TabSkeleton } from './Shared';

type Course = CoursesData['agilityHub']['courses']['courses'][number];

function MarksCell({ course, level }: { course: Course; level: number | null }) {
  if (course.marks.length === 0) return <>—</>;
  return (
    <>
      {course.marks.map((m) => (
        <div key={m.variant ?? 'base'}>
          {m.approximate && '~'}
          {formatRange(m.low, m.high)}
          {m.variant && <span className={tabClasses.subline}>{m.variant}</span>}
        </div>
      ))}
      {marksReduced(course, level) && (
        <span className={tabClasses.subline}>Drops to 20% at your level</span>
      )}
    </>
  );
}

const columns = (level: number | null): DataTableColumn<Course>[] => [
  {
    id: 'name',
    header: 'Course',
    sortable: true,
    accessor: (c) => c.name,
    render: (c) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={c.wikiUrl}>{c.name}</WikiLink>
        <span className={tabClasses.subline}>{c.category}</span>
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Level',
    numeric: true,
    sortable: true,
    accessor: (c) => c.level,
    render: (c) => (
      <Level level={c.level} met={level == null ? undefined : level >= c.level} variant="inline" />
    ),
  },
  {
    id: 'status',
    header: 'Status',
    render: (c) =>
      level == null ? (
        '—'
      ) : level >= c.level ? (
        <Status tone="success">Open</Status>
      ) : (
        <Status tone="danger">Locked</Status>
      ),
  },
  {
    id: 'xp',
    header: 'Highest XP/hour',
    numeric: true,
    sortable: true,
    accessor: (c) => c.xpPerHourHigh,
    render: (c) => formatRange(c.xpPerHourLow, c.xpPerHourHigh) ?? '—',
  },
  {
    id: 'marks',
    header: 'Marks of grace/hour',
    numeric: true,
    sortable: true,
    accessor: (c) => c.marks[0]?.high,
    render: (c) => <MarksCell course={c} level={level} />,
  },
  {
    id: 'rewards',
    header: 'Reward',
    render: (c) => (
      <div className={tabClasses.midCell}>
        {c.rewards.join(', ') || '—'}
        {c.rewardNote && <span className={tabClasses.subline}>{c.rewardNote}</span>}
      </div>
    ),
  },
  {
    id: 'notes',
    header: 'Notes',
    render: (c) => {
      const notes = [c.note, ...c.marks.map((m) => m.note && `Marks: ${m.note}`)].filter(Boolean);
      return <div className={tabClasses.wrapCell}>{notes.join(' ') || '—'}</div>;
    },
  },
];

/** Agility → Courses: what is open, the best rates among those, and the next course. */
export default function CoursesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'agility');
  const level = me.known ? me.level : null;

  const q = useQuery(AgilityCoursesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.agilityHub.courses;
  const courses = data?.courses;

  const progress = useMemo(
    () => (courses && level != null ? courseProgress(courses, level) : null),
    [courses, level],
  );
  const cols = useMemo(() => columns(level), [level]);

  if (!courses) {
    return q.error ? (
      <ErrorState
        title="The course list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading courses" tiles={3} />
    );
  }
  if (courses.length === 0) return <NotSynced title="No course data yet" what="The course list" />;

  const unknownHint = 'Your Agility level is not known';
  const named = (c: Course) => `${c.name} (level ${c.level})`;
  const { bestXp, bestMarks, next } = progress ?? { bestXp: null, bestMarks: null, next: [] };
  const rate = bestMarks?.marks[0];

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Agility" />}

      <div className={classes.tiles}>
        <StatTile
          label="Best XP/hour open to you"
          value={formatRange(bestXp?.xpPerHourLow, bestXp?.xpPerHourHigh) ?? '—'}
          hint={
            !progress
              ? unknownHint
              : bestXp
                ? `${named(bestXp)}, with perfect laps`
                : 'No open course has a rate'
          }
        />
        <StatTile
          label="Best marks/hour open to you"
          value={formatRange(rate?.low, rate?.high) ?? '—'}
          hint={
            !progress
              ? unknownHint
              : bestMarks
                ? `${named(bestMarks)}${rate?.variant ? `, ${rate.variant}` : ''}`
                : 'No open course still gives its full rate'
          }
        />
        <StatTile
          label="Next course"
          value={!progress ? '—' : next[0] ? `Level ${next[0].level}` : 'None'}
          hint={
            !progress
              ? unknownHint
              : next.length
                ? next.map((c) => c.name).join(', ')
                : 'Every course is open'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the course list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Courses">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            XP rates are the highest possible, assuming perfect laps; expect less, especially at
            lower levels. Marks drop to 20% of the normal rate once you are 20 levels above a
            course’s requirement, except where the Wiki says the rate is constant, such as Canifis.
            Status checks your level only: quests and items are in the notes.
          </p>
          <p className={tabClasses.count}>
            {progress
              ? `${progress.open} of ${courses.length} courses open`
              : `${courses.length} courses`}
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Agility courses"
            columns={cols}
            rows={courses}
            rowKey={(c) => c.id}
            minWidth={1200}
          />
        </div>
      </Panel>
    </div>
  );
}
