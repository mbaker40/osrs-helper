import { describe, expect, it } from 'vitest';
import {
  PER_ACTION,
  buildDrops,
  buildShopFloors,
  buildSkilling,
  parseDropRow,
  parseRarity,
  perKill,
  validateDrops,
} from '../scripts/lib/drops.js';
import { validateBottedActivities, validateBottedNpcs } from '../scripts/lib/editorial.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import {
  activityCatalog,
  averageQuantity,
  botWatch,
  botWatchSource,
  buildRows,
  isCurrentClaim,
  npcCatalog,
  shopFloorFor,
  searchSources,
  windowDays,
  windowStats,
  type BotWatchArgs,
} from '../src/ge/botWatch.js';
import { historySignals } from '../src/ge/history.js';
import { parseGuideHistory } from '../src/sources/exchange.js';
import type { PriceAverage } from '../src/sources/prices.js';
import { PricesSource } from '../src/sources/prices.js';
import type {
  ActionsSnapshot,
  BottedActivity,
  BottedNpcsSnapshot,
  NpcDropsSnapshot,
  SkillingSnapshot,
} from '../src/snapshots/types.js';
import { emptyLoaders, mockFetch } from './helpers.js';

const items = buildItemIndex([
  { id: 1753, name: 'Green dragonhide', members: true },
  { id: 536, name: 'Dragon bones', members: true },
  { id: 199, name: 'Grimy guam leaf', members: true },
  { id: 11959, name: 'Black chinchompa', members: true },
  { id: 1515, name: 'Yew logs', members: false },
]);

// Shape copied from a live `dropsline` bucket row.
const dropRow = (
  npc: string,
  item: string,
  rarity: string,
  extra: Record<string, unknown> = {},
) => ({
  page_name: npc,
  item_name: item,
  drop_json: JSON.stringify({
    'Dropped item': item,
    'Drop type': 'combat',
    Rarity: rarity,
    Rolls: 1,
    'Drop Quantity': '1',
    'Dropped from': npc,
    ...extra,
  }),
});

describe('drops sync', () => {
  it('parses wiki rarities', () => {
    expect(parseRarity('Always')).toBe(1);
    expect(parseRarity('3/128')).toBeCloseTo(3 / 128);
    expect(parseRarity('1/5,461.33')).toBeCloseTo(1 / 5461.33);
    expect(parseRarity('Common')).toBeNull();
    expect(parseRarity('2/1')).toBeNull();
    expect(perKill(1 / 128, 2)).toBeCloseTo(1 - (127 / 128) ** 2);
    expect(perKill(1, 3)).toBe(1);
  });

  it('keeps tradeable combat drops only, and drops rarer than 1/10,000', () => {
    expect(parseDropRow(dropRow('Green dragon', 'Green dragonhide', 'Always'), items)).toEqual({
      npc: 'Green dragon',
      itemId: 1753,
      rarity: 'Always',
      chance: 1,
      quantity: '1',
    });
    expect(parseDropRow(dropRow('Green dragon', 'Coins', '1/2'), items)).toBeNull();
    expect(
      parseDropRow(dropRow('Guard', 'Grimy guam leaf', '1/2', { 'Drop type': 'thieving' }), items),
    ).toBeNull();
    expect(parseDropRow(dropRow('Zulrah', 'Dragon bones', '1/20,000'), items)).toBeNull();
    expect(parseDropRow(dropRow('Imp', 'Grimy guam leaf', 'Common'), items)?.chance).toBeNull();
  });

  it('keeps the best chance per NPC and item, and reads NPC levels from the infobox', () => {
    const snap = buildDrops(
      [
        dropRow('Hill Giant', 'Grimy guam leaf', '1/300'),
        dropRow('Hill Giant', 'Grimy guam leaf', '1/73.1'),
        dropRow('Green dragon', 'Dragon bones', 'Always'),
      ],
      [
        { page_name: 'Hill Giant', combat_level: 28 },
        { page_name: 'Hill Giant', combat_level: 30, is_members_only: '' },
        { page_name: 'Green dragon', combat_level: 79, is_members_only: '' },
      ],
      items,
    );
    expect(snap.drops.map((d) => [d.npc, d.rarity])).toEqual([
      ['Green dragon', 'Always'],
      ['Hill Giant', '1/73.1'],
    ]);
    expect(snap.npcs).toEqual([
      { wikiPage: 'Green dragon', combatLevel: 79, members: true, slayerLevel: null },
      { wikiPage: 'Hill Giant', combatLevel: 28, members: false, slayerLevel: null },
    ]);
    const errors = validateDrops({ syncedAt: '', sources: [], ...snap });
    expect(errors.some((e) => e.includes('NPCs (expected'))).toBe(true);
    expect(errors.some((e) => e.includes('duplicate'))).toBe(false);
  });
});

