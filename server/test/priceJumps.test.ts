import { describe, expect, it } from 'vitest';
import { npcCatalog } from '../src/ge/botWatch.js';
import {
  buildJumps,
  contextEvents,
  findOnset,
  jumpCause,
  jumpState,
  planWindow,
  priceJumps,
  type PriceJumpsArgs,
} from '../src/ge/priceJumps.js';
import { TtlCache } from '../src/sources/cache.js';
import { NewsSource, decodeXml, parseNewsRss } from '../src/sources/news.js';
import { PricesSource, type MarketItem, type PriceAverage } from '../src/sources/prices.js';
import type { NpcDropsSnapshot } from '../src/snapshots/types.js';
import { emptyLoaders, mockFetch } from './helpers.js';

const HOUR = 3600;
const DAY = 86_400;
const NOW = Date.UTC(2026, 11, 18, 17, 30);

const ARGS: PriceJumpsArgs = {
  window: 'DAY',
  direction: 'UP',
  minChange: 0.1,
  minDailyVolume: 0,
  minPrice: 0,
};

const avg = (price: number, volume: number): PriceAverage => ({
  avgHigh: price,
  avgLow: price,
  highVolume: volume / 2,
  lowVolume: volume / 2,
});

const item = (id: number, name: string, limit: number | null = 10_000): MarketItem => ({
  item: { id, name, examine: null, members: true, limit, highAlch: null, icon: null },
  high: null,
  highTime: null,
  volume: null,
});

/** 24 hourly buckets for each item: `prices[id]` is a function of the bucket index. */
const hourly = (prices: Record<number, (i: number) => [number, number] | null>) =>
  Array.from({ length: 24 }, (_, i) => {
    const m = new Map<number, PriceAverage>();
    for (const [id, f] of Object.entries(prices)) {
      const v = f(i);
      if (v) m.set(Number(id), avg(v[0], v[1]));
    }
    return m;
  });

const days = (prices: Record<number, [number, number]>) =>
  Array.from({ length: 7 }, () => {
    const m = new Map<number, PriceAverage>();
    for (const [id, [p, v]] of Object.entries(prices)) m.set(Number(id), avg(p, v));
    return m;
  });

describe('price jump windows', () => {
  it('plans the last complete hour, day and week with the week before as baseline', () => {
    const hour = planWindow('HOUR', NOW);
    expect(hour.buckets).toHaveLength(24);
    expect(hour.buckets[23]).toBe(Date.UTC(2026, 11, 18, 16) / 1000);
    expect(hour.recentIndex).toBe(23);
    expect(hour.baselineDays[0]).toBe(Date.UTC(2026, 11, 11) / 1000);
    expect(hour.baselineDays[6]).toBe(Date.UTC(2026, 11, 17) / 1000);

    const day = planWindow('DAY', NOW);
    expect(day.buckets[0]).toBe(Date.UTC(2026, 11, 17, 17) / 1000);
    // The 24 hours start yesterday, so the baseline ends the day before: no overlap.
    expect(day.baselineDays[6]).toBe(Date.UTC(2026, 11, 16) / 1000);

    const week = planWindow('WEEK', NOW);
    expect(week.buckets).toHaveLength(14);
    expect(week.bucketSeconds).toBe(DAY);
    expect(week.buckets[13]).toBe(Date.UTC(2026, 11, 17) / 1000);
    expect(week.baselineDays).toEqual(week.buckets.slice(0, 7));
  });
});

