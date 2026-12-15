import type { SnapshotLoaders } from '../src/hub/hub.js';
import type {
  ActionsSnapshot,
  DiariesSnapshot,
  GuideSnapshot,
  HubConfig,
  MethodsSnapshot,
  MoneyMakersSnapshot,
  QuestsSnapshot,
} from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

export const HERBLORE_ACTIONS: ActionsSnapshot = {
  skill: 'herblore',
  syncedAt: '2026-12-01T00:00:00.000Z',
  sources: [{ label: 'recipe bucket', url: 'https://oldschool.runescape.wiki/api.php?bucket' }],
  actions: [
    {
      id: 'prayer-potion',
      name: 'Prayer potion(3)',
      category: 'Potions',
      level: 38,
      xp: 87.5,
      members: true,
      ticks: 2,
      inputs: [
        { item: 'Ranarr potion (unf)', itemId: 99, quantity: 1 },
        { item: 'Snape grass', itemId: 231, quantity: 1 },
      ],
      outputs: [{ item: 'Prayer potion(3)', itemId: 139, quantity: 1 }],
      tools: [],
      facilities: [],
      otherSkills: [],
      source: 'recipe',
      wikiPage: 'Prayer potion',
    },
    {
      id: 'guam-tar',
      name: 'Guam tar',
      category: 'Tar',
      level: 19,
      xp: null,
      members: true,
      ticks: null,
      inputs: [
        { item: 'Swamp tar', itemId: 1939, quantity: 15 },
        { item: 'Mystery herb', itemId: 424242, quantity: 1 },
      ],
      outputs: [{ item: 'Guam tar', itemId: 10142, quantity: 15 }],
      tools: ['Pestle and mortar'],
      facilities: [],
      otherSkills: [{ skill: 'crafting', level: 5, xp: 0 }],
      source: 'recipe',
      wikiPage: 'Guam tar (item)/Making #Tar',
    },
  ],
};

export const HERBLORE_HUB: HubConfig = {
  skill: 'herblore',
  variant: 'standard',
  uniqueTabs: [{ id: 'herb-runs', label: 'Herb runs' }],
  wikiTrainingPage: 'Herblore training',
};

export const HERBLORE_GUIDE: GuideSnapshot = {
  skill: 'herblore',
  writtenAt: '2026-11-20',
  tracks: {
    fast: [
      {
        fromLevel: 38,
        toLevel: 99,
        method: 'Prayer potions',
        requirements: ['Druidic Ritual'],
        xpPerHourLow: 200000,
        xpPerHourHigh: 220000,
        gpPerHour: -1500000,
        notes: 'Bank at the Grand Exchange.',
        estimated: true,
        sourceUrl: 'https://oldschool.runescape.wiki/w/Herblore_training',
      },
    ],
    afk: [],
    profit: [],
  },
};

export const SLAYER_METHODS: MethodsSnapshot = {
  skill: 'slayer',
  writtenAt: '2026-11-21',
  methods: [
    {
      id: 'burst-tasks',
      name: 'Bursting and barraging tasks',
      style: 'Burst (defensive)',
      trains: ['slayer', 'magic', 'hitpoints'],
      fromLevel: 70,
      requirements: ['Desert Treasure I'],
      xpPerHourLow: 60000,
      xpPerHourHigh: 90000,
      gpPerHour: null,
      attention: 'high',
      notes: 'Dust devils, nechryael, smoke devils.',
      estimated: true,
      sourceUrl: 'https://oldschool.runescape.wiki/w/Slayer_training',
    },
  ],
};

export const QUESTS: QuestsSnapshot = {
  syncedAt: '2026-12-02T00:00:00.000Z',
  sources: [{ label: 'quest bucket', url: 'https://oldschool.runescape.wiki/w/Quests/List' }],
  quests: [
    {
      name: 'Druidic Ritual',
      wikiPage: 'Druidic Ritual',
      difficulty: 'Novice',
      length: 'Short',
      members: true,
      questPoints: 4,
      skillReqs: [],
      questReqs: [],
      xpRewards: [{ skill: 'herblore', xp: 250 }],
    },
    {
      name: "Eadgar's Ruse",
      wikiPage: "Eadgar's Ruse",
      difficulty: 'Experienced',
      length: 'Medium',
      members: true,
      questPoints: 1,
      skillReqs: [{ skill: 'herblore', level: 31, boostable: true, ironmanOnly: false }],
      questReqs: ['Druidic Ritual', 'Troll Stronghold'],
      xpRewards: [{ skill: 'herblore', xp: 11000 }],
    },
    {
      name: "Cook's Assistant",
      wikiPage: "Cook's Assistant",
      difficulty: 'Novice',
      length: 'Very Short',
      members: false,
      questPoints: 1,
      skillReqs: [],
      questReqs: [],
      xpRewards: [{ skill: 'cooking', xp: 300 }],
    },
    {
      name: 'Song of the Elves',
      wikiPage: 'Song of the Elves',
      difficulty: 'Grandmaster',
      length: 'Very Long',
      members: true,
      questPoints: 4,
      skillReqs: [
        { skill: 'herblore', level: 70, boostable: false, ironmanOnly: false },
        { skill: 'mining', level: 70, boostable: false, ironmanOnly: false },
      ],
      questReqs: ["Mourning's End Part II"],
      xpRewards: [{ skill: 'agility', xp: 20000 }],
    },
  ],
};