describe('skilling sync', () => {
  const action = (name: string, wikiPage: string, level: number, item: string, itemId: number) => ({
    id: wikiPage,
    name,
    level,
    xp: 1,
    members: true,
    wikiPage,
    inputs: [],
    outputs: [{ item, itemId, quantity: 1 }],
  });
  const actions = (skill: string, list: ReturnType<typeof action>[]) =>
    ({ skill, actions: list }) as unknown as ActionsSnapshot;

  it('files skilling drop rows by skill and adds actions only for uncovered products', () => {
    const snap = buildSkilling(
      [
        dropRow('Black chinchompa (Hunter)', 'Black chinchompa', 'Always', {
          'Drop type': 'hunter',
          'Drop level': 73,
        }),
        dropRow('Green dragon', 'Green dragonhide', 'Always'),
        dropRow('Guard', 'Grimy guam leaf', '1/2', { 'Drop type': 'thieving', 'Drop level': 999 }),
      ],
      [
        actions('hunter', [
          action('Black<br>chinchompa', 'Black chinchompa', 73, 'Black chinchompa', 11959),
        ]),
        actions('woodcutting', [action('Yew<br/>tree', 'Yew tree', 60, 'Yew logs', 1515)]),
        actions('cooking', [action('Yew', 'Yew', 1, 'Yew logs', 1515)]),
      ],
      items,
    );
    expect(snap.activities).toEqual([
      {
        wikiPage: 'Black chinchompa (Hunter)',
        name: 'Black chinchompa (Hunter)',
        skill: 'hunter',
        level: 73,
        origin: 'drops',
      },
      // A level above 99 is a data error, so it is dropped.
      { wikiPage: 'Guard', name: 'Guard', skill: 'thieving', level: null, origin: 'drops' },
      {
        wikiPage: 'Yew tree',
        name: 'Yew tree',
        skill: 'woodcutting',
        level: 60,
        origin: 'actions',
      },
    ]);
    expect(snap.products.find((p) => p.activity === 'Yew tree')).toMatchObject({
      itemId: 1515,
      rarity: PER_ACTION,
      chance: 1,
    });
  });
});

describe('botted NPC list', () => {
  const list: BottedNpcsSnapshot = {
    writtenAt: '2026-12-15',
    npcs: [
      {
        wikiPage: 'Green dragon',
        evidence: 'Example evidence.',
        sourceUrl: 'https://example.com/post',
        sourceDate: '2026-01-02',
        estimated: true,
      },
    ],
  };

  it('accepts a sourced row and rejects unknown NPCs and missing sources', () => {
    expect(validateBottedNpcs(list, new Set(['Green dragon']))).toEqual([]);
    const bad = validateBottedNpcs(
      { ...list, npcs: [{ ...list.npcs[0]!, wikiPage: 'Green Dragon', sourceUrl: 'nope' }] },
      new Set(['Green dragon']),
    );
    expect(bad).toHaveLength(2);
  });
});

