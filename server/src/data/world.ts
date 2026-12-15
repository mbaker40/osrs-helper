/** Crew, quests, pickups, unlocks, hazards and loadouts (OSRS Wiki, Dec 2026). */

export interface CrewDef {
  id: string;
  name: string;
  level: number;
  stats: string;
  location: string;
  /** Account keys that must be true, with labels. */
  needs: [string, string][];
  /** Minimum Tempoross subdues, if any. */
  tempoross?: number;
}

export const CREW: CrewDef[] = [
  {
    id: 'jobless',
    name: 'Jobless Jim',
    level: 40,
    stats: '2/1/3',
    location: 'Rusty Anchor Inn, Port Sarim',
    needs: [],
  },
  {
    id: 'siad',
    name: 'Ex-Captain Siad',
    level: 50,
    stats: '3/2/3',
    location: 'Desert Mining Camp, upstairs',
    needs: [['touristTrap', 'The Tourist Trap']],
  },
  {
    id: 'ada',
    name: 'Adventurer Ada',
    level: 55,
    stats: '3/2/1',
    location: 'The Pandemonium, near the bar',
    needs: [],
  },
  {
    id: 'jenkins',
    name: 'Cabin Boy Jenkins',
    level: 60,
    stats: '2/2/4',
    location: 'Wreck on Crandor, through the dungeon (wear a ghostspeak amulet)',
    needs: [
      ['dragonSlayerI', 'Dragon Slayer I'],
      ['restlessGhost', 'The Restless Ghost'],
    ],
  },
  {
    id: 'olga',
    name: 'Oarswoman Olga',
    level: 65,
    stats: '2/4/2',
    location: 'Burgh de Rott, west dock',
    needs: [['inAidOfTheMyreque', 'In Aid of the Myreque']],
  },
  {
    id: 'jittery',
    name: 'Jittery Jim',
    level: 70,
    stats: '1/4/1',
    location: 'Port Khazard, building with the anvil',
    needs: [],
  },
  {
    id: 'zarah',
    name: 'Bosun Zarah',
    level: 80,
    stats: '3/3/2',
    location: 'Etceteria, south dock',
    needs: [
      ['royalTrouble', 'Royal Trouble'],
      ['hardFremennikDiary', 'Hard Fremennik Diary'],
    ],
  },
  {
    id: 'jolly',
    name: 'Jolly Jim',
    level: 85,
    stats: '1/1/4',
    location: "Dead Man's Chest, Brimhaven",
    needs: [],
  },
  {
    id: 'virginia',
    name: 'Spotter Virginia',
    level: 90,
    stats: '4/2/2',
    location: 'Ruins of Unkah, east of the fishing shop',
    needs: [],
    tempoross: 100,
  },
  {
    id: 'jakob',
    name: 'Sailor Jakob',
    level: 95,
    stats: '4/1/1',
    location: 'Catherby dock',
    needs: [],
  },
];

export interface QuestDef {
  level: number;
  id: string;
  name: string;
  xp: number;
  notes: string;
  needs?: [string, string][];
}

export const QUESTS: QuestDef[] = [
  {
    level: 1,
    id: 'q-pandemonium',
    name: 'Pandemonium',
    xp: 400,
    notes: 'Unlocks Sailing and gives your raft.',
  },
  {
    level: 12,
    id: 'q-prying',
    name: 'Prying Times',
    xp: 800,
    notes: 'Smithing 30. Gives the crowbar for charting.',
  },
  {
    level: 22,
    id: 'q-current',
    name: 'Current Affairs',
    xp: 1400,
    notes: 'Gives the current duck for charting.',
  },
  {
    level: 40,
    id: 'q-crab',
    name: 'Crab Quest',
    xp: 10000,
    notes: 'Start by drinking the bottle on Dognose Island.',
  },
  {
    level: 45,
    id: 'q-tortugans',
    name: 'Troubled Tortugans',
    xp: 10000,
    notes: 'Opens the Great Conch docks, including the Summer Shore courier route.',
  },
  {
    level: 52,
    id: 'q-redreef',
    name: 'The Red Reef',
    xp: 15000,
    notes: "Bring a boat with cannons. Gives the bosun's workbench schematic.",
  },
  {
    level: 62,
    id: 'q-fallen',
    name: 'Fallen From Grace',
    xp: 12500,
    notes: "Use your raft or skiff (a sloop won't work). Boss: Mad Angel.",
  },
  {
    level: 65,
    id: 'q-graveyard',
    name: 'The Graveyard',
    xp: 35000,
    notes: 'Master quest; also gives 2 skill lamps.',
    needs: [['fremennikExiles', 'The Fremennik Exiles']],
  },
];

