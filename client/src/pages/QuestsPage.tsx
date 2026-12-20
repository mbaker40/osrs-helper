import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { Checkbox, NativeSelect, Skeleton, Tabs, TextInput } from '@mantine/core';
import {
  CheckIcon,
  CloseIcon,
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  InfoIcon,
  PageHeader,
  Panel,
  SearchIcon,
  SkillIcon,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../components';
import type { DiariesQuery as DiariesResult, QuestsQuery as QuestsResult } from '../gql/graphql';
import { DiariesQuery, QuestsQuery } from '../graphql/player';
import { abbreviateGp, formatNumber } from '../lib/format';
import {
  evaluate,
  isIronman,
  lowestSkills,
  questPoints,
  recommendQuests,
  type Evaluation,
  type PlayerContext,
  type ReqStatus,
} from '../lib/quests';
import { SKILL_IDS, skillName } from '../lib/skills';
import { setDiaryDone, setQuestDone, useActiveProfile } from '../state/store';
import { knownLevels } from './player';
import { RuneliteImport } from './RuneliteImport';
import shared from './pages.module.css';

type Quest = QuestsResult['quests'][number];
type Diary = DiariesResult['diaries'][number];

const QUEST_STATUS_LABEL: Record<ReqStatus, string> = {
  done: 'Done',
  available: 'Can start',
  missing: 'Missing',
};
const DIARY_STATUS_LABEL: Record<ReqStatus, string> = {
  done: 'Done',
  available: 'Requirements met',
  missing: 'Missing',
};
const STATUS_ORDER: Record<ReqStatus, number> = { available: 0, missing: 1, done: 2 };
const DIFFICULTY_ORDER = [
  'Novice',
  'Intermediate',
  'Experienced',
  'Master',
  'Grandmaster',
  'Special',
];
const LENGTH_ORDER = ['Very Short', 'Short', 'Short - Medium', 'Medium', 'Long', 'Very Long'];
const TIER_ORDER = ['Easy', 'Medium', 'Hard', 'Elite'];
const rank = (order: string[], v: string | null | undefined) => {
  const i = v == null ? -1 : order.indexOf(v);
  return i < 0 ? null : i;
};

function Status({ status, labels }: { status: ReqStatus; labels: Record<ReqStatus, string> }) {
  return (
    <span className={shared.status} data-status={status}>
      {status === 'done' ? (
        <CheckIcon size={12} />
      ) : status === 'available' ? (
        <InfoIcon size={12} />
      ) : (
        <CloseIcon size={12} />
      )}
      {labels[status]}
    </span>
  );
}

/** What is still needed: skill icon with have/need, then prerequisite quests. */
function Missing({ evaluation: e }: { evaluation: Evaluation }) {
  if (e.status === 'done') return null;
  if (e.missingSkills.length + e.missingQuests.length + e.untracked.length === 0) return null;
  return (
    <ul className={shared.reqs}>
      {e.missingSkills.map((m) => (
        <li key={m.skill} className={shared.req}>
          <SkillIcon skill={m.skill} />
          <span>
            {m.have ?? '?'}/{m.need}
          </span>
          {m.boostable && <span className={shared.marker}>boostable</span>}
        </li>
      ))}
      {e.missingQuests.map((q) => (
        <li key={q} className={`${shared.req} ${shared.reqQuest}`}>
          {q}
        </li>
      ))}
      {e.untracked.map((q) => (
        <li key={q} className={`${shared.req} ${shared.reqQuest} ${shared.marker}`}>
          Check by hand: {q}
        </li>
      ))}
    </ul>
  );
}

function XpRewards({ rewards }: { rewards: Quest['xpRewards'] }) {
  if (rewards.length === 0) return <span aria-label="No XP reward">—</span>;
  return (
    <ul className={shared.reqs}>
      {rewards.map((r) => (
        <li
          key={r.skill}
          className={shared.req}
          title={`${formatNumber(r.xp)} ${skillName(r.skill)} XP`}
        >
          <SkillIcon skill={r.skill} />
          {abbreviateGp(r.xp)}
        </li>
      ))}
    </ul>
  );
}

interface QuestRow {
  quest: Quest;
  evaluation: Evaluation;
  xpTotal: number;
}

function QuestsView({
  ctx,
  levels,
}: {
  ctx: Omit<PlayerContext, 'questNames'>;
  levels: Record<string, number | null>;
}) {
  const q = useQuery(QuestsQuery);
  const [status, setStatus] = useState<'all' | ReqStatus>('all');
  const [search, setSearch] = useState('');
  const [hideDone, setHideDone] = useState(false);

  const quests = q.data?.quests;
  const full = useMemo<PlayerContext>(
    () => ({ ...ctx, questNames: new Set((quests ?? []).map((x) => x.name)) }),
    [ctx, quests],
  );
  const rows = useMemo<QuestRow[]>(
    () =>
      (quests ?? []).map((quest) => ({
        quest,
        evaluation: evaluate(quest, full, !!full.questsDone[quest.name]),
        xpTotal: quest.xpRewards.reduce((s, r) => s + r.xp, 0),
      })),
    [quests, full],
  );

  if (q.error && !quests) {
    return (
      <ErrorState
        title="Quests didn’t load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    );
  }

  const loading = !quests;
  const needle = search.trim().toLowerCase();
  const visible = rows.filter(
    (r) =>
      (status === 'all' || r.evaluation.status === status) &&
      !(hideDone && r.evaluation.status === 'done') &&
      (!needle || r.quest.name.toLowerCase().includes(needle)),
  );
  const doneCount = rows.filter((r) => r.evaluation.status === 'done').length;
  const availableCount = rows.filter((r) => r.evaluation.status === 'available').length;
  const qp = questPoints(quests ?? [], full.questsDone);
  const low = lowestSkills(levels, SKILL_IDS, 5);
  const recommended = recommendQuests(quests ?? [], full, low, 5);

  const columns: DataTableColumn<QuestRow>[] = [
    {
      id: 'done',
      header: 'Done',
      width: 64,
      render: (r) => (
        <Checkbox
          size="md"
          aria-label={`${r.quest.name} done`}
          checked={r.evaluation.status === 'done'}
          onChange={(e) => setQuestDone(r.quest.name, e.currentTarget.checked)}
        />
      ),
    },
    {
      id: 'name',
      header: 'Quest',
      sortable: true,
      accessor: (r) => r.quest.name,
      render: (r) => (
        <WikiLink href={r.quest.wikiUrl} className={shared.inlineTarget}>
          {r.quest.name}
        </WikiLink>
      ),
    },
    {
      id: 'difficulty',
      header: 'Difficulty',
      sortable: true,
      accessor: (r) => rank(DIFFICULTY_ORDER, r.quest.difficulty),
      render: (r) => <span className={shared.req}>{r.quest.difficulty ?? '—'}</span>,
    },
    {
      id: 'length',
      header: 'Length',
      sortable: true,
      accessor: (r) => rank(LENGTH_ORDER, r.quest.length),
      render: (r) => <span className={shared.req}>{r.quest.length ?? '—'}</span>,
    },
    {
      id: 'qp',
      header: 'Quest points',
      numeric: true,
      sortable: true,
      accessor: (r) => r.quest.questPoints,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      accessor: (r) => STATUS_ORDER[r.evaluation.status],
      render: (r) => (
        <span style={{ display: 'grid', gap: 'var(--space-4)' }}>
          <Status status={r.evaluation.status} labels={QUEST_STATUS_LABEL} />
          <Missing evaluation={r.evaluation} />
        </span>
      ),
    },
    {
      id: 'xp',
      header: 'XP rewards',
      sortable: true,
      accessor: (r) => (r.xpTotal > 0 ? r.xpTotal : null),
      render: (r) => <XpRewards rewards={r.quest.xpRewards} />,
    },
  ];

  return (
    <div className={shared.stack}>
      <div className={shared.kpis}>
        <div className={shared.kpiWide}>
          <StatTile
            size="lg"
            label="Quests done"
            value={loading ? '—' : doneCount}
            unit={loading ? undefined : `/ ${rows.length}`}
            hint="Ticked by you or imported from RuneLite"
          />
        </div>
        <StatTile
          label="Quest points"
          value={loading ? '—' : qp.earned}
          unit={loading ? undefined : `/ ${qp.total}`}
          hint="Recipe for Disaster counted by its subquests"
        />
        <StatTile
          label="Can start now"
          value={loading ? '—' : availableCount}
          unit={availableCount === 1 ? 'quest' : 'quests'}
          hint="Levels and prerequisite quests met"
        />
      </div>

      <Panel title="Recommended next">
        <p className={shared.note} style={{ marginBottom: 'var(--space-12)' }}>
          Quests you can start now, fewest requirements first, then most XP in your five lowest
          skills ({low.map(skillName).join(', ')}).
        </p>
        {loading ? (
          <div aria-busy="true" aria-label="Loading recommendations">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} height={16} my={8} width={`${50 + ((i * 17) % 40)}%`} />
            ))}
          </div>
        ) : recommended.length === 0 ? (
          <EmptyState
            headingLevel={3}
            title="Nothing to recommend"
            description={
              doneCount === rows.length
                ? 'Every quest is ticked.'
                : 'No unticked quest has all its requirements met. Tick the quests you have done, or fetch levels.'
            }
          />
        ) : (
          <ol className={shared.list}>
            {recommended.map((r) => (
              <li key={r.quest.name} className={shared.listRow}>
                <span className={shared.listMain}>
                  <WikiLink href={r.quest.wikiUrl} className={shared.inlineTarget}>
                    {r.quest.name}
                  </WikiLink>
                  <span className={shared.small}>
                    {' '}
                    {r.requirements === 0
                      ? 'No skill or quest requirements'
                      : `${r.requirements} ${r.requirements === 1 ? 'requirement' : 'requirements'} met`}
                    {r.quest.difficulty ? ` · ${r.quest.difficulty}` : ''}
                    {r.quest.length ? ` · ${r.quest.length}` : ''}
                  </span>
                </span>
                <span className={shared.listEnd}>
                  <XpRewards rewards={r.quest.xpRewards} />
                </span>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <div className={shared.toolbar}>
        <TextInput
          className={shared.grow}
          label="Search quests"
          placeholder="Quest name"
          leftSection={<SearchIcon />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
        <NativeSelect
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.currentTarget.value as typeof status)}
          data={[
            { value: 'all', label: 'All' },
            { value: 'available', label: 'Can start' },
            { value: 'missing', label: 'Missing requirements' },
            { value: 'done', label: 'Done' },
          ]}
        />
        <div className={shared.toggle}>
          <Checkbox
            size="md"
            label="Hide done"
            checked={hideDone}
            onChange={(e) => setHideDone(e.currentTarget.checked)}
          />
        </div>
        {!loading && (
          <p className={`${shared.small} ${shared.toggle}`} role="status">
            Showing {visible.length} of {rows.length}
          </p>
        )}
      </div>

      <DataTable
        caption="Quests"
        columns={columns}
        rows={visible}
        rowKey={(r) => r.quest.name}
        loading={loading}
        skeletonRows={12}
        minWidth={960}
        maxHeight="80vh"
        empty={
          <EmptyState
            headingLevel={3}
            title="No quests match"
            description="Change the search, the status filter or “Hide done”."
          />
        }
      />
      <p className={shared.note}>
        Status uses your real levels: a requirement marked “boostable” can be met with a temporary
        boost but is still shown as missing. Requirements that apply only to ironmen are{' '}
        {full.ironman ? 'included' : 'ignored'} for this account type. “X (started)” means the quest
        only needs to be started; it counts once X is ticked.
      </p>
    </div>
  );
}

function DiariesView({ ctx }: { ctx: Omit<PlayerContext, 'questNames'> }) {
  const q = useQuery(DiariesQuery);
  // Quest names tell a real prerequisite from one that cannot be ticked (cached after first load).
  const quests = useQuery(QuestsQuery);
  const profile = useActiveProfile();
  const diaries = q.data?.diaries;

  const full = useMemo<PlayerContext>(
    () => ({ ...ctx, questNames: new Set((quests.data?.quests ?? []).map((x) => x.name)) }),
    [ctx, quests.data],
  );
  const areas = useMemo(() => {
    const map = new Map<string, Diary[]>();
    for (const d of diaries ?? []) map.set(d.area, [...(map.get(d.area) ?? []), d]);
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([area, tiers]) => ({
        area,
        tiers: [...tiers].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier)),
      }));
  }, [diaries]);

  const error = q.error ?? quests.error;
  if (error && (!diaries || !quests.data)) {
    return (
      <ErrorState
        title="Diaries didn’t load"
        error={describeLoadError(error)}
        onRetry={() => {
          void q.refetch();
          void quests.refetch();
        }}
        retrying={q.loading || quests.loading}
      />
    );
  }
  if (!diaries || !quests.data) {
    return (
      <div className={shared.columns} aria-busy="true" aria-label="Loading diaries">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} height={184} />
        ))}
      </div>
    );
  }
  if (diaries.length === 0) {
    return <EmptyState title="No diary data" description="The diary snapshot is empty." />;
  }

  const evaluated = new Map(
    diaries.map((d) => [d.id, evaluate(d, full, !!profile.diaries[d.id])] as const),
  );
  const count = (s: ReqStatus) => [...evaluated.values()].filter((e) => e.status === s).length;

  return (
    <div className={shared.stack}>
      <div className={shared.kpis}>
        <div className={shared.kpiWide}>
          <StatTile
            size="lg"
            label="Diary tiers done"
            value={count('done')}
            unit={`/ ${diaries.length}`}
            hint="Ticked by you or imported from RuneLite"
          />
        </div>
        <StatTile
          label="Requirements met"
          value={count('available')}
          unit={count('available') === 1 ? 'tier' : 'tiers'}
          hint="Levels and quests met, not yet ticked"
        />
        <StatTile
          label="Missing requirements"
          value={count('missing')}
          unit={count('missing') === 1 ? 'tier' : 'tiers'}
        />
      </div>
      <p className={shared.note}>
        A tier’s requirements are the skill levels and quests needed for all of its tasks, checked
        against your levels and ticked quests. Some tasks need more than that (items, kills); the
        wiki page lists them.
      </p>
      <div className={shared.columns}>
        {areas.map(({ area, tiers }) => (
          <Panel
            key={area}
            title={area}
            actions={
              <WikiLink href={tiers[0]!.wikiUrl} className={shared.inlineTarget}>
                Wiki
                <span className="visually-hidden"> page for the {area} diary</span>
              </WikiLink>
            }
          >
            <ul className={shared.list}>
              {tiers.map((d) => {
                const e = evaluated.get(d.id)!;
                return (
                  <li key={d.id} className={shared.listRow} style={{ alignItems: 'flex-start' }}>
                    <Checkbox
                      size="md"
                      w={104}
                      style={{ flex: 'none' }}
                      label={d.tier}
                      aria-label={`${area} ${d.tier} done`}
                      checked={e.status === 'done'}
                      onChange={(ev) => setDiaryDone(d.id, ev.currentTarget.checked)}
                    />
                    <span
                      className={shared.listMain}
                      style={{ display: 'grid', gap: 'var(--space-4)' }}
                    >
                      <Status status={e.status} labels={DIARY_STATUS_LABEL} />
                      <Missing evaluation={e} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
      </div>
    </div>
  );
}

export function QuestsPage() {
  const profile = useActiveProfile();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'diaries' ? 'diaries' : 'quests';

  const levels = useMemo(() => knownLevels(profile), [profile]);
  const ctx = useMemo(
    () => ({ levels, questsDone: profile.quests, ironman: isIronman(profile.accountType) }),
    [levels, profile.quests, profile.accountType],
  );

  return (
    <>
      <PageHeader
        title="Quests & diaries"
        description="Tick what you have done; status is worked out from your levels and ticked quests."
        actions={<RuneliteImport />}
      />
      <Tabs
        value={view}
        onChange={(v) => setParams(v === 'diaries' ? { view: 'diaries' } : {}, { replace: true })}
        keepMounted={false}
      >
        <Tabs.List mb="lg">
          <Tabs.Tab value="quests">Quests</Tabs.Tab>
          <Tabs.Tab value="diaries">Diaries</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="quests">
          <QuestsView ctx={ctx} levels={levels} />
        </Tabs.Panel>
        <Tabs.Panel value="diaries">
          <DiariesView ctx={ctx} />
        </Tabs.Panel>
      </Tabs>
    </>
  );
}
