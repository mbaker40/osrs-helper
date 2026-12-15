import { useQuery } from '@apollo/client/react';
import { Checkbox, NumberInput, Skeleton } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Level,
  Panel,
  StatTile,
  type DataTableColumn,
} from '../../components';
import type { SailingCrewQuery as CrewData } from '../../gql/graphql';
import { SailingCrewQuery } from '../../graphql/sailing';
import { setSkillTick, type Profile } from '../../state/store';
import type { HubTabProps } from '../types';
import { LevelGate } from './LevelGate';
import { levelOf, usePlanInput } from './planInput';
import { Status } from './Status';
import { crewTickId, type Ticks } from './ticks';
import {
  setTemporossSubdues,
  setUnlock,
  TEMPOROSS_NEEDED,
  temporossFromHiscores,
  temporossSubdues,
  unlockDone,
  UNLOCKS,
  type Unlock,
} from './unlocks';
import classes from './sailing.module.css';

type Crew = CrewData['sailingPlan']['crew'];
type Recruit = Crew['recruits'][number];
type Assignment = Crew['assignments'][number];

const NO_TICKS: Ticks = {};

function recruitStatus(r: Recruit, recruited: boolean, sailing: number) {
  if (recruited)
    return { order: 0, text: 'Recruited', node: <Status tone="success">Recruited</Status> };
  if (r.available) {
    return {
      order: 1,
      text: 'Can recruit now',
      node: <Status tone="warning">Can recruit now</Status>,
    };
  }
  const needs = [...(r.level > sailing ? [`Sailing ${r.level}`] : []), ...r.missing];
  const text = `Needs ${needs.join(', ')}`;
  return { order: 2, text, node: <Status tone="danger">{text}</Status> };
}

function Recruits({ crew, done, sailing }: { crew: Crew; done: Ticks; sailing: number }) {
  const isRecruited = (r: Recruit) => !!done[crewTickId(r.id)];
  const columns: DataTableColumn<Recruit>[] = [
    {
      id: 'name',
      header: 'Crewmate',
      accessor: (r) => r.name,
      sortable: true,
      render: (r) => (
        <Checkbox
          label={r.name}
          aria-label={`${r.name}: recruited`}
          checked={isRecruited(r)}
          // A tick made earlier stays removable even if a requirement was since unticked.
          disabled={!r.available && !isRecruited(r)}
          onChange={(e) => setSkillTick('sailing', crewTickId(r.id), e.currentTarget.checked)}
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessor: (r) => recruitStatus(r, isRecruited(r), sailing).order,
      sortable: true,
      render: (r) => recruitStatus(r, isRecruited(r), sailing).node,
    },
    {
      id: 'level',
      header: 'Sailing',
      numeric: true,
      sortable: true,
      accessor: (r) => r.level,
      render: (r) => <Level level={r.level} variant="inline" />,
    },
    { id: 'stats', header: 'Helm / Guns / Deck', accessor: (r) => r.stats },
    { id: 'requirements', header: 'Also needs', accessor: (r) => r.requirements },
    { id: 'location', header: 'Where', accessor: (r) => r.location },
  ];
  return (
    <DataTable
      caption="Crewmates, when each can be recruited and whether you have them"
      columns={columns}
      rows={crew.recruits}
      rowKey={(r) => r.id}
      minWidth={880}
    />
  );
}

const ASSIGNMENT_COLUMNS: DataTableColumn<Assignment>[] = [
  { id: 'activity', header: 'Activity', accessor: (a) => a.activity, width: '40%' },
  { id: 'crew', header: 'Who does what', accessor: (a) => a.crew },
];

function Unlocks({ profile }: { profile: Profile }) {
  const columns: DataTableColumn<Unlock>[] = [
    {
      id: 'done',
      header: 'Done',
      accessor: (u) => u.label,
      render: (u) => (
        <Checkbox
          label={u.label}
          checked={unlockDone(profile, u)}
          onChange={(e) => setUnlock(u, e.currentTarget.checked)}
        />
      ),
    },
    { id: 'kind', header: 'Kind', accessor: (u) => ('quest' in u.source ? 'Quest' : 'Diary') },
    { id: 'unlocks', header: 'Unlocks in Sailing', accessor: (u) => u.unlocks },
    {
      id: 'crew',
      header: 'Changes this tab',
      accessor: (u) => (u.crew ? 'Yes: crew' : 'No'),
    },
  ];
  const fromHiscores = temporossFromHiscores(profile);
  const subdues = temporossSubdues(profile);
  return (
    <Panel title="Unlocks" flush>
      <div className={classes.panelText}>
        <p className={classes.lead}>
          Quests and a diary outside Sailing that open up crewmates and other Sailing content. These
          are the same ticks as your quest and diary lists: tick one here or there, not both.
        </p>
      </div>
      <DataTable
        caption="Quests and diaries that unlock Sailing content"
        columns={columns}
        rows={UNLOCKS}
        rowKey={(u) => u.key}
        minWidth={720}
      />
      <div className={classes.subdues}>
        {fromHiscores != null ? (
          <p>
            Tempoross subdues:{' '}
            <span className={classes.strong}>{fromHiscores.toLocaleString('en-GB')}</span> from your
            last Hiscores fetch.
          </p>
        ) : (
          <NumberInput
            label="Tempoross subdues"
            description="Not on your Hiscores entry, so type it"
            w={208}
            min={0}
            allowDecimal={false}
            allowNegative={false}
            value={profile.sailing.account.temporossSubdues}
            onChange={(v) => setTemporossSubdues(Number(v) || 0)}
          />
        )}
        {subdues >= TEMPOROSS_NEEDED ? (
          <Status tone="success">{TEMPOROSS_NEEDED} reached: Spotter Virginia (90) is open</Status>
        ) : (
          <Status tone="danger">
            {TEMPOROSS_NEEDED - subdues} more for Spotter Virginia (90), who needs{' '}
            {TEMPOROSS_NEEDED}
          </Status>
        )}
      </div>
    </Panel>
  );
}

function CrewSkeleton() {
  return (
    <div className={classes.stack} aria-busy="true" aria-label="Loading your crew">
      <div className={classes.tiles}>
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} height={88} />
        ))}
      </div>
      <DataTable
        caption="Loading crewmates"
        columns={[
          { id: 'a', header: 'Crewmate' },
          { id: 'b', header: 'Status' },
          { id: 'c', header: 'Where' },
        ]}
        rows={[]}
        rowKey={() => ''}
        loading
        skeletonRows={10}
      />
    </div>
  );
}

