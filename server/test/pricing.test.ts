import { describe, expect, it } from 'vitest';
import { gpPerXp, moneyMakerGpPerHour, netCost } from '../src/hub/pricing.js';
import { EMPTY_BOOK, PricesSource } from '../src/sources/prices.js';
import { PRICE_LATEST, PRICE_MAPPING } from './fixtures.js';
import { mockFetch } from './helpers.js';

const book = () =>
  new PricesSource(
    mockFetch((url) => (url.pathname.endsWith('/mapping') ? PRICE_MAPPING : PRICE_LATEST)).fetch,
  ).book();

const qty = (item: string, itemId: number | null, quantity: number) => ({ item, itemId, quantity });

describe('netCost', () => {
  it('buys inputs at the instant-buy price and sells outputs at the instant-sell price', async () => {
    const cost = netCost(
      [qty('Ranarr potion (unf)', 99, 1), qty('Snape grass', 231, 1)],
      [qty('Prayer potion(3)', 139, 1)],
      await book(),
    );
    // 7000 + 300 (highs) - 8000 (low)
    expect(cost).toBe(-700);
  });

  it('multiplies by quantity, including fractions', async () => {
    expect(netCost([qty('Swamp tar', 1939, 15)], [qty('Guam tar', 10142, 7.5)], await book())).toBe(
      15 * 4 - 7.5 * 50,
    );
  });

  it('counts items with no item id as 0', async () => {
    expect(
      netCost(
        [qty('Bucket of sand (untradeable)', null, 3), qty('Snape grass', 231, 2)],
        [],
        await book(),
      ),
    ).toBe(600);
    expect(netCost([], [qty('Quest item', null, 1)], await book())).toBe(0);
  });

  it('is 0 for an action with no items', async () => {
    expect(netCost([], [], await book())).toBe(0);
  });

  it('is null when an item with an id has no price', async () => {
    const b = await book();
    // Mapped but never traded.
    expect(netCost([qty('Mystery herb', 424242, 1)], [], b)).toBeNull();
    // Not in the mapping at all.
    expect(netCost([], [qty('Gone', 5, 1)], b)).toBeNull();
    // One good item does not rescue it.
    expect(netCost([qty('Snape grass', 231, 1)], [qty('Mystery herb', 424242, 1)], b)).toBeNull();
  });

  it('is null for anything priced when the prices API is down', () => {
    expect(netCost([qty('Snape grass', 231, 1)], [], EMPTY_BOOK)).toBeNull();
    expect(netCost([qty('Untradeable', null, 1)], [], EMPTY_BOOK)).toBe(0);
  });
});

describe('gpPerXp', () => {
  it('divides cost by XP, keeping the sign', () => {
    expect(gpPerXp(-700, 87.5)).toBe(-8);
    expect(gpPerXp(350, 87.5)).toBe(4);
    expect(gpPerXp(0, 50)).toBe(0);
  });

  it('is null without a cost or without XP', () => {
    expect(gpPerXp(null, 87.5)).toBeNull();
    expect(gpPerXp(100, null)).toBeNull();
    expect(gpPerXp(100, 0)).toBeNull();
  });
});

describe('moneyMakerGpPerHour', () => {
  it('recomputes profit from per-hour quantities', async () => {
    const r = moneyMakerGpPerHour(
      {
        inputs: [qty('Ranarr potion (unf)', 99, 2000), qty('Snape grass', 231, 2000)],
        outputs: [qty('Prayer potion(3)', 139, 2000)],
        wikiGpPerHour: 111111,
      },
      await book(),
    );
    expect(r).toEqual({ gpPerHour: 1_400_000, live: true });
  });

  it('falls back to the wiki figure when a price is missing', async () => {
    const row = { inputs: [qty('Mystery herb', 424242, 5000)], outputs: [], wikiGpPerHour: 222222 };
    expect(moneyMakerGpPerHour(row, await book())).toEqual({ gpPerHour: 222222, live: false });
    expect(moneyMakerGpPerHour({ ...row, wikiGpPerHour: null }, EMPTY_BOOK)).toEqual({
      gpPerHour: null,
      live: false,
    });
  });

  it('falls back when nothing in the guide is tradeable', async () => {
    const row = { inputs: [], outputs: [qty('Coins from NPC', null, 1)], wikiGpPerHour: 90000 };
    expect(moneyMakerGpPerHour(row, await book())).toEqual({ gpPerHour: 90000, live: false });
  });
});
