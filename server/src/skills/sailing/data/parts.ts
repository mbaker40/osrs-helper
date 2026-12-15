/**
 * Boat parts and facilities. Levels and materials are from the OSRS Wiki (checked Dec 2026).
 * Item names are written as they appear on the Grand Exchange so prices can be looked up;
 * `pnpm check-data` reports any name the prices API doesn't recognise.
 */

export type BoatType = 'raft' | 'skiff' | 'sloop';
export interface Mat {
  item: string;
  quantity: number;
}
export interface TierDef {
  name: string;
  sailing: number;
  construction: number;
}
export interface PartDef {
  label: string;
  info: string;
  tiers: TierDef[];
  materials: (tier: number, boat: BoatType) => Mat[];
  /** Extra non-purchasable requirements per tier index. */
  notes?: Record<number, string>;
}

const PLANK = [
  'Plank',
  'Oak plank',
  'Teak plank',
  'Mahogany plank',
  'Camphor plank',
  'Ironwood plank',
  'Rosewood plank',
];
const LOGS = [
  'Logs',
  'Oak logs',
  'Teak logs',
  'Mahogany logs',
  'Camphor logs',
  'Ironwood logs',
  'Rosewood logs',
];
const NAILS = [
  'Bronze nails',
  'Iron nails',
  'Steel nails',
  'Mithril nails',
  'Adamantite nails',
  'Rune nails',
  'Dragon nails',
];
const BAR = [
  'Bronze bar',
  'Iron bar',
  'Steel bar',
  'Mithril bar',
  'Adamantite bar',
  'Runite bar',
  'Dragon metal sheet',
];
const CLOTH = [
  'Bolt of linen',
  'Bolt of linen',
  'Bolt of canvas',
  'Bolt of canvas',
  'Bolt of canvas',
  'Bolt of cotton',
  'Bolt of cotton',
];

const WOOD_WORD = ['Wooden', 'Oak', 'Teak', 'Mahogany', 'Camphor', 'Ironwood', 'Rosewood'];
const METAL_WORD = ['Bronze', 'Iron', 'Steel', 'Mithril', 'Adamant', 'Rune', 'Dragon'];
const at = (list: string[], i: number) => list[i] ?? list[list.length - 1]!;
const m = (item: string, quantity: number): Mat => ({ item, quantity });
/** Lead bars from teak/steel tier up to camphor/adamant; cupronickel at ironwood/rune and up. */
const secondary = (i: number, qty: number): Mat[] =>
  i < 2 ? [] : [m(i >= 5 ? 'Cupronickel bar' : 'Lead bar', qty)];

