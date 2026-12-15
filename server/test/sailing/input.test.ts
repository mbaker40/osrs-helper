import { describe, expect, it } from 'vitest';
import { sailingPlan, toPlanInput } from '../../src/skills/sailing/index.js';
import { buildPlan } from '../../src/skills/sailing/logic/plan.js';
import { WikiSource } from '../../src/skills/sailing/wiki.js';
import { json, mockFetch } from '../helpers.js';

describe('toPlanInput', () => {
  it('maps every field and normalises missing optionals to null', () => {
    const done = ['skiff-helm-1'];
    const out = toPlanInput({
      sailing: 34,
      construction: 80,
      done,
      account: {
        dragonSlayerI: true,
        touristTrap: false,
        temporossSubdues: 12,
        royalTrouble: null,
      },
    });
    expect(out).toEqual({
      sailing: 34,
      construction: 80,
      done: ['skiff-helm-1'],
      account: { dragonSlayerI: true, touristTrap: false, temporossSubdues: 12 },
      lookahead: null,
    });
    expect(out.done).not.toBe(done);
  });

  it('passes the lookahead through when given', () => {
    const out = toPlanInput({ sailing: 50, construction: 60, done: [], account: {}, lookahead: 5 });
    expect(out.lookahead).toBe(5);
  });
});

describe('sailingPlan', () => {
  const args = {
    sailing: 34,
    construction: 80,
    done: ['skiff-helm-1', 'skiff-mast-1'],
    account: { touristTrap: true, dragonSlayerI: true },
    lookahead: 5,
  };

  it('gives the same plan as the planner with the hand-maintained data when the wiki is down', async () => {
    const wiki = new WikiSource(mockFetch(() => json({}, 500)).fetch);
    expect(await sailingPlan(args, wiki)).toEqual(buildPlan(toPlanInput(args)));
  });

  it('keeps the existing check ids', async () => {
    const wiki = new WikiSource(mockFetch(() => ({ bucket: [] })).fetch);
    const plan = await sailingPlan({ ...args, done: [] }, wiki);
    const skiff = plan.boats.find((b) => b.id === 'skiff');
    expect(skiff?.parts.find((p) => p.key === 'hull')?.checkIds[0]).toBe('skiff-hull-0');
    expect(skiff?.parts.find((p) => p.key === 'helm')?.checkIds).toEqual([
      'skiff-helm-0',
      'skiff-helm-1',
    ]);
    expect(skiff?.parts.find((p) => p.key === 'keg')?.checkIds).toEqual(['skiff-keg']);
    expect(plan.shopping.upgrades.map((u) => u.id)).toContain('skiff-helm-1');
  });
});
