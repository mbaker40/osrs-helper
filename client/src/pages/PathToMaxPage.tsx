import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { SegmentedControl } from '@mantine/core';
import { skillPath } from '../app/navigation';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  PageHeader,
  Panel,
  ProgressBar,
  SkillIcon,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../components';
import { abbreviateGp, formatNumber } from '../lib/format';
import { currentBand, hoursBetween, useEfficiencyRates } from '../lib/rates';
import { ACCOUNT_TYPE_LABEL } from '../lib/skills';
import { MAX_LEVEL, xpForLevel } from '../lib/xp';
import { goalFor, useActiveProfile } from '../state/store';
import { skillViews, type SkillView } from './player';
import shared from './pages.module.css';

type GoalMode = 'max' | 'mine';

interface Row {
  skill: SkillView;
  goal: number;
  /** XP now; the level's minimum XP when only the level is known. */
  xp: number;
  remaining: number;
  /** 0…1 of the goal's XP. */
  fraction: number;
  /** Null when Wise Old Man has no rates for the skill, or the rates are still loading. */
  hours: number | null;
  method: string | null;
}

const NO_RATE_TITLE =
  'Wise Old Man lists no rate for this skill: its efficiency model treats it as trained for free alongside other skills (for example Hitpoints from combat), so there is no hours figure.';

const formatHours = (h: number) =>
  h >= 100 ? formatNumber(h) : h.toLocaleString('en-GB', { maximumFractionDigits: 1 });