describe('botted activity list', () => {
  const row: BottedActivity = {
    name: 'Black chinchompa hunting',
    skill: 'hunter',
    wikiPage: 'Black chinchompa (Hunter)',
    itemIds: [11959],
    evidence: 'Example evidence.',
    sourceUrl: 'https://example.com/post',
    sourceDate: null,
    estimated: true,
  };
  const known = {
    activities: new Map([['Black chinchompa (Hunter)', 'hunter']]),
    itemIds: new Set([11959]),
  };

  it('checks pages, skills and items against the skilling snapshot', () => {
    expect(validateBottedActivities({ writtenAt: '2026-12-15', activities: [row] }, known)).toEqual(
      [],
    );
    const bad = validateBottedActivities(
      {
        writtenAt: '2026-12-15',
        activities: [{ ...row, skill: 'mining', itemIds: [1] }],
      },
      known,
    );
    expect(bad).toHaveLength(2);
    expect(
      validateBottedActivities(
        { writtenAt: '2026-12-15', activities: [{ ...row, wikiPage: null }] },
        known,
      ),
    ).toEqual([]);
  });
});

const day = (rows: Record<number, [high: number, low: number, volume: number]>) =>
  new Map<number, PriceAverage>(
    Object.entries(rows).map(([id, [h, l, v]]) => [
      Number(id),
      { avgHigh: h, avgLow: l, highVolume: v / 2, lowVolume: v / 2 },
    ]),
  );
const week = (rows: Record<number, [number, number, number]>) =>
  Array.from({ length: 7 }, () => day(rows));

const DROPS: Pick<NpcDropsSnapshot, 'npcs' | 'drops'> = {
  npcs: [
    { wikiPage: 'Green dragon', combatLevel: 79, members: true, slayerLevel: null },
    { wikiPage: 'Hill Giant', combatLevel: 28, members: false, slayerLevel: null },
  ],
  drops: [
    { npc: 'Green dragon', itemId: 1753, rarity: 'Always', chance: 1, quantity: '1' },
    { npc: 'Green dragon', itemId: 536, rarity: 'Always', chance: 1, quantity: '1' },
    { npc: 'Hill Giant', itemId: 199, rarity: '1/73.1', chance: 1 / 73.1, quantity: '1' },
  ],
};
const MAPPING = [
  {
    id: 1753,
    name: 'Green dragonhide',
    examine: null,
    members: true,
    limit: 13000,
    highAlch: 1500,
    icon: null,
  },
  {
    id: 536,
    name: 'Dragon bones',
    examine: null,
    members: true,
    limit: 7500,
    highAlch: 0,
    icon: null,
  },
  {
    id: 199,
    name: 'Grimy guam leaf',
    examine: null,
    members: true,
    limit: 13000,
    highAlch: 3,
    icon: null,
  },
];
const ARGS: BotWatchArgs = {
  kind: 'COMBAT',
  lookback: 'MONTH',
  minDecline: 0.1,
  minDailyVolume: 50,
  confirmedOnly: false,
};
const NOW = Date.UTC(2026, 11, 15, 12);
const GREEN_DRAGON_BOTTED = [
  {
    wikiPage: 'Green dragon',
    evidence: 'x',
    sourceUrl: 'https://x',
    sourceDate: '2026-06-02',
    estimated: true,
  },
];
const windows = (recent: Map<number, PriceAverage>[], baseline: Map<number, PriceAverage>[]) => ({
  recent,
  baseline,
  natureRune: 100,
});

