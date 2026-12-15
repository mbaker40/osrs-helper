import { useMemo } from 'react';
import { Checkbox } from '@mantine/core';
import {
  DataTable,
  EmptyState,
  Level,
  Panel,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import { formatNumber } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { levelForXp } from '../../lib/xp';
import { setDiaryDone, setQuestDone, type Profile } from '../../state/store';
import type { HubTabProps, SkillHub } from '../types';
import { SkillReqs, Status, levelOf, playerSkill } from './shared';
import classes from './tabs.module.css';

type Quest = SkillHub['quests'][number];
type Diary = SkillHub['diaries'][number];
type State = 'ready' | 'missing' | 'done';

const STATE_RANK: Record<State, number> = { ready: 0, missing: 1, done: 2 };

interface QuestRow {
  quest: Quest;
  state: State;
  /** What still stands in the way, in words. */
  missing: string[];
  /** Required level in this hub's skill, if any. */
  level: number | null;
  /** XP rewarded in this hub's skill, if any. */
  xp: number | null;
  /** Skill requirements that apply to this account type, other than this hub's skill. */
  otherReqs: Quest['skillReqs'];
}

interface DiaryRow {
  diary: Diary;
  state: State;
  missing: string[];
  level: number;
}

function questRow(quest: Quest, profile: Profile, skillId: string): QuestRow {
  const ironman = profile.accountType !== 'MAIN';
  const reqs = quest.skillReqs.filter((r) => ironman || !r.ironmanOnly);
  const missing = [
    ...reqs
      .filter((r) => levelOf(profile, r.skill) < r.level)
      .map((r) => `${r.level} ${skillName(r.skill)}${r.boostable ? ' (boostable)' : ''}`),
    ...quest.questReqs.filter((q) => !profile.quests[q]),
  ];
  return {
    quest,
    state: profile.quests[quest.name] ? 'done' : missing.length ? 'missing' : 'ready',
    missing,
    level: reqs.find((r) => r.skill === skillId)?.level ?? null,
    xp: quest.xpRewards.find((r) => r.skill === skillId)?.xp ?? null,
    otherReqs: reqs.filter((r) => r.skill !== skillId),
  };
}

function StateCell({ state, missing, ready }: { state: State; missing: string[]; ready: string }) {
  if (state === 'done') return <Status tone="neutral">Done</Status>;
  if (state === 'ready') return <Status tone="success">{ready}</Status>;
  return (
    <div className={classes.wrapCell}>
      <Status tone="danger">Missing requirements</Status>
      <span className={classes.subline}>{missing.join(', ')}</span>
    </div>
  );
}

function QuestReqs({ names, profile }: { names: readonly string[]; profile: Profile }) {
  if (names.length === 0) return <>—</>;
  return (
    <div className={classes.wrapCell}>
      {names.map((n, i) => {
        const done = !!profile.quests[n];
        return (
          <span key={n} className={done ? classes.muted : undefined}>
            <span aria-hidden="true">{done ? '✓ ' : '✗ '}</span>
            <span className="visually-hidden">{done ? 'Done: ' : 'Not done: '}</span>
            {n}
            {i < names.length - 1 && ', '}
          </span>
        );
      })}
    </div>
  );
}

const byActionable =
  <T extends { state: State }>(key: (r: T) => number) =>
  (a: T, b: T) =>
    STATE_RANK[a.state] - STATE_RANK[b.state] || key(a) - key(b);

/** Quests that reward or require this skill, and diary tiers that require it. */
export default function QuestsTab({ hub, profile }: HubTabProps) {
  const id = hub.skill.id;
  const name = hub.skill.name;
  const me = playerSkill(profile, id);

  const all = useMemo(
    () => hub.quests.map((q) => questRow(q, profile, id)),
    [hub.quests, profile, id],
  );
  const rewarding = useMemo(
    () => all.filter((r) => r.xp != null).sort(byActionable((r) => -(r.xp ?? 0))),
    [all],
  );
  const requiring = useMemo(
    () => all.filter((r) => r.level != null).sort(byActionable((r) => r.level ?? 0)),
    [all],
  );
  const diaries = useMemo(
    () =>
      hub.diaries
        .map((diary): DiaryRow => {
          const missing = [
            ...diary.skillReqs
              .filter((r) => levelOf(profile, r.skill) < r.level)
              .map((r) => `${r.level} ${skillName(r.skill)}`),
            ...diary.questReqs.filter((q) => !profile.quests[q]),
          ];
          return {
            diary,
            state: profile.diaries[diary.id] ? 'done' : missing.length ? 'missing' : 'ready',
            missing,
            level: diary.skillReqs.find((r) => r.skill === id)?.level ?? 0,
          };
        })
        .sort(byActionable((r) => r.level)),
    [hub.diaries, profile, id],
  );

  const doneColumn: DataTableColumn<QuestRow> = {
    id: 'done',
    header: 'Done',
    accessor: (r) => (r.state === 'done' ? 1 : 0),
    render: (r) => (
      <Checkbox
        size="md"
        aria-label={`${r.quest.name} completed`}
        checked={r.state === 'done'}
        onChange={(e) => setQuestDone(r.quest.name, e.currentTarget.checked)}
      />
    ),
  };
  const nameColumn: DataTableColumn<QuestRow> = {
    id: 'name',
    header: 'Quest',
    sortable: true,
    accessor: (r) => r.quest.name,
    render: (r) => (
      <div className={classes.nameCell}>
        <WikiLink href={r.quest.wikiUrl}>{r.quest.name}</WikiLink>
      </div>
    ),
  };
  const stateColumn: DataTableColumn<QuestRow> = {
    id: 'state',
    header: 'Status',
    sortable: true,
    accessor: (r) => STATE_RANK[r.state],
    render: (r) => <StateCell state={r.state} missing={r.missing} ready="Can start" />,
  };
  const prereqColumn: DataTableColumn<QuestRow> = {
    id: 'quests',
    header: 'Quests needed first',
    render: (r) => <QuestReqs names={r.quest.questReqs} profile={profile} />,
  };

  const rewardColumns: DataTableColumn<QuestRow>[] = [
    doneColumn,
    nameColumn,
    stateColumn,
    {
      id: 'xp',
      header: `${name} XP`,
      numeric: true,
      sortable: true,
      accessor: (r) => r.xp,
    },
    {
      id: 'to',
      header: 'Takes you to level',
      numeric: true,
      accessor: (r) => (me.xp != null && r.xp != null ? levelForXp(me.xp + r.xp) : null),
      render: (r) => {
        if (me.xp == null || r.xp == null) return <span className={classes.muted}>—</span>;
        if (r.state === 'done') return <span className={classes.muted}>claimed</span>;
        const to = levelForXp(me.xp + r.xp);
        return to > me.level ? (
          <Level level={to} variant="inline" />
        ) : (
          <span className={classes.muted}>no level</span>
        );
      },
    },
    {
      id: 'skills',
      header: 'Skill requirements',
      render: (r) => (
        <div className={classes.midCell}>
          <SkillReqs
            reqs={r.quest.skillReqs.filter((q) => profile.accountType !== 'MAIN' || !q.ironmanOnly)}
            profile={profile}
          />
        </div>
      ),
    },
    prereqColumn,
  ];

  const requireColumns: DataTableColumn<QuestRow>[] = [
    doneColumn,
    nameColumn,
    stateColumn,
    {
      id: 'level',
      header: `${name} level`,
      numeric: true,
      sortable: true,
      accessor: (r) => r.level,
      render: (r) =>
        r.level == null ? (
          '—'
        ) : (
          <Level level={r.level} met={me.level >= r.level} variant="inline" />
        ),
    },
    {
      id: 'skills',
      header: 'Other skills',
      render: (r) => (
        <div className={classes.midCell}>
          <SkillReqs reqs={r.otherReqs} profile={profile} />
        </div>
      ),
    },
    prereqColumn,
  ];

  const diaryColumns: DataTableColumn<DiaryRow>[] = [
    {
      id: 'done',
      header: 'Done',
      accessor: (r) => (r.state === 'done' ? 1 : 0),
      render: (r) => (
        <Checkbox
          size="md"
          aria-label={`${r.diary.area} ${r.diary.tier} diary completed`}
          checked={r.state === 'done'}
          onChange={(e) => setDiaryDone(r.diary.id, e.currentTarget.checked)}
        />
      ),
    },
    {
      id: 'name',
      header: 'Diary',
      sortable: true,
      accessor: (r) => `${r.diary.area} ${r.diary.tier}`,
      render: (r) => (
        <div className={classes.nameCell}>
          <WikiLink href={r.diary.wikiUrl}>
            {r.diary.area} {r.diary.tier}
          </WikiLink>
        </div>
      ),
    },
    {
      id: 'state',
      header: 'Status',
      sortable: true,
      accessor: (r) => STATE_RANK[r.state],
      render: (r) => <StateCell state={r.state} missing={r.missing} ready="Requirements met" />,
    },
    {
      id: 'level',
      header: `${name} level`,
      numeric: true,
      sortable: true,
      accessor: (r) => r.level,
      render: (r) => <Level level={r.level} met={me.level >= r.level} variant="inline" />,
    },
    {
      id: 'skills',
      header: 'Other skills',
      render: (r) => (
        <div className={classes.wrapCell}>
          <SkillReqs reqs={r.diary.skillReqs.filter((q) => q.skill !== id)} profile={profile} />
        </div>
      ),
    },
    {
      id: 'quests',
      header: 'Quests needed',
      render: (r) => <QuestReqs names={r.diary.questReqs} profile={profile} />,
    },
  ];

  const count = (rows: readonly { state: State }[]) => {
    const done = rows.filter((r) => r.state === 'done').length;
    const ready = rows.filter((r) => r.state === 'ready').length;
    return `${formatNumber(done)} of ${formatNumber(rows.length)} done · ${formatNumber(ready)} ready now`;
  };
  const rowState = (r: { state: State }) => (r.state === 'done' ? ('muted' as const) : null);

  return (
    <div className={classes.stack}>
      <p className={classes.count}>
        Ticks are shared with the Quests &amp; diaries page and every other hub. Requirements are
        checked against this profile's levels and ticked quests
        {profile.accountType === 'MAIN' ? '; ironman-only requirements are left out.' : '.'}
      </p>

      <Panel
        title={`Quests that give ${name} XP`}
        actions={rewarding.length ? count(rewarding) : undefined}
        flush
      >
        <DataTable
          caption={`Quests that reward ${name} XP`}
          columns={rewardColumns}
          rows={rewarding}
          rowKey={(r) => r.quest.name}
          rowState={rowState}
          maxHeight="70vh"
          minWidth={1120}
          empty={<EmptyState headingLevel={3} title={`No quest rewards ${name} XP`} />}
        />
      </Panel>

      <Panel
        title={`Quests that need ${name}`}
        actions={requiring.length ? count(requiring) : undefined}
        flush
      >
        <DataTable
          caption={`Quests that require a ${name} level`}
          columns={requireColumns}
          rows={requiring}
          rowKey={(r) => r.quest.name}
          rowState={rowState}
          maxHeight="70vh"
          minWidth={1040}
          empty={<EmptyState headingLevel={3} title={`No quest requires a ${name} level`} />}
        />
      </Panel>

      <Panel
        title={`Diaries that need ${name}`}
        actions={diaries.length ? count(diaries) : undefined}
        flush
      >
        <DataTable
          caption={`Achievement diary tiers that require a ${name} level`}
          columns={diaryColumns}
          rows={diaries}
          rowKey={(r) => r.diary.id}
          rowState={rowState}
          maxHeight="70vh"
          minWidth={1040}
          empty={<EmptyState headingLevel={3} title={`No diary tier requires a ${name} level`} />}
        />
      </Panel>
    </div>
  );
}