export function PathToMaxPage() {
  const profile = useActiveProfile();
  const [mode, setMode] = useState<GoalMode>('max');
  const rates = useEfficiencyRates(profile.accountType);
  const ratesReady = !rates.loading && !rates.error;

  const { rows, done } = useMemo(() => {
    const rows: Row[] = [];
    const done: SkillView[] = [];
    for (const skill of skillViews(profile)) {
      const goal = mode === 'max' ? MAX_LEVEL : goalFor(profile, skill.id);
      if (skill.known && skill.level >= goal) {
        done.push(skill);
        continue;
      }
      const goalXp = xpForLevel(goal);
      const xp = skill.xp ?? xpForLevel(skill.level);
      const bands = rates.bySkill[skill.id] ?? [];
      rows.push({
        skill,
        goal,
        xp,
        remaining: Math.max(0, goalXp - xp),
        fraction: goalXp > 0 ? Math.min(1, xp / goalXp) : 1,
        hours: hoursBetween(bands, xp, goalXp),
        method: currentBand(bands, xp)?.description ?? null,
      });
    }
    return { rows, done };
  }, [profile, mode, rates.bySkill]);

  const totalXp = rows.reduce((sum, r) => sum + r.remaining, 0);
  const totalHours = rows.reduce((sum, r) => sum + (r.hours ?? 0), 0);
  const unrated = rows.filter((r) => r.hours == null);
  const anyUnknown = rows.some((r) => !r.skill.known);
  const hasCustomGoals = Object.keys(profile.goals).length > 0;

  const columns: DataTableColumn<Row>[] = [
    {
      id: 'skill',
      header: 'Skill',
      accessor: (r) => r.skill.name,
      sortable: true,
      render: (r) => (
        <Link to={skillPath(r.skill.id)} className={shared.rowLink}>
          <SkillIcon skill={r.skill.id} alt="" />
          {r.skill.name}
          <span className="visually-hidden"> hub</span>
        </Link>
      ),
    },
    {
      id: 'level',
      header: 'Level',
      numeric: true,
      sortable: true,
      accessor: (r) => (r.skill.known ? r.skill.level : null),
      render: (r) =>
        r.skill.known ? (
          `${r.skill.level}${mode === 'mine' ? ` → ${r.goal}` : ''}`
        ) : (
          <span title="Level not known; counted from level 1">?</span>
        ),
    },
    {
      id: 'remaining',
      header: 'XP left',
      numeric: true,
      sortable: true,
      accessor: (r) => r.remaining,
      render: (r) => (
        <span
          title={
            r.skill.known && r.skill.xp == null ? 'From the minimum XP for the level' : undefined
          }
        >
          {formatNumber(r.remaining)}
          {r.skill.known && r.skill.xp == null && (
            <>
              <span aria-hidden="true">*</span>
              <span className="visually-hidden"> (estimate)</span>
            </>
          )}
        </span>
      ),
    },
    {
      id: 'percent',
      header: 'Complete (%)',
      numeric: true,
      sortable: true,
      width: 160,
      accessor: (r) => r.fraction,
      render: (r) => (
        <span style={{ display: 'grid', gap: 'var(--space-2)' }}>
          <span>{(r.fraction * 100).toFixed(1)}</span>
          <ProgressBar
            size="sm"
            value={r.fraction}
            label={`${r.skill.name}: XP towards level ${r.goal}`}
          />
        </span>
      ),
    },
    {
      id: 'hours',
      header: 'Est. time (hours)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.hours,
      render: (r) =>
        r.hours == null ? (
          <span title={ratesReady ? NO_RATE_TITLE : 'Rates not loaded'}>
            —<span className="visually-hidden"> no Wise Old Man rate</span>
          </span>
        ) : (
          formatHours(r.hours)
        ),
    },
    {
      id: 'method',
      header: 'Method now (Wise Old Man)',
      accessor: (r) => r.method,
      render: (r) => r.method ?? <span title={ratesReady ? NO_RATE_TITLE : undefined}>—</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Path to max"
        description={`What is left to ${mode === 'max' ? 'level 99 in every skill' : 'your goal in every skill'} for ${profile.username || 'this profile'}, quickest first.`}
        actions={
          <SegmentedControl
            aria-label="Goal"
            value={mode}
            onChange={(v) => setMode(v as GoalMode)}
            data={[
              { value: 'max', label: 'Goal: 99' },
              { value: 'mine', label: 'My goals' },
            ]}
          />
        }
      />
      <div className={shared.stack}>
        {mode === 'mine' && !hasCustomGoals && (
          <p className={shared.note}>
            No goals are set on this profile, so every goal is 99. Goals are set on each skill’s
            page.
          </p>
        )}
        <div className={shared.kpis}>
          <div className={shared.kpiWide}>
            <StatTile
              size="lg"
              label="XP remaining"
              value={<span title={`${formatNumber(totalXp)} XP`}>{abbreviateGp(totalXp)}</span>}
              unit="XP"
              hint={`${formatNumber(totalXp)} XP`}
            />
          </div>
          <StatTile
            label="Estimated time"
            value={ratesReady ? formatHours(totalHours) : '—'}
            unit="hours"
            hint={
              !ratesReady
                ? rates.loading
                  ? 'Loading rates…'
                  : 'Rates unavailable'
                : unrated.length > 0
                  ? `Excludes ${unrated.map((r) => r.skill.name).join(', ')} (no rate)`
                  : 'At maximum efficiency'
            }
          />
          <StatTile
            label="Skills remaining"
            value={rows.length}
            unit={`/ ${rows.length + done.length}`}
            hint={`${done.length} done`}
          />
        </div>

        <p className={shared.note}>
          Hours are maximum-efficiency estimates: remaining XP divided by{' '}
          <WikiLink href="https://wiseoldman.net/ehp/main">
            Wise Old Man’s efficiency rates
          </WikiLink>{' '}
          for a {ACCOUNT_TYPE_LABEL[profile.accountType].toLowerCase()} account, bracket by bracket.
          Real play is slower.
          {anyUnknown && ' Skills marked “?” have no known level and are counted from level 1.'}
          {rows.some((r) => r.skill.known && r.skill.xp == null) &&
            ' * XP left is counted from the minimum XP for a typed-in level.'}
        </p>

        {rates.error && (
          <ErrorState
            headingLevel={2}
            title="Wise Old Man rates didn’t load"
            description={`${describeLoadError(rates.error)} XP figures below are still correct; hours and methods are missing.`}
          />
        )}

        <DataTable
          caption={`Skills below ${mode === 'max' ? 'level 99' : 'their goal'}`}
          columns={columns}
          rows={rows}
          rowKey={(r) => r.skill.id}
          loading={rates.loading && rows.length > 0}
          skeletonRows={rows.length || 8}
          defaultSort={{ columnId: 'hours', direction: 'asc' }}
          minWidth={760}
          empty={
            <EmptyState
              title={mode === 'max' ? 'Maxed' : 'Every goal reached'}
              description={
                mode === 'max'
                  ? 'All 24 skills are level 99.'
                  : 'Every skill is at or above its goal. Switch to “Goal: 99” to see what is left to max.'
              }
            />
          }
        />

        <Panel title={`Done (${done.length})`}>
          {done.length === 0 ? (
            <p className={shared.note}>
              No skill is at {mode === 'max' ? 'level 99' : 'its goal'} yet.
            </p>
          ) : (
            <ul className={shared.reqs}>
              {done.map((s) => (
                <li key={s.id} className={shared.req}>
                  <Link to={skillPath(s.id)} className={shared.rowLink}>
                    <SkillIcon skill={s.id} alt="" />
                    {s.name}
                    {mode === 'mine' && <span className={shared.marker}>{s.level}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