export interface PickupDef {
  level: number;
  id: string;
  label: string;
  needs?: [string, string][];
}

/** One-off unlocks worth ticking off: trial ranks, schematics and ales. */
export const PICKUPS: PickupDef[] = [
  { level: 30, id: 'tt1', label: 'Tempor Tantrum: Swordfish rank' },
  { level: 30, id: 'tt2', label: 'Tempor Tantrum: Shark rank (barrel stand + whirlpool surprise)' },
  { level: 30, id: 'tt3', label: 'Tempor Tantrum: Marlin rank' },
  { level: 42, id: 'sch1', label: 'Salvaging station schematic (Chinchompa Island lockbox)' },
  {
    level: 50,
    id: 'sch2',
    label: 'Ballistic attractor schematic (Ava)',
    needs: [['animalMagnetism', 'Animal Magnetism']],
  },
  {
    level: 51,
    id: 'sch3',
    label: "Gale catcher schematic (Anglers' Retreat lockbox; build at 79)",
  },
  { level: 51, id: 'ale2', label: "Trawler's trust ale (chart 50 seas)" },
  { level: 55, id: 'jj1', label: 'Jubbly Jive: Swordfish rank' },
  { level: 55, id: 'jj2', label: 'Jubbly Jive: Shark rank (captured wind mote)' },
  { level: 55, id: 'jj3', label: 'Jubbly Jive: Marlin rank' },
  {
    level: 72,
    id: 'gg1',
    label: 'Gwenith Glide: Swordfish rank',
    needs: [['regicide', 'Regicide']],
  },
  {
    level: 72,
    id: 'gg2',
    label: 'Gwenith Glide: Shark rank (heart of Ithell)',
    needs: [['regicide', 'Regicide']],
  },
  { level: 72, id: 'gg3', label: 'Gwenith Glide: Marlin rank', needs: [['regicide', 'Regicide']] },
  { level: 76, id: 'sch4', label: "Eternal brazier schematic (Buccaneers' Haven lockbox)" },
  { level: 78, id: 'ale1', label: "Horizon's lure ale (chart 70 seas)" },
];

/** Facilities that need a pickup first: facility id → pickup id. */
export const FACILITY_NEEDS_PICKUP: Record<string, string> = {
  keg: 'tt2',
  keg2: 'tt2',
  salv: 'sch1',
  attr: 'sch2',
  wind: 'jj2',
  gale: 'sch3',
  ext: 'gg2',
  braz: 'sch4',
  work: 'q-redreef',
};

