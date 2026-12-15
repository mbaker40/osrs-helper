import { useMemo } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { Skeleton } from '@mantine/core';
import {
  ArrowUpIcon,
  describeLoadError,
  EmptyState,
  ErrorState,
  Panel,
  StatTile,
  WikiLink,
} from '../../components';
import { skillPath } from '../../app/navigation';
import { DefenceMilestonesQuery } from '../../graphql/defence';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './defence.module.css';
import {
  KIND_LABEL,
  groupMilestones,
  levelsAwayText,
  type Milestone,
  type MilestoneGroup,
} from './milestones';

const TAB_LABEL: Record<string, string> = { armour: 'Armour tab', quests: 'Quests tab' };

function GroupStatus({ group }: { group: MilestoneGroup<Milestone> }) {
  if (group.state === 'unknown') return null;
  if (group.state === 'done') return <Status tone="success">Reached</Status>;
  if (group.state === 'next')
    return (
      <span className={tabClasses.marker}>
        <ArrowUpIcon size={12} aria-hidden="true" />
        Next: {levelsAwayText(group.levelsAway).toLowerCase()}
      </span>
    );
  return <Status tone="neutral">{levelsAwayText(group.levelsAway)}</Status>;
}

function Row({ row, skillId }: { row: Milestone; skillId: string }) {
  return (
    <li className={classes.row}>
      <span className={classes.kind}>{KIND_LABEL[row.kind]}</span>
      <span className={classes.what}>
        {row.title}
        {row.detail && <span className={classes.detail}>{row.detail}</span>}
      </span>
      <span className={classes.links}>
        {row.tab && (
          <Link to={skillPath(skillId, row.tab)}>{TAB_LABEL[row.tab] ?? 'Open tab'}</Link>
        )}
        {row.url && <WikiLink href={row.url}>Wiki</WikiLink>}
      </span>
    </li>
  );
}

/** Defence → Milestones: the Defence levels that unlock something, against the player's level. */
export default function MilestonesTab({ hub, profile }: HubTabProps) {
  const me = playerSkill(profile, 'defence');
  const level = me.known ? me.level : null;
  const q = useQuery(DefenceMilestonesQuery, { fetchPolicy: 'cache-and-network' });
  const milestones = (q.data ?? q.previousData)?.defenceHub.milestones;
  const groups = useMemo(() => groupMilestones(milestones ?? [], level), [milestones, level]);

  if (!milestones) {
    return q.error ? (
      <ErrorState
        title="The milestones didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <div className={tabClasses.stack} aria-busy="true" aria-label="Loading milestones">
        <div className={classes.tiles}>
          {Array.from({ length: 2 }, (_, i) => (
            <Skeleton key={i} className={classes.tileSkeleton} />
          ))}
        </div>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className={classes.tileSkeleton} />
        ))}
      </div>
    );
  }
  if (milestones.length === 0) {
    return (
      <EmptyState
        title="No milestones yet"
        description={
          <>
            <p>Milestones are generated from the OSRS Wiki. To create them:</p>
            <p className={tabClasses.command}>
              <code>pnpm sync:defence</code>
            </p>
          </>
        }
      />
    );
  }

  const reached = groups.filter((g) => g.state === 'done').length;
  const next = groups.find((g) => g.state === 'next');

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Defence" />}

      <div className={classes.tiles}>
        <StatTile
          label="Next milestone"
          value={level == null ? '—' : next ? `Level ${next.level}` : 'None'}
          hint={
            level == null
              ? 'Your Defence level is not known'
              : next
                ? `${levelsAwayText(next.levelsAway)}: ${next.rows.length} unlock${next.rows.length === 1 ? '' : 's'}`
                : 'Every milestone is reached'
          }
        />
        <StatTile
          label="Milestone levels reached"
          value={level == null ? '—' : reached}
          unit={level == null ? undefined : `of ${groups.length}`}
          hint="Levels that unlock armour, prayers, quests or diaries"
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the milestones"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <p className={classes.lead}>
        Defence levels that unlock something, from the Wiki’s Defence level-up table and the quest
        and diary requirements. Armour, quests and diaries are one line per level here; their tabs
        list them in full.
      </p>

      <div className={classes.groups}>
        {groups.map((g) => (
          <Panel
            key={g.level}
            title={`Level ${g.level}`}
            headingLevel={3}
            actions={<GroupStatus group={g} />}
            emphasis={g.state === 'next'}
            flush
          >
            <ul
              className={[classes.rows, g.state === 'done' && classes.groupDone]
                .filter(Boolean)
                .join(' ')}
              aria-label={`Level ${g.level} milestones`}
            >
              {g.rows.map((row) => (
                <Row key={row.id} row={row} skillId={hub.skill.id} />
              ))}
            </ul>
          </Panel>
        ))}
      </div>
    </div>
  );
}
