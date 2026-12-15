import { describe, expect, it } from 'vitest';
import {
  checkMaster,
  checkTask,
  combatFrom,
  defaultMaster,
  formatChance,
  formatChange,
  listRewards,
  taskChances,
  type MasterLike,
  type PlayerFacts,
  type TaskLike,
  type View,
} from './masters';

const task = (name: string, weight: number, over: Partial<TaskLike> = {}): TaskLike => ({
  id: name.toLowerCase().replaceAll(' ', '-'),
  name,
  weight,
  levelReqs: [],
  questReqs: [],
  ...over,
});
const master = (over: Partial<MasterLike> = {}): MasterLike => ({
  id: 'duradel',
  ignoresCombatLevel: false,
  questReqs: [],
  ...over,
});
const facts = (
  levels: Record<string, number>,
  over: Partial<Omit<PlayerFacts, 'level'>> = {},
): PlayerFacts => ({ level: (s) => levels[s] ?? null, combat: 126, quests: {}, ...over });
const view = (over: Partial<View> = {}): View => ({
  rewards: new Set(),
  blocked: new Set(),
  ignoreCombat: false,
  countUnknown: true,
  ...over,
});
const chanceOf = (list: ReturnType<typeof taskChances>, name: string) =>
  list.rows.find((r) => r.task.name === name)!.chance;

/** The worked example under "Task weighting" on the Wiki's "Slayer task" page. */
const EXAMPLE = [
  task('Spiritual creature', 8, { slayerLevel: 63 }),
  task('Dark beast', 10, { slayerLevel: 90 }),
  task('TzHaar', 9, { unlockedBy: 'hot-stuff' }),
  task('Abyssal demon', 10, { slayerLevel: 85 }),
  task('Aviansie', 6, { unlockedBy: 'watch-the-birdie' }),
  task('Metal dragons', 14),
];

describe('task chances', () => {
  it("match the Wiki's worked example at Slayer 85", () => {
    const list = taskChances(EXAMPLE, master(), facts({ slayer: 85 }), view());
    expect(list.totalWeight).toBe(32);
    expect(chanceOf(list, 'Abyssal demon')).toBe(0.3125);
    expect(chanceOf(list, 'Spiritual creature')).toBe(0.25);
    expect(chanceOf(list, 'Metal dragons')).toBe(0.4375);
    expect(chanceOf(list, 'Dark beast')).toBeNull();
    expect(chanceOf(list, 'TzHaar')).toBeNull();
    expect(chanceOf(list, 'Aviansie')).toBeNull();
  });

  it('move to the other tasks when one is blocked, and shrink when one is unlocked', () => {
    const me = facts({ slayer: 85 });
    const blocked = taskChances(
      EXAMPLE,
      master(),
      me,
      view({ blocked: new Set(['metal-dragons']) }),
    );
    expect(blocked.totalWeight).toBe(18);
    expect(chanceOf(blocked, 'Abyssal demon')).toBeCloseTo(10 / 18);
    const unlocked = taskChances(
      EXAMPLE,
      master(),
      me,
      view({ rewards: new Set(['watch-the-birdie']) }),
    );
    expect(unlocked.totalWeight).toBe(38);
    expect(chanceOf(unlocked, 'Aviansie')).toBeCloseTo(6 / 38);
  });

  it('use the raised weight, and drop a task its reward removes', () => {
    const tasks = [
      task('Frost dragons', 5, { raisedWeight: 8, raisedBy: 'chance-of-heavy-frost' }),
      task('Fossil Island Wyverns', 7, { removedBy: 'stop-the-wyvern' }),
      task('Trolls', 6),
    ];
    expect(listRewards(tasks)).toEqual(['chance-of-heavy-frost', 'stop-the-wyvern']);
    const me = facts({});
    expect(taskChances(tasks, master(), me, view()).totalWeight).toBe(18);
    const on = view({ rewards: new Set(['chance-of-heavy-frost', 'stop-the-wyvern']) });
    expect(taskChances(tasks, master(), me, on).totalWeight).toBe(14);
  });

  it('count a task that cannot be checked only when asked to', () => {
    const tasks = [
      task('Black dragons', 9, { questReqs: [{ anyOf: ['Dragon Slayer I'], partial: true }] }),
      task('Trolls', 6),
    ];
    const me = facts({ slayer: 50 });
    expect(taskChances(tasks, master(), me, view()).totalWeight).toBe(15);
    expect(taskChances(tasks, master(), me, view({ countUnknown: false })).totalWeight).toBe(6);
  });

  it('are null, not NaN, when every task is blocked', () => {
    const list = taskChances(
      [task('Trolls', 6)],
      master(),
      facts({}),
      view({ blocked: new Set(['trolls']) }),
    );
    expect(list.totalWeight).toBe(0);
    expect(list.rows[0]!.chance).toBeNull();
  });
});

