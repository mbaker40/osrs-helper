import { describe, expect, it } from 'vitest';
import { HiscoresSource, hiscoresUrl, parseHiscores } from '../src/sources/hiscores.js';
import { json, mockFetch } from './helpers.js';

// Deliberately not in the real Hiscores order: rows must be read by name.
const BODY = {
  name: 'Some Name',
  skills: [
    { id: 24, name: 'Sailing', rank: -1, level: 34, xp: 21000 },
    { id: 0, name: 'Overall', rank: 5, level: 2376, xp: 4_600_000_000 },
    { id: 21, name: 'Runecraft', rank: 1200, level: 77, xp: 1_500_000 },
    { id: 15, name: 'Mining', rank: -1, level: 1, xp: -1 },
  ],
  activities: [
    { id: 0, name: 'Grid Points', rank: -1, score: 0 },
    { id: 9, name: 'Clue Scrolls (all)', rank: 4321, score: 250 },
    { id: 30, name: 'Zulrah', rank: -1, score: -1 },
    { id: 31, name: 'Collections Logged', rank: 99, score: 0 },
  ],
};

describe('parseHiscores', () => {
  const r = parseHiscores('Some Name', 'IRONMAN', BODY);

  it('keys skills by lowercase name, in the order given', () => {
    expect(r.skills.map((s) => s.id)).toEqual(['sailing', 'overall', 'runecraft', 'mining']);
    expect(r.skills[2]).toEqual({
      id: 'runecraft',
      name: 'Runecraft',
      level: 77,
      xp: 1_500_000,
      rank: 1200,
    });
    expect(r.accountType).toBe('IRONMAN');
  });

  it('turns rank -1 into null and keeps the level and XP given', () => {
    expect(r.skills[0]).toEqual({
      id: 'sailing',
      name: 'Sailing',
      level: 34,
      xp: 21000,
      rank: null,
    });
    // -1 XP is "unknown"; the schema needs a number.
    expect(r.skills[3]).toMatchObject({ level: 1, xp: 0, rank: null });
  });

  it('keeps Overall XP above the 32-bit Int limit', () => {
    expect(r.skills[1]?.xp).toBe(4_600_000_000);
  });

  it('parses activities, with null for unranked', () => {
    expect(r.activities).toEqual([
      { name: 'Grid Points', score: null, rank: null },
      { name: 'Clue Scrolls (all)', score: 250, rank: 4321 },
      { name: 'Zulrah', score: null, rank: null },
      { name: 'Collections Logged', score: 0, rank: 99 },
    ]);
  });

  it('survives a body with nothing in it', () => {
    expect(parseHiscores('x', 'MAIN', null)).toMatchObject({ skills: [], activities: [] });
    expect(parseHiscores('x', 'MAIN', { skills: [null, { rank: 1 }] }).skills).toEqual([]);
  });
});

describe('HiscoresSource', () => {
  it('uses one endpoint per account type', () => {
    const at = (t: Parameters<typeof hiscoresUrl>[1]) => new URL(hiscoresUrl('a b', t));
    expect(at('MAIN').pathname).toBe('/m=hiscore_oldschool/index_lite.json');
    expect(at('IRONMAN').pathname).toBe('/m=hiscore_oldschool_ironman/index_lite.json');
    expect(at('HARDCORE_IRONMAN').pathname).toBe(
      '/m=hiscore_oldschool_hardcore_ironman/index_lite.json',
    );
    expect(at('ULTIMATE_IRONMAN').pathname).toBe('/m=hiscore_oldschool_ultimate/index_lite.json');
    expect(at('MAIN').searchParams.get('player')).toBe('a b');
  });

  it('defaults to the main Hiscores and sends the User-Agent', async () => {
    const m = mockFetch(() => BODY);
    const r = await new HiscoresSource(m.fetch).lookup(' Some Name ');
    expect(r.username).toBe('Some Name');
    expect(r.accountType).toBe('MAIN');
    expect(m.calls[0]).toContain('/m=hiscore_oldschool/index_lite.json?player=Some%20Name');
    expect(m.headers[0]?.['user-agent']).toMatch(/osrs-helper/);
  });

  it('caches per account type', async () => {
    const m = mockFetch(() => BODY);
    const src = new HiscoresSource(m.fetch);
    await src.lookup('Some Name', 'MAIN');
    await src.lookup('some name', 'MAIN');
    expect(m.calls).toHaveLength(1);
    const iron = await src.lookup('Some Name', 'ULTIMATE_IRONMAN');
    expect(m.calls).toHaveLength(2);
    expect(m.calls[1]).toContain('/m=hiscore_oldschool_ultimate/');
    expect(iron.accountType).toBe('ULTIMATE_IRONMAN');
  });

  it('reports unknown players clearly', async () => {
    const m = mockFetch(() => undefined);
    await expect(new HiscoresSource(m.fetch).lookup('Nobody', 'IRONMAN')).rejects.toMatchObject({
      message: 'No ironman Hiscores entry for "Nobody".',
      extensions: { code: 'NOT_FOUND' },
    });
  });

  it('reports an outage as unavailable', async () => {
    const m = mockFetch(() => json({}, 503));
    await expect(new HiscoresSource(m.fetch).lookup('Someone')).rejects.toMatchObject({
      extensions: { code: 'UPSTREAM_UNAVAILABLE' },
    });
  });

  it('rejects invalid names without a request', async () => {
    const m = mockFetch(() => BODY);
    await expect(new HiscoresSource(m.fetch).lookup('x'.repeat(20))).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(m.calls).toHaveLength(0);
  });
});