describe('onset, state and cause', () => {
  it('dates a move from the latest run past halfway, skipping untraded buckets', () => {
    // Baseline 100, recent 200: halfway is 150.
    expect(findOnset([100, 100, 160, null, 200, 190], 100, 200)).toEqual({
      start: 2,
      before: false,
      peak: 4,
    });
    // A spike that came back, then the real move.
    expect(findOnset([100, 170, 100, 160, 180], 100, 200)?.start).toBe(3);
    // Already past halfway in the first traded bucket.
    expect(findOnset([null, 180, 200], 100, 200)).toEqual({ start: 1, before: true, peak: 2 });
    // Falls work the same way, with the lowest bucket as the peak.
    expect(findOnset([100, 100, 70, 50, 60], 100, 60)).toEqual({
      start: 2,
      before: false,
      peak: 3,
    });
    expect(findOnset([100, 110], 100, 200)).toBeNull();
  });

  it('reads the current price against the peak', () => {
    expect(jumpState(100, 200, 210).state).toBe('BUILDING');
    expect(jumpState(100, 200, 170)).toEqual({ kept: 0.7, state: 'HOLDING' });
    expect(jumpState(100, 200, 140).state).toBe('REVERTING');
    expect(jumpState(100, 50, 55).state).toBe('HOLDING');
    expect(jumpState(100, 200, null)).toEqual({ kept: null, state: null });
  });

  it('picks one cause, thin markets first', () => {
    expect(jumpCause('UP', ['VOLUME_SURGE', 'THIN_MARKET'])).toBe('THIN_MARKET');
    expect(jumpCause('UP', ['VOLUME_SURGE'])).toBe('DEMAND_SURGE');
    expect(jumpCause('UP', ['VOLUME_DRY', 'BOTTED_SOURCE'])).toBe('SUPPLY_CUT');
    expect(jumpCause('DOWN', ['VOLUME_SURGE'])).toBe('DUMP');
    expect(jumpCause('DOWN', ['VOLUME_DRY'])).toBe('BUYERS_GONE');
    expect(jumpCause('UP', ['WIDE_SPREAD'])).toBe('REPRICED');
  });
});

const DROPS: Pick<NpcDropsSnapshot, 'npcs' | 'drops'> = {
  npcs: [
    { wikiPage: 'Revenant knight', combatLevel: 126, slayerLevel: null, members: true },
    { wikiPage: 'Goblin', combatLevel: 2, slayerLevel: null, members: false },
  ],
  drops: [
    { npc: 'Revenant knight', itemId: 1, rarity: '1/50', chance: 0.02, quantity: '1' },
    { npc: 'Revenant knight', itemId: 2, rarity: '1/50', chance: 0.02, quantity: '1' },
    { npc: 'Revenant knight', itemId: 3, rarity: '1/50', chance: 0.02, quantity: '1' },
    { npc: 'Goblin', itemId: 4, rarity: 'Always', chance: 1, quantity: '1' },
  ],
} as Pick<NpcDropsSnapshot, 'npcs' | 'drops'>;

