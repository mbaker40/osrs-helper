import { describe, expect, it } from 'vitest';
import { APPLE, DATA, GUAM, playerAt, RANARR, way, WILLOW } from './fixtures';
import {
  bestCrop,
  defaultWay,
  planRun,
  runsToGoal,
  wayThere,
  type InventoryLine,
  type RunOptions,
} from './runSetup';

const OPTIONS: RunOptions = {
  run: 'tree',
  picked: {},
  herbsBy: 'xp',
  herbsPerPatch: 8,
  off: new Set(),
  ways: {},
  teleports: 'tablets',
  pay: true,
  bucket: false,
  leprechaun: false,
  barehanded: false,
  autoWeed: false,
  outfit: false,
};
const options = (over: Partial<RunOptions> = {}): RunOptions => ({ ...OPTIONS, ...over });
const bag = (lines: readonly InventoryLine[]) =>
  Object.fromEntries(lines.map((l) => [l.item, [l.quantity, l.slots]]));

describe('bestCrop', () => {
  it('picks the most XP the level can plant, and nothing for an unknown level', () => {
    expect(bestCrop(DATA.crops, 'tree', 29, 'xp')?.id).toBe('oak');
    expect(bestCrop(DATA.crops, 'tree', 30, 'xp')?.id).toBe('willow');
    expect(bestCrop(DATA.crops, 'tree', 14, 'xp')).toBeNull();
    expect(bestCrop(DATA.crops, 'tree', null, 'xp')).toBeNull();
  });

  it('can pick herbs by live profit instead', () => {
    // Eight guam: 8 × 500 − 10 = 3,990. Eight ranarr: 8 × 5,000 − 40,000 = 0.
    expect(bestCrop(DATA.crops, 'herb', 99, 'xp', 8)).toBe(RANARR);
    expect(bestCrop(DATA.crops, 'herb', 99, 'profit', 8)).toBe(GUAM);
    expect(bestCrop(DATA.crops, 'herb', 99, 'profit', 10)).toBe(RANARR);
  });
});

describe('wayThere', () => {
  const me = playerAt(50);
  it('swaps a spell for its tablet, or lists its runes and checks the Magic level', () => {
    const cast = way('Falador Teleport', { spell: 'Falador Teleport' });
    expect(wayThere(cast, 0, DATA, me, 'tablets')).toMatchObject({
      item: 'Falador teleport (tablet)',
      access: { kind: 'usable' },
    });
    expect(wayThere(cast, 0, DATA, playerAt(30), 'runes')).toMatchObject({
      item: null,
      spellbook: 'Normal spellbook',
      access: { kind: 'locked', needs: ['Magic 37'] },
    });
  });

  it('needs the network unlocked', () => {
    const tree = way('Spirit tree', { networks: ['Spirit tree'] });
    expect(wayThere(tree, 0, DATA, me, 'tablets').access.kind).toBe('locked');
    const done = playerAt(50, { quests: { 'The Grand Tree': true } });
    expect(wayThere(tree, 0, DATA, done, 'tablets').access.kind).toBe('usable');
  });

  it('does not claim an untradeable item is owned', () => {
    const ring = way('Slayer ring', { items: ['Slayer ring'] });
    expect(wayThere(ring, 0, DATA, me, 'tablets').access).toEqual({
      kind: 'unknown',
      checks: ['Owning Slayer ring'],
    });
  });

  it('defaults to what the Wiki’s run brings, unless that is locked', () => {
    const ways = [
      way('Skills necklace', { items: ['Skills necklace'] }),
      way('Spirit tree', { networks: ['Spirit tree'] }),
    ].map((t, i) => wayThere(t, i, DATA, me, 'tablets'));
    expect(defaultWay(ways, new Set(['Spirit tree']))?.index).toBe(0);
    const unlocked = playerAt(50, { quests: { 'The Grand Tree': true } });
    const open = ways.map((w) => wayThere(w.transport, w.index, DATA, unlocked, 'tablets'));
    expect(defaultWay(open, new Set(['Spirit tree']))?.index).toBe(1);
    expect(defaultWay([], new Set())).toBeNull();
    // Neither is in this run's kit, so the one already in the bag wins.
    const items = [way('A', { items: ['Ring of wealth'] }), ways[0]!.transport].map((t, i) =>
      wayThere(t, i, DATA, me, 'tablets'),
    );
    expect(defaultWay(items, new Set())?.index).toBe(0);
    expect(defaultWay(items, new Set(), new Set(['Skills necklace']))?.index).toBe(1);
  });
});