export const UNLOCKS: Record<number, string[]> = {
  1: [
    'Raft; courier tasks; Port Sarim and The Pandemonium docks',
    "Captain's log and spyglass charting",
  ],
  5: ["Docks: Land's End, Hosidius", 'Lost wooden crates'],
  7: ['2 port tasks at once'],
  10: ['Dock: Musa Point'],
  12: ['Prying Times', 'Crowbar charting'],
  13: ['Chart Mudskipper Sound'],
  15: ['Skiff; 2 boats', 'Dock: Port Piscarilius', 'Small shipwrecks; bronze hook'],
  16: ['Range'],
  17: ['Iron helm'],
  18: ['Oak cargo hold', 'Dock: Rimmington'],
  20: ['Oak hull', 'Dock: Catherby'],
  21: ['Iron hook'],
  22: ['Current Affairs', 'Current duck charting', 'Iron keel'],
  24: ['Oak mast and linen sails (stormy seas)'],
  25: ['Dock: Brimhaven', 'Flags and trims', 'Lost oak crates'],
  26: ["Fisherman's shipwrecks"],
  27: ['Steel hook'],
  28: ['3 port tasks at once', 'Bronze cannon; boat combat', 'Dock: Ardougne'],
  29: ['Teak cargo hold'],
  30: ['The Tempor Tantrum', 'Bounty tasks', 'Dock: Port Khazard'],
  31: ['Teak hull'],
  33: ['Keg'],
  34: ['Dock: Witchaven'],
  35: ['Barracuda shipwrecks', 'Iron cannon'],
  36: ['Teak mast and canvas sails', 'Dock: Entrana'],
  37: ['Anchor'],
  38: ['Steel helm', 'Diving charting', 'Dock: Civitas illa Fortis'],
  39: ['Steel keel'],
  40: [
    '1 crew slot: Jobless Jim',
    'Inoculation station (fetid waters)',
    'Crab Quest',
    'Docks: Corsair Cove, Dognose Island',
    'Bounties: butterfly ray, hammerhead shark',
  ],
  42: ['Salvaging station', 'Docks: Cairn Isle, Chinchompa Island'],
  44: ['Mithril hook', 'Dock: Sunset Coast'],
  45: [
    'Troubled Tortugans',
    'Docks: The Summer Shore, The Little Pearl',
    'Bounties: frigatebird, stingray',
  ],
  46: ['Mahogany cargo hold', 'Docks: Aldarin, Vatrachos Island'],
  47: ['Steel cannon', 'Dock: The Onyx Crest'],
  48: ['Mahogany hull', 'Dock: Ruins of Unkah'],
  49: ['Dock: Shimmering Atoll'],
  50: [
    'Sloop; 3 boats',
    'Ex-Captain Siad',
    'Ballistic attractor',
    "Docks: Void Knights' Outpost, Port Roberts",
    'Bounties: albatross, pygmy kraken',
  ],
  51: ["Dock: Anglers' Retreat", "Trawler's trust ale"],
  52: ['The Red Reef', 'Mahogany mast and canvas sails', 'Dock: Red Rock'],
  53: ['Large shipwrecks', 'Wind catcher'],
  54: ['Mithril keel', "Dock: Minotaurs' Rest"],
  55: [
    'The Jubbly Jive',
    'Mithril helm (strong rapids)',
    'Teleport focus',
    '2 crew slots: Adventurer Ada',
    'Dock: Isle of Souls',
    'Bounty: tiger shark',
  ],
  56: ['4 port tasks at once', 'Rope trawling net, chum station', 'Dock: Isle of Bones'],
  57: ['Mithril cannon', 'Weather charting'],
  58: ['Dock: Laguna Aurorae'],
  59: ['Adamant hook'],
  60: ['Camphor cargo hold', 'Cabin Boy Jenkins', 'Dock: Charred Island', 'Bounty: manta ray'],
  61: ['Rename your boat', 'Dock: Tear of the Soul'],
  62: ['Fallen From Grace', 'Docks: Rellekka, Wyrmscraig', 'Bounty: narwhal'],
  63: ["Bosun's workbench", 'Dock: Wintumber Island'],
  64: ['Pirate shipwrecks', 'Dock: The Crown Jewel'],
  65: [
    'The Graveyard',
    'Linen net',
    'Oarswoman Olga',
    'Docks: Etceteria, The Graveyard',
    'Bounty: spined kraken',
  ],
  66: ['Adamant keel (crystal-flecked waters)', 'Docks: Port Tyras, Lledrith Island'],
  67: ['Camphor hull', 'Dock: Deepfin Point'],
  68: ['Camphor mast and canvas sails', 'Advanced chum station', 'Docks: Jatizso, Neitiznot'],
  69: ['Adamant cannon', "Dock: Rainbow's End"],
  70: ['3 crew slots: Jittery Jim', 'Fathom stone', 'Dock: Prifddinas', 'Lost mahogany crates'],
  72: ['The Gwenith Glide', 'Adamant helm (tangled kelp)', 'Dock: Sunbleak Island'],
  73: ['Mercenary shipwrecks', 'Crystal extractor', 'Dock: Ynysdail'],
  74: ['Rune hook', 'Dock: Waterbirth Island'],
  75: [
    'Greater teleport focus',
    'Dock: Piscatoris',
    'Bounties: armoured kraken, great white shark',
  ],
  76: ['Hemp net', "Docks: Lunar Isle, Buccaneers' Haven"],
  78: ['4 boats', 'Eternal brazier (icy seas)', "Horizon's lure ale; full charting possible"],
  79: ['Gale catcher', 'Dock: Drumstick Isle'],
  80: [
    'Fremennik shipwrecks',
    'Ironwood cargo hold, rune cannon',
    'Bosun Zarah',
    'Dock: Weiss',
    'Bounties: orca, vampyre and veiled kraken',
  ],
  81: ['Ironwood hull', 'Dock: Brittle Isle'],
  82: ['Chum spreader'],
  83: ['Ironwood mast and cotton sails'],
  84: ['5 port tasks at once', 'Cotton net'],
  85: ['Rune keel', '4 crew slots: Jolly Jim', 'Lost camphor crates'],
  86: ['Dragon hook'],
  87: ['Rune helm', 'Merchant shipwrecks', 'Dock: Grimstone'],
  89: ['Rosewood cargo hold'],
  90: ['Spotter Virginia'],
  91: ['5 boats', 'Fathom pearl'],
  92: ['Dragon cannon'],
  93: ['Rosewood hull'],
  94: ['Rosewood mast and cotton sails'],
  95: ['5 crew slots: Sailor Jakob', 'Lost ironwood crates'],
  96: ['Dragon helm'],
  97: ['Dragon keel'],
  99: ['Sailing cape'],
};

