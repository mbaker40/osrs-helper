import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button, NativeSelect, TextInput } from '@mantine/core';
import { skillPath } from '../app/navigation';
import { useFetchLevels } from '../app/useFetchLevels';
import {
  EmptyState,
  PageHeader,
  Panel,
  ProgressBar,
  RefreshIcon,
  SkillIcon,
  StatTile,
} from '../components';
import { combatLevel, COMBAT_SKILLS, type CombatLevels } from '../lib/combat';
import { abbreviateGp, formatNumber } from '../lib/format';
import { ACCOUNT_TYPE_LABEL, skillName } from '../lib/skills';
import { MAX_LEVEL, progressToNext, xpForLevel } from '../lib/xp';
import {
  ACCOUNT_TYPES,
  updateProfile,
  useActiveProfile,
  type AccountType,
  type Profile,
} from '../state/store';
import { FetchMessage } from './FetchMessage';
import { skillViews, type SkillView } from './player';
import classes from './OverviewPage.module.css';
import shared from './pages.module.css';

const ACCOUNT_OPTIONS = ACCOUNT_TYPES.map((t) => ({ value: t, label: ACCOUNT_TYPE_LABEL[t] }));
const SKILL_COUNT = 24;
/** 24 skills × 99. */
const MAX_TOTAL_LEVEL = SKILL_COUNT * MAX_LEVEL;
const UNKNOWN_HINT =
  'No level known: the skill is unranked on the Hiscores or levels have not been fetched. Type the level on the skill’s page.';

function Onboarding({ profile, onFetch }: { profile: Profile; onFetch: () => Promise<void> }) {
  const [username, setUsername] = useState('');
  const [accountType, setAccountType] = useState<AccountType>(profile.accountType);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = username.trim();
    if (!name) return;
    updateProfile({ username: name, accountType });
    void onFetch();
  };
  return (
    <EmptyState
      title="Whose account is this?"
      description="Enter your OSRS username to fill in your levels from the Hiscores. It is saved in this browser only; you can change it or add more accounts in Settings."
      action={
        <form className={classes.onboard} onSubmit={submit}>
          <TextInput
            className={classes.onboardField}
            label="OSRS username"
            placeholder="As on the Hiscores"
            maxLength={12}
            autoComplete="off"
            spellCheck={false}
            required
            value={username}
            onChange={(e) => setUsername(e.currentTarget.value)}
          />
          <NativeSelect
            className={classes.onboardField}
            label="Account type"
            data={ACCOUNT_OPTIONS}
            value={accountType}
            onChange={(e) => setAccountType(e.currentTarget.value as AccountType)}
          />
          <Button type="submit" variant="filled" disabled={!username.trim()}>
            Save and fetch levels
          </Button>
        </form>
      }
    />
  );
}

function SkillCell({ skill }: { skill: SkillView }) {
  const estimatedXp = skill.xp ?? xpForLevel(skill.level);
  const progress = progressToNext(estimatedXp);
  const maxed = skill.known && skill.level >= MAX_LEVEL;
  const sub = !skill.known
    ? 'Unknown'
    : skill.virtualLevel
      ? `Virtual ${skill.virtualLevel}`
      : maxed
        ? ''
        : skill.xp == null
          ? 'XP unknown'
          : `${abbreviateGp(progress.remaining)} to ${progress.nextLevel}`;
  const spoken = !skill.known
    ? `${skill.name}: level unknown`
    : maxed
      ? `${skill.name}: level 99${skill.virtualLevel ? `, virtual level ${skill.virtualLevel}` : ''}`
      : `${skill.name}: level ${skill.level}${skill.xp == null ? '' : `, ${formatNumber(progress.remaining)} XP to level ${progress.nextLevel}`}`;
  return (
    <li>
      <Link
        to={skillPath(skill.id)}
        className={classes.cell}
        aria-label={spoken}
        title={skill.known ? undefined : UNKNOWN_HINT}
      >
        <span className={classes.cellIcon}>
          <SkillIcon skill={skill.id} alt="" />
        </span>
        <span className={classes.cellName}>{skill.name}</span>
        <span className={classes.cellLevel} data-unknown={!skill.known || undefined}>
          {skill.known ? skill.level : '?'}
        </span>
        <span className={classes.cellSub}>{sub}</span>
        <span className={classes.cellBar}>
          <ProgressBar
            size="sm"
            value={!skill.known ? 0 : maxed ? 1 : skill.xp == null ? 0 : progress.fraction}
            tone={maxed ? 'success' : 'accent'}
            label={
              maxed ? `${skill.name}: level 99 reached` : `${skill.name}: progress to next level`
            }
          />
        </span>
      </Link>
    </li>
  );
}

function SkillList({
  skills,
  end,
  empty,
}: {
  skills: SkillView[];
  end: (s: SkillView) => string;
  empty: string;
}) {
  if (skills.length === 0) return <p className={shared.note}>{empty}</p>;
  return (
    <ol className={shared.list}>
      {skills.map((s) => (
        <li key={s.id} className={shared.listRow}>
          <span className={shared.listMain}>
            <Link to={skillPath(s.id)} className={shared.rowLink}>
              <SkillIcon skill={s.id} alt="" />
              {s.name}
            </Link>
          </span>
          <span className={shared.listEnd}>{end(s)}</span>
        </li>
      ))}
    </ol>
  );
}