export const PARTS: Record<string, PartDef> = {
  hull: {
    label: 'Hull',
    info: 'Speed and HP. Teak, camphor and rosewood each raise base speed; ironwood is no faster than camphor.',
    tiers: [
      { name: 'Wooden', sailing: 1, construction: 1 },
      { name: 'Oak', sailing: 20, construction: 8 },
      { name: 'Teak', sailing: 31, construction: 23 },
      { name: 'Mahogany', sailing: 48, construction: 41 },
      { name: 'Camphor', sailing: 67, construction: 59 },
      { name: 'Ironwood', sailing: 81, construction: 75 },
      { name: 'Rosewood', sailing: 93, construction: 84 },
    ],
    materials: (i, b) =>
      b === 'raft'
        ? [m(at(LOGS, i), 10), m('Rope', 6), m('Swamp tar', 10), ...secondary(i, 5)]
        : b === 'skiff'
          ? [
              m(`${WOOD_WORD[i]} hull parts`, 10),
              m(at(NAILS, i), 300),
              m('Swamp tar', 20),
              ...secondary(i, 5),
            ]
          : [
              m(`Large ${WOOD_WORD[i]!.toLowerCase()} hull parts`, 16),
              m(at(NAILS, i), 600),
              m('Swamp tar', 25),
              ...secondary(i, 5),
            ],
  },
  helm: {
    label: 'Helm',
    info: 'Rapids: iron and steel handle gentle rapids, mithril strong, rune powerful. Adamant and up ignore tangled kelp.',
    tiers: [
      { name: 'Bronze', sailing: 1, construction: 1 },
      { name: 'Iron', sailing: 17, construction: 14 },
      { name: 'Steel', sailing: 38, construction: 30 },
      { name: 'Mithril', sailing: 55, construction: 47 },
      { name: 'Adamant', sailing: 72, construction: 59 },
      { name: 'Rune', sailing: 87, construction: 81 },
      { name: 'Dragon', sailing: 96, construction: 86 },
    ],
    materials: (i, b) => {
      const [p, bars] = b === 'raft' ? [2, 4] : b === 'skiff' ? [3, 6] : [4, 8];
      return [m(at(PLANK, i), p), m(at(BAR, i), bars)];
    },
  },
  keel: {
    label: 'Keel',
    info: 'HP and armour. Adamant and up let you enter crystal-flecked waters.',
    tiers: [
      { name: 'Bronze', sailing: 1, construction: 1 },
      { name: 'Iron', sailing: 22, construction: 17 },
      { name: 'Steel', sailing: 39, construction: 32 },
      { name: 'Mithril', sailing: 54, construction: 50 },
      { name: 'Adamant', sailing: 66, construction: 62 },
      { name: 'Rune', sailing: 85, construction: 78 },
      { name: 'Dragon', sailing: 97, construction: 87 },
    ],
    // Skiffs take 10 keel parts, sloops 16 large keel parts (expanded to bars for shopping).
    materials: (i, b) => [
      m(
        `${b === 'sloop' ? 'Large ' + METAL_WORD[i]!.toLowerCase() : METAL_WORD[i]} keel parts`,
        b === 'sloop' ? 16 : 10,
      ),
      ...secondary(i, 5),
    ],
  },
  mast: {
    label: 'Mast and sails',
    info: 'Acceleration, wind-boost length and XP per trim. Oak and up protect against stormy seas; camphor and up give full storm resistance.',
    tiers: [
      { name: 'Wooden mast, linen sails', sailing: 1, construction: 1 },
      { name: 'Oak mast, linen sails', sailing: 24, construction: 11 },
      { name: 'Teak mast, canvas sails', sailing: 36, construction: 26 },
      { name: 'Mahogany mast, canvas sails', sailing: 52, construction: 45 },
      { name: 'Camphor mast, canvas sails', sailing: 68, construction: 60 },
      { name: 'Ironwood mast, cotton sails', sailing: 83, construction: 77 },
      { name: 'Rosewood mast, cotton sails', sailing: 94, construction: 85 },
    ],
    materials: (i, b) => {
      const [logs, nails, bolts] =
        b === 'raft' ? [5, 20, 5] : b === 'skiff' ? [10, 40, 5] : [15, 60, 10];
      return [m(at(LOGS, i), logs), m(at(NAILS, i), nails), m(at(CLOTH, i), bolts)];
    },
  },
  hold: {
    label: 'Cargo hold',
    info: 'Holds salvage, crates, charting tools, repair kits, fish and cannonballs.',
    tiers: [
      { name: 'Basic', sailing: 1, construction: 1 },
      { name: 'Oak', sailing: 18, construction: 11 },
      { name: 'Teak', sailing: 29, construction: 21 },
      { name: 'Mahogany', sailing: 46, construction: 41 },
      { name: 'Camphor', sailing: 60, construction: 53 },
      { name: 'Ironwood', sailing: 80, construction: 77 },
      { name: 'Rosewood', sailing: 89, construction: 84 },
    ],
    materials: (i) => [m(at(PLANK, i), 8), m(at(NAILS, i), 32), ...secondary(i, 3)],
  },
  hook: {
    label: 'Salvaging hook',
    info: 'Higher tiers find more salvage. Crew need Deckhandiness 1 up to steel, 2 for mithril and adamant, 3 for rune, 4 for dragon.',
    tiers: [
      { name: 'Bronze', sailing: 15, construction: 1 },
      { name: 'Iron', sailing: 21, construction: 9 },
      { name: 'Steel', sailing: 27, construction: 18 },
      { name: 'Mithril', sailing: 44, construction: 30 },
      { name: 'Adamant', sailing: 59, construction: 52 },
      { name: 'Rune', sailing: 74, construction: 66 },
      { name: 'Dragon', sailing: 86, construction: 78 },
    ],
    materials: (i) => [
      m(at(PLANK, i), 4),
      m(at(NAILS, i), 16),
      m(at(BAR, i), 6),
      m('Rope', 1),
      ...(i >= 2 && i <= 4 ? [m('Lead bar', 3)] : []),
      ...(i === 5 ? [m('Lead bar', 4), m('Cupronickel bar', 4)] : []),
      ...(i === 6 ? [m('Cupronickel bar', 4), m('Broken dragon hook', 1)] : []),
    ],
    notes: { 6: 'The broken dragon hook is a salvage drop.' },
  },
  cannon: {
    label: 'Cannon',
    info: 'Crew need Privateering 2 for iron and steel, 3 for mithril and adamant, 4 for rune and dragon.',
    tiers: [
      { name: 'Bronze', sailing: 28, construction: 21 },
      { name: 'Iron', sailing: 35, construction: 28 },
      { name: 'Steel', sailing: 47, construction: 39 },
      { name: 'Mithril', sailing: 57, construction: 50 },
      { name: 'Adamant', sailing: 69, construction: 61 },
      { name: 'Rune', sailing: 80, construction: 76 },
      { name: 'Dragon', sailing: 92, construction: 84 },
    ],
    materials: (i) => [
      m(at(PLANK, i), 4),
      m(at(NAILS, i), 16),
      m(at(BAR, i), 8),
      ...(i === 6 ? [m('Dragon cannon barrel', 1)] : []),
    ],
  },
  net: {
    label: 'Trawling net',
    info: 'More fish per catch and deeper shoals. Rope: shallow only. Linen: shallow and moderate. Hemp and cotton: all depths.',
    tiers: [
      { name: 'Rope', sailing: 56, construction: 45 },
      { name: 'Linen', sailing: 65, construction: 61 },
      { name: 'Hemp', sailing: 76, construction: 65 },
      { name: 'Cotton', sailing: 84, construction: 73 },
    ],
    materials: (i) =>
      [
        [m('Rope', 7), m('Teak plank', 4), m('Steel bar', 4), m('Lead bar', 2)],
        [
          m('Linen yarn', 6),
          m('Mahogany plank', 4),
          m('Rope', 1),
          m('Mithril bar', 4),
          m('Lead bar', 2),
        ],
        [
          m('Hemp yarn', 6),
          m('Camphor plank', 4),
          m('Rope', 1),
          m('Adamantite bar', 4),
          m('Cupronickel bar', 2),
          m('Ray barbs', 4),
        ],
        [
          m('Cotton yarn', 6),
          m('Ironwood plank', 4),
          m('Rope', 1),
          m('Runite bar', 4),
          m('Cupronickel bar', 2),
          m('Ray barbs', 8),
        ],
      ][i] ?? [],
  },
};