describe('bot watch rows', () => {
  it('averages a week by volume, counting untraded days as zero volume', () => {
    const s = windowStats(1, [day({ 1: [110, 90, 100] }), day({ 1: [210, 190, 300] }), new Map()]);
    expect(s.price).toBe(175);
    expect(s.dailyVolume).toBeCloseTo(400 / 3);
    expect(windowStats(2, [new Map()])).toEqual({ price: null, dailyVolume: 0 });
  });

  it('counts window days back from yesterday', () => {
    expect(windowDays(86_400 * 100, 1)).toEqual(
      [1, 2, 3, 4, 5, 6, 7].map((d) => 86_400 * (100 - d)),
    );
  });

  it('keeps falling items, applies the signals and ranks by bot signals', () => {
    const rows = buildRows({
      args: ARGS,
      mapping: MAPPING,
      // hide fell 20% on 50% more volume; bones fell 5% (filtered); guam fell 30% on flat volume.
      windows: windows(
        week({ 1753: [1500, 1500, 3000], 536: [1900, 1900, 9000], 199: [7, 7, 1000] }),
        week({ 1753: [1875, 1875, 2000], 536: [2000, 2000, 9000], 199: [10, 10, 1000] }),
      ),
      catalog: npcCatalog({ syncedAt: '', sources: [], ...DROPS }, GREEN_DRAGON_BOTTED, NOW),
    });
    expect(rows.map((r) => r.name)).toEqual(['Green dragonhide', 'Grimy guam leaf']);
    const hide = rows[0]!;
    expect(hide.change).toBeCloseTo(-0.2);
    expect(hide.volumeChange).toBeCloseTo(0.5);
    expect(hide.alchFloor).toBe(1400);
    expect(hide.signals).toEqual([
      'CONFIRMED_BOTTED_SOURCE',
      'SUPPLY_RISING',
      'EASY_SOURCE',
      'NEAR_ALCH_FLOOR',
    ]);
    expect(hide.sources[0]).toMatchObject({
      kind: 'NPC',
      id: 'Green dragon',
      level: 79,
      botted: true,
    });
    expect(rows[1]!.signals).toEqual(['EASY_SOURCE']);
    // A botted NPC's rare drop does not confirm the item.
    const rare = buildRows({
      args: ARGS,
      mapping: MAPPING,
      windows: windows(week({ 199: [7, 7, 1000] }), week({ 199: [10, 10, 1000] })),
      catalog: npcCatalog(
        {
          syncedAt: '',
          sources: [],
          npcs: DROPS.npcs,
          drops: [
            {
              npc: 'Green dragon',
              itemId: 199,
              rarity: '1/2,000',
              chance: 1 / 2000,
              quantity: '1',
            },
          ],
        },
        GREEN_DRAGON_BOTTED,
        NOW,
      ),
    });
    expect(rare[0]!.signals).not.toContain('CONFIRMED_BOTTED_SOURCE');
  });

  it('filters by volume and to confirmed sources only', () => {
    const input = {
      mapping: MAPPING,
      windows: windows(
        week({ 1753: [1500, 1500, 40], 199: [7, 7, 1000] }),
        week({ 1753: [1875, 1875, 40], 199: [10, 10, 1000] }),
      ),
      catalog: npcCatalog({ syncedAt: '', sources: [], ...DROPS }, GREEN_DRAGON_BOTTED, NOW),
    };
    expect(buildRows({ ...input, args: ARGS }).map((r) => r.itemId)).toEqual([199]);
    const thin = buildRows({
      ...input,
      args: { ...ARGS, minDailyVolume: 0 },
      windows: windows(week({ 1753: [1500, 1500, 400] }), [
        day({ 1753: [1875, 1875, 2] }),
        ...week({}).slice(1),
      ]),
    });
    expect(thin[0]!.volumeChange).toBeNull();
    expect(thin[0]!.signals).not.toContain('SUPPLY_RISING');
    expect(
      buildRows({ ...input, args: { ...ARGS, minDailyVolume: 0, confirmedOnly: true } }).map(
        (r) => r.itemId,
      ),
    ).toEqual([1753]);
  });

  it('confirms skilling items by activity, or by item within the skill, with no easy signal', () => {
    const skilling: SkillingSnapshot = {
      syncedAt: '',
      sources: [],
      activities: [
        {
          wikiPage: 'Yew tree',
          name: 'Yew tree',
          skill: 'woodcutting',
          level: 60,
          origin: 'drops',
        },
        { wikiPage: 'Yew stall', name: 'Yew stall', skill: 'thieving', level: 1, origin: 'drops' },
        {
          wikiPage: 'Black chinchompa (Hunter)',
          name: 'Black chinchompa (Hunter)',
          skill: 'hunter',
          level: 73,
          origin: 'drops',
        },
      ],
      products: [
        {
          activity: 'Yew tree',
          itemId: 1515,
          rarity: 'Always',
          chance: 1,
          quantity: '1',
          level: 60,
        },
        {
          activity: 'Yew stall',
          itemId: 1515,
          rarity: '1/2',
          chance: 0.5,
          quantity: '1',
          level: 1,
        },
        {
          activity: 'Black chinchompa (Hunter)',
          itemId: 11959,
          rarity: 'Always',
          chance: 1,
          quantity: '1',
          level: 73,
        },
      ],
    };
    const claim = {
      evidence: 'x',
      sourceUrl: 'https://x',
      sourceDate: '2026-01-01',
      estimated: false,
    };
    const catalog = activityCatalog(
      skilling,
      [
        { ...claim, name: 'F2P logs', skill: 'woodcutting', wikiPage: null, itemIds: [1515] },
        {
          ...claim,
          name: 'Black chins',
          skill: 'hunter',
          wikiPage: 'Black chinchompa (Hunter)',
          itemIds: [11959],
        },
      ],
      NOW,
    );
    const rows = buildRows({
      args: { ...ARGS, kind: 'SKILLING', minDailyVolume: 0 },
      mapping: [
        {
          id: 1515,
          name: 'Yew logs',
          examine: null,
          members: false,
          limit: 1,
          highAlch: 0,
          icon: null,
        },
        {
          id: 11959,
          name: 'Black chinchompa',
          examine: null,
          members: true,
          limit: 1,
          highAlch: 0,
          icon: null,
        },
      ],
      windows: windows(
        week({ 1515: [80, 80, 100], 11959: [800, 800, 100] }),
        week({ 1515: [100, 100, 100], 11959: [1000, 1000, 100] }),
      ),
      catalog,
    });
    expect(rows.map((r) => [r.name, r.signals])).toEqual([
      ['Yew logs', ['CONFIRMED_BOTTED_SOURCE']],
      ['Black chinchompa', ['CONFIRMED_BOTTED_SOURCE']],
    ]);
    const yew = rows[0]!;
    // The tree confirms (same skill as the claim); the thieving stall does not.
    expect(yew.sources.map((s) => [s.id, s.botted, s.skill])).toEqual([
      ['Yew tree', true, 'woodcutting'],
      ['Yew stall', false, 'thieving'],
    ]);
  });

  it('averages wiki quantities', () => {
    expect(averageQuantity('5')).toBe(5);
    expect(averageQuantity('5–15')).toBe(10);
    expect(averageQuantity('100 (noted)')).toBe(100);
    expect(averageQuantity('1,000-3,000 (noted)')).toBe(2000);
    expect(averageQuantity('N/A')).toBeNull();
    expect(averageQuantity('')).toBeNull();
  });

  it('parses Weird Gloop guide history', () => {
    expect(
      parseGuideHistory(
        {
          10034: [
            [1428969600000, 1342],
            [1428192000000, 1233, 10],
          ],
        },
        10034,
      ),
    ).toEqual([
      { timestamp: 1428192000, price: 1233, volume: 10 },
      { timestamp: 1428969600, price: 1342, volume: null },
    ]);
    expect(parseGuideHistory({ success: false }, 1)).toEqual([]);
  });

  it('downloads each day once and answers empty without a drops snapshot', async () => {
    const m = mockFetch((url) => {
      if (url.pathname.endsWith('/mapping'))
        return [{ id: 1753, name: 'Green dragonhide', members: true, highalch: 1500 }];
      if (url.pathname.endsWith('/latest')) return { data: {} };
      if (url.pathname.endsWith('/1h')) return { data: {} };
      if (url.pathname.endsWith('/24h'))
        return {
          data: {
            1753: {
              avgHighPrice: 1500,
              highPriceVolume: 100,
              avgLowPrice: 1500,
              lowPriceVolume: 100,
            },
          },
        };
      return undefined;
    });
    const prices = new PricesSource(m.fetch);
    const now = Date.UTC(2026, 11, 15, 12);
    const empty = await botWatch(ARGS, emptyLoaders(), prices, now);
    expect(empty.rows).toEqual([]);
    expect(m.calls).toHaveLength(0);

    const loaders = emptyLoaders({
      loadNpcDrops: () => ({ syncedAt: 's', sources: [], ...DROPS }),
    });
    const r = await botWatch(ARGS, loaders, prices, now);
    expect(r.recentFrom).toBe('2026-12-08');
    expect(r.baselineFrom).toBe('2026-11-09');
    expect(m.calls.filter((c) => c.includes('/24h?timestamp=')).length).toBe(14);
    await botWatch(ARGS, loaders, prices, now);
    expect(m.calls.filter((c) => c.includes('/24h?timestamp=')).length).toBe(14);
  });

  it('details one source by gp per kill and searches both kinds', async () => {
    const m = mockFetch((url) => {
      if (url.pathname.endsWith('/mapping'))
        return [
          { id: 1753, name: 'Green dragonhide', members: true, highalch: 1500, limit: 13000 },
          { id: 536, name: 'Dragon bones', members: true, highalch: 0 },
        ];
      if (url.pathname.endsWith('/latest')) return { data: {} };
      if (url.pathname.endsWith('/1h')) return { data: {} };
      if (url.pathname.endsWith('/24h'))
        return {
          data: {
            1753: {
              avgHighPrice: 1500,
              highPriceVolume: 100,
              avgLowPrice: 1500,
              lowPriceVolume: 100,
            },
            536: {
              avgHighPrice: 2000,
              highPriceVolume: 100,
              avgLowPrice: 2000,
              lowPriceVolume: 100,
            },
          },
        };
      return undefined;
    });
    const loaders = emptyLoaders({
      loadNpcDrops: () => ({ syncedAt: 's', sources: [], ...DROPS }),
      loadBottedNpcs: () => ({ writtenAt: '2026-12-15', npcs: GREEN_DRAGON_BOTTED }),
      loadSkilling: () => ({
        syncedAt: 's',
        sources: [],
        activities: [
          {
            wikiPage: 'Green dragon (Hunter)',
            name: 'Green dragon (Hunter)',
            skill: 'hunter',
            level: 1,
            origin: 'drops',
          },
        ],
        products: [],
      }),
    });
    const prices = new PricesSource(m.fetch);
    const now = Date.UTC(2026, 11, 15, 12);
    const d = await botWatchSource('NPC', 'Green dragon', 'MONTH', loaders, prices, now);
    expect(d?.items.map((i) => [i.name, i.gpPerAction, i.botted])).toEqual([
      ['Dragon bones', 2000, true],
      ['Green dragonhide', 1500, true],
    ]);
    expect(d?.evidence).toHaveLength(1);
    expect(await botWatchSource('NPC', 'Nobody', 'MONTH', loaders, prices, now)).toBeNull();

    const found = await searchSources('green drag', 10, loaders);
    expect(found.map((f) => [f.kind, f.id])).toEqual([
      ['NPC', 'Green dragon'],
      ['ACTIVITY', 'Green dragon (Hunter)'],
    ]);
    expect(await searchSources('g', 10, loaders)).toEqual([]);
  });
});

