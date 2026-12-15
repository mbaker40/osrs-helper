import { describe, expect, it } from 'vitest';
import { parseRates, WomSource } from '../src/sources/wom.js';
import { json, mockFetch } from './helpers.js';

// Shape copied from a live /v2/efficiency/rates response (which is not in skill-tab order).
const RATES = [
  {
    skill: 'runecrafting',
    methods: [
      { startExp: 101333, rate: 60000, description: 'Lava runes' },
      { startExp: 0, rate: 8000, description: 'Quests' },
    ],
    bonuses: [],
  },
  {
    skill: 'attack',
    methods: [{ startExp: 13034431, rate: 505000, description: 'Bonus XP from Slayer' }],
    bonuses: [
      {
        originSkill: 'slayer',
        bonusSkill: 'attack',
        startExp: 0,
        endExp: 200000000,
        end: false,
        ratio: 1,
      },
    ],
  },
  {
    skill: 'sailing',
    methods: [{ startExp: 13363, rate: 25000, description: 'Barracuda trials' }],
    bonuses: [],
  },
  { skill: 'not_a_skill', methods: [{ startExp: 0, rate: 1, description: 'x' }] },
];

describe('parseRates', () => {
  const rates = parseRates(RATES);

  it('maps runecrafting to runecraft and returns skill-tab order', () => {
    expect(rates.map((r) => r.skill)).toEqual(['attack', 'runecraft', 'sailing']);
  });

  it('computes the start level from the start XP and sorts brackets', () => {
    expect(rates[1]?.methods).toEqual([
      { startXp: 0, startLevel: 1, rate: 8000, description: 'Quests' },
      { startXp: 101333, startLevel: 50, rate: 60000, description: 'Lava runes' },
    ]);
    expect(rates[0]?.methods[0]?.startLevel).toBe(99);
    expect(rates[2]?.methods[0]?.startLevel).toBe(30);
  });

  it('ignores anything malformed', () => {
    expect(parseRates({ nope: true })).toEqual([]);
    expect(parseRates([{ skill: 'mining', methods: [{ rate: 5 }, null] }])).toEqual([
      { skill: 'mining', methods: [] },
    ]);
  });
});

describe('WomSource', () => {
  it('asks for main, ironman or ultimate rates; hardcore uses ironman', async () => {
    const m = mockFetch(() => RATES);
    const src = new WomSource(m.fetch, null);
    await src.efficiencyRates('MAIN');
    await src.efficiencyRates('IRONMAN');
    await src.efficiencyRates('HARDCORE_IRONMAN');
    await src.efficiencyRates('ULTIMATE_IRONMAN');
    await src.efficiencyRates('MAIN');
    expect(m.calls).toEqual([
      'https://api.wiseoldman.net/v2/efficiency/rates?metric=ehp&type=main',
      'https://api.wiseoldman.net/v2/efficiency/rates?metric=ehp&type=ironman',
      'https://api.wiseoldman.net/v2/efficiency/rates?metric=ehp&type=ultimate',
    ]);
  });

  it('sends x-api-key only when a key is set', async () => {
    const without = mockFetch(() => RATES);
    await new WomSource(without.fetch, null).efficiencyRates();
    expect(without.headers[0]).not.toHaveProperty('x-api-key');
    expect(without.headers[0]?.['user-agent']).toMatch(/osrs-helper/);

    const withKey = mockFetch(() => RATES);
    await new WomSource(withKey.fetch, 'test-key').efficiencyRates();
    expect(withKey.headers[0]?.['x-api-key']).toBe('test-key');
  });

  it('returns the timeline oldest first, using the runecrafting metric', async () => {
    const m = mockFetch(() => [
      { value: 57263, rank: 1760721, date: '2026-12-15T00:50:07.991Z' },
      { value: -1, rank: -1, date: '2026-12-14T00:00:00.000Z' },
      { value: 50000, rank: -1, date: '2026-12-13T21:59:46.066Z' },
    ]);
    const src = new WomSource(m.fetch, null);
    expect(await src.xpHistory('Some Name', 'runecraft', 'YEAR')).toEqual({
      tracked: true,
      points: [
        { date: '2026-12-13T21:59:46.066Z', xp: 50000 },
        { date: '2026-12-15T00:50:07.991Z', xp: 57263 },
      ],
    });
    expect(m.calls[0]).toBe(
      'https://api.wiseoldman.net/v2/players/Some%20Name/snapshots/timeline?metric=runecrafting&period=year',
    );
  });

  it('answers tracked:false for a player Wise Old Man does not know, and caches it', async () => {
    const m = mockFetch(() => json({ message: 'Player not found.' }, 404));
    const src = new WomSource(m.fetch, null);
    expect(await src.xpHistory('Nobody', 'mining')).toEqual({ tracked: false, points: [] });
    expect(await src.xpHistory('nobody', 'mining', 'MONTH')).toEqual({
      tracked: false,
      points: [],
    });
    expect(m.calls).toHaveLength(1);
    expect(m.calls[0]).toContain('metric=mining&period=month');
  });

  it('reports rate limiting and outages as unavailable', async () => {
    const src = new WomSource(mockFetch(() => json({}, 429)).fetch, null);
    await expect(src.xpHistory('Someone', 'mining')).rejects.toMatchObject({
      extensions: { code: 'UPSTREAM_UNAVAILABLE' },
    });
    await expect(src.efficiencyRates()).rejects.toMatchObject({
      extensions: { code: 'UPSTREAM_UNAVAILABLE' },
    });
  });

  it('rejects invalid names without a request', async () => {
    const m = mockFetch(() => []);
    await expect(new WomSource(m.fetch, null).xpHistory('../etc', 'mining')).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(m.calls).toHaveLength(0);
  });
});
