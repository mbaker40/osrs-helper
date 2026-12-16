import { readFileSync } from 'node:fs';
import { ApolloServer } from '@apollo/server';
import { describe, expect, it } from 'vitest';
import { createSources, type Context } from '../src/context.js';
import type { SnapshotLoaders } from '../src/hub/hub.js';
import { resolvers } from '../src/resolvers.js';
import { fixtureLoaders, PRICE_LATEST, PRICE_MAPPING } from './fixtures.js';
import { emptyLoaders, json, mockFetch } from './helpers.js';

const typeDefs = readFileSync(new URL('../src/schema.graphql', import.meta.url), 'utf8');

/** Every upstream the server talks to, answered from fixtures. */
const upstream = () =>
  mockFetch((url) => {
    if (url.host === 'prices.runescape.wiki') {
      if (url.pathname.endsWith('/mapping')) return PRICE_MAPPING;
      if (url.pathname.endsWith('/latest')) return PRICE_LATEST;
      if (url.pathname.endsWith('/5m') || url.pathname.endsWith('/1h'))
        return {
          data: {
            139: { avgHighPrice: 8100.5, highPriceVolume: 4, avgLowPrice: null, lowPriceVolume: 0 },
          },
        };
      if (url.pathname.endsWith('/timeseries'))
        return {
          data: [
            {
              timestamp: 5,
              avgHighPrice: 1,
              avgLowPrice: 2,
              highPriceVolume: 3,
              lowPriceVolume: 4,
            },
          ],
        };
    }
    if (url.host === 'secure.runescape.com')
      return {
        skills: [{ id: 0, name: 'Overall', rank: 1, level: 2376, xp: 4_600_000_000 }],
        activities: [{ id: 1, name: 'Zulrah', rank: -1, score: -1 }],
      };
    if (url.host === 'api.wiseoldman.net') {
      if (url.pathname.endsWith('/efficiency/rates'))
        return [
          { skill: 'runecrafting', methods: [{ startExp: 0, rate: 8000, description: 'Quests' }] },
        ];
      return json({ message: 'Player not found.' }, 404);
    }
    if (url.host === 'oldschool.runescape.wiki') return { bucket: [] };
    return undefined;
  });

async function run(query: string, snapshots: SnapshotLoaders = fixtureLoaders(), m = upstream()) {
  const server = new ApolloServer<Context>({ typeDefs, resolvers });
  const res = await server.executeOperation(
    { query },
    { contextValue: { sources: createSources(m.fetch), snapshots } },
  );
  if (res.body.kind !== 'single') throw new Error('expected a single result');
  return { data: res.body.singleResult.data, errors: res.body.singleResult.errors, calls: m.calls };
}

