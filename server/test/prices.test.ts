import { describe, expect, it } from 'vitest';
import { PricesSource } from '../src/sources/prices.js';
import { json, mockFetch } from './helpers.js';

// Shapes copied from live api/v2/osrs responses.
const MAPPING = [
  {
    examine: 'A weapon from the abyss.',
    id: 4151,
    members: true,
    lowalch: 48000,
    limit: 70,
    value: 120001,
    highalch: 72000,
    icon: 'Abyssal whip.png',
    name: 'Abyssal whip',
  },
  {
    examine: 'A plank of mahogany.',
    id: 8782,
    members: true,
    icon: 'Mahogany plank.png',
    name: 'Mahogany plank',
  },
  { id: 4178, members: true, name: 'Abyssal whip (or)' },
  { id: 960, members: false, limit: 13000, highalch: 0, name: 'Plank' },
];
const LATEST = {
  data: {
    4151: { high: 769999, highTime: 1797313777, low: 762823, lowTime: 1797313689 },
    8782: { high: 3_000_000_000, highTime: 1, low: null, lowTime: null },
  },
};
const FIVE_MIN = {
  data: {
    4151: { avgHighPrice: 768039.14, highPriceVolume: 7, avgLowPrice: null, lowPriceVolume: 0 },
  },
};
const ONE_HOUR = {
  data: {
    4151: { avgHighPrice: 770331, highPriceVolume: 61, avgLowPrice: 752100.93, lowPriceVolume: 55 },
  },
};
const SERIES = {
  data: [
    {
      timestamp: 1797227700,
      avgHighPrice: 770331,
      avgLowPrice: 752100.93,
      highPriceVolume: 3,
      lowPriceVolume: 15,
    },
    {
      timestamp: 1797227400,
      avgHighPrice: null,
      avgLowPrice: 750000,
      highPriceVolume: 0,
      lowPriceVolume: 1,
    },
  ],
};

const api = () =>
  mockFetch((url) => {
    if (!url.pathname.startsWith('/api/v2/osrs/')) return undefined;
    switch (url.pathname.replace('/api/v2/osrs', '')) {
      case '/mapping':
        return MAPPING;
      case '/latest':
        return LATEST;
      case '/5m':
        return FIVE_MIN;
      case '/1h':
        return ONE_HOUR;
      case '/timeseries':
        return SERIES;
      default:
        return undefined;
    }
  });

