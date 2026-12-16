import { createBrowserRouter } from 'react-router';
import { SkillHubPage } from '../hubs/SkillHubPage';
import { ActivitiesPage } from '../pages/ActivitiesPage';
import { BotWatchPage } from '../pages/BotWatchPage';
import { BotWatchSourcePage } from '../pages/BotWatchSourcePage';
import { GeItemPage } from '../pages/GeItemPage';
import { GePage } from '../pages/GePage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { OverviewPage } from '../pages/OverviewPage';
import { PathToMaxPage } from '../pages/PathToMaxPage';
import { QuestsPage } from '../pages/QuestsPage';
import { SettingsPage } from '../pages/SettingsPage';
import { RootLayout } from './RootLayout';
import { RouteError } from './RouteError';

/**
 * Routes. To add a page: create it in src/pages (start with a PageHeader, which sets the h1 and
 * the document title), add it here, and list it in navigation.ts so the sidebar and the command
 * palette pick it up.
 */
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
          { path: 'player/max', element: <PathToMaxPage /> },
          { path: 'player/quests', element: <QuestsPage /> },
          { path: 'player/activities', element: <ActivitiesPage /> },
          { path: 'skills/:skillId/:tab?', element: <SkillHubPage /> },
          { path: 'ge', element: <GePage /> },
          { path: 'ge/bot-watch', element: <BotWatchPage /> },
          { path: 'ge/bot-watch/:kind/:id', element: <BotWatchSourcePage /> },
          { path: 'ge/item/:itemId', element: <GeItemPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
