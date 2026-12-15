import { describe, expect, it } from 'vitest';
import { buildPlan, type PlanInput } from '../../src/skills/sailing/logic/plan.js';

const account = {
  regicide: true,
  touristTrap: true,
  dragonSlayerI: true,
  restlessGhost: true,
  inAidOfTheMyreque: true,
  royalTrouble: true,
  fremennikExiles: true,
};
const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  sailing: 34,
  construction: 80,
  done: [],
  account,
  ...over,
});

describe('buildPlan', () => {
  it('returns only what the Boats, Crew and Shopping tabs use', () => {
    expect(Object.keys(buildPlan(input())).sort()).toEqual([
      'boatSlots',
      'boats',
      'crew',
      'level',
      'shopping',
    ]);
  });

  it('reads the built tier from the highest ticked id and offers the upgrade', () => {
    const helm = (done: string[]) =>
      buildPlan(input({ done }))
        .boats.find((b) => b.id === 'skiff')!
        .parts.find((p) => p.key === 'helm')!;
    expect(helm([]).built).toBeNull();
    expect(helm([]).upgradeAvailable).toBe(true);
    expect(helm([]).checkIds).toEqual(['skiff-helm-0', 'skiff-helm-1']);
    expect(helm(['skiff-helm-0']).built?.name).toBe('Bronze');
    expect(helm(['skiff-helm-1']).built?.name).toBe('Iron');
    expect(helm(['skiff-helm-1']).upgradeAvailable).toBe(false);
    expect(helm([]).next).toMatchObject({ name: 'Steel', sailing: 38 });
  });

  it('counts a gale catcher as a wind catcher', () => {
    const wind = (done: string[]) =>
      buildPlan(input({ sailing: 60, done }))
        .boats.find((b) => b.id === 'skiff')!
        .parts.find((p) => p.key === 'wind')!;
    expect(wind([]).built).toBeNull();
    expect(wind(['skiff-wind']).built).not.toBeNull();
    expect(wind(['skiff-gale']).built).not.toBeNull();
  });

  it('owns the right boats and respects Construction', () => {
    expect(buildPlan(input()).boats.map((b) => b.id)).toEqual(['raft', 'skiff']);
    const high = buildPlan(input({ sailing: 93, construction: 80 }));
    const hull = high.boats.find((b) => b.id === 'skiff')!.parts.find((p) => p.key === 'hull')!;
    expect(hull.best?.name).toBe('Ironwood');
    expect(hull.constructionBlocked?.name).toBe('Rosewood');
  });

  it('hides crewmates whose requirements are missing', () => {
    const p = buildPlan(input({ sailing: 60, account: {} }));
    const jenkins = p.crew.recruits.find((r) => r.id === 'jenkins')!;
    expect(jenkins.available).toBe(false);
    expect(jenkins.missing).toContain('Dragon Slayer I');
    const ok = buildPlan(input({ sailing: 60 })).crew.recruits.find((r) => r.id === 'jenkins')!;
    expect(ok.available).toBe(true);
    expect(ok.recruited).toBe(false);
  });

  it('marks recruited crew from the crew- ticks and counts crew slots', () => {
    const p = buildPlan(input({ sailing: 60, done: ['crew-jobless'] }));
    expect(p.crew.slots).toBe(2);
    expect(p.crew.recruits.find((r) => r.id === 'jobless')!.recruited).toBe(true);
    expect(buildPlan(input()).crew.slots).toBe(0);
  });

  it('needs 100 Tempoross subdues for Spotter Virginia', () => {
    const virginia = (temporossSubdues: number) =>
      buildPlan(input({ sailing: 90, account: { temporossSubdues } })).crew.recruits.find(
        (r) => r.id === 'virginia',
      )!;
    expect(virginia(99).missing).toEqual(['100 Tempoross subdues']);
    expect(virginia(100).available).toBe(true);
  });

  it('aggregates the shopping list and skips built parts', () => {
    const p = buildPlan(input({ lookahead: 5 }));
    const teak = p.shopping.lines.find((l) => l.item === 'Teak plank');
    expect(teak?.quantity).toBeGreaterThan(0);
    const built = buildPlan(input({ lookahead: 5, done: ['skiff-hull-2', 'raft-hull-2'] }));
    expect(built.shopping.upgrades.some((u) => u.id === 'skiff-hull-2')).toBe(false);
  });

  it('looks ahead the given number of levels and lists boats to buy', () => {
    const p = buildPlan(input({ sailing: 45, lookahead: 5 }));
    expect(p.shopping).toMatchObject({ fromLevel: 45, toLevel: 50 });
    expect(p.shopping.upgrades.some((u) => u.id === 'buy-sloopA')).toBe(true);
    expect(buildPlan(input({ sailing: 97, lookahead: 10 })).shopping.toLevel).toBe(99);
  });
});
