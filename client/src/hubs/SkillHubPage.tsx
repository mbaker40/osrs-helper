import { lazy, Suspense, useMemo, type ComponentType } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { NumberInput, Skeleton, Stack, Tabs } from '@mantine/core';
import {
  describeLoadError,
  EmptyState,
  ErrorState,
  Level,
  PageHeader,
  ProgressBar,
  SkillIcon,
  WikiLink,
} from '../components';
import { PageSkeleton } from '../app/PageSkeleton';
import { skillPath } from '../app/navigation';
import { useSkills } from '../app/useSkills';
import { SkillHubQuery } from '../graphql/hub';
import { formatNumber } from '../lib/format';
import { SKILL_IDS, skillName } from '../lib/skills';
import { progressToNext, xpForLevel } from '../lib/xp';
import { NotFoundPage } from '../pages/NotFoundPage';
import { setManualLevel, useActiveProfile, type Profile } from '../state/store';
import { uniqueTabs } from './registry';
import { standardTabs } from './standardTabs';
import { TabPlaceholder } from './tabs/TabPlaceholder';
import type { HubTabDefinition, HubTabProps, SkillHub } from './types';
import classes from './SkillHubPage.module.css';

// One lazy component per tab definition, created once so a tab keeps its state between renders.
const lazyCache = new WeakMap<HubTabDefinition, ComponentType<HubTabProps>>();
function lazyTab(def: HubTabDefinition) {
  let c = lazyCache.get(def);
  if (!c) {
    c = lazy(def.load);
    lazyCache.set(def, c);
  }
  return c;
}

/** Standard tabs for the hub's variant, then unique tabs (registry first, then server-only). */
function tabsFor(
  hub: SkillHub,
): (HubTabDefinition | { id: string; label: string; load?: undefined })[] {
  const standard = standardTabs[hub.variant];
  const registered = uniqueTabs[hub.skill.id] ?? [];
  const taken = new Set([...standard, ...registered].map((t) => t.id));
  const serverOnly = hub.uniqueTabs.filter((t) => !taken.has(t.id));
  return [...standard, ...registered, ...serverOnly];
}

function LevelSummary({
  skillId,
  name,
  profile,
}: {
  skillId: string;
  name: string;
  profile: Profile;
}) {
  const s = profile.skills[skillId] ?? { level: 1, xp: null, rank: null };
  const progress = s.xp != null ? progressToNext(s.xp) : null;
  return (
    <div className={classes.summary}>
      <div className={classes.figures}>
        <p>
          <span className={classes.figureLabel}>Level </span>
          <Level level={s.level} of={99} />
        </p>
        <p>
          <span className={classes.figureLabel}>XP </span>
          {s.xp != null ? (
            <span className={classes.figure}>{formatNumber(s.xp)}</span>
          ) : (
            <span className="text-muted">
              not known{s.level > 1 && ` (at least ${formatNumber(xpForLevel(s.level))})`}
            </span>
          )}
        </p>
        {progress?.nextLevel != null && (
          <p>
            <span className={classes.figureLabel}>To level {progress.nextLevel} </span>
            <span className={classes.figure}>{formatNumber(progress.remaining)}</span> XP
          </p>
        )}
        {s.manual && <p className="text-muted">Level typed in, not from the Hiscores.</p>}
      </div>
      {progress ? (
        progress.nextLevel != null ? (
          <ProgressBar
            value={progress.fraction}
            label={`${name}: progress to level ${progress.nextLevel}`}
            valueText={`${Math.round(progress.fraction * 100)}%, ${formatNumber(progress.remaining)} XP to go`}
          />
        ) : (
          <ProgressBar value={1} label={`${name}: level 99 reached`} tone="success" />
        )
      ) : (
        <p className="type-small text-muted">
          Use Fetch levels, or type your level, to see progress to the next level.
        </p>
      )}
    </div>
  );
}

function LevelInput({
  skillId,
  name,
  profile,
}: {
  skillId: string;
  name: string;
  profile: Profile;
}) {
  return (
    <NumberInput
      label="Your level"
      aria-label={`Your ${name} level`}
      w={112}
      min={1}
      max={99}
      allowDecimal={false}
      clampBehavior="strict"
      value={profile.skills[skillId]?.level ?? 1}
      onChange={(v) => {
        const n = Number(v);
        if (v !== '' && Number.isFinite(n) && n !== profile.skills[skillId]?.level) {
          setManualLevel(skillId, n);
        }
      }}
    />
  );
}

