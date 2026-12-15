import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, SegmentedControl } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Panel,
  SkillIcon,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { FiremakingWintertodtQuery as WintertodtData } from '../../gql/graphql';
import { FiremakingWintertodtQuery } from '../../graphql/firemaking';
import { formatDate, formatNumber } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { MAX_LEVEL } from '../../lib/xp';
import { setSkillTick, type Profile } from '../../state/store';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './firemaking.module.css';
import { GoalInput, NotSynced, TabSkeleton } from './Shared';
import {
  actionXp,
  averageRolls,
  gameShape,
  gamesToGoal,
  wintertodtTickId,
  type Fuel,
} from './wintertodt';

type Wintertodt = WintertodtData['firemakingHub']['wintertodt'];
type Action = Wintertodt['actions'][number];
type Unique = Wintertodt['uniques'][number];
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

const FUELS: { value: Fuel; label: string }[] = [
  { value: 'feed-root', label: 'Roots' },
  { value: 'feed-kindling', label: 'Kindling' },
];
const decimal = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });

/** `profile` is null when the player cannot take part, so no XP is shown. */
function actionColumns(profile: Profile | null): DataTableColumn<Action>[] {
  const levelIn = (skill: string) => {
    const s = profile && playerSkill(profile, skill);
    return s?.known ? s.level : null;
  };
  const xp = (a: Action) => (a.skill ? actionXp(a, levelIn(a.skill)) : null);
  return [
    {
      id: 'name',
      header: 'Action',
      render: (a) => <div className={tabClasses.nameCell}>{a.name}</div>,
    },
    {
      id: 'skill',
      header: 'Skill',
      render: (a) =>
        a.skill ? (
          <span className={tabClasses.req}>
            <SkillIcon skill={a.skill} /> {skillName(a.skill)}
          </span>
        ) : (
          '—'
        ),
    },
    { id: 'points', header: 'Points', numeric: true, accessor: (a) => a.points },
    { id: 'multiplier', header: 'XP (× level)', numeric: true, accessor: (a) => a.multiplier },
    {
      id: 'xp',
      header: 'XP at your level',
      numeric: true,
      render: (a) => {
        const n = xp(a);
        return n == null ? '—' : decimal(n);
      },
    },
  ];
}