describe('checkTask', () => {
  const demons = task('Abyssal demons', 12, {
    slayerLevel: 85,
    combatLevel: 85,
    levelReqs: [
      [
        { skill: 'agility', level: 60 },
        { skill: 'strength', level: 60 },
      ],
    ],
    questReqs: [{ anyOf: ['Priest in Peril', 'Fairytale II - Cure a Queen'], partial: false }],
  });

  it('lists what is missing, levels first', () => {
    const me = facts({ slayer: 80, agility: 10, strength: 50 }, { combat: 70 });
    expect(checkTask(demons, master(), me, view()).missing).toEqual([
      { kind: 'level', text: 'Slayer 85' },
      { kind: 'level', text: 'Combat 85' },
      { kind: 'level', text: 'Agility 60 or Strength 60' },
      { kind: 'quest', text: 'Priest in Peril or Fairytale II - Cure a Queen' },
    ]);
  });

  it('takes any one of alternative levels and quests', () => {
    const me = facts(
      { slayer: 85, strength: 60 },
      { quests: { 'Fairytale II - Cure a Queen': true } },
    );
    expect(checkTask(demons, master(), me, view())).toEqual({ missing: [], unknown: [] });
  });

  it('never treats an unknown level as level 1', () => {
    const me = facts({}, { combat: null, quests: { 'Priest in Peril': true } });
    expect(checkTask(demons, master(), me, view())).toEqual({
      missing: [],
      unknown: ['Slayer 85', 'Combat 85', 'Agility 60 or Strength 60'],
    });
  });

  it('skips combat level for Krystilia, or when the player has it ignored', () => {
    const low = facts(
      { slayer: 99, strength: 60 },
      { combat: 3, quests: { 'Priest in Peril': true } },
    );
    const krystilia = master({ ignoresCombatLevel: true });
    expect(checkTask(demons, krystilia, low, view()).missing).toEqual([]);
    expect(checkTask(demons, master(), low, view({ ignoreCombat: true })).missing).toEqual([]);
    expect(checkTask(demons, master(), low, view()).missing).toHaveLength(1);
  });
});

describe('masters', () => {
  const list = [
    master({ id: 'turael' }),
    master({ id: 'krystilia', ignoresCombatLevel: true }),
    master({ id: 'nieve', combatLevel: 85 }),
    master({ id: 'duradel', combatLevel: 100, slayerLevel: 50 }),
    master({ id: 'mortimer', combatLevel: 100, slayerLevel: 70 }),
  ];

  it('start on the highest one the player can use', () => {
    expect(defaultMaster(list, facts({ slayer: 70 }, { combat: 110 })).id).toBe('duradel');
    expect(defaultMaster(list, facts({ slayer: 40 }, { combat: 110 })).id).toBe('nieve');
    expect(defaultMaster(list, facts({ slayer: 40 }, { combat: 20 })).id).toBe('turael');
    expect(defaultMaster(list, facts({}, { combat: null })).id).toBe('turael');
  });

  it('waive the combat level at 99 Slayer', () => {
    expect(checkMaster(list[3]!, facts({ slayer: 99 }, { combat: 60 })).missing).toEqual([]);
    expect(checkMaster(list[3]!, facts({ slayer: 98 }, { combat: 60 })).missing).toHaveLength(1);
  });
});

describe('combatFrom', () => {
  it('needs all seven skills', () => {
    expect(combatFrom(() => 99)).toBe(126);
    expect(combatFrom((s) => (s === 'prayer' ? null : 99))).toBeNull();
  });
});

describe('formatting', () => {
  it('shows chances and changes to one decimal', () => {
    expect(formatChance(0.3125)).toBe('31.3%');
    expect(formatChange(0.25, 0.3)).toBe('+5.0');
    expect(formatChange(0.25, null)).toBe('−25.0');
    expect(formatChange(0.25, 0.2501)).toBe('0');
  });
});