describe('PricesSource (v2)', () => {
  it('looks prices up by name and id with two cached calls', async () => {
    const m = api();
    const src = new PricesSource(m.fetch);
    expect(await src.byName(' abyssal WHIP ')).toEqual({
      itemId: 4151,
      name: 'Abyssal whip',
      high: 769999,
      low: 762823,
      highTime: 1797313777,
      lowTime: 1797313689,
    });
    expect(await src.byId(4151)).toMatchObject({ name: 'Abyssal whip', low: 762823 });
    expect(await src.byName('Not an item')).toBeNull();
    expect(await src.byId(1)).toBeNull();
    expect(m.calls.map((u) => new URL(u).pathname).sort()).toEqual([
      '/api/v2/osrs/latest',
      '/api/v2/osrs/mapping',
    ]);
    expect(m.headers[0]?.['user-agent']).toMatch(/osrs-helper/);
  });

  it('keeps prices above the 32-bit limit and nulls for a missing side or an untraded item', async () => {
    const src = new PricesSource(api().fetch);
    expect(await src.byId(8782)).toMatchObject({ high: 3_000_000_000, low: null, lowTime: null });
    expect(await src.byId(960)).toEqual({
      itemId: 960,
      name: 'Plank',
      high: null,
      low: null,
      highTime: null,
      lowTime: null,
    });
  });

  it('returns mapping fields for an item', async () => {
    const src = new PricesSource(api().fetch);
    expect(await src.item(4151)).toEqual({
      id: 4151,
      name: 'Abyssal whip',
      examine: 'A weapon from the abyss.',
      members: true,
      limit: 70,
      highAlch: 72000,
      value: 120001,
      icon: 'Abyssal whip.png',
    });
    expect(await src.item(4178)).toMatchObject({
      examine: null,
      limit: null,
      highAlch: null,
      icon: null,
    });
    expect(await src.item(7)).toBeNull();
  });

  it('searches by substring: exact, then prefix, then the rest, up to the limit', async () => {
    const src = new PricesSource(api().fetch);
    expect((await src.search('plank')).map((i) => i.name)).toEqual(['Plank', 'Mahogany plank']);
    expect((await src.search('ABYSSAL')).map((i) => i.id)).toEqual([4151, 4178]);
    expect(await src.search('abyssal', 1)).toHaveLength(1);
    expect(await src.search('  ')).toEqual([]);
  });

  it('reads 5m and 1h averages, each in one cached call for all items', async () => {
    const m = api();
    const src = new PricesSource(m.fetch);
    expect(await src.average(4151, '5m')).toEqual({
      avgHigh: 768039.14,
      avgLow: null,
      highVolume: 7,
      lowVolume: 0,
    });
    expect(await src.average(4151, '1h')).toMatchObject({ avgLow: 752100.93, lowVolume: 55 });
    expect(await src.average(960, '5m')).toBeNull();
    expect(await src.average(8782, '1h')).toBeNull();
    expect(m.calls.map((u) => new URL(u).pathname)).toEqual(['/api/v2/osrs/5m', '/api/v2/osrs/1h']);
  });

  it('maps every Lookback to the v2 lookback parameter', async () => {
    const m = api();
    const src = new PricesSource(m.fetch);
    for (const l of ['SIX_HOURS', 'DAY', 'WEEK', 'MONTH', 'YEAR'] as const)
      await src.series(4151, l);
    expect(m.calls.map((u) => new URL(u).search)).toEqual([
      '?lookback=6h&id=4151',
      '?lookback=24h&id=4151',
      '?lookback=7d&id=4151',
      '?lookback=30d&id=4151',
      '?lookback=1y&id=4151',
    ]);
  });

  it('returns the series oldest first and caches per id and lookback', async () => {
    const m = api();
    const src = new PricesSource(m.fetch);
    expect(await src.series(4151)).toEqual([
      { timestamp: 1797227400, avgHigh: null, avgLow: 750000, highVolume: 0, lowVolume: 1 },
      { timestamp: 1797227700, avgHigh: 770331, avgLow: 752100.93, highVolume: 3, lowVolume: 15 },
    ]);
    await src.series(4151, 'DAY');
    expect(m.calls).toHaveLength(1);
    await src.series(8782, 'DAY');
    expect(m.calls).toHaveLength(2);
  });

  it('lists the whole market from the three shared downloads', async () => {
    const m = api();
    const src = new PricesSource(m.fetch);
    const market = await src.market();
    expect(market).toHaveLength(4);
    expect(market?.find((i) => i.item.id === 4151)).toMatchObject({
      high: 769999,
      highTime: 1797313777,
      volume: 116,
    });
    // Never traded: no price, and no trades in the hour.
    expect(market?.find((i) => i.item.id === 960)).toMatchObject({
      high: null,
      highTime: null,
      volume: 0,
    });
    await src.market();
    await src.average(4151, '1h');
    expect(m.calls).toHaveLength(3);
  });

  it('keeps the market without volumes when only the hourly download fails', async () => {
    const m = mockFetch((url) => {
      if (url.pathname.endsWith('/mapping')) return MAPPING;
      if (url.pathname.endsWith('/latest')) return LATEST;
      return json({}, 503);
    });
    const market = await new PricesSource(m.fetch).market();
    expect(market?.find((i) => i.item.id === 4151)).toMatchObject({ high: 769999, volume: null });
  });

  it('degrades when the API is down', async () => {
    const src = new PricesSource(mockFetch(() => json({}, 503)).fetch);
    expect(await src.byName('Plank')).toBeNull();
    expect(await src.average(4151, '5m')).toBeNull();
    expect(await src.market()).toBeNull();
    expect((await src.book()).find(4151, 'Abyssal whip')).toBeNull();
    await expect(src.series(4151)).rejects.toMatchObject({
      extensions: { code: 'UPSTREAM_UNAVAILABLE' },
    });
    await expect(src.search('whip')).rejects.toMatchObject({
      extensions: { code: 'UPSTREAM_UNAVAILABLE' },
    });
  });

  it('rejects a bad item id without a request', async () => {
    const m = api();
    await expect(new PricesSource(m.fetch).series(-1)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(m.calls).toHaveLength(0);
  });
});
