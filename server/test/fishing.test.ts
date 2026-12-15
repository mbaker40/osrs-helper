/**
 * Fishing unique tabs: the pure parsers behind `pnpm sync:fishing` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildSpots,
  parseFish,
  parsePermits,
  parsePointsTable,
  parseRates,
  parseSpotPage,
  parseSpots,
  parseTemporossRewards,
  parseXpPerAction,
  validateFish,
  validateSpots,
  validateTempoross,
} from '../scripts/lib/fishing.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { fishingHub } from '../src/skills/fishing/index.js';
import type { SkillAction, SkillReq } from '../src/snapshots/types.js';
import { FISH, SPOTS, TEMPOROSS } from './fishing.fixtures.js';
import { emptyLoaders } from './helpers.js';

const action = (
  wikiPage: string,
  level: number,
  xp: number | null,
  facility = '',
  otherSkills: SkillReq[] = [],
): SkillAction => ({
  id: wikiPage,
  name: wikiPage,
  category: '',
  level,
  xp,
  members: true,
  ticks: null,
  inputs: [],
  outputs: [],
  tools: [],
  facilities: facility ? [facility] : [],
  otherSkills,
  source: 'recipe',
  wikiPage,
});
const hunter = (level: number): SkillReq[] => [{ skill: 'hunter', level, xp: 0 }];
const ACTIONS: SkillAction[] = [
  action('Raw shrimps', 1, 10, 'Fishing spot (small net, bait)'),
  action('Raw shrimps', 5, 10, 'Fishing spot (karambwanji)'),
  action('Raw anchovies', 15, 40),
  action('Raw sardine', 5, 20),
  action('Raw herring', 10, 30),
  action('Raw karambwanji', 5, 5),
  action('Raw pike', 25, 60, 'Rod Fishing spot (lure, bait)'),
  action('Bluegill', 43, 11.5, 'Fishing spot (aerial fishing)', hunter(35)),
  action('Common tench', 56, 40, 'Fishing spot (aerial fishing)', hunter(51)),
  action('Mottled eel', 73, 65, 'Fishing spot (aerial fishing)', hunter(68)),
  action('Greater siren', 91, 100, 'Fishing spot (aerial fishing)', hunter(87)),
  action('Leaping trout', 48, 50),
  action('Raw swordfish', 70, 100),
  action('Raw swordfish', 50, 100),
  action('Infernal eel', 80, 95),
  action('Minnow', 82, 26.1),
  action('Raw slimy eel', 28, 65),
  action('Raw bluefin', 87, 220.5),
];
const ITEMS = buildItemIndex([
  { id: 317, name: 'Raw shrimps' },
  { id: 315, name: 'Shrimps' },
  { id: 371, name: 'Raw swordfish' },
  { id: 373, name: 'Swordfish' },
  { id: 11328, name: 'Leaping trout' },
  { id: 32341, name: 'Raw bluefin' },
  { id: 32344, name: 'Bluefin' },
  { id: 21028, name: 'Dragon harpoon' },
]);

const STRANGLEWOOD = `|location = [[The Stranglewood]]
{{Fishing info
|name = Fishing spot 
|level = 1
|xp = 7.5
}}`;
const spotPages = () =>
  new Map(
    parseSpots(SPOTS).map((s) => [s.wikiPage, s.name.includes('Strangle') ? STRANGLEWOOD : '']),
  );

describe('fishing spots', () => {
  const spots = buildSpots(parseSpots(SPOTS), ACTIONS, spotPages());
  const byId = (id: string) => spots.find((s) => s.id === id)!;

  it('reads tools, catches and locations of a land spot', () => {
    const s = byId('fishing-spot-small-net-bait');
    expect(s.name).toBe('Net (small)/Bait');
    expect(s.tools).toEqual(['Small fishing net', 'Fishing rod and Fishing bait']);
    expect(s.catches[1]).toEqual({
      name: 'Raw anchovies',
      note: 'net',
      fish: true,
      reqs: [{ skill: 'fishing', level: 15 }],
    });
    expect(s.locations).toHaveLength(18);
    expect(s.locations[0]).toEqual({ name: 'Draynor Village', members: false });
    expect(s.locations[13]).toEqual({ name: 'Piscarilius, west of the bank', members: true });
  });

  it('reads the boat a boat spot needs and drops the map link', () => {
    const s = byId('boat-fishing-spot-small-net-bait');
    expect(s.kind).toBe('boat');
    expect(s.boats).toEqual(['Small net: Raft only', 'Bait: any boat']);
    expect(s.locations).toEqual([{ name: 'Bay of Sarim', members: null }]);
    // No action names the boat spot, so the fish's lowest level counts.
    expect(s.catches[0]!.reqs).toEqual([{ skill: 'fishing', level: 1 }]);
  });

  it("prefers the spot's own level to the fish's level elsewhere", () => {
    const s = byId('fishing-spot-the-stranglewood');
    expect(s.catches[0]).toMatchObject({
      name: 'Raw pike',
      fish: true,
      reqs: [{ skill: 'fishing', level: 1 }],
    });
    expect(s.catches[1]).toMatchObject({ name: 'Lobster pot', fish: false });
    const karambwanji = byId('fishing-spot-karambwanji');
    expect(karambwanji.catches[0]!.name).toBe('Raw karambwanji');
  });

  it('keeps levels in other skills, and keeps fairy ring codes', () => {
    expect(byId('fishing-spot-aerial-fishing').catches[0]!.reqs).toEqual([
      { skill: 'fishing', level: 43 },
      { skill: 'hunter', level: 35 },
    ]);
    expect(byId('fishing-spot-karambwanji').locations[0]!.name).toBe(
      'South of Tai Bwo Wannai, near fairy ring CKR',
    );
  });

  it('leaves the level of a catch without one empty', () => {
    expect(byId('ominous-fishing-spot').catches).toEqual([
      { name: 'Nothing (a Mogre will spawn)', note: '', fish: false, reqs: [] },
    ]);
  });

  it('fails on a fish that has no action, a missing page and changed columns', () => {
    const parsed = parseSpots(SPOTS);
    const without = ACTIONS.filter((a) => a.wikiPage !== 'Raw herring');
    expect(() => buildSpots(parsed, without, spotPages())).toThrow('"Raw herring" has no action');
    expect(() => buildSpots(parsed, ACTIONS, new Map())).toThrow('not found');
    expect(() => parseSpots(SPOTS.replace('!Catches', '!Fish'))).toThrow('columns have changed');
  });

  it('reads quests and a single level from a spot page', () => {
    expect(parseSpotPage('|quest = [[Tai Bwo Wannai Trio]]\n|members = Yes')).toEqual({
      quests: ['Tai Bwo Wannai Trio'],
      level: null,
    });
    expect(parseSpotPage(STRANGLEWOOD).level).toBe(1);
  });

  it('refuses a list that is too short or has a repeated id', () => {
    const stamp = { skill: 'fishing' as const, syncedAt: '', sources: [] };
    const errors = validateSpots({ ...stamp, spots: [spots[0]!, spots[0]!] });
    expect(errors).toContain('too few land spots');
    expect(errors).toContain('spot fishing-spot-small-net-bait: duplicate id');
  });
});

describe('Tempoross', () => {
  it('splits an activity with several awards into rows', () => {
    const points = parsePointsTable(TEMPOROSS);
    expect(points).toHaveLength(9);
    expect(points.filter((p) => p.activity === 'Depositing harpoonfish')).toEqual([
      { activity: 'Depositing harpoonfish', skill: 'fishing', points: 20, per: 'raw fish' },
      {
        activity: 'Depositing harpoonfish',
        skill: 'fishing',
        points: 20,
        per: 'crystallised fish',
      },
      { activity: 'Depositing harpoonfish', skill: 'fishing', points: 65, per: 'cooked fish' },
    ]);
    expect(points.find((p) => p.activity === 'Dousing fires')).toMatchObject({
      skill: null,
      points: 40,
      per: '',
    });
  });

  it("works out the Wiki's XP formulas for levels 35 to 99", () => {
    const xp = parseXpPerAction(TEMPOROSS);
    const at = (level: number) => xp.find((x) => x.level === level);
    expect(xp).toHaveLength(65);
    expect(at(35)).toEqual({ level: 35, catching: 4.5, loading: 45, spiritPool: 49.5 });
    expect(at(70)).toEqual({ level: 70, catching: 8.9, loading: 89, spiritPool: 97.9 });
    expect(at(99)).toEqual({ level: 99, catching: 10, loading: 100, spiritPool: 110 });
    expect(() => parseXpPerAction(TEMPOROSS.replace('\\times 11 / 100', '\\times x'))).toThrow(
      'cannot read',
    );
  });

  it('reads both rate tables, with null where a harpoon does not apply', () => {
    const rates = parseRates(TEMPOROSS);
    expect(rates).toHaveLength(10);
    expect(rates[0]).toEqual({
      cooking: false,
      level: 35,
      xpPerHour: { regular: 30000, dragon: null, infernal: null, crystal: null },
      note: '',
    });
    expect(rates[4]).toMatchObject({
      level: 99,
      xpPerHour: { crystal: 95000 },
      note: 'When playing a solo game, over 100,000 XP/hour is possible.',
    });
    expect(rates[5]).toMatchObject({ cooking: true, level: 35, xpPerHour: { regular: 22000 } });
  });

  it('reads the permit rule and checks it against the table', () => {
    expect(parsePermits(TEMPOROSS)).toEqual({
      firstPoints: 2000,
      stepPoints: 700,
      maxPoints: 32000,
    });
    expect(() => parsePermits(TEMPOROSS.replace('every 700 points', 'every 800 points'))).toThrow(
      'does not fit',
    );
  });

  it('reads rewards and marks which are worth ticking', () => {
    const rewards = parseTemporossRewards(TEMPOROSS, ITEMS);
    expect(rewards.filter((r) => r.collectable).map((r) => r.id)).toEqual([
      'fish-barrel',
      'tackle-box',
      'big-harpoonfish',
      'tome-of-water-empty',
      'dragon-harpoon',
      'tiny-tempor',
    ]);
    expect(rewards[0]).toMatchObject({
      name: 'Spirit flakes',
      quantityMin: 32,
      quantityMax: 64,
      rarity: { num: 40, den: 160 },
      collectable: false,
    });
    expect(rewards.find((r) => r.id === 'tackle-box')!.notes).toHaveLength(2);
    expect(rewards.find((r) => r.id === 'dragon-harpoon')!.itemId).toBe(21028);
    expect(() =>
      parseTemporossRewards(TEMPOROSS.replace('name=Tackle box', 'name=New hat'), ITEMS),
    ).toThrow('"New hat" is new');
  });

  it('accepts the whole page', () => {
    expect(
      validateTempoross({
        skill: 'fishing',
        syncedAt: '',
        sources: [],
        points: parsePointsTable(TEMPOROSS),
        xpPerAction: parseXpPerAction(TEMPOROSS),
        rates: parseRates(TEMPOROSS),
        permits: parsePermits(TEMPOROSS),
        rewards: parseTemporossRewards(TEMPOROSS, ITEMS),
      }),
    ).toEqual([]);
  });
});

describe('fish', () => {
  const fish = parseFish(FISH, ACTIONS, ITEMS);
  const byId = (id: string) => fish.find((f) => f.id === id)!;

  it('reads a cooked fish with both GE ids', () => {
    expect(byId('raw-shrimps')).toEqual({
      id: 'raw-shrimps',
      name: 'Shrimp',
      level: 1,
      xp: 10,
      cookingLevel: 1,
      process: 'cooked',
      product: 'Shrimps',
      caughtWith: ['Net'],
      members: false,
      itemId: 317,
      cookedItemId: 315,
      wikiPage: 'Raw shrimps',
    });
  });

  it('keeps other uses apart from cooking', () => {
    expect(byId('leaping-trout')).toMatchObject({
      process: 'cut',
      product: 'Roe',
      cookedItemId: null,
    });
    expect(byId('infernal-eel')).toMatchObject({
      process: 'smashed',
      product: 'Tokkul',
      cookingLevel: null,
      itemId: null,
    });
    expect(byId('minnow')).toMatchObject({ process: null, product: null, xp: 26.1 });
  });

  it("uses the item's own page for a known difference and fails on any other", () => {
    expect(byId('raw-bluefin').level).toBe(87);
    const changed = ACTIONS.map((a) => (a.wikiPage === 'Minnow' ? { ...a, level: 80 } : a));
    expect(() => parseFish(FISH, changed, ITEMS)).toThrow('level 82 and 26.1 XP');
    const missing = ACTIONS.filter((a) => a.wikiPage !== 'Minnow');
    expect(() => parseFish(FISH, missing, ITEMS)).toThrow('no action');
  });

  it('refuses a short list and a fish with only one of its two GE ids', () => {
    const errors = validateFish({
      skill: 'fishing',
      syncedAt: '',
      sources: [],
      fish: [{ ...byId('raw-shrimps'), cookedItemId: null }],
    });
    expect(errors).toEqual([
      'only 1 fish; the Wiki lists more',
      'fish raw-shrimps: only one of the raw and cooked fish has a GE id',
    ]);
  });
});

describe('fishingHub', () => {
  it('gives empty tabs, not an error, before the first sync', async () => {
    const empty = { syncedAt: null, sources: [] };
    expect(await fishingHub(emptyLoaders())).toEqual({
      spots: { ...empty, spots: [] },
      tempoross: {
        ...empty,
        points: [],
        xpPerAction: [],
        rates: [],
        permits: null,
        rewards: [],
      },
      fish: { ...empty, fish: [] },
    });
  });
});
