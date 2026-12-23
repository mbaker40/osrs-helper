import { describe, expect, it } from 'vitest';
import {
  buildPriceHistoryItem,
  keepWindow,
  marketIndex,
  medianDailyVolume,
  parseGuideRows,
  pickUniverse,
  quantiles,
  rangeQuantiles,
  relativeQuantiles,
  seasonalWindows,
  validatePriceHistory,
  type DayPrices,
} from '../scripts/lib/priceHistory.js';
import type { PriceJumpRowModel } from '../src/ge/priceJumps.js';
import { rater } from '../src/ge/ratings.js';
import {
  buildWatchlist,
  nearSeason,
  rangePosition,
  ratingFor,
  recipeLinks,
  type WatchArgs,
} from '../src/ge/watchlist.js';
import type {
  ActionsSnapshot,
  PriceHistoryItem,
  PriceHistorySnapshot,
  SeasonalWindow,
} from '../src/snapshots/types.js';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 18, 12);

describe('price history (sync)', () => {
  it('parses Weird Gloop rows by day, oldest first, skipping bad rows', () => {
    const p = parseGuideRows(
      {
        '5': [
          [Date.UTC(2020, 0, 2), 20],
          [Date.UTC(2020, 0, 1), 10],
          ['x', 3],
          [Date.UTC(2020, 0, 3), 0],
        ],
      },
      5,
    );
    expect([...p]).toEqual([
      ['2020-01-01', 10],
      ['2020-01-02', 20],
    ]);
    expect(parseGuideRows({}, 5).size).toBe(0);
  });

  it('interpolates quantiles', () => {
    expect(quantiles([4, 0, 2], 4)).toEqual([0, 1, 2, 3, 4]);
  });

  it('needs two years of history for a range, and uses the last three', () => {
    const long: DayPrices = new Map();
    for (let d = 0; d < 6 * 365; d++)
      long.set(
        new Date(NOW - d * DAY).toISOString().slice(0, 10),
        d <= 3 * 365 ? 100 + (d % 10) : 1,
      );
    const sorted = new Map([...long].sort(([a], [b]) => (a < b ? -1 : 1)));
    const q = rangeQuantiles(sorted, NOW)!;
    expect(q).toHaveLength(21);
    expect(q[0]).toBe(100); // the 1 gp days are over three years old
    const short = new Map([[new Date(NOW - 400 * DAY).toISOString().slice(0, 10), 5]]);
    expect(rangeQuantiles(short, NOW)).toBeNull();
  });

  it('indexes the market and ranges each item against it', () => {
    const histories = new Map<number, DayPrices>();
    for (let id = 1; id <= 25; id++) {
      const p: DayPrices = new Map();
      for (let t = NOW - 4 * 365 * DAY; t <= NOW; t += DAY) {
        // Every item halves over the last year; item 1 also doubles in its last month.
        const late = t > NOW - 365 * DAY;
        const spike = id === 1 && t > NOW - 30 * DAY ? 2 : 1;
        p.set(new Date(t).toISOString().slice(0, 10), (late ? 50 : 100) * spike);
      }
      histories.set(id, new Map([...p].sort(([a], [b]) => (a < b ? -1 : 1))));
    }
    const index = marketIndex(histories, NOW);
    const today = new Date(NOW).toISOString().slice(0, 10);
    expect(index.get(today)).toBe(0.5);
    const rel1 = relativeQuantiles(histories.get(1)!, index, NOW)!;
    const rel2 = relativeQuantiles(histories.get(2)!, index, NOW)!;
    // Item 2 just follows the market: flat once the market is taken out.
    expect(rel2[0]).toBe(rel2[20]);
    // Item 1's spike shows up as the top of its market-adjusted range.
    expect(rel1[20]).toBeCloseTo(rel2[20]! * 2);
  });

  it('takes the median daily volume, leaving out the last week', () => {
    const rows = Array.from({ length: 67 }, (_, i) => ({
      timestamp: i,
      highPriceVolume: i < 60 ? i : 1_000_000,
      lowPriceVolume: 0,
    }));
    expect(medianDailyVolume(rows)).toBe(29.5);
    expect(medianDailyVolume(rows.slice(0, 30))).toBeNull();
  });

  it('keeps a window only when nearly every year, the last three included, agrees', () => {
    const years = (xs: number[]) => xs.map((excess, i) => ({ year: 2016 + i, excess }));
    expect(keepWindow(years([0.1, 0.1, 0.1, -0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]))).toBe(true);
    // Two years against.
    expect(keepWindow(years([0.1, -0.1, 0.1, -0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]))).toBe(false);
    // The latest year disagrees.
    expect(keepWindow(years([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, -0.01]))).toBe(false);
    // Too small.
    expect(keepWindow(years(Array(10).fill(0.01)))).toBe(false);
    // Too few years.
    expect(keepWindow(years(Array(7).fill(0.2)))).toBe(false);
  });

  it('finds a December dip against the market', () => {
    const histories = new Map<number, DayPrices>();
    for (let id = 1; id <= 25; id++) {
      const p: DayPrices = new Map();
      for (let t = Date.UTC(2014, 0, 1); t <= NOW; t += DAY) {
        const d = new Date(t);
        // Item 1 is a quarter cheaper from Dec 10 to Dec 31 every year; the rest drift.
        const dip = id === 1 && d.getUTCMonth() === 11 && d.getUTCDate() >= 10 ? 0.75 : 1;
        p.set(d.toISOString().slice(0, 10), 1000 * dip * (1 + id / 1000));
      }
      histories.set(id, p);
    }
    const found = seasonalWindows(histories, NOW).get(1)!;
    const dec1 = found.find((w) => w.start === '12-01')!;
    expect(dec1.meanExcess).toBeCloseTo(Math.log(0.75), 5);
    expect(dec1.agreeing).toBe(10);
    expect(dec1.years).toBe(10);
    // Prices climb back from Dec 16 into January.
    expect(found.find((w) => w.start === '12-16')!.meanExcess).toBeGreaterThan(0);
    expect(seasonalWindows(histories, NOW).get(2)).toBeUndefined();
  });

  it('picks the most gp traded and validates the snapshot', () => {
    const day = {
      '1': { avgHighPrice: 10, highPriceVolume: 100, lowPriceVolume: 0 },
      '2': { avgHighPrice: 1000, highPriceVolume: 5, lowPriceVolume: 5 },
      '3': { avgLowPrice: 1, highPriceVolume: 0, lowPriceVolume: 1 },
      '4': { avgHighPrice: 1e9, highPriceVolume: 1 },
    };
    expect(pickUniverse(day, new Set([1, 2, 3]), 2)).toEqual([2, 1]);

    const item = buildPriceHistoryItem(
      1,
      'Thing',
      new Map([['2020-01-01', 5]]),
      [],
      [],
      new Map(),
      NOW,
    )!;
    const snap: PriceHistorySnapshot = {
      syncedAt: '',
      sources: [],
      seasonDays: 21,
      seasonMinYears: 8,
      seasonMaxAgainst: 1,
      seasonRecentYears: 3,
      seasonMinMove: 0.05,
      items: [item, { ...item, quantiles: [3, 2] }],
    };
    const errors = validatePriceHistory(snap);
    expect(errors).toContain('only 2 items');
    expect(errors).toContain('Thing: duplicate id 1');
    expect(errors).toContain('Thing: quantiles not 21 rising values');
  });
});