export interface HazardDef {
  name: string;
  where: string;
  protection: string;
  level: number;
  /** [part key, minimum tier] or a facility id. */
  part?: [string, number];
  facility?: string;
}

export const HAZARDS: HazardDef[] = [
  {
    name: 'Stormy seas',
    where: 'The Storm Tempor, Kharazi Strait',
    protection: 'Oak mast or better',
    level: 24,
    part: ['mast', 1],
  },
  {
    name: 'Fetid waters',
    where: 'Shrouded Ocean',
    protection: 'Inoculation station',
    level: 40,
    facility: 'inoc',
  },
  {
    name: 'Crystal-flecked waters',
    where: 'Western Ocean (elven ports)',
    protection: 'Adamant keel or better',
    level: 66,
    part: ['keel', 4],
  },
  {
    name: 'Tangled kelp',
    where: 'Shrouded Ocean, Southern Expanse',
    protection: 'Adamant helm or better',
    level: 72,
    part: ['helm', 4],
  },
  {
    name: 'Icy seas',
    where: 'Northern Ocean',
    protection: 'Eternal brazier',
    level: 78,
    facility: 'braz',
  },
  {
    name: 'Jagged reefs',
    where: 'Various',
    protection: 'Nothing protects against them; steer around',
    level: 999,
  },
];

/** Inventory notes per activity, kept to what the wiki actually says. */
export const LOADOUTS: Record<string, string[]> = {
  trials: [
    'Skiff only; the trial master dismisses your crew before you start.',
    'Gwenith Glide hazards can kill you, so bring some food.',
    'A crystal extractor beside the helm adds XP during laps (from 73).',
  ],
  salvaging: [
    'Keep your boost up: hooks need your Sailing level when used (prayer regeneration potions with Preserve, or a whirlpool surprise keg).',
    'Use salvaging worlds 596 or 597; busier worlds respawn wrecks faster.',
    'Leave room in the cargo hold; crew stop when it is full.',
  ],
  courier: [
    'Free inventory; crew with Deckhandiness 3+ carry 2 crates each.',
    'Earth, water and law runes for Summon Boat (56 Magic) if you have a teleport focus.',
  ],
  bounty: [
    'Crew fire only cannonballs in the cargo hold; keep better ones in your inventory for your own cannon.',
    "Repair kits in the hold for the bosun's workbench.",
    'Ranged gear helps your own cannon damage.',
  ],
  trawling: [
    'Fishing bait for the chum station.',
    'Nets switch off after 5 minutes without input.',
  ],
  charting: [
    'Charting tools (spyglass, crowbar, current duck, diving gear) come out of the cargo hold.',
  ],
};
