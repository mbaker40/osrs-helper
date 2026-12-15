import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../../lib/xp';
import { actionXp, averageRolls, gameShape, gamesToGoal, wintertodtTickId } from './wintertodt';

/** The Wiki's figures. */
const ACTIONS = [
  { id: 'light-brazier', multiplier: 6, points: 25 },
  { id: 'feed-root', multiplier: 3, points: 10 },
  { id: 'feed-kindling', multiplier: 3.8, points: 25 },
  { id: 'win', multiplier: 100, points: null },
];
const THRESHOLDS = [
  { points: 500, rolls: 2 },
  { points: 1000, rolls: 3 },
  { points: 1500, rolls: 4 },
];

describe('wintertodtTickId', () => {
  it('prefixes the row id, which comes from the Wiki item name', () => {
    expect(wintertodtTickId('warm-gloves')).toBe('wintertodt-warm-gloves');
  });
});

describe('actionXp', () => {
  it('multiplies the level, and is null without XP or a known level', () => {
    expect(actionXp(ACTIONS[1]!, 50)).toBe(150);
    expect(actionXp(ACTIONS[1]!, null)).toBeNull();
    expect(actionXp({ id: 'heal-pyromancer', multiplier: null }, 50)).toBeNull();
  });
});

describe('gameShape', () => {
  it('lights one brazier, then feeds enough to reach the points', () => {
    // 500 - 25 = 475 points: 47.5 roots, so 48. XP: 6 + 48 x 3 + 100.
    expect(gameShape(ACTIONS, 500, 'feed-root')).toEqual({ feeds: 48, multiplier: 250 });
    const kindling = gameShape(ACTIONS, 500, 'feed-kindling');
    expect(kindling?.feeds).toBe(19);
    expect(kindling?.multiplier).toBeCloseTo(178.2);
  });

  it('is null when the tables lack a figure', () => {
    expect(gameShape(ACTIONS.slice(0, 3), 500, 'feed-root')).toBeNull();
  });
});

describe('averageRolls', () => {
  it('follows the Wiki examples', () => {
    expect(averageRolls(THRESHOLDS, 500)).toBe(2);
    expect(averageRolls(THRESHOLDS, 505)).toBeCloseTo(2.01);
    expect(averageRolls(THRESHOLDS, 750)).toBe(2.5);
    expect(averageRolls(THRESHOLDS, 1500)).toBe(4);
    expect(averageRolls(THRESHOLDS, 499)).toBe(0);
    expect(averageRolls([], 500)).toBeNull();
  });
});

describe('gamesToGoal', () => {
  it('uses the XP of the level each game starts on', () => {
    // Level 50 is 101,333 XP and 51 is 111,945: 10,612 at 5,000 a game.
    expect(gamesToGoal(xpForLevel(50), 51, 100, 50)).toBe(3);
    expect(gamesToGoal(xpForLevel(60), 60, 100, 50)).toBe(0);
  });

  it('is null below the level the fight needs', () => {
    expect(gamesToGoal(xpForLevel(50) - 1, 99, 250, 50)).toBeNull();
  });

  it('agrees with the Wiki estimate of about 670 games from 50 to 99', () => {
    // Its figure for feeding kindling at 800 points a game.
    const games = gamesToGoal(
      xpForLevel(50),
      99,
      gameShape(ACTIONS, 800, 'feed-kindling')!.multiplier,
      50,
    )!;
    expect(Math.abs(games - 670)).toBeLessThan(20);
  });
});