describe('recency of botting sources', () => {
  it('counts only sources dated within three years', () => {
    expect(isCurrentClaim('2024-01-01', NOW)).toBe(true);
    expect(isCurrentClaim('2023-12-15', NOW)).toBe(true);
    expect(isCurrentClaim('2023-12-14', NOW)).toBe(false);
    expect(isCurrentClaim('2018-10-17', NOW)).toBe(false);
    expect(isCurrentClaim(null, NOW)).toBe(false);
    expect(isCurrentClaim('not a date', NOW)).toBe(false);
  });

  it('keeps an old claim as context but does not confirm with it', () => {
    const old = [{ ...GREEN_DRAGON_BOTTED[0]!, sourceDate: '2014-02-25' }];
    const catalog = npcCatalog({ syncedAt: '', sources: [], ...DROPS }, old, NOW);
    expect(catalog.claims[0]!.current).toBe(false);
    const rows = buildRows({
      args: ARGS,
      mapping: MAPPING,
      windows: windows(week({ 1753: [1500, 1500, 3000] }), week({ 1753: [1875, 1875, 2000] })),
      catalog,
    });
    expect(rows[0]!.signals).not.toContain('CONFIRMED_BOTTED_SOURCE');
  });
});

describe('shop floors', () => {
  const index = buildItemIndex([
    {
      id: 565,
      name: 'Blood rune',
      members: true,
    },
    {
      id: 892,
      name: 'Rune arrow',
      members: false,
    },
  ]);

  it('keeps the best flat shop and the best shop overall, coins only', () => {
    const floors = buildShopFloors(
      [
        {
          sold_by: "Ali's Discount Wares",
          sold_item: 'Blood rune',
          store_buy_price: '200',
          store_currency: 'Coins',
          store_delta: '0',
        },
        {
          sold_by: 'Magic Guild Store',
          sold_item: 'Blood rune',
          store_buy_price: '240',
          store_currency: 'Coins',
          store_delta: '0.1',
        },
        {
          sold_by: 'Regath',
          sold_item: 'Blood rune',
          store_buy_price: '160',
          store_currency: 'Coins',
          store_delta: '1',
        },
        {
          sold_by: 'Token shop',
          sold_item: 'Blood rune',
          store_buy_price: '900',
          store_currency: 'Tokkul',
          store_delta: '0',
        },
        {
          sold_by: "Hickton's",
          sold_item: 'Rune arrow',
          store_buy_price: '200',
          store_currency: 'Coins',
          store_delta: '1',
        },
        {
          sold_by: 'Nobody',
          sold_item: 'Rune arrow',
          store_buy_price: '0',
          store_currency: 'Coins',
          store_delta: '0',
        },
      ],
      index,
    );
    expect(floors).toEqual([
      { itemId: 565, shop: "Ali's Discount Wares", buyPrice: 200, flat: true },
      { itemId: 565, shop: 'Magic Guild Store', buyPrice: 240, flat: false },
      { itemId: 892, shop: "Hickton's", buyPrice: 200, flat: false },
    ]);
  });

  it('uses a flat shop as a hard floor, else 10% of value as a soft one', () => {
    const rune = {
      id: 565,
      name: 'Blood rune',
      members: true,
      limit: 1,
      highAlch: 240,
      value: 400,
      examine: null,
      icon: null,
    };
    const ali = { itemId: 565, shop: "Ali's Discount Wares", buyPrice: 200, flat: true };
    expect(shopFloorFor(rune, ali)).toEqual({
      price: 200,
      shop: "Ali's Discount Wares",
      hard: true,
    });
    expect(shopFloorFor(rune, undefined)).toEqual({ price: 40, shop: null, hard: false });
    expect(shopFloorFor({ ...rune, value: null }, undefined)).toBeNull();
  });
});

