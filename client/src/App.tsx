import { useEffect, useState } from 'react';
import { Alert, Container, Loader, Stack, Tabs, Text } from '@mantine/core';
import { Header } from './components/Header';
import { usePlan } from './hooks/usePlan';
import { BoatsView } from './views/BoatsView';
import { CrewQuestsView } from './views/CrewQuestsView';
import { NowView } from './views/NowView';
import { PlanAheadView } from './views/PlanAheadView';
import { SettingsView } from './views/SettingsView';
import { ShoppingView } from './views/ShoppingView';

const TABS = [
  ['now', 'Now'],
  ['ahead', 'Plan ahead'],
  ['boats', 'Boats'],
  ['shopping', 'Shopping'],
  ['crew', 'Crew & quests'],
  ['settings', 'Settings'],
] as const;
type Tab = (typeof TABS)[number][0];

/** The tab lives in the URL hash so a view can be bookmarked. */
function useHashTab(): [Tab, (t: Tab) => void] {
  const read = () => {
    const h = window.location.hash.slice(1);
    return (TABS.some(([k]) => k === h) ? h : 'now') as Tab;
  };
  const [tab, setTab] = useState<Tab>(read);
  useEffect(() => {
    const on = () => setTab(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return [
    tab,
    (t) => {
      window.location.hash = t;
      setTab(t);
    },
  ];
}

export function App() {
  const [tab, setTab] = useHashTab();
  const { plan, error } = usePlan();

  const needsPlan = tab === 'now' || tab === 'boats' || tab === 'crew';
  return (
    <Container size="xl" py="md" px={{ base: 'xs', sm: 'md' }}>
      <Header />
      <Tabs value={tab} onChange={(v) => v && setTab(v as Tab)} keepMounted={false}>
        <Tabs.List mb="md">
          {TABS.map(([k, label]) => (
            <Tabs.Tab key={k} value={k}>
              {label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        {error && (
          <Alert color="blood" mb="md" title="Can't reach the server">
            <Text size="sm">
              {error.message}. Is the server running? Start everything with pnpm dev.
            </Text>
          </Alert>
        )}
        {needsPlan && !plan && !error && (
          <Stack align="center" py="xl">
            <Loader color="gold" />
          </Stack>
        )}
        {plan && (
          <>
            <Tabs.Panel value="now">
              <NowView plan={plan} />
            </Tabs.Panel>
            <Tabs.Panel value="boats">
              <BoatsView plan={plan} />
            </Tabs.Panel>
            <Tabs.Panel value="crew">
              <CrewQuestsView plan={plan} />
            </Tabs.Panel>
          </>
        )}
        <Tabs.Panel value="ahead">
          <PlanAheadView />
        </Tabs.Panel>
        <Tabs.Panel value="shopping">
          <ShoppingView />
        </Tabs.Panel>
        <Tabs.Panel value="settings">
          <SettingsView />
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}
