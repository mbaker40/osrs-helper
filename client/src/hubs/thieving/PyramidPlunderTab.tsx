import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { ThievingPlunderQuery as PlunderData } from '../../gql/graphql';
import { ThievingPlunderQuery } from '../../graphql/thieving';
import { formatDate, formatNumber } from '../../lib/format';
import { setSkillTick } from '../../state/store';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { fullRoomXp, lastRoom, lootPlan, plunderTickId, roomList, runOddsAt } from './pyramid';
import { NotSynced, TabSkeleton, exact, levelColumns, sellValue } from './Shared';
import classes from './thieving.module.css';

type Plunder = PlunderData['thievingHub']['pyramidPlunder'];
type Room = Plunder['rooms'][number];
type Run = Plunder['sceptreRuns'][number];
type Artefact = Plunder['artefacts'][number];

const oneIn = (n: number) => `1/${exact(n)}`;

function roomColumns(level: number | null, spearTrapXp: number): DataTableColumn<Room>[] {
  const xp = (id: string, header: string, accessor: (r: Room) => number | null | undefined) => ({
    id,
    header,
    numeric: true,
    accessor,
  });
  return [
    { id: 'room', header: 'Room', accessor: (r) => r.room, render: (r) => `Room ${r.room}` },
    ...levelColumns<Room>(level),
    xp('full', 'Full room (XP)', (r) => fullRoomXp(r, spearTrapXp)),
    xp('urn', 'Each urn (XP)', (r) => r.urnXp),
    xp('urns', 'Urns', (r) => r.urns),
    xp('chest', 'Golden chest (XP)', (r) => r.chestXp),
    xp('door', 'Each door (XP)', (r) => r.doorXp),
    xp('sarcophagus', 'Sarcophagus (Strength XP)', (r) => r.sarcophagusStrengthXp),
    {
      id: 'sceptre',
      header: 'Sceptre, per chest or sarcophagus',
      numeric: true,
      accessor: (r) => r.sceptreOneIn,
      render: (r) => oneIn(r.sceptreOneIn),
    },
  ];
}

const odds = (id: string, header: string, get: (r: Run) => number): DataTableColumn<Run> => ({
  id,
  header,
  numeric: true,
  accessor: get,
  render: (r) => oneIn(get(r)),
});
const RUN_COLUMNS: DataTableColumn<Run>[] = [
  { id: 'levels', header: 'Levels', render: (r) => `${r.levelFrom}–${r.levelTo}` },
  odds('chests', 'Chests only', (r) => r.chestsOnly),
  odds('skip', 'Chests, and sarcophagi from room 4', (r) => r.skipEarlySarcophagi),
  odds('all', 'Every chest and sarcophagus', (r) => r.everything),
];

const ARTEFACT_COLUMNS: DataTableColumn<Artefact>[] = [
  {
    id: 'name',
    header: 'Artefact',
    render: (a) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={a.wikiUrl}>{a.name}</WikiLink>
      </div>
    ),
  },
  {
    id: 'rooms',
    header: 'Rooms',
    render: (a) => (a.roomFrom === a.roomTo ? a.roomFrom : `${a.roomFrom}–${a.roomTo}`),
  },
  {
    id: 'templeton',
    header: 'Simon Templeton (gp)',
    numeric: true,
    accessor: (a) => a.templetonPrice,
    render: (a) => <Gp value={a.templetonPrice} full />,
  },
  {
    id: 'ge',
    header: 'Grand Exchange (gp)',
    numeric: true,
    accessor: (a) => sellValue(a.price, a.name),
    render: (a) => <Gp value={sellValue(a.price, a.name)} full />,
  },
];