describe('long-run history signals', () => {
  const DAY = 86_400;
  const now = NOW / 1000;
  /** Daily points ending today: `base` volume for a year, then `recent` for the last week. */
  const daily = (base: number, recent: number, from: number, to: number) =>
    Array.from({ length: 365 }, (_, i) => {
      const age = 364 - i;
      const price = from + ((to - from) * i) / 364;
      const volume = age < 7 ? recent : base;
      return {
        timestamp: now - age * DAY,
        avgHigh: price,
        avgLow: price,
        highVolume: volume / 2,
        lowVolume: volume / 2,
      };
    });
  /** Weekly guide prices over four years, ending at `last`. */
  const guide = (last: number) =>
    Array.from({ length: 209 }, (_, i) => ({
      timestamp: now - (208 - i) * 7 * DAY,
      price: i === 208 ? last : 3000 + (i % 10) * 100,
      volume: null,
    }));

  it('flags a multi-year low and a volume glut while the price falls', () => {
    const r = historySignals(11959, daily(2_000_000, 5_000_000, 3000, 2000), guide(1900), NOW);
    expect(r.percentile).toBeLessThanOrEqual(0.1);
    expect(r.volumeRatio).toBeCloseTo(2.5);
    expect(r.trend).toBeLessThan(0);
    expect(r.signals).toEqual(['MULTI_YEAR_LOW', 'VOLUME_GLUT']);
  });

  it('flags supply gone when volume dries up while the price rises', () => {
    const r = historySignals(11959, daily(2_000_000, 400_000, 2000, 3800), guide(3800), NOW);
    expect(r.signals).toEqual(['SUPPLY_GONE']);
  });

  it('needs two years of guide history and two months of volume', () => {
    const short = guide(1900).slice(-52);
    const r = historySignals(1, daily(1, 1, 1, 1).slice(-30), short, NOW);
    expect(r.percentile).toBeNull();
    expect(r.volumeRatio).toBeNull();
    expect(r.signals).toEqual([]);
  });
});
