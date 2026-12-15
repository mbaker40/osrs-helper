import { describe, expect, it } from 'vitest';
import { treeLocked, treeProgress, type TreeLike } from './trees';

const TREES: TreeLike[] = [
  { name: 'Tree', level: 1 },
  { name: 'Oak tree', level: 15 },
  { name: 'Teak', level: 35 },
  { name: 'Dense Jungle', level: 35 },
  { name: 'Maple tree', level: 45 },
  { name: 'Maple tree', level: 45 },
  { name: 'Yew tree', level: 60 },
];

describe('treeLocked', () => {
  it('locks trees above the level only', () => {
    expect(treeLocked(TREES[2]!, 34)).toBe(true);
    expect(treeLocked(TREES[2]!, 35)).toBe(false);
  });

  it('locks nothing when the level is unknown', () => {
    expect(TREES.some((t) => treeLocked(t, null))).toBe(false);
  });
});

describe('treeProgress', () => {
  it('counts unlocked trees and names the highest and the next ones', () => {
    expect(treeProgress(TREES, 40)).toEqual({
      unlocked: 4,
      total: 7,
      highest: { name: 'Teak', level: 35 },
      next: [
        { name: 'Maple tree', level: 45 },
        { name: 'Maple tree', level: 45 },
      ],
    });
  });

  it('has nothing next at the top and nothing highest at the bottom', () => {
    expect(treeProgress(TREES, 99)).toMatchObject({ unlocked: 7, next: [] });
    expect(treeProgress(TREES.slice(1), 1)).toMatchObject({ unlocked: 0, highest: null });
    expect(treeProgress([], 50)).toEqual({ unlocked: 0, total: 0, highest: null, next: [] });
  });
});
