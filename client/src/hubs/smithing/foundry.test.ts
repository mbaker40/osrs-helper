import { describe, expect, it } from 'vitest';
import { foundrySummary, foundryTickId, mouldStatus } from './foundry';

const free = { id: 'saw-tip', level: 15, cost: null };
const bought = { id: 'the-point', level: 81, cost: 450 };

describe('foundryTickId', () => {
  it('prefixes the row id, which comes from the Wiki item name', () => {
    expect(foundryTickId('ore-pack-giants-foundry')).toBe('foundry-ore-pack-giants-foundry');
  });
});

describe('foundrySummary', () => {
  it('adds up what is not ticked and leaves default moulds out', () => {
    const rows = [free, bought, { id: 'choppa', cost: 400 }];
    expect(foundrySummary(rows, {})).toEqual({ owned: 0, total: 2, reputation: 850 });
    expect(foundrySummary(rows, { 'foundry-the-point': true })).toEqual({
      owned: 1,
      total: 2,
      reputation: 400,
    });
    expect(foundrySummary([], {})).toEqual({ owned: 0, total: 0, reputation: 0 });
  });
});

describe('mouldStatus', () => {
  const ticks = { 'foundry-the-point': true } as const;
  it('needs the level even when the mould is bought', () => {
    expect(mouldStatus(bought, 80, ticks)).toBe('locked');
    expect(mouldStatus(bought, 81, ticks)).toBe('usable');
    expect(mouldStatus(bought, 81, {})).toBe('buy');
  });
  it('treats default moulds as owned', () => {
    expect(mouldStatus(free, 15, {})).toBe('usable');
    expect(mouldStatus(free, 14, {})).toBe('locked');
  });
  it('never guesses with an unknown level', () => {
    expect(mouldStatus(free, null, {})).toBe('unknown');
    expect(mouldStatus(bought, null, {})).toBe('unknown');
    expect(mouldStatus(bought, null, ticks)).toBe('owned');
  });
});