describe('buildJumps', () => {
  const plan = planWindow('DAY', NOW);
  const market = [
    item(1, 'Ether', 1000),
    item(2, 'Bracelet', 100),
    item(3, 'Shard'),
    item(4, 'Bones', 7),
  ];
  const startedHour = plan.buckets[12]!;
  const catalog = npcCatalog(
    { syncedAt: 's', sources: [], ...DROPS } as NpcDropsSnapshot,
    [
      {
        wikiPage: 'Revenant knight',
        evidence: 'Botted.',
        sourceUrl: 'https://example.com/r',
        sourceDate: '2026-06-01',
        estimated: true,
      },
    ],
    NOW,
  );

  const input = () => ({
    args: ARGS,
    plan,
    market,
    // 1 doubles from hour 12 on heavy volume; 2 rises from hour 4 on a fifth of its volume;
    // 3 is flat; 4 rises on a trickle.
    buckets: hourly({
      1: (i) => (i < 12 ? [100, 100] : [200, 400]),
      2: (i) => (i < 4 ? [1000, 10] : [1150, 1]),
      3: () => [50, 100],
      4: (i) => (i % 6 === 0 ? [30, 1] : null),
    }),
    baseline: days({ 1: [100, 2400], 2: [1000, 240], 3: [50, 2400], 4: [20, 2] }),
    fiveMinute: new Map([[1, avg(205, 10)]]),
    latest: new Map([
      [1, { high: 210, low: 190 }],
      [2, { high: 1400, low: 1200 }],
    ]),
    catalogs: [catalog],
    banWaves: [
      {
        date: '2026-12-10',
        title: 'Wave',
        sourceUrl: 'https://example.com/w',
        estimated: false,
      },
    ],
    news: [
      {
        title: 'Christmas event',
        category: 'Game Updates',
        url: 'https://example.com/n',
        date: '2026-12-17',
      },
    ],
  });

  it('finds the moves, dates them and reads each one', () => {
    const { total, rows } = buildJumps(input());
    expect(total).toBe(3);
    // Most gp traded a day first: 150 × 6,000, 1,150 × 60, 30 × 4.
    expect(rows.map((r) => r.itemId)).toEqual([1, 2, 4]);

    const [ether, bracelet, bones] = rows;
    // The median of 12 hours at 100 and 12 at 200.
    expect(ether!.change).toBeCloseTo(0.5);
    expect(ether!.startedAt).toBe(startedHour);
    expect(ether!.startedBefore).toBe(false);
    expect(ether!.peakPrice).toBe(200);
    expect(ether!.current).toBe(205);
    expect(ether!.state).toBe('BUILDING');
    expect(ether!.spread).toBeCloseTo(210 / 190 - 1);
    // 12 hours × 400 + 12 × 100 = 6,000 a day against 2,400.
    expect(ether!.volumeRatio).toBeCloseTo(2.5);
    expect(ether!.signals).toEqual([
      'VOLUME_SURGE',
      'WIDE_SPREAD',
      'BOTTED_SOURCE',
      'SOURCE_MOVE',
      'AFTER_BAN_WAVE',
      'AFTER_UPDATE',
    ]);
    expect(ether!.cause).toBe('DEMAND_SURGE');
    expect(ether!.events.map((e) => e.kind)).toEqual(['GAME_UPDATE', 'BAN_WAVE']);
    expect(ether!.sourceMove).toMatchObject({
      source: { id: 'Revenant knight' },
      moved: 2,
      traded: 3,
      movers: [{ itemId: 2, name: 'Bracelet' }],
    });
    expect(ether!.sources[0]).toMatchObject({ name: 'Revenant knight', botted: true });
    expect(ether!.sparkline).toHaveLength(24);

    // Two traded hours a day against a buy limit of 7: anyone can move it.
    expect(bones!.signals).toContain('THIN_MARKET');
    expect(bones!.cause).toBe('THIN_MARKET');

    // Up 15% while trading a quarter as much: supply was cut.
    expect(bracelet!.change).toBeCloseTo(0.15);
    expect(bracelet!.volumeRatio).toBeCloseTo(0.25);
    expect(bracelet!.cause).toBe('SUPPLY_CUT');
    expect(bracelet!.startedAt).toBe(plan.buckets[4]);
    expect(bracelet!.current).toBe(1300);
    expect(bracelet!.state).toBe('BUILDING');
  });

  it('uses the median, so a few extreme trades are flagged, not counted as a move', () => {
    const i = input();
    i.buckets = hourly({
      1: (h) => (h === 5 ? [5000, 1] : [100, 100]),
      3: (h) => (h === 9 ? [900, 1] : [60, 100]),
    });
    const { rows } = buildJumps(i);
    expect(rows.map((r) => r.itemId)).toEqual([3]);
    expect(rows[0]!.change).toBeCloseTo(0.2);
    expect(rows[0]!.signals).toContain('SPIKY_TRADES');
  });

  it('applies the filters and the direction', () => {
    expect(buildJumps({ ...input(), args: { ...ARGS, minChange: 0.4 } }).rows).toHaveLength(2);
    expect(buildJumps({ ...input(), args: { ...ARGS, minPrice: 150 } }).rows).toHaveLength(2);
    expect(
      buildJumps({ ...input(), args: { ...ARGS, minDailyVolume: 1000 } }).rows.map((r) => r.itemId),
    ).toEqual([1]);
    expect(buildJumps({ ...input(), args: { ...ARGS, direction: 'DOWN' } }).total).toBe(0);
  });

  it('does not tie a move to events when it began before the timeline', () => {
    const i = input();
    i.buckets = hourly({ 1: () => [200, 400] });
    const [row] = buildJumps(i).rows;
    expect(row!.startedBefore).toBe(true);
    expect(row!.events).toEqual([]);
    expect(row!.signals).not.toContain('AFTER_UPDATE');
  });

  it('lists recent news and ban waves newest first', () => {
    const ev = contextEvents(
      planWindow('DAY', NOW).buckets[23]!,
      [{ date: '2026-01-01', title: 'Old', sourceUrl: 'u', estimated: false }],
      [
        { title: 'A', category: 'Community', url: 'a', date: '2026-12-10' },
        { title: 'B', category: 'Game Updates', url: 'b', date: '2026-12-16' },
        { title: 'C', category: 'Game Updates', url: 'c', date: '2026-10-01' },
      ],
    );
    expect(ev.map((e) => [e.title, e.kind])).toEqual([
      ['B', 'GAME_UPDATE'],
      ['A', 'NEWS'],
    ]);
  });
});

