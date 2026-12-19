import { lazy, type ComponentType } from 'react';
import { createBrowserRouter } from 'react-router';
import { NotFoundPage } from '../pages/NotFoundPage';
import { RootLayout } from './RootLayout';
import { RouteError } from './RouteError';

/**
 * Routes. To add a page: create it in src/pages (start with a PageHeader, which sets the h1 and
 * the document title), add it here, and list it in navigation.ts so the sidebar and the command
 * palette pick it up.
 *
 * Pages load on demand, so the entry chunk holds only the shell; RootLayout's Suspense boundary
 * shows PageSkeleton while a page's chunk downloads. NotFoundPage is tiny and stays eager.
 */
function page<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  return lazy(async () => ({ default: (await load())[name] as ComponentType }));
}

const OverviewPage = page(() => import('../pages/OverviewPage'), 'OverviewPage');
const WhatNextPage = page(() => import('../pages/WhatNextPage'), 'WhatNextPage');
const PathToMaxPage = page(() => import('../pages/PathToMaxPage'), 'PathToMaxPage');
const QuestsPage = page(() => import('../pages/QuestsPage'), 'QuestsPage');
const ActivitiesPage = page(() => import('../pages/ActivitiesPage'), 'ActivitiesPage');
const SkillHubPage = page(() => import('../hubs/SkillHubPage'), 'SkillHubPage');
const GePage = page(() => import('../pages/GePage'), 'GePage');
const BotWatchPage = page(() => import('../pages/BotWatchPage'), 'BotWatchPage');
const PriceJumpsPage = page(() => import('../pages/PriceJumpsPage'), 'PriceJumpsPage');
const WatchlistPage = page(() => import('../pages/WatchlistPage'), 'WatchlistPage');
const BotWatchSourcePage = page(() => import('../pages/BotWatchSourcePage'), 'BotWatchSourcePage');
const GeItemPage = page(() => import('../pages/GeItemPage'), 'GeItemPage');
const SettingsPage = page(() => import('../pages/SettingsPage'), 'SettingsPage');

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    // Only reached if the shell itself fails; page errors are caught by the boundary below.
    errorElement: <RouteError standalone />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <OverviewPage /> },
          { path: 'player/next/:tab?', element: <WhatNextPage /> },
          { path: 'player/max', element: <PathToMaxPage /> },
          { path: 'player/quests', element: <QuestsPage /> },
          { path: 'player/activities', element: <ActivitiesPage /> },
          { path: 'skills/:skillId/:tab?', element: <SkillHubPage /> },
          { path: 'ge', element: <GePage /> },
          { path: 'ge/bot-watch', element: <BotWatchPage /> },
          { path: 'ge/jumps', element: <PriceJumpsPage /> },
          { path: 'ge/watchlist', element: <WatchlistPage /> },
          { path: 'ge/bot-watch/:kind/:id', element: <BotWatchSourcePage /> },
          { path: 'ge/item/:itemId', element: <GeItemPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