/** Thieving → Pyramid Plunder: rooms, what to loot at your level, and the sceptre's odds. */
export default function PyramidPlunderTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'thieving');
  const level = me.known ? me.level : null;

  const q = useQuery(ThievingPlunderQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.thievingHub.pyramidPlunder;
  const spearTrapXp = data?.spearTrapXp;
  const cols = useMemo(
    () => (spearTrapXp == null ? [] : roomColumns(level, spearTrapXp)),
    [level, spearTrapXp],
  );

  if (!data) {
    return q.error ? (
      <ErrorState
        title="Pyramid Plunder didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading Pyramid Plunder" tiles={3} />
    );
  }
  const { unique, chestsFromRoom } = data;
  if (data.rooms.length === 0 || spearTrapXp == null || chestsFromRoom == null || !unique)
    return <NotSynced title="No Pyramid Plunder data yet" what="The list of rooms" />;

  const last = lastRoom(data.rooms, level);
  const plan = lootPlan(data.rooms, level, chestsFromRoom);
  const run = runOddsAt(data.sceptreRuns, level);
  const locked =
    level == null ? 'Your Thieving level is not known' : `Needs level ${data.rooms[0]!.level}`;
  const tick = plunderTickId(unique.id);
  const price = sellValue(unique.price, unique.name);

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Thieving" />}

      <div className={classes.tiles}>
        <StatTile
          label="Your last room"
          value={last ? `Room ${last.room}` : level == null ? '—' : 'None yet'}
          hint={last ? `${formatNumber(fullRoomXp(last, spearTrapXp))} XP if you clear it` : locked}
        />
        <StatTile
          label="Sceptre per run"
          value={run ? oneIn(run.skipEarlySarcophagi) : '—'}
          hint={run ? 'Every chest, and sarcophagi from room 4' : locked}
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh Pyramid Plunder"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="What to loot for XP">
        <div className={tabClasses.panelBody}>
          {plan ? (
            <ul className={tabClasses.bulletList}>
              <li>Search every urn in {roomList(plan.urnRooms)}.</li>
              <li>Open the golden chest in {roomList(plan.chestRooms)}.</li>
              <li>
                Keep at least {data.lastRoomSeconds} seconds of the {data.minutesPerRun} minutes for
                the last room.
              </li>
            </ul>
          ) : (
            <p>
              Search the urns in the last two rooms your level opens, and the golden chests from
              room {chestsFromRoom} on.
            </p>
          )}
          <p className={classes.lead}>
            At best, the Wiki gives{' '}
            {data.rates
              .map((r) => `${formatNumber(r.xpPerHour)} XP per hour at level ${r.level}`)
              .join(' and ')}
            . Start Icthlarin’s Little Helper to get in; boosts do not open rooms.
          </p>
        </div>
      </Panel>

      <Panel title="Rooms">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            A full room is the spear trap ({spearTrapXp} XP), every urn and the golden chest. A
            chest gives no XP when a scarab swarm appears, and a lockpick halves door XP.
          </p>
          <DataTable
            caption="Pyramid Plunder rooms"
            columns={cols}
            rows={data.rooms}
            rowKey={(r) => r.room}
            rowState={(r) => (r.room === last?.room ? 'selected' : null)}
            minWidth={1280}
          />
          {data.syncedAt && (
            <p className={tabClasses.count}>Wiki data from {formatDate(data.syncedAt)}</p>
          )}
        </div>
      </Panel>

      <Panel title="Pharaoh’s sceptre">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.method}>
            <Checkbox
              className={classes.tick}
              label="I have found the sceptre"
              checked={!!profile.done.thieving?.[tick]}
              onChange={(e) => setSkillTick('thieving', tick, e.currentTarget.checked)}
            />
            <WikiLink href={unique.wikiUrl}>Wiki</WikiLink>
            {price != null && (
              <span>
                Sells for <Gp value={price} /> gp uncharged
              </span>
            )}
          </div>
          <DataTable
            caption="Chance of the sceptre in one run"
            columns={RUN_COLUMNS}
            rows={data.sceptreRuns}
            rowKey={(r) => r.levelFrom}
            rowState={(r) => (r.levelFrom === run?.levelFrom ? 'selected' : null)}
            minWidth={720}
          />
          <p className={tabClasses.count}>Chance per run, going as far as your level allows</p>
        </div>
      </Panel>

      <Panel title="Artefacts">
        <div className={tabClasses.panelBody}>
          <DataTable
            caption="Artefacts"
            columns={ARTEFACT_COLUMNS}
            rows={data.artefacts}
            rowKey={(a) => a.id}
            minWidth={560}
          />
          <p className={tabClasses.count}>
            Grand Exchange prices are the latest sell price less the 2% tax
          </p>
        </div>
      </Panel>
    </div>
  );
}
