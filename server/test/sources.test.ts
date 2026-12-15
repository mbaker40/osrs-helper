import { describe, expect, it, vi } from 'vitest';
import { HiscoresSource } from '../src/sources/hiscores.js';
import { PricesSource } from '../src/sources/prices.js';
import { parseRecipeRow, WikiSource } from '../src/sources/wiki.js';
import { matchRecipes } from '../src/logic/wikiFacts.js';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('HiscoresSource', () => {
  it('parses skills and finds Sailing', async () => {
    const f = vi.fn(async () =>
      json({
        skills: [
          { id: 0, name: 'Overall', rank: 5, level: 2000, xp: 9000000 },
          { id: 24, name: 'Sailing', rank: -1, level: 34, xp: 101000 },
        ],
      }),
    );
    const r = await new HiscoresSource(f as unknown as typeof fetch).lookup('Some Name');
    expect(r.sailing).toEqual({ name: 'Sailing', level: 34, xp: 101000, rank: null });
    const sent = (f.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((sent.headers as Record<string, string>)['User-Agent']).toMatch(/osrs-helper/);
  });

  it('reports unknown players clearly', async () => {
    const f = vi.fn(async () => json({}, 404));
    await expect(new HiscoresSource(f as unknown as typeof fetch).lookup('Nobody')).rejects.toThrow(
      /No Hiscores entry/,
    );
  });

  it('rejects invalid names without a request', async () => {
    const f = vi.fn();
    await expect(
      new HiscoresSource(f as unknown as typeof fetch).lookup('x'.repeat(20)),
    ).rejects.toThrow();
    expect(f).not.toHaveBeenCalled();
  });
});

describe('PricesSource', () => {
  it('looks prices up by name with two cached calls', async () => {
    const f = vi.fn(async (url: string) =>
      url.endsWith('/mapping')
        ? json([{ id: 8782, name: 'Mahogany plank' }])
        : json({ data: { 8782: { high: 1841, highTime: 1, low: 1820, lowTime: 2 } } }),
    );
    const src = new PricesSource(f as unknown as typeof fetch);
    expect((await src.byName('mahogany plank'))?.high).toBe(1841);
    expect(await src.byName('Not an item')).toBeNull();
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('returns null when the API is down', async () => {
    const f = vi.fn(async () => json({}, 503));
    expect(await new PricesSource(f as unknown as typeof fetch).byName('Plank')).toBeNull();
  });
});

describe('wiki recipes', () => {
  const row = {
    page_name: 'Teak hull',
    production_json: JSON.stringify({
      skills: [
        { name: 'Sailing', level: '31' },
        { name: 'Construction', level: '23' },
      ],
      materials: [{ name: 'Hull parts', quantity: '10' }],
      output: { name: 'Teak hull' },
    }),
  };

  it('parses a row defensively', () => {
    expect(parseRecipeRow(row)).toMatchObject({ sailingLevel: 31, constructionLevel: 23 });
    expect(parseRecipeRow({ page_name: 'x', production_json: 'not json' })).toBeNull();
  });

  it('matches recipes to parts by name', () => {
    const m = matchRecipes([parseRecipeRow(row)!]);
    expect(m).toEqual([expect.objectContaining({ part: 'hull', tier: 2 })]);
  });

  it('falls back to no data when the wiki is unreachable', async () => {
    const f = vi.fn(async () => json({}, 500));
    expect(await new WikiSource(f as unknown as typeof fetch).sailingRecipes()).toEqual([]);
  });
});
