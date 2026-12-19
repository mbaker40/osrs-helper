/** The app's pages, shared by the sidebar and the command palette. Skills come from the server. */
export interface NavPage {
  to: string;
  label: string;
  /** Match the path exactly (only for "/"). */
  end?: boolean;
  /** Sub-paths that are pages of their own, so this entry is not current on them. */
  exclude?: string[];
  /** Extra words the command palette matches on. */
  keywords?: string[];
}

export interface NavSection {
  title: string;
  pages: NavPage[];
}

export const PLAYER_SECTION: NavSection = {
  title: 'Player',
  pages: [
    { to: '/', label: 'Overview', end: true, keywords: ['home', 'levels', 'stats'] },
    {
      to: '/player/next',
      label: 'What next',
      keywords: ['afk', 'active', 'money making', 'farm run', 'bird houses', 'recommend', 'timers'],
    },
    { to: '/player/max', label: 'Path to max', keywords: ['99', 'maxing', 'goals'] },
    { to: '/player/quests', label: 'Quests & diaries', keywords: ['achievement', 'quest cape'] },
    {
      to: '/player/activities',
      label: 'Bosses & activities',
      keywords: ['kc', 'clues', 'minigames'],
    },
  ],
};

export const GE_SECTION: NavSection = {
  title: 'Grand Exchange',
  pages: [
    {
      to: '/ge',
      label: 'Item prices',
      keywords: ['ge', 'grand exchange', 'market'],
      exclude: ['/ge/bot-watch', '/ge/jumps', '/ge/watchlist'],
    },
    {
      to: '/ge/watchlist',
      label: 'Watchlist',
      keywords: ['invest', 'investment', 'buy', 'opportunities', 'seasonal', 'flipping', 'score'],
    },
    {
      to: '/ge/jumps',
      label: 'Price jumps',
      keywords: ['spikes', 'rising', 'crash', 'flipping', 'movers', 'why', 'news', 'ban wave'],
    },
    {
      to: '/ge/bot-watch',
      label: 'Bot watch',
      keywords: ['bots', 'botting', 'drops', 'investment', 'falling prices'],
    },
  ],
};

export const TOOLS_SECTION: NavSection = {
  title: 'Tools',
  pages: [
    { to: '/settings', label: 'Settings', keywords: ['profiles', 'backup', 'restore', 'data'] },
  ],
};

export const SKILL_CATEGORIES = [
  { id: 'COMBAT', label: 'Combat' },
  { id: 'GATHERING', label: 'Gathering' },
  { id: 'ARTISAN', label: 'Artisan' },
  { id: 'SUPPORT', label: 'Support' },
] as const;

export const skillPath = (skillId: string, tab?: string) =>
  tab && tab !== 'overview' ? `/skills/${skillId}/${tab}` : `/skills/${skillId}`;

export const itemPath = (itemId: number) => `/ge/item/${itemId}`;
/** Bot watch detail page for one NPC or gathering activity (ids are wiki page names). */
export const botSourcePath = (kind: 'NPC' | 'ACTIVITY', id: string) =>
  `/ge/bot-watch/${kind === 'NPC' ? 'npc' : 'activity'}/${encodeURIComponent(id)}`;

const under = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

/** Whether a nav entry is the current page: its path or below, minus its excluded sub-paths. */
export function isCurrentPage(page: NavPage, pathname: string): boolean {
  if (page.end) return pathname === page.to;
  return under(pathname, page.to) && !(page.exclude ?? []).some((x) => under(pathname, x));
}