export const DIARIES: DiariesSnapshot = {
  syncedAt: '2026-12-03T00:00:00.000Z',
  sources: [{ label: 'diary pages', url: 'https://oldschool.runescape.wiki/w/Achievement_Diary' }],
  tiers: [
    {
      area: 'Ardougne',
      tier: 'Hard',
      wikiPage: 'Ardougne Diary#Hard',
      skillReqs: [{ skill: 'mining', level: 52 }],
      questReqs: ['Monkey Madness I'],
    },
    {
      area: 'Kourend & Kebos',
      tier: 'Elite',
      wikiPage: 'Kourend & Kebos Diary',
      skillReqs: [
        { skill: 'herblore', level: 90 },
        { skill: 'mining', level: 38 },
      ],
      questReqs: [],
    },
  ],
};

export const MONEY_MAKERS: MoneyMakersSnapshot = {
  syncedAt: '2026-12-04T00:00:00.000Z',
  sources: [
    { label: 'money making guides', url: 'https://oldschool.runescape.wiki/w/Money_making_guide' },
  ],
  guides: [
    {
      name: 'Making prayer potions',
      wikiPage: 'Money making guide/Making prayer potions',
      category: 'Processing',
      intensity: 'Low',
      members: true,
      skills: ['herblore'],
      skillReqs: [{ skill: 'herblore', level: 38 }],
      inputs: [
        { item: 'Ranarr potion (unf)', itemId: 99, quantity: 2000 },
        { item: 'Snape grass', itemId: 231, quantity: 2000 },
      ],
      outputs: [{ item: 'Prayer potion(3)', itemId: 139, quantity: 2000 }],
      wikiGpPerHour: 111111,
    },
    {
      name: 'Cleaning mystery herbs',
      wikiPage: 'Money making guide/Cleaning herbs',
      category: 'Processing',
      intensity: 'High',
      members: true,
      skills: ['herblore'],
      skillReqs: [{ skill: 'herblore', level: 3 }],
      inputs: [{ item: 'Mystery herb', itemId: 424242, quantity: 5000 }],
      outputs: [],
      wikiGpPerHour: 222222,
    },
    {
      name: 'Mining runite ore',
      wikiPage: 'Money making guide/Mining runite ore',
      category: 'Collecting',
      intensity: 'Low',
      members: false,
      skills: ['mining'],
      skillReqs: [{ skill: 'mining', level: 85 }],
      inputs: [],
      outputs: [{ item: 'Runite ore', itemId: 451, quantity: 100 }],
      wikiGpPerHour: 333333,
    },
  ],
};

/** A small world: herblore fully generated, slayer with methods only, shared snapshots present. */
export const fixtureLoaders = (over: Partial<SnapshotLoaders> = {}): SnapshotLoaders =>
  emptyLoaders({
    loadActions: (s) => (s === 'herblore' ? HERBLORE_ACTIONS : null),
    loadHub: (s) => (s === 'herblore' ? HERBLORE_HUB : null),
    loadGuide: (s) => (s === 'herblore' ? HERBLORE_GUIDE : null),
    loadMethods: (s) => (s === 'slayer' ? SLAYER_METHODS : null),
    loadQuests: () => QUESTS,
    loadDiaries: async () => DIARIES,
    loadMoneyMakers: () => MONEY_MAKERS,
    listSnapshots: () => [
      { name: 'skills/herblore/actions', syncedAt: HERBLORE_ACTIONS.syncedAt, rows: 2 },
      { name: 'shared/quests', syncedAt: QUESTS.syncedAt, rows: 4 },
    ],
    ...over,
  });

/** Prices API v2 bodies matching the item ids above. 424242 is mapped but has never traded. */
export const PRICE_MAPPING = [
  { id: 99, name: 'Ranarr potion (unf)', members: true },
  { id: 231, name: 'Snape grass', members: true },
  { id: 139, name: 'Prayer potion(3)', members: true },
  { id: 1939, name: 'Swamp tar', members: true },
  { id: 10142, name: 'Guam tar', members: true },
  { id: 424242, name: 'Mystery herb', members: true },
  { id: 451, name: 'Runite ore', members: false },
];
export const PRICE_LATEST = {
  data: {
    99: { high: 7000, highTime: 10, low: 6900, lowTime: 11 },
    231: { high: 300, highTime: 10, low: 280, lowTime: 11 },
    139: { high: 8200, highTime: 10, low: 8000, lowTime: 11 },
    1939: { high: 4, highTime: 10, low: 3, lowTime: 11 },
    10142: { high: 60, highTime: 10, low: 50, lowTime: 11 },
    451: { high: 11000, highTime: 10, low: 10800, lowTime: 11 },
  },
};
