import { describe, expect, it } from 'vitest';
import { canCatch, creaturesOf, defaultHunter, tierStatus } from './rumours';

const TIERS = [
  { id: 'novice', level: 46, quest: null },
  { id: 'adept', level: 57, quest: null },
  { id: 'master', level: 91, quest: 'At First Light' },
];
const HUNTERS = [
  { id: 'gilman', tier: 'novice' },
  { id: 'cervus', tier: 'adept' },
  { id: 'ornus', tier: 'adept' },
  { id: 'wolf', tier: 'master' },
];
const DONE = { 'At First Light': true } as const;

describe('tierStatus', () => {
  it('needs the level, then the quest', () => {
    expect(tierStatus(TIERS[0]!, 45, {})).toEqual({ kind: 'level', level: 46 });
    expect(tierStatus(TIERS[0]!, 46, {})).toEqual({ kind: 'open' });
    expect(tierStatus(TIERS[2]!, 90, DONE)).toEqual({ kind: 'level', level: 91 });
    expect(tierStatus(TIERS[2]!, 91, {})).toEqual({ kind: 'quest', quest: 'At First Light' });
    expect(tierStatus(TIERS[2]!, 91, DONE)).toEqual({ kind: 'open' });
  });

  it('has no status for an unknown level', () => {
    expect(tierStatus(TIERS[0]!, null, DONE)).toBeNull();
  });
});

describe('creatures', () => {
  it('lists what one guild hunter assigns', () => {
    const creatures = [
      { name: 'Tropical wagtail', level: 19, assignedBy: ['gilman'] },
      { name: 'Swamp lizard', level: 29, assignedBy: ['gilman', 'cervus'] },
    ];
    expect(creaturesOf(creatures, 'cervus').map((c) => c.name)).toEqual(['Swamp lizard']);
    expect(creaturesOf(creatures, 'gilman')).toHaveLength(2);
  });

  it('compares levels only when the level is known', () => {
    expect(canCatch({ level: 19 }, 19)).toBe(true);
    expect(canCatch({ level: 19 }, 18)).toBe(false);
    expect(canCatch({ level: 1 }, null)).toBeNull();
  });
});

describe('defaultHunter', () => {
  it('picks the first hunter of the highest open tier', () => {
    expect(defaultHunter(HUNTERS, TIERS, 60, {})?.id).toBe('cervus');
    expect(defaultHunter(HUNTERS, TIERS, 99, {})?.id).toBe('cervus');
    expect(defaultHunter(HUNTERS, TIERS, 99, DONE)?.id).toBe('wolf');
  });

  it('falls back to the first hunter', () => {
    expect(defaultHunter(HUNTERS, TIERS, 10, {})?.id).toBe('gilman');
    expect(defaultHunter(HUNTERS, TIERS, null, {})?.id).toBe('gilman');
    expect(defaultHunter([], TIERS, 99, {})).toBeNull();
  });
});
