import { describe, expect, it } from 'vitest';
import { buildPlanner, cropXpPerPatch } from '../src/hub/planner.js';
import * as load from '../src/snapshots/load.js';
import type { FarmingCropRow } from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

const crop = (over: Partial<FarmingCropRow>): FarmingCropRow => ({
  id: 'guam',
  name: 'Guam',
  type: 'herb',
  level: 9,
  seed: 'Guam seed',
  seedItemId: 5291,
  seedsPerPatch: 1,
  sapling: null,
  saplingItemId: null,
  payment: [],
  protectionNote: '',
  protectedBy: [],
  plantXp: 11,
  checkXp: null,
  harvestXp: 12.5,
  harvestCount: 8,
  growthStages: 4,
  stageMinutes: 20,
  produce: 'Grimy guam leaf',
  produceItemId: 199,
  wikiPage: 'Guam leaf (plant)',
  ...over,
});

describe('cropXpPerPatch', () => {
  it('adds planting, checking and the harvest the Wiki assumes', () => {
    expect(cropXpPerPatch(crop({}))).toBe(11 + 12.5 * 8);
    expect(cropXpPerPatch(crop({ harvestXp: null, harvestCount: null, checkXp: 3000 }))).toBe(3011);
  });

  it('gives no figure when the harvest count is missing', () => {
    expect(cropXpPerPatch(crop({ harvestCount: null }))).toBeNull();
  });
});

describe('buildPlanner', () => {
  it('answers with every skill and no runs when nothing is generated', async () => {
    const p = await buildPlanner(emptyLoaders());
    expect(p.skills).toHaveLength(24);
    expect(p.skills[0]).toMatchObject({ skill: { id: 'attack' }, guide: null, combatMethods: [] });
    expect(p.runs).toEqual([]);
    expect(p.moneyMakers).toEqual([]);
  });

  it('builds runs from the committed Farming and Hunter snapshots', async () => {
    const p = await buildPlanner(
      emptyLoaders({
        loadFarmingCrops: load.loadFarmingCrops,
        loadHunterBirdhouses: load.loadHunterBirdhouses,
      }),
    );
    const ids = p.runs.map((r) => r.id);
    expect(ids).toEqual(expect.arrayContaining(['herb', 'tree', 'fruit-tree', 'birdhouse']));
    const herb = p.runs.find((r) => r.id === 'herb')!;
    expect(herb.options.every((o) => o.minutes === 80)).toBe(true);
    const levels = herb.options.map((o) => o.level);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    const birds = p.runs.find((r) => r.id === 'birdhouse')!;
    expect(birds).toMatchObject({ skill: 'hunter', xpPer: 'run' });
    expect(birds.options[0]!.minutes).toBe(load.loadHunterBirdhouses()!.fillMinutes);
  });
});