describe('priceJumps loader', () => {
  it('downloads whole-market hours and days once, and steps back while an hour is unpublished', async () => {
    const lastHour = Date.UTC(2026, 11, 18, 16) / 1000;
    const m = mockFetch((url) => {
      if (url.pathname.endsWith('/mapping')) return [{ id: 1, name: 'Ether', members: true }];
      if (url.pathname.endsWith('/latest')) return { data: { 1: { high: 210, low: 190 } } };
      if (url.pathname.endsWith('/5m') || (url.pathname.endsWith('/1h') && !url.search))
        return { data: {} };
      const t = Number(url.searchParams.get('timestamp'));
      if (url.pathname.endsWith('/1h')) {
        if (t === lastHour) return { data: {} };
        return {
          data: {
            1: { avgHighPrice: 200, highPriceVolume: 50, avgLowPrice: 200, lowPriceVolume: 50 },
          },
        };
      }
      if (url.pathname.endsWith('/24h'))
        return {
          data: {
            1: { avgHighPrice: 100, highPriceVolume: 50, avgLowPrice: 100, lowPriceVolume: 50 },
          },
        };
      if (url.hostname === 'secure.runescape.com') return new Response('<rss></rss>');
      return undefined;
    });
    const prices = new PricesSource(m.fetch);
    const news = new NewsSource(m.fetch);
    const r = await priceJumps(ARGS, emptyLoaders(), prices, news, NOW);
    expect(r.buckets[23]).toBe(lastHour - HOUR);
    expect(r.rows.map((x) => x.itemId)).toEqual([1]);
    expect(r.rows[0]!.change).toBeCloseTo(1);
    expect(r.newsAvailable).toBe(true);
    expect(r.baselineTo).toBe('2026-12-16');
    const hourly = m.calls.filter((c) => c.includes('/1h?timestamp=')).length;
    const daily = m.calls.filter((c) => c.includes('/24h?timestamp=')).length;
    expect(daily).toBe(7);

    await priceJumps(ARGS, emptyLoaders(), prices, news, NOW);
    // Cached hours are not fetched again; only the unpublished one is retried.
    expect(m.calls.filter((c) => c.includes('/1h?timestamp=')).length).toBe(hourly + 1);
    expect(m.calls.filter((c) => c.includes('/24h?timestamp=')).length).toBe(daily);
  });
});

describe('news feed', () => {
  it('parses Jagex RSS items', () => {
    const xml = `<rss><channel><title>Feed</title>
      <item><title>Dungeons &amp; Dragons</title><category>Game Updates</category>
      <link>https://secure.runescape.com/m=news/x?oldschool=1</link>
      <pubDate>Wed, 16 Dec 2026 00:00:00 GMT</pubDate></item>
      <item><title>We&#8217;re back</title><link>https://y</link>
      <pubDate>Thu, 17 Dec 2026 00:00:00 GMT</pubDate></item>
      <item><title>No date</title><link>https://z</link></item>
    </channel></rss>`;
    expect(parseNewsRss(xml)).toEqual([
      { title: 'We’re back', category: '', url: 'https://y', date: '2026-12-17' },
      {
        title: 'Dungeons & Dragons',
        category: 'Game Updates',
        url: 'https://secure.runescape.com/m=news/x?oldschool=1',
        date: '2026-12-16',
      },
    ]);
    expect(decodeXml(' Fish &amp; chips&#x2019; ')).toBe('Fish & chips’');
  });

  it('returns null when the feed is down, and sends the User-Agent', async () => {
    const m = mockFetch(() => undefined);
    expect(await new NewsSource(m.fetch).recent()).toBeNull();
    expect(m.headers[0]!['user-agent']).toMatch(/osrs-helper/);
  });
});

describe('TtlCache maxEntries', () => {
  it('drops the oldest entries past the limit', async () => {
    const c = new TtlCache<number>(60_000, () => 0, 2);
    let loads = 0;
    const load = (v: number) => async () => (loads++, v);
    await c.get('a', load(1));
    await c.get('b', load(2));
    await c.get('c', load(3));
    expect(loads).toBe(3);
    await c.get('c', load(3));
    await c.get('b', load(2));
    expect(loads).toBe(3);
    await c.get('a', load(1));
    expect(loads).toBe(4);
  });
});
