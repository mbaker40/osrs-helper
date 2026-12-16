import { Navigate, useNavigate, useParams } from 'react-router';
import { Skeleton, Stack, Tabs } from '@mantine/core';
import { describeLoadError, ErrorState, PageHeader } from '../components';
import { useActiveProfile } from '../state/store';
import { GoalsTab } from './whatNext/GoalsTab';
import { MoneyTab } from './whatNext/MoneyTab';
import { RunsTab } from './whatNext/RunsTab';
import { SkillTab } from './whatNext/SkillTab';
import { usePlanner } from './whatNext/usePlanner';
import classes from './whatNext/WhatNext.module.css';

const TABS = [
  { id: 'active', label: 'Active' },
  { id: 'afk', label: 'AFK' },
  { id: 'money', label: 'Money' },
  { id: 'runs', label: 'Runs' },
  { id: 'goals', label: 'Goals' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export const whatNextPath = (tab?: TabId) =>
  tab && tab !== 'active' ? `/player/next/${tab}` : '/player/next';

/**
 * /player/next/:tab? — what to do next, ranked against the active profile's levels, ticked
 * quests and diaries, and goals. The tab is the URL segment so every tab is bookmarkable.
 */
export function WhatNextPage() {
  const { tab = 'active' } = useParams();
  const navigate = useNavigate();
  const profile = useActiveProfile();
  const planner = usePlanner(profile);
  const active = TABS.find((t) => t.id === tab);
  if (!active) return <Navigate to={whatNextPath()} replace />;
  const strategy = profile.whatNext?.strategy ?? 'goals';

  let content;
  if (planner.error && !planner.data) {
    content = (
      <ErrorState
        title="Recommendations didn’t load"
        error={describeLoadError(planner.error)}
        onRetry={planner.refetch}
        retrying={planner.loading}
      />
    );
  } else if (!planner.data) {
    content = (
      <Stack gap="md" aria-busy="true" aria-label="Loading recommendations">
        <Skeleton height={160} />
        <Skeleton height={240} />
      </Stack>
    );
  } else if (active.id === 'active' || active.id === 'afk') {
    content = (
      <SkillTab
        mode={active.id}
        data={planner.data}
        player={planner.player}
        strategy={strategy}
        profile={profile}
      />
    );
  } else if (active.id === 'money') {
    content = <MoneyTab data={planner.data} player={planner.player} />;
  } else if (active.id === 'runs') {
    content = <RunsTab data={planner.data} player={planner.player} profile={profile} />;
  } else {
    content = <GoalsTab data={planner.data} player={planner.player} profile={profile} />;
  }

  return (
    <>
      <PageHeader
        title="What next"
        description={`What to do next with ${profile.username || 'this profile'}: an active session, something AFK beside work, money, timed runs or a bigger goal.`}
      />
      <Tabs
        value={active.id}
        onChange={(v) => v && void navigate(whatNextPath(v as TabId))}
        keepMounted={false}
        variant="outline"
      >
        <Tabs.List aria-label="What next sections">
          {TABS.map((t) => (
            <Tabs.Tab key={t.id} value={t.id}>
              {t.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value={active.id} className={classes.panel}>
          {content}
        </Tabs.Panel>
      </Tabs>
    </>
  );
}
