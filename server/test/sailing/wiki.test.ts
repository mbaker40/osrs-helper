import { describe, expect, it } from 'vitest';
import { matchRecipes } from '../../src/skills/sailing/logic/wikiFacts.js';
import { parseRecipeRow, WikiSource } from '../../src/skills/sailing/wiki.js';
import { json, mockFetch } from '../helpers.js';

describe('Sailing wiki recipes', () => {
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
    expect(parseRecipeRow(row)).toMatchObject({
      sailingLevel: 31,
      constructionLevel: 23,
      materials: [{ item: 'Hull parts', quantity: 10 }],
    });
    expect(parseRecipeRow({ page_name: 'x', production_json: 'not json' })).toBeNull();
    expect(parseRecipeRow({ page_name: 'x', production_json: '[1]' })).toBeNull();
    expect(parseRecipeRow({ page_name: 7, production_json: '{}' })).toBeNull();
  });

  it('matches recipes to parts by name', () => {
    const m = matchRecipes([parseRecipeRow(row)!]);
    expect(m).toEqual([expect.objectContaining({ part: 'hull', tier: 2 })]);
  });

  it('reads the bucket response', async () => {
    const m = mockFetch(() => ({ bucket: [row, { page_name: 'Broken' }, 'junk'] }));
    const recipes = await new WikiSource(m.fetch).sailingRecipes();
    expect(recipes.map((r) => r.pageName)).toEqual(['Teak hull']);
    expect(new URL(m.calls[0]!).searchParams.get('action')).toBe('bucket');
  });

  it('falls back to no data when the wiki is unreachable', async () => {
    const m = mockFetch(() => json({}, 500));
    expect(await new WikiSource(m.fetch).sailingRecipes()).toEqual([]);
  });
});