describe('schema and resolvers', () => {
  it('builds an executable schema: every resolver matches a schema field', () => {
    expect(() => new ApolloServer<Context>({ typeDefs, resolvers })).not.toThrow();
  });

  it('prices a whole hub with one mapping call and one latest call', async () => {
    const r = await run(`{
      skillHub(skill: "herblore") {
        skill { id hasHub }
        variant
        actions { id netCost gpPerXp wikiUrl inputs { item itemId quantity price { high low } } outputs { price { low } } }
        moneyMakers { name gpPerHour live inputs { price { itemId } } }
        quests { name }
        diaries { id }
      }
    }`);
    expect(r.errors).toBeUndefined();
    expect(r.data?.skillHub).toMatchObject({
      skill: { id: 'herblore', hasHub: true },
      variant: 'STANDARD',
      actions: [
        {
          id: 'prayer-potion',
          netCost: -700,
          gpPerXp: -8,
          inputs: [
            {
              item: 'Ranarr potion (unf)',
              itemId: 99,
              quantity: 1,
              price: { high: 7000, low: 6900 },
            },
            { item: 'Snape grass', price: { high: 300 } },
          ],
          outputs: [{ price: { low: 8000 } }],
        },
        // Mystery herb has an id but has never traded; xp is null too.
        { id: 'guam-tar', netCost: null, gpPerXp: null },
      ],
      moneyMakers: [
        { name: 'Making prayer potions', gpPerHour: 1_400_000, live: true },
        { name: 'Cleaning mystery herbs', gpPerHour: 222222, live: false },
      ],
      diaries: [{ id: 'kourend-kebos-elite' }],
    });
    expect(r.calls.map((u) => new URL(u).pathname).sort()).toEqual([
      '/api/v2/osrs/latest',
      '/api/v2/osrs/mapping',
    ]);
  });

  it('answers an empty hub without touching the prices API', async () => {
    const r = await run(
      `{ skillHub(skill: "attack") { variant actions { id } guide { writtenAt } combatMethods { id } syncedAt sources { url } } }`,
      emptyLoaders(),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.skillHub).toEqual({
      variant: 'COMBAT',
      actions: [],
      guide: null,
      combatMethods: [],
      syncedAt: null,
      sources: [{ url: 'https://oldschool.runescape.wiki/w/Attack_training' }],
    });
    expect(r.calls).toEqual([]);
  });

  it('returns BAD_USER_INPUT for an unknown skill', async () => {
    for (const q of [
      `{ skillHub(skill: "nope") { variant } }`,
      `{ xpHistory(username: "Someone", skill: "nope") { tracked } }`,
    ]) {
      const r = await run(q);
      expect(r.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
      expect(r.calls).toEqual([]);
    }
  });

  it('serves skills, quests, diaries and dataInfo from the snapshots', async () => {
    const r = await run(`{
      skills { id name category members icon hasHub }
      quests { name wikiUrl xpRewards { skill xp } }
      diaries { id area tier skillReqs { skill level } }
      dataInfo { snapshots { name syncedAt rows } sources { label url } notes }
    }`);
    expect(r.errors).toBeUndefined();
    const d = r.data as {
      skills: { id: string }[];
      quests: unknown[];
      diaries: unknown[];
      dataInfo: { snapshots: { name: string }[]; sources: { label: string }[]; notes: string[] };
    };
    expect(d.skills).toHaveLength(24);
    expect(d.skills[0]?.id).toBe('attack');
    expect(d.quests).toHaveLength(4);
    expect(d.diaries).toHaveLength(2);
    expect(d.dataInfo.snapshots.map((s) => s.name)).toEqual([
      'skills/herblore/actions',
      'shared/quests',
    ]);
    const labels = d.dataInfo.sources.map((s) => s.label).join('\n');
    for (const needle of ['CC BY-NC-SA 3.0', 'Hiscores', 'prices API', 'Wise Old Man'])
      expect(labels).toContain(needle);
    expect(d.dataInfo.notes.join('\n')).toContain('CC BY-NC-SA 3.0');
  });

  it('serves hiscores, rates, history, items and prices', async () => {
    const r = await run(`{
      hiscores(username: "Someone", accountType: HARDCORE_IRONMAN) {
        username accountType skills { id xp rank } activities { name score rank }
      }
      efficiencyRates(accountType: ULTIMATE_IRONMAN) { skill methods { startXp startLevel rate description } }
      xpHistory(username: "Someone", skill: "mining", period: WEEK) { tracked points { date xp } }
      itemSearch(query: "potion") { id name members latest { high } }
      item(id: 139) { id name examine members limit highAlch icon latest { high low highTime lowTime } fiveMinute { avgHigh avgLow highVolume lowVolume } oneHour { avgHigh } }
      missing: item(id: 1) { id }
      itemSeries(id: 139, lookback: WEEK) { timestamp avgHigh avgLow highVolume lowVolume }
      prices(itemNames: ["snape grass", "Nothing"]) { itemId name high low }
    }`);
    expect(r.errors).toBeUndefined();
    expect(r.data).toMatchObject({
      hiscores: {
        accountType: 'HARDCORE_IRONMAN',
        skills: [{ id: 'overall', xp: 4_600_000_000, rank: 1 }],
        activities: [{ name: 'Zulrah', score: null, rank: null }],
      },
      efficiencyRates: [
        {
          skill: 'runecraft',
          methods: [{ startXp: 0, startLevel: 1, rate: 8000, description: 'Quests' }],
        },
      ],
      xpHistory: { tracked: false, points: [] },
      itemSearch: [
        { id: 139, name: 'Prayer potion(3)', latest: { high: 8200 } },
        { id: 99, name: 'Ranarr potion (unf)' },
      ],
      item: {
        id: 139,
        examine: null,
        latest: { high: 8200, low: 8000, highTime: 10, lowTime: 11 },
        fiveMinute: { avgHigh: 8100.5, avgLow: null, highVolume: 4, lowVolume: 0 },
        oneHour: { avgHigh: 8100.5 },
      },
      missing: null,
      itemSeries: [{ timestamp: 5, avgHigh: 1, avgLow: 2, highVolume: 3, lowVolume: 4 }],
      prices: [{ itemId: 231, name: 'Snape grass', high: 300, low: 280 }],
    });
    expect(r.calls.some((u) => u.includes('/m=hiscore_oldschool_hardcore_ironman/'))).toBe(true);
    expect(r.calls.some((u) => u.endsWith('type=ultimate'))).toBe(true);
    expect(r.calls.some((u) => u.endsWith('lookback=7d&id=139'))).toBe(true);
  });

  it('serves the Sailing plan with schema defaults applied', async () => {
    const input = `{ sailing: 34, construction: 80, done: [], account: { touristTrap: true } }`;
    const r = await run(`{
      sailingPlan(input: ${input}) {
        level boatSlots
        boats { id parts { key checkIds best { name materials { item quantity price { high } } } } }
        crew { slots recruits { id available } }
        shopping { fromLevel toLevel lines { item quantity total } }
      }
    }`);
    expect(r.errors).toBeUndefined();
    const d = r.data as {
      sailingPlan: {
        level: number;
        boats: { id: string }[];
        shopping: { fromLevel: number; toLevel: number };
      };
    };
    expect(d.sailingPlan.level).toBe(34);
    expect(d.sailingPlan.boats.map((b) => b.id)).toEqual(['raft', 'skiff']);
    // lookahead defaults to 10 in the schema.
    expect(d.sailingPlan.shopping).toMatchObject({ fromLevel: 34, toLevel: 44 });
  });

  it('serves the Defence hub and prices armour through the live price book', async () => {
    const piece = (name: string, itemId: number | null) => ({
      id: name.toLowerCase().replaceAll(' ', '-'),
      name,
      itemId,
      version: null,
      slot: 'body' as const,
      classes: ['melee' as const],
      classSource: 'category' as const,
      defenceLevel: 40,
      levelSource: 'level-table' as const,
      members: false,
      set: 'Rune armour',
      setWikiPage: 'Rune armour',
      requirements: '',
      stab: 82,
      slash: 80,
      crush: 72,
      ranged: 80,
      magic: -6,
      prayer: 0,
    });
    const r = await run(
      `{ defenceHub {
        armour { syncedAt pieces { name slot classes defenceLevel price { high } } }
        milestones { id level kind tab }
      } }`,
      fixtureLoaders({
        loadDefenceArmour: () => ({
          skill: 'defence',
          syncedAt: '2026-12-15T00:00:00.000Z',
          sources: [],
          // Item id 451 is priced in the fixture price book; the second piece is untradeable.
          pieces: [piece('Rune platebody', 451), piece('Fighter torso', null)],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    const d = r.data as {
      defenceHub: {
        armour: { pieces: { name: string; price: { high: number } | null }[] };
        milestones: { id: string; kind: string }[];
      };
    };
    expect(d.defenceHub.armour.pieces).toEqual([
      {
        name: 'Rune platebody',
        slot: 'BODY',
        classes: ['MELEE'],
        defenceLevel: 40,
        price: { high: 11000 },
      },
      { name: 'Fighter torso', slot: 'BODY', classes: ['MELEE'], defenceLevel: 40, price: null },
    ]);
    expect(d.defenceHub.milestones.map((m) => m.id)).toContain('armour-40');
  });

  it('serves the Woodcutting hub and prices axes, rewards and trees live', async () => {
    const r = await run(
      `{ woodcuttingHub {
        axes { syncedAt axes { id group woodcuttingLevel attackLevel shopPrice price { high } } }
        forestry { rewards { id name item barkCost logs { item quantity price { high } } skillReqs { skill level } price { high } } }
        trees { trees { id level xp item price { low } gpPerXp } }
      } }`,
      fixtureLoaders({
        loadWoodcuttingAxes: () => ({
          skill: 'woodcutting',
          syncedAt: '2026-12-15T00:00:00.000Z',
          sources: [],
          axes: [
            {
              id: 'rune-axe',
              name: 'Rune axe',
              group: 'standard',
              woodcuttingLevel: 41,
              attackLevel: 40,
              shopPrice: 40960,
              // Item id 451 is priced in the fixture price book.
              itemId: 451,
              wikiPage: 'Rune axe',
              note: '',
            },
            {
              id: 'crystal-felling-axe',
              name: 'Crystal felling axe',
              group: 'felling',
              woodcuttingLevel: 71,
              attackLevel: null,
              shopPrice: null,
              itemId: null,
              wikiPage: 'Crystal felling axe',
              note: '',
            },
          ],
        }),
        loadWoodcuttingForestry: () => ({
          skill: 'woodcutting',
          syncedAt: '2026-12-15T00:00:00.000Z',
          sources: [],
          rewards: [
            {
              id: 'sawmill-voucher',
              name: 'Sawmill voucher (x10)',
              barkCost: 150,
              logs: [{ item: 'Snape grass', itemId: 231, quantity: 10 }],
              items: [],
              materials: [],
              materialNotes: [],
              skillReqs: [{ skill: 'woodcutting', level: 35 }],
              members: true,
              itemId: 1939,
              wikiPage: 'Sawmill voucher',
            },
          ],
        }),
        loadWoodcuttingTrees: () => ({
          skill: 'woodcutting',
          syncedAt: '2026-12-15T00:00:00.000Z',
          sources: [],
          trees: [
            {
              id: 'yew-tree',
              name: 'Yew tree',
              level: 60,
              xp: 175,
              members: false,
              item: 'Yew logs',
              itemId: 99,
              wikiPage: 'Yew logs',
            },
            {
              id: 'hollow-tree',
              name: 'Hollow tree',
              level: 45,
              xp: 82.5,
              members: true,
              item: 'Bark',
              itemId: null,
              wikiPage: 'Bark',
            },
          ],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.woodcuttingHub).toEqual({
      axes: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        axes: [
          {
            id: 'rune-axe',
            group: 'STANDARD',
            woodcuttingLevel: 41,
            attackLevel: 40,
            shopPrice: 40960,
            price: { high: 11000 },
          },
          {
            id: 'crystal-felling-axe',
            group: 'FELLING',
            woodcuttingLevel: 71,
            attackLevel: null,
            shopPrice: null,
            price: null,
          },
        ],
      },
      forestry: {
        rewards: [
          {
            id: 'sawmill-voucher',
            name: 'Sawmill voucher (x10)',
            item: 'Sawmill voucher',
            barkCost: 150,
            logs: [{ item: 'Snape grass', quantity: 10, price: { high: 300 } }],
            skillReqs: [{ skill: 'woodcutting', level: 35 }],
            price: { high: 4 },
          },
        ],
      },
      trees: {
        trees: [
          // 6,900 gp instant-sell over 175 XP.
          {
            id: 'yew-tree',
            level: 60,
            xp: 175,
            item: 'Yew logs',
            price: { low: 6900 },
            gpPerXp: 6900 / 175,
          },
          { id: 'hollow-tree', level: 45, xp: 82.5, item: 'Bark', price: null, gpPerXp: null },
        ],
      },
    });
  });

  it('serves the Hunter hub and prices a run of logs live', async () => {
    const tier = {
      id: 'oak',
      name: 'Oak',
      craftingLevel: 15,
      craftingXp: 20,
      hunterLevel: 14,
      hunterXp: 168,
      craftingXpPerRun: 80,
      hunterXpPerRun: 672,
      craftingXpPerHour: 3600,
      hunterXpPerHour: 30240,
      housesToGoal: 32,
      runsToGoal: 8,
      wikiPage: 'Oak bird house',
    };
    const r = await run(
      `{ hunterHub {
        rumours { syncedAt tiers { id } }
        birdhouses { housesPerRun fillMinutes tiers { id log logPrice { high } logCostPerRun } }
        areas { rows { id } }
      } }`,
      fixtureLoaders({
        loadHunterBirdhouses: () => ({
          skill: 'hunter',
          syncedAt: '2026-12-15T00:00:00.000Z',
          sources: [],
          housesPerRun: 4,
          fillMinutes: 50,
          runSeconds: 80,
          notes: {
            craftingLevel: '',
            hunterLevel: '',
            xpPerRun: '',
            effectiveXpPerHour: '',
            toGoal: '',
          },
          tiers: [
            // Item id 231 is priced in the fixture price book; the second log is not in it.
            { ...tier, log: 'Snape grass', logItemId: 231 },
            { ...tier, id: 'unpriced', log: 'Unpriced logs', logItemId: null },
          ],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.hunterHub).toEqual({
      rumours: { syncedAt: null, tiers: [] },
      birdhouses: {
        housesPerRun: 4,
        fillMinutes: 50,
        tiers: [
          { id: 'oak', log: 'Snape grass', logPrice: { high: 300 }, logCostPerRun: 1200 },
          { id: 'unpriced', log: 'Unpriced logs', logPrice: null, logCostPerRun: null },
        ],
      },
      areas: { rows: [] },
    });
  });
  it('serves the Agility hub and prices only rewards with a GE id', async () => {
    const stamp = { skill: 'agility' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
    const reward = (name: string, itemId: number | null) => ({
      id: name.toLowerCase().replaceAll(' ', '-'),
      name,
      cost: 100,
      description: 'Text.',
      itemId,
      wikiPage: name,
    });
    const r = await run(
      `{ agilityHub {
        courses { syncedAt courses { id xpPerHourHigh marks { variant low high constant } wikiUrl } }
        shortcuts { shortcuts { id requirements { label reqs { skill level } } xp xpOnFailure } }
        sepulchre { rewards { id cost price { high } } }
      } }`,
      fixtureLoaders({
        loadAgilityCourses: () => ({
          ...stamp,
          courses: [
            {
              id: 'canifis-rooftop-course',
              name: 'Canifis Rooftop Course',
              level: 40,
              category: 'Rooftop Agility Course',
              xpPerHourLow: 19200,
              xpPerHourHigh: 19200,
              rewards: ['Mark of Grace'],
              rewardNote: '',
              note: '',
              marks: [
                { variant: null, low: 16, high: 18, approximate: false, constant: true, note: '' },
              ],
              wikiPage: 'Canifis Rooftop Course',
            },
          ],
        }),
        loadAgilityShortcuts: () => ({
          ...stamp,
          shortcuts: [
            {
              id: 'ivy-81',
              name: 'Ivy',
              location: 'Slayer Tower ivy climb',
              note: '',
              requirements: [{ label: null, reqs: [{ skill: 'agility', level: 81 }] }],
              xp: 3,
              xpOnFailure: null,
              xpText: '',
              wikiPage: 'Ivy',
            },
          ],
        }),
        loadAgilitySepulchre: () => ({
          ...stamp,
          // Item id 451 is priced in the fixture price book, and so is the name "Snape grass".
          rewards: [reward('Hallowed ring', 451), reward('Snape grass', null)],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.agilityHub).toEqual({
      courses: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        courses: [
          {
            id: 'canifis-rooftop-course',
            xpPerHourHigh: 19200,
            marks: [{ variant: null, low: 16, high: 18, constant: true }],
            wikiUrl: 'https://oldschool.runescape.wiki/w/Canifis_Rooftop_Course',
          },
        ],
      },
      shortcuts: {
        shortcuts: [
          {
            id: 'ivy-81',
            requirements: [{ label: null, reqs: [{ skill: 'agility', level: 81 }] }],
            xp: 3,
            xpOnFailure: null,
          },
        ],
      },
      sepulchre: {
        rewards: [
          { id: 'hallowed-ring', cost: 100, price: { high: 11000 } },
          { id: 'snape-grass', cost: 100, price: null },
        ],
      },
    });
  });

  it('serves the Smithing hub and leaves a total empty when a price is missing', async () => {
    const stamp = { skill: 'smithing' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
    // Item id 451 is priced in the fixture price book; 99999 is not.
    const ore = (itemId: number) => [{ item: 'Runite ore', itemId, quantity: 2 }];
    const bar = (id: string, itemId: number) => ({
      id,
      name: 'Runite bar',
      itemId: 231,
      level: 85,
      xp: 50,
      inputs: ore(itemId),
      wikiPage: 'Runite bar',
    });
    const reward = (name: string, itemId: number | null) => ({
      id: name.toLowerCase().replaceAll(' ', '-'),
      name,
      cost: 300,
      note: '',
      itemId,
      wikiPage: name,
    });
    const r = await run(
      `{ smithingHub {
        blastFurnace { fees { cofferPerHour } bars { id materialCost value wikiUrl } rates { id } }
        foundry { moulds { id cost } rewards { id price { high } } }
        smithables { metals { id items { id materialCost value } } }
      } }`,
      fixtureLoaders({
        loadSmithingBlastFurnace: () => ({
          ...stamp,
          fees: {
            cofferPerHour: 72000,
            foremanFee: 2500,
            foremanFeeCharos: 1250,
            foremanMinutes: 10,
            foremanFreeLevel: 60,
          },
          bars: [bar('priced', 451), bar('unpriced', 99999)],
          rates: [],
        }),
        loadSmithingFoundry: () => ({
          ...stamp,
          moulds: [
            {
              id: 'the-point',
              name: 'The Point!',
              type: 'Tip',
              level: 81,
              cost: 450,
              broad: 2,
              narrow: 0,
              heavy: 0,
              light: 1,
              spiked: 0,
              flat: 22,
            },
          ],
          rewards: [reward('Grog', 451), reward('Snape grass', null)],
        }),
        loadSmithingSmithables: () => ({
          ...stamp,
          metals: [
            {
              id: 'rune',
              name: 'Rune',
              bar: 'Runite bar',
              barItemId: 2363,
              items: [
                {
                  id: 'rune-nails',
                  name: 'Rune nails',
                  level: 89,
                  bars: 1,
                  xp: 75,
                  quantity: 15,
                  itemId: 231,
                  inputs: ore(451),
                  facility: 'Anvil',
                  note: '',
                  members: true,
                  wikiPage: 'Rune nails',
                },
              ],
            },
          ],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    const wikiUrl = 'https://oldschool.runescape.wiki/w/Runite_bar';
    expect(r.data?.smithingHub).toEqual({
      blastFurnace: {
        fees: { cofferPerHour: 72000 },
        bars: [
          { id: 'priced', materialCost: 22000, value: 280, wikiUrl },
          { id: 'unpriced', materialCost: null, value: 280, wikiUrl },
        ],
        rates: [],
      },
      foundry: {
        moulds: [{ id: 'the-point', cost: 450 }],
        rewards: [
          { id: 'grog', price: { high: 11000 } },
          { id: 'snape-grass', price: null },
        ],
      },
      smithables: {
        metals: [{ id: 'rune', items: [{ id: 'rune-nails', materialCost: 22000, value: 4200 }] }],
      },
    });
  });
  it('serves the Cooking hub and prices food per hitpoint', async () => {
    const stamp = { skill: 'cooking' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
    const food = (
      name: string,
      itemId: number | null,
      low: number | null,
      high: number | null,
    ) => ({
      id: name.toLowerCase().replaceAll(' ', '-'),
      name,
      group: 'popular' as const,
      healsLow: low,
      healsHigh: high,
      healsText: 'text',
      healsScale: false,
      cookingLevel: 84,
      skillReqs: [{ skill: 'cooking' as const, level: 84 }],
      requirementText: '',
      members: true,
      itemId,
      wikiPage: name,
    });
    const r = await run(
      `{ cookingHub {
        burnLevels { syncedAt foods { id cookingLevel burn { method status level } wikiUrl } }
        food { foods { id group price { high } gpPerHitpointLow gpPerHitpointHigh } }
      } }`,
      fixtureLoaders({
        loadCookingBurnLevels: () => ({
          ...stamp,
          foods: [
            {
              id: 'shark',
              name: 'Shark',
              cookingLevel: 80,
              members: true,
              burn: [
                { method: 'fire', status: 'never', level: null },
                { method: 'gauntlets_hosidius_10', status: 'stops', level: 84 },
              ],
              note: '',
              wikiPage: 'Shark',
            },
          ],
        }),
        loadCookingFood: () => ({
          ...stamp,
          // Item id 451 is priced in the fixture price book, and so is the name "Snape grass".
          foods: [
            food('Anglerfish', 451, 2, 20),
            food('Onions(10)', 451, null, null),
            food('Snape grass', null, 5, 5),
            food('No price', 999999, 5, 5),
          ],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.cookingHub).toEqual({
      burnLevels: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        foods: [
          {
            id: 'shark',
            cookingLevel: 80,
            burn: [
              { method: 'FIRE', status: 'NEVER', level: null },
              { method: 'GAUNTLETS_HOSIDIUS_10', status: 'STOPS', level: 84 },
            ],
            wikiUrl: 'https://oldschool.runescape.wiki/w/Shark',
          },
        ],
      },
      food: {
        foods: [
          {
            id: 'anglerfish',
            group: 'POPULAR',
            price: { high: 11000 },
            gpPerHitpointLow: 550,
            gpPerHitpointHigh: 5500,
          },
          {
            id: 'onions(10)',
            group: 'POPULAR',
            price: { high: 11000 },
            gpPerHitpointLow: null,
            gpPerHitpointHigh: null,
          },
          {
            id: 'snape-grass',
            group: 'POPULAR',
            price: null,
            gpPerHitpointLow: null,
            gpPerHitpointHigh: null,
          },
          {
            id: 'no-price',
            group: 'POPULAR',
            price: null,
            gpPerHitpointLow: null,
            gpPerHitpointHigh: null,
          },
        ],
      },
    });
  });

  it('serves the Fishing hub and prices only fish and rewards with a GE id', async () => {
    const stamp = { skill: 'fishing' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
    const reward = (name: string, itemId: number | null) => ({
      id: name.toLowerCase().replaceAll(' ', '-'),
      name,
      quantityMin: 1,
      quantityMax: 1,
      rarity: { num: 1, den: 400 },
      collectable: true,
      notes: [],
      itemId,
      wikiPage: name,
    });
    const r = await run(
      `{ fishingHub {
        spots { syncedAt spots { id kind catches { name reqs { skill level } } locations { name members } wikiUrl } }
        tempoross {
          rates { cooking level xpPerHour { regular crystal } }
          permits { firstPoints stepPoints maxPoints }
          rewards { id rarity { num den } price { high } }
        }
        fish { fish { id xp rawPrice { low } cookedPrice { low } } }
      } }`,
      fixtureLoaders({
        loadFishingSpots: () => ({
          ...stamp,
          spots: [
            {
              id: 'boat-fishing-spot-anglerfish',
              name: 'Bait (anglerfish)',
              kind: 'boat',
              untradeable: false,
              tools: ['Fishing rod and Sandworms'],
              catches: [
                {
                  name: 'Raw anglerfish',
                  note: '',
                  fish: true,
                  reqs: [{ skill: 'fishing', level: 82 }],
                },
              ],
              locations: [{ name: 'Gulf of Kourend', members: null }],
              boats: ['Any boat'],
              quests: [],
              wikiPage: 'Boat fishing spot (anglerfish)',
            },
          ],
        }),
        loadFishingTempoross: () => ({
          ...stamp,
          points: [],
          xpPerAction: [],
          rates: [
            {
              cooking: false,
              level: 35,
              xpPerHour: { regular: 30000, dragon: null, infernal: null, crystal: null },
              note: '',
            },
          ],
          permits: { firstPoints: 2000, stepPoints: 700, maxPoints: 32000 },
          // Item id 451 is priced in the fixture price book, and so is the name "Snape grass".
          rewards: [reward('Dragon harpoon', 451), reward('Snape grass', null)],
        }),
        loadFishingFish: () => ({
          ...stamp,
          fish: [
            {
              id: 'raw-shrimps',
              name: 'Shrimp',
              level: 1,
              xp: 10,
              cookingLevel: 1,
              process: 'cooked',
              product: 'Shrimps',
              caughtWith: ['Net'],
              members: false,
              itemId: 231,
              cookedItemId: 451,
              wikiPage: 'Raw shrimps',
            },
            {
              id: 'minnow',
              name: 'Snape grass',
              level: 82,
              xp: 26.1,
              cookingLevel: null,
              process: null,
              product: null,
              caughtWith: ['Net'],
              members: true,
              itemId: null,
              cookedItemId: null,
              wikiPage: 'Minnow',
            },
          ],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.fishingHub).toEqual({
      spots: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        spots: [
          {
            id: 'boat-fishing-spot-anglerfish',
            kind: 'boat',
            catches: [{ name: 'Raw anglerfish', reqs: [{ skill: 'fishing', level: 82 }] }],
            locations: [{ name: 'Gulf of Kourend', members: null }],
            wikiUrl: 'https://oldschool.runescape.wiki/w/Boat_fishing_spot_(anglerfish)',
          },
        ],
      },
      tempoross: {
        rates: [{ cooking: false, level: 35, xpPerHour: { regular: 30000, crystal: null } }],
        permits: { firstPoints: 2000, stepPoints: 700, maxPoints: 32000 },
        rewards: [
          { id: 'dragon-harpoon', rarity: { num: 1, den: 400 }, price: { high: 11000 } },
          { id: 'snape-grass', rarity: { num: 1, den: 400 }, price: null },
        ],
      },
      fish: {
        fish: [
          { id: 'raw-shrimps', xp: 10, rawPrice: { low: 280 }, cookedPrice: { low: 10800 } },
          { id: 'minnow', xp: 26.1, rawPrice: null, cookedPrice: null },
        ],
      },
    });
  });

  it('firemakingHub joins live prices to pyre logs, remains and logs by item id', async () => {
    const stamp = {
      skill: 'firemaking' as const,
      syncedAt: '2026-12-15T00:00:00.000Z',
      sources: [],
    };
    const pyreLog = (id: string, logItemId: number | null) => ({
      id,
      name: id,
      level: 5,
      xp: 50,
      xpWithDiary: 75,
      oilDoses: 2,
      itemId: 451,
      log: 'Logs',
      logItemId,
      oil: 'Sacred oil(2)',
      oilItemId: 451,
      wikiPage: 'Pyre logs',
    });
    const log = (name: string, itemId: number | null) => ({
      id: name,
      name,
      level: 1,
      xp: 40,
      itemId,
      campfireXpPerHourLow: null,
      campfireXpPerHourHigh: null,
      wikiPage: name,
    });
    const r = await run(
      `{ firemakingHub {
        wintertodt { syncedAt level }
        shades { logs { id price { high } materialsCost } remains { id price { high } } }
        logs { logs { id price { high } } }
      } }`,
      fixtureLoaders({
        loadFiremakingShades: () => ({
          ...stamp,
          quest: "Shades of Mort'ton",
          coinChance: 21,
          logs: [pyreLog('priced', 231), pyreLog('unpriced', null)],
          remains: [
            {
              id: 'loar-remains',
              name: 'Loar remains',
              itemId: 231,
              shade: 'Loar shade',
              combatLevel: 40,
              keyNeeded: null,
              coinsLow: 200,
              coinsHigh: 300,
              keys: [],
              wikiPage: 'Loar remains',
            },
          ],
          cremations: [],
        }),
        loadFiremakingLogs: () => ({
          ...stamp,
          campfireLogsPerHourLow: 665,
          campfireLogsPerHourHigh: 975,
          // The name "Snape grass" is priced in the fixture book, but this row has no item id.
          logs: [log('Logs', 231), log('Snape grass', null)],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.firemakingHub).toEqual({
      wintertodt: { syncedAt: null, level: null },
      shades: {
        logs: [
          { id: 'priced', price: { high: 11000 }, materialsCost: 11300 },
          { id: 'unpriced', price: { high: 11000 }, materialsCost: null },
        ],
        remains: [{ id: 'loar-remains', price: { high: 300 } }],
      },
      logs: {
        logs: [
          { id: 'Logs', price: { high: 300 } },
          { id: 'Snape grass', price: null },
        ],
      },
    });
  });
  it('serves the Construction hub and prices contracts, planks and runes live', async () => {
    const stamp = {
      skill: 'construction' as const,
      syncedAt: '2026-12-15T00:00:00.000Z',
      sources: [],
    };
    const tier = {
      id: 'novice',
      name: 'Novice',
      level: 20,
      points: 3,
      completionXp: 1250,
      // Item ids 231 (300 gp) and 451 (11,000 gp) are priced in the fixture price book.
      plank: 'Snape grass',
      plankItemId: 231 as number | null,
      avgPlanks: 10,
      avgBars: 0.5,
      avgXp: 1894.1,
      avgXpWithOutfit: 1941.5,
      xpPerHourLow: 65000,
      xpPerHourHigh: 75000,
      sackXpPerHourLow: 75000,
      sackXpPerHourHigh: 85000,
    };
    const r = await run(
      `{ constructionHub {
        mahoganyHomes { syncedAt tiers { id plankPrice { high } costPerContract } rewards { id } }
        milestones { sections { id rows { id level otherReqs { skill level } wikiUrl } } }
        planks {
          planks { id price { low } logPrice { high } }
          plankMake { runes { item price { high } } }
          tripsPerPayment
          servants { id }
        }
      } }`,
      fixtureLoaders({
        loadConstructionHomes: () => ({
          ...stamp,
          bar: 'Runite ore',
          barItemId: 451,
          tiers: [tier, { ...tier, id: 'unpriced', plank: 'Unpriced plank', plankItemId: null }],
          rewards: [],
        }),
        loadConstructionMilestones: () => ({
          ...stamp,
          sections: [
            {
              id: 'teleports',
              name: 'Teleports',
              givesLabel: 'Teleport location',
              rows: [
                {
                  id: 'spirit-tree-construction',
                  name: 'Spirit tree (Construction)',
                  level: 75,
                  boostedLevel: 70,
                  boostNote: 'Using a +5 boost from an orange spicy stew.',
                  otherReqs: [{ skill: 'farming', level: 83 }],
                  room: 'Superior garden (Teleport space)',
                  xp: 350,
                  gives: ['Unlimited teleports.'],
                  materials: ['1 Spirit sapling'],
                  wikiPage: 'Spirit tree (Construction)',
                },
              ],
            },
          ],
        }),
        loadConstructionPlanks: () => ({
          ...stamp,
          planks: [
            {
              id: 'snape-grass',
              name: 'Snape grass',
              itemId: 231,
              log: 'Unpriced logs',
              logItemId: null,
              sawmillFee: 100,
              plankMakeFee: 70,
              wikiPage: 'Snape grass',
            },
          ],
          plankMake: {
            magicLevel: 86,
            quest: 'Dream Mentor',
            runes: [{ item: 'Swamp tar', itemId: 1939, quantity: 2 }],
          },
          tripsPerPayment: 8,
          servants: [],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.constructionHub).toEqual({
      mahoganyHomes: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        tiers: [
          // 10 × 300 + 0.5 × 11,000.
          { id: 'novice', plankPrice: { high: 300 }, costPerContract: 8500 },
          { id: 'unpriced', plankPrice: null, costPerContract: null },
        ],
        rewards: [],
      },
      milestones: {
        sections: [
          {
            id: 'teleports',
            rows: [
              {
                id: 'spirit-tree-construction',
                level: 75,
                otherReqs: [{ skill: 'farming', level: 83 }],
                wikiUrl: 'https://oldschool.runescape.wiki/w/Spirit_tree_(Construction)',
              },
            ],
          },
        ],
      },
      planks: {
        planks: [{ id: 'snape-grass', price: { low: 280 }, logPrice: null }],
        plankMake: { runes: [{ item: 'Swamp tar', price: { high: 4 } }] },
        tripsPerPayment: 8,
        servants: [],
      },
    });
  });

  it("serves Strength's max hit numbers, and gear with live prices", async () => {
    const stamp = { syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
    const gear = {
      version: null,
      wikiPage: 'Snape grass',
      slot: 'head' as const,
      skills: ['strength' as const, 'magic' as const],
      members: true,
      stab: 0,
      slash: 0,
      crush: 0,
      ranged: 0,
      magic: 0,
      strength: 3,
      rangedStrength: 0,
      magicDamage: 0.5,
      speed: null,
      variants: [],
    };
    const r = await run(
      `{ strengthHub { maxHit { syncedAt data { damageCap boosts { id flat percent wikiUrl } } } }
         gear(skill: "magic") { perTier items {
           id magicDamage price { low } requirements { skills { skill level } quests } } }
         other: gear(skill: "mining") { items { id } } }`,
      emptyLoaders({
        loadStrengthMaxHit: () => ({
          skill: 'strength' as const,
          ...stamp,
          damageCap: 200,
          voidPercent: 110,
          battleaxe: { flat: 10, drainPercent: 10, sharePercent: 25, drainSkills: ['attack'] },
          boosts: [
            {
              id: 'super-strength',
              name: 'Super strength',
              wikiPage: 'Super strength',
              flat: 5,
              percent: 15,
              area: null,
              alsoFrom: [],
            },
          ],
          prayers: [],
          styles: [],
          effects: [],
          variableEffects: [],
        }),
        loadGear: () => ({
          ...stamp,
          perTier: 3,
          perUnknownTier: 8,
          items: [
            {
              ...gear,
              id: 'a',
              name: 'A',
              itemId: 231,
              itemName: 'Snape grass',
              requirements: null,
            },
            {
              ...gear,
              id: 'b',
              name: 'B',
              itemId: null,
              itemName: null,
              requirements: {
                skills: [{ skill: 'defence' as const, level: 40 }],
                quests: ['Dragon Slayer I'],
                other: [],
              },
            },
          ],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data).toEqual({
      strengthHub: {
        maxHit: {
          syncedAt: stamp.syncedAt,
          data: {
            damageCap: 200,
            boosts: [
              {
                id: 'super-strength',
                flat: 5,
                percent: 15,
                wikiUrl: 'https://oldschool.runescape.wiki/w/Super_strength',
              },
            ],
          },
        },
      },
      gear: {
        perTier: 3,
        items: [
          { id: 'a', magicDamage: 0.5, price: { low: 280 }, requirements: null },
          {
            id: 'b',
            magicDamage: 0.5,
            price: null,
            requirements: {
              skills: [{ skill: 'defence', level: 40 }],
              quests: ['Dragon Slayer I'],
            },
          },
        ],
      },
      other: { items: [] },
    });
  });

  it('prices ammunition per point of Ranged strength, by item id only', async () => {
    const ammo = (name: string, itemId: number | null, rangedStrength: number | null) => ({
      id: name.toLowerCase().replaceAll(' ', '-'),
      name,
      kind: 'bolt' as const,
      level: 61,
      skillReqs: [{ skill: 'slayer' as const, level: 55 }],
      rangedStrength,
      rangedAttack: 0,
      maxHit: null,
      thrown: false,
      weapons: ['Rune crossbow'],
      recoverable: null,
      note: '',
      itemId,
      wikiPage: name,
    });
    const r = await run(
      `{ rangedHub { ammunition {
        syncedAt
        ammunition { id kind skillReqs { skill level } recoverable price { high } gpPerStrength wikiUrl }
        weapons { name type level }
        enchantedBolts { effect chancePvm bolts { name price { high } } }
        recovery { name recoveryRate }
      } } }`,
      fixtureLoaders({
        loadRangedAmmunition: () => ({
          skill: 'ranged' as const,
          syncedAt: '2026-12-15T00:00:00.000Z',
          sources: [],
          // Item id 451 is priced in the fixture price book, and so is the name "Snape grass".
          ammunition: [ammo('Broad bolts', 451, 100), ammo('Snape grass', null, 10)],
          weapons: [
            { name: 'Rune crossbow', type: 'crossbow', level: 61, wikiPage: 'Rune crossbow' },
          ],
          enchantedBolts: [
            {
              id: 'down-to-earth',
              effect: 'Down to Earth',
              description: 'Drains Magic.',
              magicLevel: 29,
              chancePvm: null,
              chancePvp: 4,
              chancePvmDiary: null,
              chancePvpDiary: 4.4,
              bypassesAccuracy: true,
              bolts: [
                { name: 'Topaz bolts (e)', rangedStrength: 66, itemId: 451, wikiPage: 'Topaz' },
              ],
            },
          ],
          recovery: [],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.rangedHub).toEqual({
      ammunition: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        ammunition: [
          {
            id: 'broad-bolts',
            kind: 'BOLT',
            skillReqs: [{ skill: 'slayer', level: 55 }],
            recoverable: null,
            price: { high: 11000 },
            gpPerStrength: 110,
            wikiUrl: 'https://oldschool.runescape.wiki/w/Broad_bolts',
          },
          {
            id: 'snape-grass',
            kind: 'BOLT',
            skillReqs: [{ skill: 'slayer', level: 55 }],
            recoverable: null,
            price: null,
            gpPerStrength: null,
            wikiUrl: 'https://oldschool.runescape.wiki/w/Snape_grass',
          },
        ],
        weapons: [{ name: 'Rune crossbow', type: 'CROSSBOW', level: 61 }],
        enchantedBolts: [
          {
            effect: 'Down to Earth',
            chancePvm: null,
            bolts: [{ name: 'Topaz bolts (e)', price: { high: 11000 } }],
          },
        ],
        recovery: [],
      },
    });
  });

  it('joins live prices onto the Prayer tabs', async () => {
    const stamp = {
      skill: 'prayer' as const,
      syncedAt: '2026-12-15T00:00:00.000Z',
      sources: [],
    };
    const bone = {
      id: 'snape-grass',
      name: 'Snape grass',
      itemId: 231 as number | null,
      kind: 'bones' as const,
      level: 1,
      baseXp: 10,
      shards: 40,
      xp: [
        { method: 'bury' as const, xp: 10 },
        { method: 'libation-bowl' as const, xp: 200 },
      ],
      wikiPage: 'Snape grass',
    };
    const method = {
      id: 'bury' as 'bury' | 'libation-bowl',
      name: 'Bury',
      prayerLevel: 1,
      magicLevel: null,
      quest: null,
      bonesPerHour: null,
      unnoteFee: null,
      unnoteNpc: null,
      inputs: [] as { item: string; itemId: number | null; quantity: number }[],
      batchSize: 1,
      batchUnit: 'bone' as 'bone' | 'shard',
      wildernessLevel: null,
      wikiPage: 'Remains',
    };
    const prayer = {
      id: 'zeal',
      name: 'Zeal',
      level: 84,
      effect: '+25% Attack',
      drainEffect: 24,
      secondsPerPoint: 1.5,
      members: true,
      overhead: false,
      group: 'combined' as const,
      conflictsWith: [],
      unlock: {
        name: 'Horn',
        itemId: 231 as number | null,
        from: 'A raid',
        replaces: 'piety',
        wikiPage: 'Horn of Bran',
      },
      wikiPage: 'Zeal',
    };
    const head = {
      id: 'ensouled-bear-head',
      name: 'Snape grass',
      itemId: 231 as number | null,
      creature: 'Reanimated bear',
      slayerTask: 'yes' as const,
      slayerNote: '',
      spell: 'Basic Reanimation',
      magicLevel: 16,
      magicXp: 32,
      prayerXp: 480,
      runes: [{ item: 'Swamp tar', itemId: 1939 as number | null, quantity: 4 }],
      wikiPage: 'Ensouled bear head',
    };
    const r = await run(
      `{ prayerHub {
        bones {
          methods { id inputs { item price { high } } wikiUrl }
          remains { id price { high } methods { method xp costPerBone } }
        }
        prayers { baseResistance prayers { id unlock { name replaces price { low } } } }
        ensouled { headsPerHour heads { id costPerHead } }
      } }`,
      fixtureLoaders({
        loadPrayerBones: () => ({
          ...stamp,
          methods: [
            method,
            {
              ...method,
              id: 'libation-bowl',
              inputs: [{ item: 'Swamp tar', itemId: 1939, quantity: 1 }],
              batchSize: 400,
              batchUnit: 'shard',
            },
          ],
          remains: [bone, { ...bone, id: 'untradeable', itemId: null }],
        }),
        loadPrayerPrayers: () => ({
          ...stamp,
          baseResistance: 60,
          resistancePerBonus: 2,
          prayers: [
            prayer,
            { ...prayer, id: 'piety', unlock: { ...prayer.unlock, itemId: null, replaces: null } },
          ],
        }),
        loadPrayerEnsouled: () => ({
          ...stamp,
          headsPerHour: 220,
          heads: [
            head,
            {
              ...head,
              id: 'no-rune-price',
              runes: [{ item: 'Nothing', itemId: null, quantity: 1 }],
            },
          ],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.prayerHub).toEqual({
      bones: {
        methods: [
          { id: 'bury', inputs: [], wikiUrl: 'https://oldschool.runescape.wiki/w/Remains' },
          {
            id: 'libation-bowl',
            inputs: [{ item: 'Swamp tar', price: { high: 4 } }],
            wikiUrl: 'https://oldschool.runescape.wiki/w/Remains',
          },
        ],
        remains: [
          {
            id: 'snape-grass',
            price: { high: 300 },
            methods: [
              { method: 'bury', xp: 10, costPerBone: 300 },
              // 40 shards are a tenth of a jug: 300 + 0.1 × 4.
              { method: 'libation-bowl', xp: 200, costPerBone: 300.4 },
            ],
          },
          {
            id: 'untradeable',
            price: null,
            methods: [
              { method: 'bury', xp: 10, costPerBone: null },
              { method: 'libation-bowl', xp: 200, costPerBone: null },
            ],
          },
        ],
      },
      prayers: {
        baseResistance: 60,
        prayers: [
          { id: 'zeal', unlock: { name: 'Horn', replaces: 'piety', price: { low: 280 } } },
          { id: 'piety', unlock: { name: 'Horn', replaces: null, price: null } },
        ],
      },
      ensouled: {
        headsPerHour: 220,
        heads: [
          { id: 'ensouled-bear-head', costPerHead: 316 },
          { id: 'no-rune-price', costPerHead: null },
        ],
      },
    });
  });

  it('serves the Magic tabs with live rune prices and the alchemy market', async () => {
    const stamp = { skill: 'magic' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
    const runes = [{ item: 'Runite ore', itemId: 451, quantity: 2 }];
    const loaders = fixtureLoaders({
      loadMagicSpells: () => ({
        ...stamp,
        spells: [
          {
            id: 'hunter-kit-spell',
            name: 'Hunter Kit',
            spellbook: 'lunar',
            type: 'utility',
            level: 71,
            slayerLevel: null,
            xp: 70,
            members: true,
            runes: [...runes, { item: 'Unpriced rune', itemId: null, quantity: 1 }],
            alsoNeeds: [],
            maxHit: null,
            maxHitTop: null,
            maxHitNote: null,
            quests: ['Lunar Diplomacy'],
            conflicts: [],
            wikiPage: 'Hunter Kit (spell)',
          },
        ],
      }),
      loadMagicAlchemy: () => ({
        ...stamp,
        level: 55,
        xp: 65,
        castsPerHour: 1200,
        runes,
        wikiPage: 'High Level Alchemy',
      }),
    });
    const query = `{ magicHub {
      spells { spells { id runes { item price { high } } wikiUrl } }
      alchemy { level castsPerHour runes { price { high } } items { itemId highAlch buyPrice volume } }
    } }`;
    const m = mockFetch((url) => {
      if (url.pathname.endsWith('/mapping'))
        return [
          { id: 451, name: 'Runite ore', members: false, highalch: 1920 },
          { id: 139, name: 'Prayer potion(3)', members: true, highalch: 91 },
          { id: 99, name: 'Worthless', members: true },
        ];
      if (url.pathname.endsWith('/latest')) return PRICE_LATEST;
      if (url.pathname.endsWith('/1h'))
        return { data: { 139: { avgHighPrice: 1, highPriceVolume: 4, lowPriceVolume: 2 } } };
      return undefined;
    });
    const r = await run(query, loaders, m);
    expect(r.errors).toBeUndefined();
    expect(r.data?.magicHub).toEqual({
      spells: {
        spells: [
          {
            id: 'hunter-kit-spell',
            runes: [
              { item: 'Runite ore', price: { high: 11000 } },
              { item: 'Unpriced rune', price: null },
            ],
            wikiUrl: 'https://oldschool.runescape.wiki/w/Hunter_Kit_(spell)',
          },
        ],
      },
      alchemy: {
        level: 55,
        castsPerHour: 1200,
        runes: [{ price: { high: 11000 } }],
        items: [
          { itemId: 451, highAlch: 1920, buyPrice: 11000, volume: 0 },
          { itemId: 139, highAlch: 91, buyPrice: 8200, volume: 6 },
        ],
      },
    });
    // One download each, however many items there are.
    expect(m.calls).toHaveLength(3);

    const down = await run(
      query,
      loaders,
      mockFetch(() => undefined),
    );
    expect(down.errors).toBeUndefined();
    expect(down.data?.magicHub).toMatchObject({ alchemy: { items: null } });
  });

  it('serves the Hitpoints hub and prices only what has a GE id', async () => {
    const stamp = {
      skill: 'hitpoints' as const,
      syncedAt: '2026-12-15T00:00:00.000Z',
      sources: [],
    };
    const row = (name: string, itemId: number | null) => ({
      id: name.toLowerCase().replaceAll(' ', '-'),
      name,
      kind: 'leech' as const,
      amount: '25% of damage, passive',
      byLevel: null,
      detail: 'Heals.',
      skillReqs: [{ skill: 'magic' as const, level: 82 }],
      quest: '',
      items: [{ item: name, itemId, quantity: 2 }],
      wikiPage: name,
    });
    const r = await run(
      `{ hitpointsHub {
        planner { hitpointsXpPerDamage styles { id group xpPerDamage { skill xp } wikiUrl } }
        healing { regenRates { rapid perMinute } rows { id kind cost skillReqs { skill level } } }
      } }`,
      fixtureLoaders({
        loadHitpointsPlanner: () => ({
          ...stamp,
          hitpointsXpPerDamage: 1.33,
          slayerXpPerHitpoint: 1,
          styles: [
            {
              id: 'melee-accurate',
              name: 'Accurate',
              group: 'melee',
              xpPerDamage: [{ skill: 'attack', xp: 4 }],
              hitpointsXp: 1.33,
              baseSpellXp: false,
              wikiPage: 'Combat Options',
            },
          ],
        }),
        loadHitpointsHealing: () => ({
          ...stamp,
          regenRates: [{ rapid: false, bracelet: false, dream: false, perMinute: 1 }],
          overhealDecayPerMinute: 1,
          // Item id 451 is priced in the fixture price book, and so is the name "Snape grass".
          rows: [row('Priced staff', 451), row('Snape grass', null)],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.hitpointsHub).toEqual({
      planner: {
        hitpointsXpPerDamage: 1.33,
        styles: [
          {
            id: 'melee-accurate',
            group: 'MELEE',
            xpPerDamage: [{ skill: 'attack', xp: 4 }],
            wikiUrl: 'https://oldschool.runescape.wiki/w/Combat_Options',
          },
        ],
      },
      healing: {
        regenRates: [{ rapid: false, perMinute: 1 }],
        rows: [
          {
            id: 'priced-staff',
            kind: 'LEECH',
            cost: 22000,
            skillReqs: [{ skill: 'magic', level: 82 }],
          },
          {
            id: 'snape-grass',
            kind: 'LEECH',
            cost: null,
            skillReqs: [{ skill: 'magic', level: 82 }],
          },
        ],
      },
    });
  });

  it('serves the Slayer hub with Wiki links and diary ids', async () => {
    const stamp = { skill: 'slayer' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
    const r = await run(
      `{ slayerHub {
        masters { syncedAt masters { id wikiUrl tasks { id levelReqs { skill level } wikiUrl } } }
        rewards { rewards { id section toggle tasks { taskId effect masters } } }
        points { tasksWithoutPoints masters { id streak diary { id name } } }
      } }`,
      fixtureLoaders({
        loadSlayerMasters: () => ({
          ...stamp,
          masters: [
            {
              id: 'konar-quo-maten',
              name: 'Konar quo Maten',
              location: 'Mount Karuulm',
              combatLevel: 75,
              slayerLevel: null,
              questReqs: [],
              ignoresCombatLevel: false,
              blockCost: 80,
              blockSlots: 7,
              wikiPage: 'Konar quo Maten',
              tasks: [
                {
                  id: 'aviansie',
                  name: 'Aviansie',
                  weight: 6,
                  raisedWeight: null,
                  raisedBy: null,
                  amountLow: 120,
                  amountHigh: 170,
                  extendedLow: 200,
                  extendedHigh: 250,
                  slayerLevel: null,
                  combatLevel: null,
                  levelReqs: [
                    [
                      { skill: 'strength', level: 60 },
                      { skill: 'agility', level: 60 },
                    ],
                  ],
                  questReqs: [],
                  unlockedBy: 'watch-the-birdie',
                  extendedBy: 'birds-of-a-feather',
                  removedBy: null,
                  locations: ['God Wars Dungeon'],
                  wikiPage: 'Slayer task/Aviansie',
                },
              ],
            },
          ],
        }),
        loadSlayerRewards: () => ({
          ...stamp,
          rewards: [
            {
              id: 'watch-the-birdie',
              section: 'unlock',
              name: 'Watch the Birdie',
              points: 80,
              pointsHigh: 80,
              toggle: 'paid',
              effect: 'Konar will be able to assign you Aviansie as your task.',
              tasks: [
                {
                  taskId: 'aviansie',
                  taskName: 'Aviansie',
                  effect: 'unlock',
                  masters: ['konar-quo-maten'],
                },
              ],
            },
          ],
        }),
        loadSlayerPoints: () => ({
          ...stamp,
          tasksWithoutPoints: 4,
          milestones: [{ every: 10, multiplier: 5 }],
          masters: [
            {
              id: 'konar-quo-maten',
              name: 'Konar quo Maten',
              points: 18,
              modifierMax: null,
              diaryPoints: 20,
              diary: { area: 'Kourend & Kebos', tier: 'Elite' },
              streak: 'shared',
            },
          ],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.slayerHub).toEqual({
      masters: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        masters: [
          {
            id: 'konar-quo-maten',
            wikiUrl: 'https://oldschool.runescape.wiki/w/Konar_quo_Maten',
            tasks: [
              {
                id: 'aviansie',
                levelReqs: [
                  [
                    { skill: 'strength', level: 60 },
                    { skill: 'agility', level: 60 },
                  ],
                ],
                wikiUrl: 'https://oldschool.runescape.wiki/w/Slayer_task/Aviansie',
              },
            ],
          },
        ],
      },
      rewards: {
        rewards: [
          {
            id: 'watch-the-birdie',
            section: 'unlock',
            toggle: 'paid',
            tasks: [{ taskId: 'aviansie', effect: 'unlock', masters: ['konar-quo-maten'] }],
          },
        ],
      },
      points: {
        tasksWithoutPoints: 4,
        masters: [
          {
            id: 'konar-quo-maten',
            streak: 'shared',
            diary: { id: 'kourend-kebos-elite', name: 'Elite Kourend & Kebos Diary' },
          },
        ],
      },
    });
  });

  it('prices the Crafting hub by Grand Exchange id, never by name alone', async () => {
    const stamp = { skill: 'crafting' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
    // Item ids 231 (300/280 gp) and 451 (11,000 gp) are priced in the fixture price book.
    const grass = { item: 'Snape grass', itemId: 231, quantity: 2 };
    const ring = {
      id: 'ring',
      name: 'Snape grass',
      metal: 'Gold' as const,
      gem: null,
      type: 'ring' as const,
      level: 5,
      xp: 15,
      members: false,
      inputs: [grass],
      itemId: 231,
      enchant: {
        spell: 'Lvl-1 Enchant',
        magicLevel: 7,
        magicXp: 17.5,
        runes: [grass, { item: 'Runite ore', itemId: 451, quantity: 1 }],
        item: 'Snape grass',
        itemId: null,
        note: null,
        wikiPage: 'Ring of recoil',
      },
      wikiPage: 'Gold ring',
    };
    const r = await run(
      `{ craftingHub {
        jewellery { syncedAt items {
          id materialCost price { low } wikiUrl
          enchant { runeCost price { low } wikiUrl }
        } }
        hides {
          spell { runeCost }
          leathers { id price { high } hides { hide price { high } } }
          items { id otherCost }
        }
        gems { gems { id price { low } uncutPrice { high } boltTips { price { low } } } }
      } }`,
      fixtureLoaders({
        loadCraftingJewellery: () => ({ ...stamp, items: [ring] }),
        loadCraftingHides: () => ({
          ...stamp,
          tannerGroups: [],
          spell: {
            name: 'Tan Leather',
            magicLevel: 78,
            magicXp: 81,
            hidesPerCast: 5,
            requirement: 'Hard Fremennik Diary',
            runes: [grass],
            wikiPage: 'Tan Leather',
          },
          leathers: [
            {
              id: 'leather',
              name: 'Leather',
              itemId: 451,
              hides: [
                { hide: 'Cowhide', hideItemId: 231, wikiPage: 'Cowhide', fees: [], spell: true },
              ],
              wikiPage: 'Leather',
            },
          ],
          items: [
            {
              id: 'gloves',
              name: 'Leather gloves',
              category: 'Leather',
              level: 1,
              xp: 13.8,
              members: false,
              leatherId: 'leather',
              leatherQuantity: 1,
              otherInputs: [grass, { item: 'Unpriced', itemId: null, quantity: 1 }],
              itemId: null,
              wikiPage: 'Leather gloves',
            },
          ],
        }),
        loadCraftingGems: () => ({
          ...stamp,
          gems: [
            {
              id: 'opal',
              name: 'Opal',
              itemId: 231,
              uncut: 'Uncut opal',
              uncutItemId: 451,
              level: 1,
              xp: 15,
              members: true,
              crush: { xp: 3.8, low: 128, high: 250 },
              boltTips: { item: 'Snape grass', itemId: null, quantity: 12, fletchingLevel: 11 },
              wikiPage: 'Opal',
            },
          ],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.craftingHub).toEqual({
      jewellery: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        items: [
          {
            id: 'ring',
            materialCost: 600,
            price: { low: 280 },
            wikiUrl: 'https://oldschool.runescape.wiki/w/Gold_ring',
            enchant: {
              runeCost: 11600,
              price: null,
              wikiUrl: 'https://oldschool.runescape.wiki/w/Ring_of_recoil',
            },
          },
        ],
      },
      hides: {
        spell: { runeCost: 600 },
        leathers: [
          {
            id: 'leather',
            price: { high: 11000 },
            hides: [{ hide: 'Cowhide', price: { high: 300 } }],
          },
        ],
        items: [{ id: 'gloves', otherCost: null }],
      },
      gems: {
        gems: [
          {
            id: 'opal',
            price: { low: 280 },
            uncutPrice: { high: 11000 },
            boltTips: { price: null },
          },
        ],
      },
    });
  });

  it('joins live prices onto the Fletching tabs by item id', async () => {
    const stamp = {
      skill: 'fletching' as const,
      syncedAt: '2026-12-15T00:00:00.000Z',
      sources: [],
    };
    const grass = { item: 'Snape grass', itemId: 231, quantity: 2 };
    // Same name as a traded item, but no id: untradeable, so never priced by name.
    const untradeable = { item: 'Runite ore', itemId: null, quantity: 1 };
    const r = await run(
      `{ fletchingHub {
        bows { syncedAt bows { id kind wikiUrl steps { kind inputs { quantity price { high } } output { price { low } } } } }
        projectiles { dartTipQuest projectiles { id kind inputs { price { high } } output { quantity } } }
        valeTotems { level tiers { id logPrice { high } decorations { item level } } rewards { id } }
      } }`,
      fixtureLoaders({
        loadFletchingBows: () => ({
          ...stamp,
          bows: [
            {
              id: 'comp-ogre-bow',
              name: 'Comp ogre bow',
              kind: 'ogre_bow',
              level: 30,
              log: 'Achey tree logs',
              steps: [{ kind: 'cut', xp: 45, inputs: [grass], output: untradeable }],
              requirement: 'Zogre Flesh Eaters (partial)',
              wikiPage: 'Comp ogre bow',
            },
          ],
        }),
        loadFletchingProjectiles: () => ({
          ...stamp,
          dartTipQuest: 'The Tourist Trap',
          projectiles: [
            {
              id: 'opal-bolts',
              name: 'Opal bolts',
              kind: 'tipped_bolt',
              level: 11,
              xpPerSet: 16,
              inputs: [grass, untradeable],
              output: { item: 'Opal bolts', itemId: 879, quantity: 10 },
              xpPerHour: 48000,
              rateNote: '',
              note: '',
              requirement: null,
              wikiPage: 'Opal bolts',
            },
          ],
        }),
        loadFletchingValeTotems: () => ({
          ...stamp,
          level: 20,
          miniquest: 'Vale Totems (miniquest)',
          offeringsPerRoll: 100,
          decorationsPerTotem: 4,
          tiers: [
            {
              id: 'oak',
              name: 'Oak',
              log: 'Snape grass',
              logItemId: 231,
              level: 20,
              buildXp: 12.5,
              decorationXp: 51.2,
              xpPerTotem: 254.8,
              visits: 2,
              offerings: 20,
              decorations: [{ item: 'Oak stock', itemId: 9442, level: 24 }],
            },
          ],
          rewards: [],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.fletchingHub).toEqual({
      bows: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        bows: [
          {
            id: 'comp-ogre-bow',
            kind: 'ogre_bow',
            wikiUrl: 'https://oldschool.runescape.wiki/w/Comp_ogre_bow',
            steps: [
              {
                kind: 'cut',
                inputs: [{ quantity: 2, price: { high: 300 } }],
                output: { price: null },
              },
            ],
          },
        ],
      },
      projectiles: {
        dartTipQuest: 'The Tourist Trap',
        projectiles: [
          {
            id: 'opal-bolts',
            kind: 'tipped_bolt',
            inputs: [{ price: { high: 300 } }, { price: null }],
            output: { quantity: 10 },
          },
        ],
      },
      valeTotems: {
        level: 20,
        tiers: [
          {
            id: 'oak',
            logPrice: { high: 300 },
            decorations: [{ item: 'Oak stock', level: 24 }],
          },
        ],
        rewards: [],
      },
    });
  });
  it('serves the Thieving hub and prices loot, artefacts and the sceptre live', async () => {
    const stamp = {
      skill: 'thieving' as const,
      syncedAt: '2026-12-15T00:00:00.000Z',
      sources: [],
    };
    const line = {
      quantityMin: 1,
      quantityMax: 1,
      noted: false,
      rarity: 'Always',
      altRarity: null,
      oneIn: 1,
      version: '',
    };
    // Item ids 231 (280 gp) and 451 are priced in the fixture price book.
    const loot = [
      { ...line, name: 'Snape grass', itemId: 231 },
      { ...line, name: 'Coins', itemId: null },
    ];
    const r = await run(
      `{ thievingHub {
        pickpocketing { syncedAt targets { id curves { bonus } loot { name price { low } } wikiUrl } help { id } }
        stalls { rows { id kind loot { price { low } } } }
        pyramidPlunder { rooms { room } artefacts { id price { high } } unique { id price { high } } }
      } }`,
      fixtureLoaders({
        loadThievingPickpocketing: () => ({
          ...stamp,
          targets: [
            {
              id: 'elf',
              name: 'Elf',
              wikiPage: 'Elf (Thieving)',
              level: 85,
              xp: 353.3,
              damageMin: 5,
              damageMax: 5,
              stunSeconds: 6,
              neverFails: 'always-can-fail',
              neverFailsLevel: null,
              curves: [{ bonus: 'diary', low: 6, high: 110 }],
              coins: null,
              loot,
              locations: [],
              requirements: [],
              wilderness: false,
              note: '',
            },
          ],
          help: [],
        }),
        loadThievingStalls: () => ({
          ...stamp,
          rows: [
            {
              id: 'stall-silk-stall',
              kind: 'stall',
              name: 'Silk stall',
              wikiPage: 'Silk stall',
              level: 20,
              xp: 24,
              respawnSeconds: 4.8,
              respawnNote: '',
              xpPerHour: 13000,
              xpPerHourNote: '',
              locations: ['East Ardougne'],
              requirements: [],
              wilderness: 'none',
              loot,
            },
          ],
        }),
        loadThievingPlunder: () => ({
          ...stamp,
          minutesPerRun: 5,
          spearTrapXp: 10,
          chestsFromRoom: 4,
          lastRoomSeconds: 90,
          rates: [],
          rooms: [],
          sceptreRuns: [],
          artefacts: [
            {
              id: 'ivory-comb',
              name: 'Ivory comb',
              itemId: null,
              wikiPage: 'Ivory comb',
              roomFrom: 1,
              roomTo: 2,
              templetonPrice: 50,
            },
          ],
          unique: {
            id: 'pharaohs-sceptre',
            name: "Pharaoh's sceptre (uncharged)",
            itemId: 451,
            wikiPage: "Pharaoh's sceptre",
          },
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    expect(r.data?.thievingHub).toEqual({
      pickpocketing: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        targets: [
          {
            id: 'elf',
            curves: [{ bonus: 'diary' }],
            loot: [
              { name: 'Snape grass', price: { low: 280 } },
              { name: 'Coins', price: null },
            ],
            wikiUrl: 'https://oldschool.runescape.wiki/w/Elf_(Thieving)',
          },
        ],
        help: [],
      },
      stalls: {
        rows: [
          {
            id: 'stall-silk-stall',
            kind: 'stall',
            loot: [{ price: { low: 280 } }, { price: null }],
          },
        ],
      },
      pyramidPlunder: {
        rooms: [],
        artefacts: [{ id: 'ivory-comb', price: null }],
        unique: { id: 'pharaohs-sceptre', price: { high: 11000 } },
      },
    });
  });
  it('serves the Farming hub with live crop prices and named diaries', async () => {
    const stamp = {
      skill: 'farming' as const,
      syncedAt: '2026-12-15T00:00:00.000Z',
      sources: [],
    };
    const none = { skills: [], quests: [], diaries: [], other: [] };
    const crop = {
      id: 'snape-grass',
      name: 'Snape grass',
      type: 'allotment' as const,
      level: 61,
      seed: 'Unpriced seed',
      seedItemId: null as number | null,
      seedsPerPatch: 3,
      sapling: null as string | null,
      saplingItemId: null as number | null,
      // Item ids 231 (300 gp), 451 (11,000 gp) and 1939 (4 gp) are in the fixture price book.
      payment: [{ item: 'Swamp tar', itemId: 1939, quantity: 5 }],
      protectionNote: '',
      protectedBy: ['White lily'],
      plantXp: 82,
      checkXp: null,
      harvestXp: 82,
      harvestCount: null,
      growthStages: 7,
      stageMinutes: 10,
      produce: 'Snape grass',
      produceItemId: 231,
      wikiPage: 'Snape grass plant',
    };
    const r = await run(
      `{ farmingHub {
        runSetup { syncedAt rules { clearCost compost { item price { high } } } }
        crops { crops {
          id wikiUrl seedPrice { high } saplingPrice { high } producePrice { low }
          payment { quantity price { high } }
        } }
        patches { patches { id requirements { diaries { id name } } transport { text } } }
        rewards { rewards { id } pointsPerHour }
      } }`,
      fixtureLoaders({
        loadFarmingRunSetup: () => ({
          ...stamp,
          runs: [],
          notedPayments: true,
          clearCost: 200,
          leprechaunStores: [],
          compost: { item: 'Runite ore', itemId: 451, bucket: 'Bucket', usesPerBucket: 2 },
          outfitBonus: 2.5,
          herbsForXp: 8,
          herbsForProfit: 8.8,
          fairyRingStaff: 'Dramen staff',
          noStaffDiary: 'lumbridge-draynor-elite',
          unlocks: [],
        }),
        loadFarmingCrops: () => ({
          ...stamp,
          crops: [
            crop,
            { ...crop, id: 'tree', sapling: 'Runite ore', saplingItemId: 451, produce: null },
          ],
        }),
        loadFarmingPatches: () => ({
          ...stamp,
          patches: [
            {
              id: 'herb-harmony-island',
              type: 'herb',
              typeName: 'Herb',
              location: 'Harmony Island',
              count: 1,
              gardener: null,
              plantLevel: 9,
              requirements: { ...none, diaries: ['morytania-unknown'] },
              transport: [
                { text: 'Walk', items: [], spell: null, networks: [], requirements: none },
              ],
              bonuses: [],
              wikiPage: 'Herb patch',
            },
          ],
          spells: [],
          carried: [],
        }),
      }),
    );
    expect(r.errors).toBeUndefined();
    const wikiUrl = 'https://oldschool.runescape.wiki/w/Snape_grass_plant';
    const payment = [{ quantity: 5, price: { high: 4 } }];
    expect(r.data?.farmingHub).toEqual({
      runSetup: {
        syncedAt: '2026-12-15T00:00:00.000Z',
        rules: { clearCost: 200, compost: { item: 'Runite ore', price: { high: 11000 } } },
      },
      crops: {
        crops: [
          {
            id: 'snape-grass',
            wikiUrl,
            seedPrice: null,
            saplingPrice: null,
            producePrice: { low: 280 },
            payment,
          },
          {
            id: 'tree',
            wikiUrl,
            seedPrice: null,
            saplingPrice: { high: 11000 },
            producePrice: null,
            payment,
          },
        ],
      },
      patches: {
        patches: [
          {
            id: 'herb-harmony-island',
            // A tier the diary snapshot does not have keeps its id as its name.
            requirements: { diaries: [{ id: 'morytania-unknown', name: 'morytania-unknown' }] },
            transport: [{ text: 'Walk' }],
          },
        ],
      },
      rewards: { rewards: [], pointsPerHour: null },
    });
  });
});