/**
 * /skills/:skillId/:tab? — one hub per skill. The header (icon, name, level, XP, progress) and
 * the tab bar live here; each tab's content is a lazy component that receives HubTabProps.
 * The tab is the URL segment, so every tab is bookmarkable; an unknown one goes to Overview.
 */
export function SkillHubPage() {
  const { skillId = '', tab } = useParams();
  const navigate = useNavigate();
  const profile = useActiveProfile();
  const known = SKILL_IDS.includes(skillId);
  const skillsQuery = useSkills();
  const info = skillsQuery.skills?.find((s) => s.id === skillId);
  // Skip the hub query until we know a hub exists, so an ungenerated hub is not an error.
  const hubQuery = useQuery(SkillHubQuery, {
    variables: { skill: skillId },
    skip: !known || !info?.hasHub,
  });
  const hub = hubQuery.data?.skillHub;
  const tabs = useMemo(() => (hub ? tabsFor(hub) : []), [hub]);

  if (!known) return <NotFoundPage />;

  const name = info?.name ?? skillName(skillId);
  const header = (
    <PageHeader
      title={name}
      icon={<SkillIcon skill={skillId} scale={2} alt="" />}
      actions={
        <>
          <LevelInput skillId={skillId} name={name} profile={profile} />
        </>
      }
      description={
        hub && <WikiLink href={hub.wikiTrainingUrl}>{name} training on the OSRS Wiki</WikiLink>
      }
    >
      <LevelSummary skillId={skillId} name={name} profile={profile} />
    </PageHeader>
  );

  if (!info) {
    if (skillsQuery.error) {
      return (
        <>
          {header}
          <ErrorState
            title={`The ${name} hub didn't load`}
            error={describeLoadError(skillsQuery.error)}
            onRetry={skillsQuery.refetch}
            retrying={skillsQuery.loading}
          />
        </>
      );
    }
    return <PageSkeleton />;
  }

  if (!info.hasHub) {
    return (
      <>
        {header}
        <EmptyState
          title={`The ${name} hub has not been generated`}
          description={
            <>
              <p>
                Hubs are generated one skill at a time from wiki data and a researched training
                guide. To generate this one:
              </p>
              <p className={classes.command}>
                <code>Ask Claude: add a {name} hub</code>
              </p>
            </>
          }
        />
      </>
    );
  }

  if (!hub) {
    return (
      <>
        {header}
        {hubQuery.error ? (
          <ErrorState
            title={`The ${name} hub didn't load`}
            error={describeLoadError(hubQuery.error)}
            onRetry={() => void hubQuery.refetch()}
            retrying={hubQuery.loading}
          />
        ) : (
          <Stack gap="md" aria-busy="true" aria-label={`Loading the ${name} hub`}>
            <Skeleton height={32} />
            <Skeleton height={240} />
          </Stack>
        )}
      </>
    );
  }

  const active = tabs.find((t) => t.id === (tab ?? 'overview'));
  if (!active) return <Navigate to={skillPath(skillId)} replace />;
  const Content = active.load ? lazyTab(active) : null;

  return (
    <>
      {header}
      <Tabs
        value={active.id}
        onChange={(v) => v && void navigate(skillPath(skillId, v))}
        keepMounted={false}
        variant="outline"
      >
        <Tabs.List aria-label={`${name} hub sections`}>
          {tabs.map((t) => (
            <Tabs.Tab key={t.id} value={t.id}>
              {t.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value={active.id} className={classes.panel}>
          <Suspense
            fallback={
              <Stack gap="md" aria-busy="true" aria-label="Loading tab">
                <Skeleton height={120} />
                <Skeleton height={240} />
              </Stack>
            }
          >
            {Content ? (
              <Content hub={hub} profile={profile} />
            ) : (
              <TabPlaceholder tab={active.label} skill={name} />
            )}
          </Suspense>
        </Tabs.Panel>
      </Tabs>
    </>
  );
}
