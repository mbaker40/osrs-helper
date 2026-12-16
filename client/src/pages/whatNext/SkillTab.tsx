import { useMemo } from 'react';
import { Link } from 'react-router';
import { Button, SegmentedControl, Switch } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useFetchLevels } from '../../app/useFetchLevels';
import { skillPath } from '../../app/navigation';
import {
  DataTable,
  EmptyState,
  Gp,
  Panel,
  SkillIcon,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import { formatNumber } from '../../lib/format';
import { hoursBetween, useEfficiencyRates } from '../../lib/rates';
import { skillName } from '../../lib/skills';
import {
  formatHoursShort,
  rankSkills,
  type MethodOption,
  type Mode,
  type Player,
  type SkillPick,
} from '../../lib/whatNext';
import {
  setWhatNextStrategy,
  setWhatNextTick,
  type Profile,
  type WhatNextStrategy,
} from '../../state/store';
import { FetchMessage } from '../FetchMessage';
import shared from '../pages.module.css';
import type { PlannerData } from './usePlanner';
import classes from './WhatNext.module.css';

export const STRATEGY_LABEL: Record<WhatNextStrategy, string> = {
  goals: 'Toward my goals',
  milestone: 'Nearest milestone',
  lowest: 'Lowest skill',
  xphr: 'Best XP/hr',
};

const STRATEGY_HELP: Record<WhatNextStrategy, string> = {
  goals:
    'The skill with the most hours left to its goal (99 unless set on the skill’s page), at Wise Old Man’s max-efficiency rates.',
  milestone:
    'The skill closest, in hours, to a level that opens something: the guide’s next method, or a quest, diary or money maker that needs only that level.',
  lowest: 'Your lowest known levels first.',
  xphr: 'The fastest XP per hour at your levels. Rates across skills are not like for like, so read it as a rough order.',
};

/** Where a fallback method comes from in the guide, so its rate and notes read in context. */
export function bandLabel(m: Pick<MethodOption, 'source' | 'fromLevel' | 'toLevel'>) {
  if (m.source === 'earlier') return `From the guide’s level ${m.fromLevel}–${m.toLevel} band`;
  if (m.source === 'profit') return `From the profit track, levels ${m.fromLevel}–${m.toLevel}`;
  if (m.source === 'tick') return 'Tick manipulation';
  return null;
}

export function xpRange(o: Pick<MethodOption, 'xpPerHourLow' | 'xpPerHourHigh' | 'estimated'>) {
  const { xpPerHourLow: lo, xpPerHourHigh: hi } = o;
  if (lo == null && hi == null) return '—';
  const text =
    lo != null && hi != null && lo !== hi
      ? `${formatNumber(lo)}–${formatNumber(hi)}`
      : formatNumber((lo ?? hi)!);
  return o.estimated ? `~${text}` : text;
}

function Missing({ m }: { m: MethodOption['check'] }) {
  const items = [
    ...m.missingSkills.map(
      (s) => `${skillName(s.skill)} ${s.need}${s.have == null ? ' (level unknown)' : ''}`,
    ),
    ...m.missingQuests.map((q) => `Quest: ${q}`),
    ...m.missingDiaries.map((d) => `Diary: ${d.replace(/-/g, ' ')}`),
  ];
  return (
    <ul className={shared.reqs}>
      {items.map((t) => (
        <li key={t} className={`${shared.req} ${shared.reqQuest}`}>
          <span aria-hidden="true">✕</span>
          <span className="visually-hidden">Missing: </span>
          {t}
        </li>
      ))}
    </ul>
  );
}

function TopPick({ pick, strategy }: { pick: SkillPick; strategy: WhatNextStrategy }) {
  const m = pick.method;
  return (
    <Panel
      emphasis
      title="Top pick"
      actions={<span className={shared.marker}>{STRATEGY_LABEL[strategy]}</span>}
    >
      <div className={classes.pick}>
        <div className={classes.detail}>
          <div className={classes.pickHead}>
            <SkillIcon skill={pick.skill.id} alt="" scale={1} />
            <Link
              to={skillPath(pick.skill.id)}
              className={`${shared.rowLink} ${classes.pickSkill}`}
            >
              {pick.skill.name} {pick.skill.level}
              <span className="visually-hidden"> hub</span>
            </Link>
          </div>
          <p className={classes.pickMethod}>
            {m.name}
            {m.style && <span className={shared.marker}> · {m.style}</span>}
            {bandLabel(m) && <span className={shared.marker}> · {bandLabel(m)}</span>}
          </p>
          <p className={shared.note}>{pick.reason}</p>
          {m.notes && <p className={shared.small}>{m.notes}</p>}
          {m.check.unchecked.length > 0 && (
            <p className={shared.small}>
              Also needs (check yourself): {m.check.unchecked.join(', ')}.
            </p>
          )}
          <span className={shared.inlineTarget}>
            <WikiLink href={m.sourceUrl}>Source</WikiLink>
          </span>
        </div>
        <dl className={classes.figures}>
          <div>
            <dt>XP/hr</dt>
            <dd>{xpRange(m)}</dd>
          </div>
          <div>
            <dt>GP/hr</dt>
            <dd>
              <Gp value={m.gpPerHour} signed />
            </dd>
          </div>
          <div>
            <dt>Hours to {strategy === 'goals' ? pick.skill.goal : 99} at this rate</dt>
            <dd>{pick.hoursToGoal != null ? formatHoursShort(pick.hoursToGoal) : '—'}</dd>
          </div>
          {pick.milestone && (
            <div>
              <dt>Next milestone</dt>
              <dd>Level {pick.milestone.level}</dd>
            </div>
          )}
        </dl>
      </div>
    </Panel>
  );
}

export function SkillTab({
  mode,
  data,
  player,
  strategy,
  profile,
}: {
  mode: Mode;
  data: PlannerData;
  player: Player;
  strategy: WhatNextStrategy;
  profile: Profile;
}) {
  const fetch = useFetchLevels();
  const narrow = useMediaQuery('(max-width: 639px)');
  const rates = useEfficiencyRates(profile.accountType);
  const tick = mode === 'active' && (profile.whatNext?.tick ?? false);
  const ranking = useMemo(
    () =>
      rankSkills(data.planner.skills, player, mode, strategy, {
        quests: data.quests,
        diaries: data.diaries,
        makers: data.planner.moneyMakers,
        effortHours: (skill, from, to) => hoursBetween(rates.bySkill[skill] ?? [], from, to),
        tick,
      }),
    [data, player, mode, strategy, rates.bySkill, tick],
  );
  const [top, ...rest] = ranking.picks;
  const shortlist = rest.slice(0, 5);

  const columns: DataTableColumn<SkillPick>[] = [
    {
      id: 'skill',
      header: 'Skill',
      accessor: (p) => p.skill.name,
      render: (p) => (
        <Link to={skillPath(p.skill.id)} className={shared.rowLink}>
          <SkillIcon skill={p.skill.id} alt="" />
          {p.skill.name}
          <span className="visually-hidden"> hub</span>
        </Link>
      ),
    },
    { id: 'level', header: 'Level', numeric: true, accessor: (p) => p.skill.level },
    {
      id: 'method',
      header: 'Method',
      accessor: (p) => p.method.name,
      render: (p) => (
        <span>
          <WikiLink href={p.method.sourceUrl}>{p.method.name}</WikiLink>
          {bandLabel(p.method) && <span className={shared.marker}> · {bandLabel(p.method)}</span>}
          <br />
          <span className={shared.small}>{p.reason}</span>
        </span>
      ),
    },
    {
      id: 'xp',
      header: 'XP/hr',
      numeric: true,
      accessor: (p) => p.rate,
      render: (p) => xpRange(p.method),
    },
  ];

  const allUnknown = ranking.unknown.length === player.skills.length;

  return (
    <div className={shared.stack}>
      <div className={classes.controls}>
        <span className={classes.controlLabel} id={`strategy-${mode}`}>
          Pick by
        </span>
        <SegmentedControl
          orientation={narrow ? 'vertical' : 'horizontal'}
          fullWidth={narrow}
          aria-labelledby={`strategy-${mode}`}
          value={strategy}
          onChange={(v) => setWhatNextStrategy(v as WhatNextStrategy)}
          data={(Object.keys(STRATEGY_LABEL) as WhatNextStrategy[]).map((s) => ({
            value: s,
            label: STRATEGY_LABEL[s],
          }))}
        />
        {mode === 'active' && (
          <Switch
            size="md"
            label="Include tick manipulation"
            checked={tick}
            onChange={(e) => setWhatNextTick(e.currentTarget.checked)}
          />
        )}
      </div>
      <p className={shared.note}>
        {STRATEGY_HELP[strategy]} Methods come from each skill’s{' '}
        {mode === 'active' ? 'fast' : 'AFK'} training track
        {mode === 'active' ? ' and medium or high attention' : ' and AFK or low attention'} combat
        methods, limited to what your levels, ticked quests and diaries allow.
        {mode === 'active' &&
          (tick
            ? ' Tick-manipulation methods (1-tick karambwans, 3-tick granite) compete too: much faster in some skills, but they take constant precise clicking.'
            : ' Tick-manipulation methods are left out; switch them on to compare.')}
      </p>

      <FetchMessage notice={fetch.notice} />
      {ranking.unknown.length > 0 && (
        <div className={shared.message} role="status">
          <div>
            <strong>
              {allUnknown
                ? 'No levels are known for this profile.'
                : `${ranking.unknown.length} skill${ranking.unknown.length === 1 ? ' is' : 's are'} left out: level unknown.`}
            </strong>{' '}
            {!allUnknown && ranking.unknown.map((s) => s.name).join(', ') + '. '}
            Fetch from the Hiscores, or type levels on the Overview page.{' '}
            <Button
              size="compact-sm"
              variant="default"
              loading={fetch.loading}
              onClick={() => void fetch.fetchLevels()}
            >
              Fetch levels
            </Button>
          </div>
        </div>
      )}

      {top ? (
        <TopPick pick={top} strategy={strategy} />
      ) : (
        <EmptyState
          title="Nothing to recommend"
          description={
            allUnknown
              ? 'Fetch your levels first.'
              : strategy === 'goals'
                ? 'Every skill with a known level is at its goal, or has no method in this mode.'
                : 'No skill with a known level has a method in this mode.'
          }
        />
      )}

      {shortlist.length > 0 && (
        <Panel title="Also good" flush>
          <DataTable
            caption={`Next ${shortlist.length} ${mode} picks`}
            columns={columns}
            rows={shortlist}
            rowKey={(p) => p.skill.id}
            minWidth={560}
          />
        </Panel>
      )}

      <Panel title="Unlock next">
        {ranking.blocked.length === 0 ? (
          <p className={shared.note}>
            Nothing blocked: every skill’s current {mode === 'active' ? 'fast' : 'AFK'} method is
            open to you.
          </p>
        ) : (
          <>
            <p className={shared.note}>
              The guide’s method for your level needs something you haven’t ticked. Tick quests and
              diaries on the <Link to="/player/quests">Quests &amp; diaries</Link> page.
            </p>
            <ul className={shared.list}>
              {ranking.blocked.map((b) => (
                <li key={b.skill.id} className={shared.listRow}>
                  <SkillIcon skill={b.skill.id} alt="" />
                  <div className={shared.listMain}>
                    <strong>{b.skill.name}</strong> ·{' '}
                    <WikiLink href={b.method.sourceUrl}>{b.method.name}</WikiLink>
                    <Missing m={b.method.check} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      {ranking.noMethod.length > 0 && (
        <p className={shared.small}>
          No {mode === 'active' ? 'active' : 'AFK'} method in the data for:{' '}
          {ranking.noMethod.map((s) => s.name).join(', ')}.
        </p>
      )}
    </div>
  );
}