export interface FacilityDef {
  label: string;
  sailing: number;
  construction: number;
  info: string;
  materials: Mat[];
  notes?: string;
  /** Hidden once this facility is buildable (it replaces this one). */
  replacedBy?: string;
}

export const FACILITIES: Record<string, FacilityDef> = {
  range: {
    label: 'Range',
    sailing: 16,
    construction: 6,
    info: 'Cook at sea.',
    materials: [m('Steel bar', 4), m('Charcoal', 2), m('Tinderbox', 1)],
  },
  keg: {
    label: 'Keg',
    sailing: 33,
    construction: 25,
    info: "Holds 25 of one ale for a passive effect. Whirlpool surprise: invisible +2 Sailing, and crew count as at least Helmsmanship 2 and Deckhandiness 2. Horizon's lure: +2.5% Sailing XP.",
    materials: [m('Oak plank', 5), m('Iron nails', 20)],
    notes: 'Barrel stand from the Tempor Tantrum Shark rank (not used up), then 25 ales.',
  },
  keg2: {
    label: 'Second keg',
    sailing: 33,
    construction: 25,
    info: "Run whirlpool surprise and horizon's lure together.",
    materials: [m('Oak plank', 5), m('Iron nails', 20)],
    notes: 'Barrel stand, then 25 ales.',
  },
  inoc: {
    label: 'Inoculation station',
    sailing: 40,
    construction: 37,
    info: 'Lets you sail fetid waters. Needed for the Jubbly Jive.',
    materials: [m('Teak plank', 8), m('Steel nails', 32), m("Relicym's balm(4)", 6)],
  },
  salv: {
    label: 'Salvaging station',
    sailing: 42,
    construction: 34,
    info: 'Sort salvage at sea, so you never have to go back to port.',
    materials: [m('Teak plank', 4), m('Steel nails', 16)],
    notes: 'Schematic from the lockbox on Chinchompa Island (needs real 42 Sailing).',
  },
  attr: {
    label: 'Ballistic attractor',
    sailing: 50,
    construction: 44,
    info: 'Gets back 60% of cannonballs fired.',
    materials: [
      m('Mahogany plank', 10),
      m('Water rune', 5000),
      m('Law rune', 1000),
      m('Lead bar', 5),
      m('Steel bar', 5),
    ],
    notes: 'Schematic from Ava (needs Animal Magnetism).',
  },
  wind: {
    label: 'Wind catcher',
    sailing: 53,
    construction: 47,
    info: 'Stores 2 wind motes; each release gives a speed burst and 40 XP. Effectively required for the Gwenith Glide.',
    materials: [
      m('Teak plank', 4),
      m('Steel nails', 16),
      m('Steel bar', 8),
      m('Lead bar', 4),
      m('Air rune', 10000),
    ],
    notes: 'Captured wind mote (Jubbly Jive Shark rank).',
    replacedBy: 'gale',
  },
  tpf: {
    label: 'Teleport focus',
    sailing: 55,
    construction: 49,
    info: 'Summon Boat (56 Magic) brings the boat to you.',
    materials: [
      m('Mahogany plank', 8),
      m('Mithril nails', 32),
      m('Lead bar', 4),
      m('Magic stone', 1),
    ],
    replacedBy: 'gtp',
  },
  work: {
    label: "Bosun's workbench",
    sailing: 63,
    construction: 54,
    info: 'A crewmate repairs the boat automatically using repair kits from the hold.',
    materials: [m('Camphor plank', 6), m('Adamantite nails', 24), m('Lead bar', 5)],
    notes: 'Schematic from The Red Reef.',
  },
  chum: {
    label: 'Advanced chum station',
    sailing: 68,
    construction: 61,
    info: 'Spreads bait for extra fish and can use fine offcuts. Needs 68 Fishing.',
    materials: [
      m('Camphor plank', 10),
      m('Adamantite nails', 40),
      m('Steel bar', 2),
      m('Fishing bait', 1000),
      m('Knife', 1),
    ],
    replacedBy: 'spr',
  },
  fath: {
    label: 'Fathom stone',
    sailing: 70,
    construction: 62,
    info: 'Shows the compass direction of a shoal.',
    materials: [
      m('Camphor plank', 10),
      m('Adamantite nails', 40),
      m('Molten glass', 4),
      m('Cupronickel bar', 2),
    ],
    replacedBy: 'pearl',
  },
  ext: {
    label: 'Crystal extractor',
    sailing: 73,
    construction: 67,
    info: 'Harvest a mote about every minute for 250 XP, roughly 10k XP/hr extra. On a skiff it must sit in the slot beside the helm.',
    materials: [m('Ironwood plank', 6), m('Cupronickel bar', 5), m('Magic stone', 2)],
    notes: 'Heart of Ithell (Gwenith Glide Shark rank).',
  },
  gtp: {
    label: 'Greater teleport focus',
    sailing: 75,
    construction: 69,
    info: 'Adds Teleport to Boat (67 Magic) and the Sailing cape teleport.',
    materials: [
      m('Ironwood plank', 8),
      m('Rune nails', 32),
      m('Cupronickel bar', 4),
      m('Magic stone', 2),
      m('Bottled storm', 1),
    ],
  },
  braz: {
    label: 'Eternal brazier',
    sailing: 78,
    construction: 72,
    info: 'Lets you sail the icy seas of the Northern Ocean.',
    materials: [
      m('Ironwood plank', 4),
      m('Rune nails', 16),
      m('Runite bar', 6),
      m('Cupronickel bar', 6),
      m('Te salt', 250),
      m('Efh salt', 250),
      m('Urt salt', 250),
    ],
    notes: "Schematic from the lockbox on Buccaneers' Haven (needs real 76 Sailing).",
  },
  gale: {
    label: 'Gale catcher',
    sailing: 79,
    construction: 70,
    info: 'Replaces the wind catcher: 3 motes, 70 XP each.',
    materials: [
      m('Camphor plank', 4),
      m('Adamantite nails', 16),
      m('Adamantite bar', 8),
      m('Cupronickel bar', 4),
      m('Air rune', 25000),
      m('Swift albatross feather', 5),
    ],
    notes:
      "Schematic from the lockbox on Anglers' Retreat (needs real 51 Sailing), plus a captured wind mote.",
  },
  spr: {
    label: 'Chum spreader',
    sailing: 82,
    construction: 74,
    info: 'Replaces the advanced chum station; cuts 4 fish per tick.',
    materials: [
      m('Ironwood plank', 10),
      m('Rune nails', 40),
      m('Cupronickel bar', 5),
      m('Fishing bait', 10000),
      m('Narwhal horn knife', 1),
    ],
  },
  pearl: {
    label: 'Fathom pearl',
    sailing: 91,
    construction: 83,
    info: 'Replaces the fathom stone with a minimap arrow to the shoal.',
    materials: [
      m('Rosewood plank', 10),
      m('Dragon nails', 40),
      m('Dragon metal sheet', 2),
      m('Echo pearl', 1),
    ],
  },
};
