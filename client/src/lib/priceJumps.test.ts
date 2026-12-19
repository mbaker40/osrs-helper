import { describe, expect, it } from 'vitest';
import { causesFor, flip, onsetBins, sourceGroups, type JumpRow } from './priceJumps';

const row = (over: Partial<JumpRow>): JumpRow =>
  ({
    itemId: 1,
    name: 'Item',
    change: 0.2,
    cause: 'DEMAND_SURGE',
    startedAt: null,
    startedBefore: false,
    sourceMove: null,
    latestHigh: null,
    latestLow: null,
    limit: null,
    ...over,
  }) as JumpRow;

describe('price jump helpers', () => {
  it('lists only the causes a direction can show', () => {
    expect(causesFor('UP')).toEqual(['DEMAND_SURGE', 'SUPPLY_CUT', 'THIN_MARKET', 'REPRICED']);
    expect(causesFor('DOWN')).toEqual(['DUMP', 'BUYERS_GONE', 'THIN_MARKET', 'REPRICED']);
  });

  it('bins onsets by bucket and cause, with an earlier bin only when needed', () => {
    const buckets = [100, 200, 300];
    const bins = onsetBins(buckets, [
      row({ startedAt: 200 }),
      row({ startedAt: 200, cause: 'THIN_MARKET' }),
      row({ startedAt: 300 }),
      row({ startedAt: null }),
    ]);
    expect(bins.map((b) => b.total)).toEqual([0, 2, 1]);
    expect(bins[1]!.counts).toEqual({ DEMAND_SURGE: 1, THIN_MARKET: 1 });

    const withEarlier = onsetBins(buckets, [row({ startedAt: 100, startedBefore: true })]);
    expect(withEarlier.map((b) => [b.start, b.total])).toEqual([
      [null, 1],
      [100, 0],
      [200, 0],
      [300, 0],
    ]);
  });

  it('groups rows by moving source without repeating items', () => {
    const move = (movers: { itemId: number; name: string; change: number }[]) => ({
      source: { kind: 'NPC' as const, id: 'Revenant knight', name: 'Revenant knight' },
      movers,
      moved: 3,
      traded: 5,
    });
    const groups = sourceGroups([
      row({
        itemId: 1,
        name: 'Ether',
        change: 0.5,
        sourceMove: move([
          { itemId: 2, name: 'Bracelet', change: 0.9 },
          { itemId: 3, name: 'Shard', change: 0.1 },
        ]),
      }),
      row({
        itemId: 2,
        name: 'Bracelet',
        change: 0.9,
        sourceMove: move([{ itemId: 1, name: 'Ether', change: 0.5 }]),
      }),
      row({ itemId: 9 }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.items.map((i) => i.name)).toEqual(['Bracelet', 'Ether', 'Shard']);
  });

  it('works out flip margins after tax and over a buy limit', () => {
    expect(flip(row({ latestHigh: 1000, latestLow: 900, limit: 100, name: 'Item' }))).toEqual({
      afterTax: 80,
      perLimit: 8000,
    });
    expect(flip(row({ latestHigh: 1000, latestLow: null }))).toBeNull();
    expect(flip(row({ latestHigh: 1000, latestLow: 900 }))?.perLimit).toBeNull();
  });
});
