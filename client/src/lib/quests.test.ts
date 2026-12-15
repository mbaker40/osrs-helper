import { describe, expect, it } from 'vitest';
import {
  evaluate,
  isIronman,
  lowestSkills,
  questPoints,
  recommendQuests,
  type PlayerContext,
  type QuestLike,
} from './quests';

const quest = (name: string, over: Partial<QuestLike> = {}): QuestLike => ({
  name,
  questPoints: 1,
  skillReqs: [],
  questReqs: [],
  xpRewards: [],
  ...over,
});

const QUESTS = [
  quest("Cook's Assistant", { xpRewards: [{ skill: 'cooking', xp: 300 }] }),
  quest('Priest in Peril', { xpRewards: [{ skill: 'prayer', xp: 1406 }] }),
  quest('Nature Spirit', {
    questPoints: 2,
    skillReqs: [{ skill: 'crafting', level: 18, boostable: true }],
    questReqs: ['Priest in Peril', 'Started:The Restless Ghost'],
  }),
  quest('The Restless Ghost'),
  quest('Barbarian Thing', { questReqs: ['Barbarian Firemaking'] }),
  quest('Iron Only', { skillReqs: [{ skill: 'smithing', level: 50, ironmanOnly: true }] }),
  quest('Recipe for Disaster', { questPoints: 10 }),
  quest('Recipe for Disaster/A', { questPoints: 1 }),
  quest('Recipe for Disaster/B', { questPoints: 1 }),
];

const ctx = (over: Partial<PlayerContext> = {}): PlayerContext => ({
  levels: { crafting: 20, smithing: 10, cooking: 1, prayer: 1 },
  questsDone: {},
  questNames: new Set(QUESTS.map((q) => q.name)),
  ironman: false,
  ...over,
});
const get = (name: string) => QUESTS.find((q) => q.name === name)!;

describe('evaluate', () => {
  it('is done when ticked, whatever the requirements', () => {
    expect(evaluate(get('Nature Spirit'), ctx(), true).status).toBe('done');
  });
  it('is available with no requirements', () => {
    expect(evaluate(get("Cook's Assistant"), ctx(), false)).toEqual({
      status: 'available',
      missingSkills: [],
      missingQuests: [],
      untracked: [],
    });
  });
  it('lists unticked prerequisite quests, including started ones', () => {
    const e = evaluate(get('Nature Spirit'), ctx(), false);
    expect(e.status).toBe('missing');
    expect(e.missingQuests).toEqual(['Priest in Peril', 'The Restless Ghost (started)']);
    expect(e.missingSkills).toEqual([]);
  });
  it('is available once prerequisites are ticked and levels are met', () => {
    const done = { 'Priest in Peril': true, 'The Restless Ghost': true } as const;
    expect(evaluate(get('Nature Spirit'), ctx({ questsDone: done }), false).status).toBe(
      'available',
    );
  });
  it('lists skill shortfalls, treats boostable as a normal requirement and marks it', () => {
    const done = { 'Priest in Peril': true, 'The Restless Ghost': true } as const;
    const e = evaluate(
      get('Nature Spirit'),
      ctx({ questsDone: done, levels: { crafting: 17 } }),
      false,
    );
    expect(e.status).toBe('missing');
    expect(e.missingSkills).toEqual([{ skill: 'crafting', have: 17, need: 18, boostable: true }]);
  });
  it('counts an unknown level as not met', () => {
    const done = { 'Priest in Peril': true, 'The Restless Ghost': true } as const;
    const e = evaluate(get('Nature Spirit'), ctx({ questsDone: done, levels: {} }), false);
    expect(e.missingSkills).toEqual([{ skill: 'crafting', have: null, need: 18, boostable: true }]);
  });
  it('ignores ironman-only requirements unless the account is an ironman', () => {
    expect(evaluate(get('Iron Only'), ctx(), false).status).toBe('available');
    const iron = evaluate(get('Iron Only'), ctx({ ironman: true }), false);
    expect(iron.status).toBe('missing');
    expect(iron.missingSkills[0]).toMatchObject({ skill: 'smithing', have: 10, need: 50 });
  });
  it('does not block on prerequisites that are not quests in the data', () => {
    const e = evaluate(get('Barbarian Thing'), ctx(), false);
    expect(e.status).toBe('available');
    expect(e.untracked).toEqual(['Barbarian Firemaking']);
  });
});

describe('isIronman', () => {
  it('covers the three ironman account types', () => {
    expect(isIronman('MAIN')).toBe(false);
    expect(isIronman('IRONMAN')).toBe(true);
    expect(isIronman('HARDCORE_IRONMAN')).toBe(true);
    expect(isIronman('ULTIMATE_IRONMAN')).toBe(true);
  });
});

describe('questPoints', () => {
  it('counts Recipe for Disaster by its subquests, not the parent row', () => {
    const total = QUESTS.reduce((s, q) => s + (q.questPoints ?? 0), 0);
    expect(questPoints(QUESTS, {}).total).toBe(total - 10);
    expect(
      questPoints(QUESTS, {
        'Recipe for Disaster': true,
        'Recipe for Disaster/A': true,
        'Nature Spirit': true,
      }),
    ).toEqual({ earned: 3, total: total - 10 });
  });
});

describe('lowestSkills', () => {
  it('orders by level, then skill-tab order, with unknown as 1', () => {
    const ids = ['attack', 'mining', 'cooking', 'prayer'];
    expect(lowestSkills({ attack: 50, mining: 3, cooking: 3, prayer: null }, ids, 3)).toEqual([
      'prayer',
      'mining',
      'cooking',
    ]);
  });
});

describe('recommendQuests', () => {
  it('lists startable quests: fewest requirements, then most XP in the lowest skills', () => {
    const r = recommendQuests(QUESTS, ctx(), ['prayer'], 3);
    expect(r.map((x) => x.quest.name)).toEqual([
      'Priest in Peril',
      "Cook's Assistant",
      'Iron Only',
    ]);
    expect(r[0]).toMatchObject({ requirements: 0, lowSkillXp: 1406 });
  });
  it('leaves out done quests and ones with something missing', () => {
    const names = recommendQuests(
      QUESTS,
      ctx({ questsDone: { 'Priest in Peril': true } }),
      [],
      50,
    ).map((x) => x.quest.name);
    expect(names).not.toContain('Priest in Peril');
    expect(names).not.toContain('Nature Spirit');
  });
});
