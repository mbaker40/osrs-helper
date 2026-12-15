import { describe, expect, it } from 'vitest';
import { forestrySummary, forestryTickId, type RewardLike } from './forestry';

const REWARDS: RewardLike[] = [
  { id: 'forestry-kit', barkCost: 0, logs: [] },
  {
    id: 'log-basket',
    barkCost: 5000,
    logs: [
      { item: 'Oak logs', quantity: 300 },
      { item: 'Willow logs', quantity: 300 },
    ],
  },
  { id: 'felling-axe-handle', barkCost: 10000, logs: [{ item: 'Oak logs', quantity: 500 }] },
  { id: 'sawmill-voucher', barkCost: 150, logs: [] },
];

describe('forestryTickId', () => {
  it('prefixes the row id, which comes from the Wiki item name', () => {
    expect(forestryTickId('sawmill-voucher')).toBe('forestry-sawmill-voucher');
    // The Forestry kit's own slug starts with "forestry": the prefix is still added.
    expect(forestryTickId('forestry-kit')).toBe('forestry-forestry-kit');
  });
});

describe('forestrySummary', () => {
  it('counts everything as needed when nothing is ticked', () => {
    expect(forestrySummary(REWARDS, {})).toEqual({
      owned: 0,
      total: 4,
      barkNeeded: 15150,
      logsNeeded: [
        { item: 'Oak logs', quantity: 800 },
        { item: 'Willow logs', quantity: 300 },
      ],
    });
  });

  it('leaves ticked rows out of the bark and the logs', () => {
    expect(
      forestrySummary(REWARDS, { 'forestry-log-basket': true, 'forestry-forestry-kit': true }),
    ).toEqual({
      owned: 2,
      total: 4,
      barkNeeded: 10150,
      logsNeeded: [{ item: 'Oak logs', quantity: 500 }],
    });
  });

  it('ignores ticks that belong to something else', () => {
    expect(forestrySummary(REWARDS, { 'log-basket': true, 'pouch-small': true }).owned).toBe(0);
  });

  it('needs nothing once every row is ticked, and copes with no rows', () => {
    const all = Object.fromEntries(REWARDS.map((r) => [forestryTickId(r.id), true as const]));
    expect(forestrySummary(REWARDS, all)).toEqual({
      owned: 4,
      total: 4,
      barkNeeded: 0,
      logsNeeded: [],
    });
    expect(forestrySummary([], {})).toEqual({ owned: 0, total: 0, barkNeeded: 0, logsNeeded: [] });
  });
});
