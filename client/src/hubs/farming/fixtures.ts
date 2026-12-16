/** Small crops and patches for the tests beside this file. Numbers are the Wiki's. */
import { NO_REQS, type Player } from './access';
import type { Crop } from './crops';
import type { Patch, RunData, Transport } from './runSetup';

export const price = (high: number) => ({ itemId: 1, high });

export const crop = (over: Partial<Crop> = {}): Crop => ({
  id: 'oak',
  name: 'Oak',
  type: 'tree',
  level: 15,
  seed: 'Acorn',
  seedsPerPatch: 1,
  sapling: 'Oak sapling',
  payment: [{ item: 'Tomatoes(5)', quantity: 1, price: price(100) }],
  protectionNote: '',
  protectedBy: [],
  plantXp: 14,
  checkXp: 467.3,
  harvestXp: null,
  harvestCount: null,
  growthStages: 4,
  stageMinutes: 40,
  produce: 'Oak logs',
  wikiUrl: '',
  seedPrice: price(50),
  saplingPrice: price(300),
  producePrice: null,
  ...over,
});

export const WILLOW = crop({
  id: 'willow',
  name: 'Willow',
  level: 30,
  seed: 'Willow seed',
  sapling: 'Willow sapling',
  payment: [{ item: 'Apples(5)', quantity: 1, price: price(700) }],
  plantXp: 25,
  checkXp: 1456.5,
  growthStages: 6,
});
export const APPLE = crop({
  id: 'apple',
  name: 'Apple',
  type: 'fruit-tree',
  level: 27,
  seed: 'Apple tree seed',
  sapling: 'Apple sapling',
  payment: [{ item: 'Sweetcorn', quantity: 9, price: price(10) }],
  plantXp: 22,
  checkXp: 1199.5,
  harvestXp: 8.5,
  harvestCount: 6,
  growthStages: 6,
  stageMinutes: 160,
});
const herb = { type: 'herb', sapling: null, saplingPrice: null, payment: [], checkXp: null };
export const GUAM = crop({
  ...herb,
  id: 'guam',
  name: 'Guam',
  level: 9,
  seed: 'Guam seed',
  plantXp: 11,
  harvestXp: 12.5,
  harvestCount: 8,
  stageMinutes: 20,
  seedPrice: price(10),
  producePrice: { itemId: 2, low: 500 },
});
export const RANARR = crop({
  ...herb,
  id: 'ranarr',
  name: 'Ranarr',
  level: 32,
  seed: 'Ranarr seed',
  plantXp: 27,
  harvestXp: 30.5,
  harvestCount: 8,
  stageMinutes: 20,
  seedPrice: price(40000),
  producePrice: { itemId: 3, low: 5000 },
});

export const way = (text: string, over: Partial<Transport> = {}): Transport => ({
  text,
  items: [],
  spell: null,
  networks: [],
  requirements: NO_REQS,
  ...over,
});
export const patch = (id: string, type: string, over: Partial<Patch> = {}): Patch => ({
  id,
  type,
  typeName: type,
  location: id,
  count: 1,
  gardener: null,
  plantLevel: 9,
  requirements: NO_REQS,
  transport: [],
  bonuses: [],
  wikiUrl: '',
  ...over,
});

const run = (id: string, kit: string[], tools: string[]) => ({
  id,
  name: id,
  kit,
  tools,
  gear: [],
});
const carried = (name: string, tradeable: boolean, stackable: boolean) => ({
  name,
  tradeable,
  stackable,
  requirements: NO_REQS,
});

export const DATA: RunData = {
  runs: [
    run('tree', ['Ring of wealth', 'Falador teleport (tablet)'], ['Rake', 'Spade']),
    run('fruit-tree', ['Spirit tree'], ['Rake', 'Spade']),
    run('herb', ['Skills necklace'], ['Rake', 'Spade', 'Seed dibber']),
  ],
  rules: {
    notedPayments: true,
    clearCost: 200,
    leprechaunStores: ['Rake', 'Spade', 'Seed dibber', 'Ultracompost', 'Bottomless compost bucket'],
    compost: {
      item: 'Ultracompost',
      bucket: 'Bottomless compost bucket',
      usesPerBucket: 2,
      price: price(600),
    },
    outfitBonus: 2.5,
    herbsForXp: 8,
    herbsForProfit: 8.8,
    fairyRingStaff: 'Dramen staff',
    noStaffDiary: 'lumbridge-draynor-elite',
  },
  unlocks: [
    {
      name: 'Fairy ring',
      requirements: { ...NO_REQS, quests: [{ name: 'Fairytale II', partial: true }] },
    },
    {
      name: 'Spirit tree',
      requirements: { ...NO_REQS, quests: [{ name: 'The Grand Tree', partial: false }] },
    },
  ],
  crops: [crop(), WILLOW, APPLE, GUAM, RANARR],
  patches: [
    patch('park', 'tree', {
      transport: [
        way('Ring of wealth', { items: ['Ring of wealth'] }),
        way('Falador Teleport', { spell: 'Falador Teleport' }),
      ],
      bonuses: [
        {
          text: 'Disease-free',
          diseaseFree: true,
          requirements: { ...NO_REQS, diaries: [{ id: 'falador-elite', name: 'Elite Falador' }] },
        },
      ],
    }),
    patch('guild', 'tree', {
      requirements: { ...NO_REQS, skills: [{ skill: 'farming', level: 65 }] },
      transport: [way('Skills necklace', { items: ['Skills necklace'] })],
    }),
    patch('castle', 'tree', {
      transport: [way('Falador Teleport', { spell: 'Falador Teleport' })],
    }),
    patch('village', 'fruit-tree', {
      transport: [
        way('Spirit tree', { networks: ['Spirit tree'] }),
        way('Fairy ring', { networks: ['Fairy ring'] }),
      ],
    }),
    patch('weiss', 'herb', {
      requirements: { ...NO_REQS, other: ['The fire must be built'] },
      transport: [way('Icy basalt', { items: ['Icy basalt'] })],
    }),
    patch('ardougne', 'herb', {
      transport: [way('Skills necklace', { items: ['Skills necklace'] })],
    }),
  ],
  spells: [
    {
      name: 'Falador Teleport',
      magicLevel: 37,
      spellbook: 'Normal',
      runes: [
        { item: 'Law rune', quantity: 1 },
        { item: 'Air rune', quantity: 3 },
      ],
      quests: [],
      tablet: 'Falador teleport (tablet)',
    },
  ],
  carried: [
    carried('Ring of wealth', true, false),
    carried('Skills necklace', true, false),
    carried('Icy basalt', true, true),
    carried('Falador teleport (tablet)', true, true),
    carried('Slayer ring', false, false),
  ],
};

export const playerAt = (farming: number | null, over: Partial<Player> = {}): Player => ({
  levelOf: () => farming,
  quests: {},
  diaries: {},
  ...over,
});
