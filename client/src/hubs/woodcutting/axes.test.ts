import { describe, expect, it } from 'vitest';
import { axeStatus, axeTiers, tierAxe, type AxeLike } from './axes';

const axe = (name: string, group: string, woodcuttingLevel: number): AxeLike => ({
  name,
  group,
  woodcuttingLevel,
});
const AXES = [
  axe('Bronze axe', 'STANDARD', 1),
  axe('Iron axe', 'STANDARD', 1),
  axe('Rune axe', 'STANDARD', 41),
  axe('Dragon axe', 'STANDARD', 61),
  axe('Crystal axe', 'STANDARD', 71),
  axe('Rune felling axe', 'FELLING', 41),
  axe('Gilded axe', 'OTHER', 41),
  axe('Infernal axe', 'OTHER', 61),
];
const find = (name: string) => AXES.find((a) => a.name === name)!;

describe('axeTiers', () => {
  it('finds the best usable tier and the next one up', () => {
    expect(axeTiers(AXES, 60)).toEqual({ bestLevel: 41, nextLevel: 61 });
    expect(axeTiers(AXES, 61)).toEqual({ bestLevel: 61, nextLevel: 71 });
  });

  it('has no next tier at the top and no best tier with no axes', () => {
    expect(axeTiers(AXES, 99)).toEqual({ bestLevel: 71, nextLevel: null });
    expect(axeTiers([], 50)).toEqual({ bestLevel: null, nextLevel: null });
  });
});

describe('axeStatus', () => {
  const tiers = axeTiers(AXES, 60);
  const status = (name: string) => axeStatus(find(name), 60, tiers);

  it('marks every axe of the best tier, whatever its table', () => {
    expect(status('Rune axe')).toEqual({ kind: 'best' });
    expect(status('Rune felling axe')).toEqual({ kind: 'best' });
    expect(status('Gilded axe')).toEqual({ kind: 'best' });
    expect(status('Bronze axe')).toEqual({ kind: 'usable' });
  });

  it('marks the next tier apart from the ones beyond it', () => {
    expect(status('Dragon axe')).toEqual({ kind: 'next', level: 61 });
    expect(status('Infernal axe')).toEqual({ kind: 'next', level: 61 });
    expect(status('Crystal axe')).toEqual({ kind: 'locked', level: 71 });
  });

  it('is usable exactly at the level', () => {
    expect(axeStatus(find('Dragon axe'), 61, axeTiers(AXES, 61))).toEqual({ kind: 'best' });
  });
});

describe('tierAxe', () => {
  it('names a tier by its standard axe', () => {
    expect(tierAxe([...AXES].reverse(), 61)?.name).toBe('Dragon axe');
    expect(tierAxe(AXES, 1)?.name).toBe('Bronze axe');
  });

  it('falls back to the first axe of the tier, and is null without one', () => {
    expect(
      tierAxe(
        AXES.filter((a) => a.group !== 'STANDARD'),
        41,
      )?.name,
    ).toBe('Rune felling axe');
    expect(tierAxe(AXES, 50)).toBeNull();
    expect(tierAxe(AXES, null)).toBeNull();
  });
});