function CrewPlan({ profile }: Pick<HubTabProps, 'profile'>) {
  const input = usePlanInput(profile);
  const q = useQuery(SailingCrewQuery, { variables: { input }, fetchPolicy: 'cache-and-network' });
  const crew = (q.data ?? q.previousData)?.sailingPlan.crew;
  const done = profile.done.sailing ?? NO_TICKS;
  const sailing = levelOf(profile, 'sailing');

  if (!crew) {
    return q.error ? (
      <ErrorState
        title="Your crew didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <CrewSkeleton />
    );
  }

  const recruited = crew.recruits.filter((r) => done[crewTickId(r.id)]).length;
  const open = crew.recruits.filter((r) => r.available && !done[crewTickId(r.id)]).length;

  return (
    <>
      <div className={classes.tiles}>
        <StatTile
          label="Crew slots"
          value={crew.slots}
          hint={crew.slots === 0 ? 'The first slot opens at Sailing 40' : `At Sailing ${sailing}`}
        />
        <StatTile
          label="Recruited"
          value={recruited}
          unit={`of ${crew.recruits.length}`}
          hint={
            recruited > crew.slots
              ? `${crew.slots} can sail with you at once`
              : 'Ticked in the table below'
          }
        />
        <StatTile
          label="Can recruit now"
          value={open}
          hint="Level and requirements met, not ticked yet"
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh your crew"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Crewmates" flush>
        <div className={classes.panelText}>
          <p className={classes.lead}>
            Tick a crewmate once you have recruited them. Stats are Helmsmanship, Privateering
            (guns) and Deckhandiness, each out of 4.
          </p>
        </div>
        <Recruits crew={crew} done={done} sailing={sailing} />
      </Panel>

      <Panel title="Assignments" flush>
        <div className={classes.panelText}>
          <p className={classes.lead}>{crew.note}</p>
          <p className={classes.lead}>
            Who to put where, from the crewmates you can recruit at your level.
          </p>
        </div>
        <DataTable
          caption="Recommended crew assignment for each activity"
          columns={ASSIGNMENT_COLUMNS}
          rows={crew.assignments}
          rowKey={(a) => a.activity}
          minWidth={360}
        />
      </Panel>
    </>
  );
}

/** Sailing → Crew: slots, who can be recruited, who goes where, and the unlocks behind them. */
export default function CrewTab({ profile }: HubTabProps) {
  return (
    <div className={classes.stack}>
      <LevelGate
        profile={profile}
        skills={['sailing']}
        what="your crew slots and who you can recruit"
      >
        <CrewPlan profile={profile} />
      </LevelGate>
      <Unlocks profile={profile} />
    </div>
  );
}