describe('planRun', () => {
  it('leaves locked patches out and packs the rest', () => {
    const plan = planRun(DATA, options(), playerAt(50));
    expect(plan.patches.map((p) => [p.patch.id, p.included])).toEqual([
      ['park', true],
      ['guild', false],
      ['castle', true],
    ]);
    expect(plan.included).toBe(2);
    expect(bag(plan.inventory)).toEqual({
      'Willow sapling': [2, 2],
      'Apples(5)': [2, 1],
      Coins: [400, 1],
      'Ring of wealth': [1, 1],
      'Falador teleport (tablet)': [1, 1],
      Rake: [1, 1],
      Spade: [1, 1],
    });
    expect(plan.inventory.find((l) => l.item === 'Apples(5)')?.noted).toBe(true);
    expect(plan.slots).toBe(8);
    expect(plan.xp).toEqual({ plant: 50, check: 2913, harvest: 0, total: 2963 });
    expect(plan.cost).toEqual({
      seeds: 600,
      payment: 1400,
      compost: 0,
      clearing: 400,
      total: 2400,
    });
    expect(plan.growthHours).toBe(4);
    expect(plan.sales).toBeNull();
  });

  it('skips the payment at a disease-free patch', () => {
    const plan = planRun(DATA, options(), playerAt(50, { diaries: { 'falador-elite': true } }));
    expect(plan.cost.payment).toBe(700);
    expect(plan.patches[0]?.diseaseFree).toBe(true);
  });

  it('composts instead of paying, at half the price with the bucket', () => {
    const plan = planRun(DATA, options({ pay: false }), playerAt(50));
    expect(bag(plan.inventory)).toMatchObject({ Ultracompost: [2, 2] });
    expect(plan.cost).toMatchObject({ payment: 0, compost: 1200 });
    const bucket = planRun(DATA, options({ pay: false, bucket: true }), playerAt(50));
    expect(bag(bucket.inventory)).toMatchObject({ 'Bottomless compost bucket': [1, 1] });
    expect(bucket.cost.compost).toBe(600);
  });

  it('takes a patch out when it is switched off, with its teleport', () => {
    const plan = planRun(DATA, options({ off: new Set(['park']) }), playerAt(50));
    expect(plan.included).toBe(1);
    expect(bag(plan.inventory)).not.toHaveProperty('Ring of wealth');
  });

  it('moves stored tools out of the inventory and drops the rake with auto-weed', () => {
    const plan = planRun(DATA, options({ leprechaun: true, autoWeed: true }), playerAt(50));
    expect(plan.stored.map((l) => l.item)).toEqual(['Spade']);
    expect(bag(plan.inventory)).not.toHaveProperty('Spade');
  });

  it('adds up runes when casting', () => {
    const plan = planRun(DATA, options({ teleports: 'runes', ways: { park: 1 } }), playerAt(50));
    expect(bag(plan.inventory)).toMatchObject({ 'Law rune': [2, 1], 'Air rune': [6, 1] });
    expect(plan.spellbooks).toEqual(['Normal spellbook']);
  });

  it('plans trees and fruit trees together, harvest kept apart', () => {
    const plan = planRun(DATA, options({ run: 'both' }), playerAt(50));
    expect(plan.crops.map((c) => c.crop)).toEqual([WILLOW, APPLE]);
    expect(plan.xp.harvest).toBe(51);
    // The spirit tree is locked, so the run takes the fairy ring and its staff.
    expect(bag(plan.inventory)).toMatchObject({ 'Dramen staff': [1, 1], Coins: [600, 1] });
    expect(plan.growthHours).toBe(16);
  });

  it('plans herbs: seeds stack, unknown patches count, sales are separate', () => {
    const plan = planRun(
      DATA,
      options({ run: 'herb', outfit: true, barehanded: true }),
      playerAt(50),
    );
    expect(plan.patches.map((p) => p.access.kind)).toEqual(['unknown', 'usable']);
    expect(bag(plan.inventory)).toEqual({
      'Ranarr seed': [2, 1],
      'Icy basalt': [1, 1],
      'Skills necklace': [1, 1],
      Rake: [1, 1],
      Spade: [1, 1],
      Ultracompost: [2, 2],
    });
    expect(plan.xp.total).toBeCloseTo(2 * 271 * 1.025);
    expect(plan.sales).toBe(80000);
    expect(plan.cost.total).toBe(81200);
  });

  it('has an unknown cost, not a low one, when a price is missing', () => {
    const data = {
      ...DATA,
      crops: DATA.crops.map((c) => ({ ...c, saplingPrice: null, seedPrice: null })),
    };
    const plan = planRun(data, options(), playerAt(50));
    expect(plan.cost).toMatchObject({ seeds: null, total: null });
    expect(plan.xp.total).toBeGreaterThan(0);
  });

  it('counts nothing until a crop is chosen for an unknown level', () => {
    expect(planRun(DATA, options(), playerAt(null)).included).toBe(0);
    const chosen = planRun(DATA, options({ picked: { tree: 'oak' } }), playerAt(null));
    expect(chosen.included).toBe(3);
    expect(chosen.patches[0]?.access.kind).toBe('unknown');
  });

  it('locks every patch when the chosen crop is above the level', () => {
    const plan = planRun(DATA, options({ picked: { tree: 'willow' } }), playerAt(20));
    expect(plan.included).toBe(0);
    expect(plan.inventory).toEqual([]);
    expect(plan.patches[0]?.access).toEqual({ kind: 'locked', needs: ['Farming 30'] });
  });
});

describe('runsToGoal', () => {
  it('rounds up, and handles a met goal and an empty run', () => {
    // Level 30 is 13,363 XP.
    expect(runsToGoal(13363 - 6000, 30, 2963)).toBe(3);
    expect(runsToGoal(14000, 30, 2963)).toBe(0);
    expect(runsToGoal(0, 30, 0)).toBeNull();
  });
});