export function OverviewPage() {
  const profile = useActiveProfile();
  const fetch = useFetchLevels();

  if (!profile.username.trim()) {
    return (
      <>
        <PageHeader
          title="Overview"
          description="Your levels at a glance, for the active profile."
        />
        <div className={shared.stack}>
          <Onboarding key={profile.id} profile={profile} onFetch={fetch.fetchLevels} />
          <FetchMessage notice={fetch.notice} />
        </div>
      </>
    );
  }

  const skills = skillViews(profile);
  const known = skills.filter((s) => s.known);
  const unknown = skills.filter((s) => !s.known);
  const totalLevel = skills.reduce((sum, s) => sum + s.level, 0);
  const totalXp = known.reduce((sum, s) => sum + (s.xp ?? xpForLevel(s.level)), 0);
  const xpEstimated = known.some((s) => s.xp == null);
  const maxed = known.filter((s) => s.level >= MAX_LEVEL).length;

  const byId = Object.fromEntries(skills.map((s) => [s.id, s]));
  const combatUnknown = COMBAT_SKILLS.filter((id) => !byId[id]!.known);
  const combat =
    combatUnknown.length === 0
      ? combatLevel(
          Object.fromEntries(
            COMBAT_SKILLS.map((id) => [id, byId[id]!.level]),
          ) as unknown as CombatLevels,
        )
      : null;

  const closest = known
    .filter((s) => s.level < MAX_LEVEL && s.xp != null)
    .map((s) => ({ s, remaining: progressToNext(s.xp!).remaining }))
    .sort((a, b) => a.remaining - b.remaining)
    .slice(0, 5);
  const remainingById = Object.fromEntries(closest.map((c) => [c.s.id, c.remaining]));
  const lowest = [...known]
    .filter((s) => s.level < MAX_LEVEL)
    .sort((a, b) => a.level - b.level || (a.xp ?? 0) - (b.xp ?? 0))
    .slice(0, 5);

  const fetched = profile.hiscoresFetchedAt;
  return (
    <>
      <PageHeader
        title="Overview"
        documentTitle={`${profile.username} · Overview`}
        description={`${profile.username} (${ACCOUNT_TYPE_LABEL[profile.accountType]}): levels at a glance.`}
      />
      <div className={shared.stack}>
        <FetchMessage notice={fetch.notice} />
        <div className={shared.kpis}>
          <div className={shared.kpiWide}>
            <StatTile
              size="lg"
              label="Total level"
              value={formatNumber(totalLevel)}
              unit={`/ ${formatNumber(MAX_TOTAL_LEVEL)}`}
              hint={
                unknown.length > 0
                  ? `${unknown.length} unknown ${unknown.length === 1 ? 'skill' : 'skills'} counted as level 1`
                  : `${formatNumber(MAX_TOTAL_LEVEL - totalLevel)} levels to max`
              }
            />
          </div>
          <StatTile
            label="Total XP"
            value={<span title={`${formatNumber(totalXp)} XP`}>{abbreviateGp(totalXp)}</span>}
            unit="XP"
            hint={
              xpEstimated
                ? 'Typed-in levels counted at their minimum XP'
                : `${formatNumber(totalXp)} XP`
            }
          />
          <StatTile
            label="Skills at 99"
            value={maxed}
            unit={`/ ${SKILL_COUNT}`}
            hint={
              maxed === SKILL_COUNT ? (
                'Maxed'
              ) : (
                <Link to="/player/max" className={shared.inlineTarget}>
                  Path to max
                </Link>
              )
            }
          />
          <StatTile
            label="Combat level"
            value={combat ?? '?'}
            hint={
              combat == null
                ? `Unknown: needs ${combatUnknown.map(skillName).join(', ')}`
                : combat >= 126
                  ? 'Maximum'
                  : 'Out of 126'
            }
          />
          <StatTile
            label="Levels fetched"
            value={
              fetched
                ? new Date(fetched).toLocaleDateString(undefined, {
                    day: 'numeric',
                    month: 'short',
                  })
                : 'Never'
            }
            unit={
              fetched
                ? new Date(fetched).toLocaleTimeString(undefined, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : undefined
            }
            hint={
              <Button
                onClick={() => void fetch.fetchLevels()}
                loading={fetch.loading}
                leftSection={<RefreshIcon />}
              >
                {fetched ? 'Refresh' : 'Fetch levels'}
              </Button>
            }
          />
        </div>

        <Panel title="Skills">
          <ul className={classes.grid}>
            {skills.map((s) => (
              <SkillCell key={s.id} skill={s} />
            ))}
          </ul>
          {unknown.length > 0 && (
            <p className={shared.small} style={{ marginTop: 'var(--space-12)' }}>
              “?” means the level is not known (unranked on the Hiscores, or never fetched). Open
              the skill to type it in.
            </p>
          )}
        </Panel>

        <div className={shared.columns}>
          <Panel title="Closest to next level">
            <SkillList
              skills={closest.map((c) => c.s)}
              end={(s) => `${formatNumber(remainingById[s.id]!)} XP to ${s.level + 1}`}
              empty={
                known.length === 0
                  ? 'Fetch levels to see which skills are closest to levelling.'
                  : 'No skill below 99 with known XP.'
              }
            />
          </Panel>
          <Panel title="Lowest skills">
            <SkillList
              skills={lowest}
              end={(s) => `Level ${s.level}`}
              empty={
                known.length === 0
                  ? 'Fetch levels to see your lowest skills.'
                  : 'Every known skill is 99.'
              }
            />
          </Panel>
        </div>
      </div>
    </>
  );
}
