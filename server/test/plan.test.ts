import { describe, expect, it } from 'vitest';
import { breakpoints, buildPlan, type PlanInput } from '../src/logic/plan.js';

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
  fishing: 76,
  done: [],
  account,
  ...over,
});

describe('buildPlan', () => {
  it('recommends the Tempor Tantrum at 34 and says what is missing', () => {
    const p = buildPlan(input());
    expect(p.active.title).toBe('The Tempor Tantrum');
    expect(p.active.blockedBy).toEqual([
      'Iron helm on the skiff',
      'Oak mast and linen sails on the skiff',
    ]);
    expect(p.nextActions[0]?.checkId).toBe('skiff-helm-1');
  });

  it('clears blockers once the parts are ticked', () => {
    const p = buildPlan(input({ done: ['skiff-helm-1', 'skiff-mast-1'] }));
    expect(p.active.blockedBy).toEqual([]);
    expect(p.nextActions.some((a) => a.checkId === 'skiff-helm-1')).toBe(false);
  });

  it('treats a higher built tier as covering lower requirements', () => {
    const p = buildPlan(input({ done: ['skiff-helm-2', 'skiff-mast-3'] }));
    expect(p.active.blockedBy).toEqual([]);
  });

  it('owns the right boats and respects Construction', () => {
    expect(buildPlan(input()).boats.map((b) => b.id)).toEqual(['raft', 'skiff']);
    const high = buildPlan(input({ sailing: 93, construction: 80 }));
    const hull = high.boats.find((b) => b.id === 'skiff')!.parts.find((p) => p.key === 'hull')!;
    expect(hull.best?.name).toBe('Ironwood');
    expect(hull.constructionBlocked?.name).toBe('Rosewood');
  });

  it('counts a gale catcher as a wind catcher for the Gwenith Glide', () => {
    const done = ['skiff-keel-4', 'skiff-gale'];
    expect(buildPlan(input({ sailing: 80, done })).active.blockedBy).toEqual([]);
  });

  it('hides crewmates whose requirements are missing', () => {
    const p = buildPlan(input({ sailing: 60, account: {} }));
    const jenkins = p.crew.recruits.find((r) => r.id === 'jenkins')!;
    expect(jenkins.available).toBe(false);
    expect(jenkins.missing).toContain('Dragon Slayer I');
  });

  it('aggregates the shopping list and skips built parts', () => {
    const p = buildPlan(input({ lookahead: 5 }));
    const teak = p.shopping.lines.find((l) => l.item === 'Teak plank');
    expect(teak?.quantity).toBeGreaterThan(0);
    const built = buildPlan(input({ lookahead: 5, done: ['skiff-hull-2', 'raft-hull-2'] }));
    expect(built.shopping.upgrades.some((u) => u.id === 'skiff-hull-2')).toBe(false);
  });

  it('estimates hours to the goal', () => {
    const p = buildPlan(input({ goalLevel: 40 }));
    expect(p.xpGoal.goalLevel).toBe(40);
    expect(p.xpGoal.remaining).toBeGreaterThan(0);
    expect(p.xpGoal.activeHours).toBeGreaterThan(0);
    expect(p.xpGoal.xpIsEstimate).toBe(true);
  });
});

describe('breakpoints', () => {
  it('includes the main training changes', () => {
    const levels = breakpoints(input()).map((b) => b.level);
    for (const l of [15, 30, 40, 50, 55, 72]) expect(levels).toContain(l);
  });
});