function uniqueColumns(owned: Ticks, rolls: number | null): DataTableColumn<Unique>[] {
  return [
    {
      id: 'name',
      header: 'Reward (tick the ones you have)',
      render: (u) => (
        <Checkbox
          className={classes.tick}
          label={u.name}
          aria-label={`${u.name}: I have this`}
          checked={!!owned[wintertodtTickId(u.id)]}
          onChange={(e) =>
            setSkillTick('firemaking', wintertodtTickId(u.id), e.currentTarget.checked)
          }
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (u) => (owned[wintertodtTickId(u.id)] ? 'Owned' : 'Still to get'),
    },
    {
      id: 'oneIn',
      header: 'Chance per search (1 in)',
      numeric: true,
      sortable: true,
      accessor: (u) => u.oneIn,
      render: (u) => decimal(u.oneIn),
    },
    {
      id: 'games',
      header: 'Average games for one',
      numeric: true,
      accessor: (u) => (rolls ? u.oneIn / rolls : null),
      render: (u) => (rolls ? formatNumber(u.oneIn / rolls) : '—'),
    },
    {
      id: 'wiki',
      header: 'Link',
      render: (u) => (
        <span className={classes.cellLink}>
          <WikiLink href={u.wikiUrl}>Wiki</WikiLink>
        </span>
      ),
    },
  ];
}

/** Firemaking → Wintertodt: XP and reward searches per game, games to a goal, and uniques. */
export default function WintertodtTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'firemaking');
  const owned = profile.done.firemaking ?? NO_TICKS;
  const [pickedPoints, setPickedPoints] = useState<number | null>(null);
  const [fuel, setFuel] = useState<Fuel>('feed-root');
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(FiremakingWintertodtQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.firemakingHub.wintertodt;

  const required = data?.level ?? null;
  const canPlay = me.known && required != null && me.level >= required;
  const points = pickedPoints ?? data?.thresholds[0]?.points ?? null;
  const rolls = data && points != null ? averageRolls(data.thresholds, points) : null;
  const actionCols = useMemo(() => actionColumns(canPlay ? profile : null), [canPlay, profile]);
  const uniqueCols = useMemo(() => uniqueColumns(owned, rolls), [owned, rolls]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The Wintertodt data didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the Wintertodt" tiles={4} />
    );
  }
  if (data.actions.length === 0 || required == null || points == null)
    return <NotSynced title="No Wintertodt data yet" what="The Wintertodt tables are" />;

  const shape = gameShape(data.actions, points, fuel);
  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const lockedHint = me.known ? `Needs level ${required}` : 'Your Firemaking level is not known';
  const ownedCount = data.uniques.filter((u) => owned[wintertodtTickId(u.id)]).length;

  return (
    <div className={tabClasses.stack}>
      {!me.known && <LevelUnknownNotice skill="Firemaking" />}
      {me.known && !canPlay && (
        <p>
          <Status tone="danger">
            Needs Firemaking {required}; you have {me.level}
          </Status>
        </p>
      )}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Wintertodt data"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Plan your games">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <div className={classes.field}>
              <span id="wintertodt-points">Points a game</span>
              <SegmentedControl
                aria-labelledby="wintertodt-points"
                data={data.thresholds.map((t) => ({
                  value: String(t.points),
                  label: formatNumber(t.points),
                }))}
                value={String(points)}
                onChange={(v) => setPickedPoints(Number(v))}
              />
            </div>
            <div className={classes.field}>
              <span id="wintertodt-fuel">Feed the brazier</span>
              <SegmentedControl
                aria-labelledby="wintertodt-fuel"
                data={FUELS}
                value={fuel}
                onChange={(v) => setFuel(v as Fuel)}
              />
            </div>
            <GoalInput goal={goal} onChange={setTypedGoal} />
          </div>
          <div className={classes.tiles}>
            <StatTile
              label="XP a game"
              value={canPlay && shape ? formatNumber(shape.multiplier * me.level) : '—'}
              unit={canPlay && shape ? 'XP' : undefined}
              hint={canPlay ? `At level ${me.level}` : lockedHint}
            />
            {[...new Set([goal, MAX_LEVEL])].map((g) => {
              const games =
                canPlay && shape ? gamesToGoal(me.floorXp, g, shape.multiplier, required) : null;
              return (
                <StatTile
                  key={g}
                  label={`Games to level ${g}`}
                  value={games == null ? '—' : games === 0 ? 'Done' : formatNumber(games)}
                  hint={
                    games == null
                      ? lockedHint
                      : games === 0
                        ? 'You already have the XP'
                        : rolls != null && `${formatNumber(games * rolls)} reward searches`
                  }
                />
              );
            })}
            <StatTile
              label="Searches a game"
              value={rolls == null ? '—' : decimal(rolls)}
              hint={`For ${formatNumber(points)} points`}
            />
          </div>
          {shape && (
            <p className={classes.lead}>
              Counts one brazier lit, {shape.feeds} {fuel === 'feed-root' ? 'roots' : 'kindling'}{' '}
              fed and the win. Relighting and the pyromancer outfit would add more XP. XP rises with
              your level, and the game counts allow for it.
            </p>
          )}
          {canPlay && me.xp == null && (
            <p className={tabClasses.count}>
              Exact XP not known: counted from the start of level {me.level}.
            </p>
          )}
        </div>
      </Panel>

      <Panel title="Points and XP">
        <DataTable
          caption="Wintertodt points and XP per action"
          columns={actionCols}
          rows={data.actions}
          rowKey={(a) => a.id}
          minWidth={640}
        />
      </Panel>

      <Panel title="Unique rewards">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            The pyromancer pieces share one roll, which gives the piece you have fewest of. Ties go
            in this order: garb, hood, robe, boots.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {ownedCount} of {data.uniques.length} owned
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Wintertodt unique rewards"
            columns={uniqueCols}
            rows={data.uniques}
            rowKey={(u) => u.id}
            rowState={(u) => (owned[wintertodtTickId(u.id)] ? 'muted' : null)}
            minWidth={720}
          />
        </div>
      </Panel>
    </div>
  );
}