describe('watchlist', () => {
  it('places a price in its range', () => {
    const q = Array.from({ length: 21 }, (_, i) => 100 + i * 10);
    expect(rangePosition(q, 50)).toBe(0);
    expect(rangePosition(q, 100)).toBe(0);
    expect(rangePosition(q, 105)).toBeCloseTo(0.025);
    expect(rangePosition(q, 200)).toBe(0.5);
    expect(rangePosition(q, 999)).toBe(1);
  });

  it('links recipe inputs, outputs and siblings of an uncommon input', () => {
    const action = (inputs: string[], output: string) => ({
      inputs: inputs.map((item) => ({ item, itemId: null, quantity: 1 })),
      outputs: [{ item: output, itemId: null, quantity: 1 }],
    });
    const snap = {
      actions: [
        action(['Unpowered orb', 'Feather'], 'Air orb'),
        action(['Unpowered orb', 'Feather'], 'Earth orb'),
        action(['Dart tip', 'Feather'], 'Dart'),
        ...['A', 'B', 'C', 'D', 'E', 'F'].map((x) => action(['Feather'], `${x} arrow`)),
      ],
    } as unknown as ActionsSnapshot;
    const names = ['Unpowered orb', 'Feather', 'Air orb', 'Earth orb', 'Dart tip', 'Dart'].concat(
      ['A', 'B', 'C', 'D', 'E', 'F'].map((x) => `${x} arrow`),
    );
    const ids = new Map(names.map((n, i) => [n.toLowerCase(), i + 1]));
    const links = recipeLinks([snap], ids);
    expect(links.get(3)).toEqual(
      new Map([
        [1, 'MADE_FROM'],
        [2, 'MADE_FROM'],
        [4, 'SIBLING'],
      ]),
    );
    expect(links.get(5)).toEqual(new Map([[6, 'MAKES']]));
    // A dart needs its tip whichever feather is used; an offering takes any one herb.
    const alternatives = {
      actions: [
        action(['Dart tip', 'Feather'], 'Dart'),
        action(['Dart tip', 'Unpowered orb'], 'Dart'),
        action(['Dart tip', 'Air orb'], 'Dart'),
        action(['A arrow'], 'Earth orb'),
        action(['B arrow'], 'Earth orb'),
        action(['C arrow'], 'Earth orb'),
      ],
    } as unknown as ActionsSnapshot;
    const alt = recipeLinks([alternatives], ids);
    expect(alt.get(6)).toEqual(new Map([[5, 'MADE_FROM']]));
    expect(alt.has(4)).toBe(false);
    // Feather makes nine things: too common to link them to each other.
    expect(links.get(3)!.has(6)).toBe(false);
  });

  it('finds the seasonal window starting within a week', () => {
    const w = (start: string): SeasonalWindow => ({
      start,
      meanExcess: -0.1,
      agreeing: 9,
      years: 10,
      perYear: [],
    });
    expect(nearSeason([w('12-16'), w('06-01')], NOW)?.start).toBe('12-16');
    expect(nearSeason([w('12-01')], NOW)).toBeNull();
    expect(nearSeason([w('01-01')], Date.UTC(2026, 11, 28))?.start).toBe('01-01');
  });

  const q = Array.from({ length: 21 }, (_, i) => 100 + i * 10); // 100..300
  const hist = (itemId: number, extra: Partial<PriceHistoryItem> = {}): PriceHistoryItem => ({
    itemId,
    name: `Item ${itemId}`,
    firstDate: '2015-01-01',
    quantiles: q,
    relativeQuantiles: q,
    medianDailyVolume: 1000,
    seasons: [],
    ...extra,
  });
  const reading = (itemId: number, extra: Partial<PriceJumpRowModel> = {}): PriceJumpRowModel => ({
    itemId,
    name: `Item ${itemId}`,
    members: true,
    limit: 100,
    price: 200,
    baselinePrice: 200,
    change: 0,
    current: 200,
    latestHigh: 202,
    latestLow: 198,
    spread: 0.02,
    dailyVolume: 1000,
    baselineDailyVolume: 1000,
    volumeRatio: 1,
    startedAt: null,
    startedBefore: false,
    peakPrice: null,
    peakAt: null,
    kept: null,
    state: null,
    cause: 'REPRICED',
    signals: [],
    sparkline: [200, 200],
    sources: [],
    sourceCount: 0,
    sourceMove: null,
    events: [],
    ...extra,
  });
  const snapshot = (items: PriceHistoryItem[]): PriceHistorySnapshot => ({
    syncedAt: '2026-12-18T00:00:00Z',
    sources: [],
    seasonDays: 21,
    seasonMinYears: 8,
    seasonMaxAgainst: 1,
    seasonRecentYears: 3,
    seasonMinMove: 0.05,
    items,
  });
  const args: WatchArgs = { view: 'TAILWINDS', minDailyVolume: 100, minPrice: 50 };
  // Twenty items at their three-year median hold the market level at 1.
  const fillerIds = Array.from({ length: 20 }, (_, i) => 100 + i);
  const fillers = fillerIds.map((id) => hist(id));
  const fillerWeek = () => fillerIds.map((id) => reading(id));

  it('counts tailwinds and headwinds and sorts by score', () => {
    const dec16: SeasonalWindow = {
      start: '12-16',
      meanExcess: 0.08,
      agreeing: 9,
      years: 10,
      perYear: [],
    };
    const history = snapshot([
      // 1: low in range, related item 9 rising, seasonal tailwind: +3.
      hist(1, { seasons: [dec16] }),
      // 2: rising and building, but already jumped 25% in a day: 0, dropped from both views.
      hist(2),
      // 3: low in range, botted, falling on a glut: +2 -2 = 0.
      hist(3),
      // 4: high in range and fading: -2.
      hist(4),
      // 5: supply gone: +1.
      hist(5, { medianDailyVolume: 5000 }),
      // 6: thin market: skipped.
      hist(6),
      // 7: under the volume floor: skipped.
      hist(7),
      ...fillers,
    ]);
    const week = [
      reading(1, { current: 110, change: 0.01 }),
      reading(2, { change: 0.12, state: 'BUILDING' }),
      reading(3, {
        current: 105,
        change: -0.1,
        state: 'BUILDING',
        signals: ['BOTTED_SOURCE'],
        dailyVolume: 2500,
      }),
      reading(4, { current: 295, change: 0.08, state: 'REVERTING' }),
      reading(5, { change: 0.02 }),
      reading(6, { current: 100, signals: ['THIN_MARKET'] }),
      reading(7, { current: 100, dailyVolume: 10 }),
      reading(9, { change: 0.2 }),
      ...fillerWeek(),
    ];
    const day = [reading(2, { change: 0.25, state: 'BUILDING' })];
    const links = new Map([[1, new Map([[9, 'MAKES' as const]])]]);
    const tail = buildWatchlist({ args, history, week, day, links, nowMs: NOW });
    expect(tail.rows.map((r) => [r.itemId, r.score])).toEqual([
      [1, 3],
      [5, 1],
    ]);
    expect(tail.rows[0]!.reasons).toEqual(['LOW_IN_RANGE', 'RELATED_RISING', 'SEASONAL_TAILWIND']);
    expect(tail.rows[0]!.related).toEqual([{ itemId: 9, name: 'Item 9', change: 0.2 }]);
    expect(tail.rows[0]!.season?.start).toBe('12-16');
    expect(tail.rows[0]!.rangePosition).toBe(0.05);
    expect(tail.rows[0]!.relativePosition).toBe(0.05);
    expect(tail.marketLevel).toBe(1);
    expect(tail.rows[1]!.reasons).toEqual(['SUPPLY_GONE']);
    expect(tail.rows[1]!.volumeVsNormal).toBe(0.2);

    const head = buildWatchlist({
      args: { ...args, view: 'HEADWINDS' },
      history,
      week,
      day,
      links,
      nowMs: NOW,
    });
    expect(head.rows.map((r) => [r.itemId, r.score, r.reasons])).toEqual([
      [4, -2, ['HIGH_IN_RANGE', 'FADING']],
    ]);

    const all = buildWatchlist({
      args: { ...args, view: 'TAILWINDS', minDailyVolume: 0 },
      history: snapshot([hist(3), hist(2), ...fillers]),
      week,
      day,
      links,
      nowMs: NOW,
    });
    expect(all.total).toBe(0);
  });

  it("takes the whole market's drift out of the range", () => {
    // Every item trades at 60% of its three-year median: low in gp, ordinary for this market.
    const history = snapshot([hist(1), ...fillers]);
    const week = [1, ...fillerIds].map((id) => reading(id, { current: 120 }));
    const all = buildWatchlist({ args, history, week, day: [], links: new Map(), nowMs: NOW });
    expect(all.marketLevel).toBeCloseTo(0.6);
    expect(all.total).toBe(0);
    // One item at 60% while the market sits at its median is low.
    const alone = buildWatchlist({
      args,
      history,
      week: [reading(1, { current: 120 }), ...fillerWeek()],
      day: [],
      links: new Map(),
      nowMs: NOW,
    });
    expect(alone.rows[0]!.reasons).toEqual(['LOW_IN_RANGE']);
    expect(alone.rows[0]!.rangePosition).toBe(0.1);
  });

  it('bands scores into ratings', () => {
    expect([4, 3, 2, 1, 0, -1, -2, -3, -4].map(ratingFor)).toEqual([
      'STRONG_BUY',
      'STRONG_BUY',
      'BUY',
      'HOLD',
      'HOLD',
      'HOLD',
      'SELL',
      'STRONG_SELL',
      'STRONG_SELL',
    ]);
  });

  it('rates any item, and says why one is unrated', () => {
    const input = {
      history: snapshot([hist(1), ...fillers]),
      week: [
        reading(1, { current: 110, change: 0.1, state: 'BUILDING' }),
        reading(2, { change: -0.1, state: 'BUILDING' }),
        reading(3, { signals: ['THIN_MARKET'] }),
        reading(4, { signals: ['SPIKY_TRADES'] }),
        ...fillerWeek(),
      ],
      day: [],
      links: new Map(),
      nowMs: NOW,
    };
    const rate = rater(input);
    expect(rate(1)).toMatchObject({
      rating: 'BUY',
      score: 2,
      reasons: ['LOW_IN_RANGE', 'RISING'],
      hasRange: true,
    });
    // Outside the history snapshot: recent moves only.
    expect(rate(2)).toMatchObject({ rating: 'HOLD', reasons: ['FALLING'], hasRange: false });
    expect(rate(3)).toMatchObject({ rating: null, unrated: 'THIN_MARKET', reasons: [] });
    expect(rate(4)).toMatchObject({ rating: null, unrated: 'SPIKY_TRADES' });
    expect(rate(999)).toMatchObject({ rating: null, unrated: 'NOT_TRADED' });
    // The same score and rating as the Watchlist row.
    const row = buildWatchlist({ args, ...input }).rows.find((r) => r.itemId === 1)!;
    expect([row.rating, row.score]).toEqual(['BUY', 2]);
    // Before the first sync:history, moves still rate.
    expect(rater({ ...input, history: null })(1)).toMatchObject({
      rating: 'HOLD',
      reasons: ['RISING'],
    });
  });

  it('reads a botted dip and a related fall', () => {
    const history = snapshot([hist(1), hist(2), ...fillers]);
    const week = [
      reading(1, { current: 140, change: -0.02, signals: ['BOTTED_SOURCE'] }),
      reading(2, { change: 0 }),
      reading(3, { change: -0.3 }),
      ...fillerWeek(),
    ];
    const links = new Map([[2, new Map([[3, 'MADE_FROM' as const]])]]);
    const tail = buildWatchlist({ args, history, week, day: [], links, nowMs: NOW });
    expect(tail.rows[0]!.reasons).toEqual(['BOTTED_DIP']);
    const head = buildWatchlist({
      args: { ...args, view: 'HEADWINDS' },
      history,
      week,
      day: [],
      links,
      nowMs: NOW,
    });
    expect(head.rows[0]!.reasons).toEqual(['RELATED_FALLING']);
  });
});
