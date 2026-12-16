import { describe, expect, it } from 'vitest';
import { SKILLS } from './skills';
import {
  bestRunOption,
  checkRequirements,
  formatDuration,
  moneyMode,
  nearestUnlocks,
  parseRequirements,
  rankMoney,
  rankSkills,
  runStatus,
  type MoneyMakerLike,
  type Player,
  type SkillPlanLike,
  type StepLike,
} from './whatNext';

const QUESTS = new Set(['The Grand Tree', 'Monkey Madness I', 'Priest in Peril']);
const DIARIES = new Set(['western-provinces-hard', 'kourend-kebos-easy']);

function player(levels: Record<string, number | null>, over: Partial<Player> = {}): Player {
  return {
    skills: SKILLS.map((s) => ({
      id: s.id,
      name: s.name,
      level: s.id in levels ? levels[s.id]! : 50,
      xp: null,
      goal: 99,
    })),
    levels: Object.fromEntries(SKILLS.map((s) => [s.id, s.id in levels ? levels[s.id]! : 50])),
    questsDone: {},
    questNames: QUESTS,
    ironman: false,
    diariesDone: {},
    ...over,
  };
}

const step = (
  fromLevel: number,
  toLevel: number,
  method: string,
  over: Partial<StepLike> = {},
) => ({
  fromLevel,
  toLevel,
  method,
  requirements: [],
  xpPerHourLow: null,
  xpPerHourHigh: null,
  gpPerHour: null,
  notes: '',
  estimated: true,
  sourceUrl: 'https://oldschool.runescape.wiki/',
  ...over,
});

describe('parseRequirements', () => {
  it('sorts skills, quests, started quests, diaries and the rest', () => {
    expect(
      parseRequirements(
        [
          'Thieving 84',
          'Agility 25 for The Grand Tree',
          'The Grand Tree',
          'Monkey Madness I (partial)',
          'Hard Western Provinces Diary',
          'Kourend & Kebos Diary (easy)',
          'Combat level 40',
          'Rock hammer',
        ],
        QUESTS,
        DIARIES,
      ),
    ).toEqual({
      skillReqs: [
        { skill: 'thieving', level: 84 },
        { skill: 'agility', level: 25 },
      ],
      questReqs: ['The Grand Tree', 'Started:Monkey Madness I'],
      diaryReqs: ['western-provinces-hard', 'kourend-kebos-easy'],
      other: ['Combat level 40', 'Rock hammer'],
    });
  });

  it('checks requirements against levels, quest ticks and diary ticks', () => {
    const p = player({ thieving: 80 }, { diariesDone: { 'western-provinces-hard': true } });
    const c = checkRequirements(
      ['Thieving 84', 'The Grand Tree', 'Hard Western Provinces Diary', 'Rock hammer'],
      p,
      DIARIES,
    );
    expect(c.met).toBe(false);
    expect(c.missingSkills).toEqual([{ skill: 'thieving', have: 80, need: 84, boostable: false }]);
    expect(c.missingQuests).toEqual(['The Grand Tree']);
    expect(c.missingDiaries).toEqual([]);
    expect(c.unchecked).toEqual(['Rock hammer']);
  });
});

describe('rankSkills', () => {
  const plans: SkillPlanLike[] = [
    {
      skill: { id: 'agility', name: 'Agility' },
      guide: {
        fast: [
          step(1, 60, 'Rooftops', { xpPerHourLow: 40_000, xpPerHourHigh: 50_000 }),
          step(60, 99, 'Sepulchre', {
            requirements: ['Priest in Peril'],
            xpPerHourLow: 60_000,
            xpPerHourHigh: 70_000,
          }),
        ],
        afk: [],
        profit: [],
      },
      combatMethods: [],
    },
    {
      skill: { id: 'fishing', name: 'Fishing' },
      guide: {
        fast: [step(1, 99, 'Barbarian fishing', { xpPerHourLow: 60_000, xpPerHourHigh: 80_000 })],
        afk: [step(1, 99, 'Karambwans', { xpPerHourLow: 30_000 })],
        profit: [],
      },
      combatMethods: [],
    },
    {
      skill: { id: 'attack', name: 'Attack' },
      guide: null,
      combatMethods: [
        {
          id: 'nmz',
          name: 'Nightmare Zone',
          style: 'Melee',
          fromLevel: 60,
          requirements: [],
          xpPerHourLow: 70_000,
          xpPerHourHigh: 90_000,
          gpPerHour: null,
          attention: 'AFK',
          notes: '',
          estimated: true,
          sourceUrl: 'x',
        },
      ],
    },
  ];
  const extra = { quests: [], diaries: [], makers: [] };
  const only = (levels: Record<string, number | null>) =>
    player(Object.fromEntries(SKILLS.map((s) => [s.id, s.id in levels ? levels[s.id]! : 99])));

  it('falls back to an earlier band when the current one is blocked, and lists the block', () => {
    const r = rankSkills(plans, only({ agility: 70 }), 'active', 'xphr', extra);
    expect(r.picks.map((p) => [p.skill.id, p.method.name])).toEqual([['agility', 'Rooftops']]);
    expect(r.blocked.map((b) => b.method.name)).toEqual(['Sepulchre']);
    const done = rankSkills(
      plans,
      { ...only({ agility: 70 }), questsDone: { 'Priest in Peril': true } },
      'active',
      'xphr',
      extra,
    );
    expect(done.picks[0]!.method.name).toBe('Sepulchre');
    expect(done.blocked).toEqual([]);
  });

  it('keeps the open band for the level over a faster earlier band', () => {
    const sailing: SkillPlanLike = {
      skill: { id: 'sailing', name: 'Sailing' },
      guide: {
        fast: [],
        afk: [
          step(1, 15, 'Sea charting', { xpPerHourLow: 10_000, xpPerHourHigh: 10_000 }),
          step(15, 26, 'Small shipwrecks', {
            requirements: ['Salvaging hook'],
            xpPerHourLow: 2_000,
          }),
          step(26, 35, "Fisherman's shipwrecks", {
            requirements: ['Salvaging hook'],
            xpPerHourLow: 4_160,
            xpPerHourHigh: 5_800,
          }),
          step(35, 53, 'Barracuda shipwrecks', { requirements: ['Priest in Peril'] }),
        ],
        profit: [],
      },
      combatMethods: [],
    };
    const at34 = rankSkills([sailing], only({ sailing: 34 }), 'afk', 'lowest', extra).picks[0]!;
    expect(at34.method).toMatchObject({ name: "Fisherman's shipwrecks", source: 'current' });
    expect(at34.fallback).toBe(false);
    // Blocked at 40: fall back to the nearest open earlier band, not the fastest one.
    const at40 = rankSkills([sailing], only({ sailing: 40 }), 'afk', 'lowest', extra).picks[0]!;
    expect(at40.method).toMatchObject({
      name: "Fisherman's shipwrecks",
      source: 'earlier',
      fromLevel: 26,
      toLevel: 35,
    });
    expect(at40.fallback).toBe(true);
  });

  it('falls back to the profit track for an active session only', () => {
    const rc: SkillPlanLike = {
      skill: { id: 'runecraft', name: 'Runecraft' },
      guide: {
        fast: [step(27, 99, 'Guardians of the Rift', { requirements: ['Priest in Peril'] })],
        afk: [],
        profit: [step(44, 99, 'Nature runes', { xpPerHourLow: 20_000 })],
      },
      combatMethods: [],
    };
    const p = only({ runecraft: 70 });
    expect(rankSkills([rc], p, 'active', 'xphr', extra).picks[0]!.method.name).toBe('Nature runes');
    expect(rankSkills([rc], p, 'afk', 'xphr', extra).picks).toEqual([]);
  });

  it('uses combat methods of the right attention, and skips unknown levels', () => {
    const p = only({ attack: 70, fishing: null });
    expect(rankSkills(plans, p, 'afk', 'xphr', extra).picks.map((x) => x.method.name)).toEqual([
      'Nightmare Zone',
    ]);
    const active = rankSkills(plans, p, 'active', 'xphr', extra);
    expect(active.picks).toEqual([]);
    expect(active.noMethod.map((s) => s.id)).toEqual(['attack']);
    expect(active.unknown.map((s) => s.id)).toEqual(['fishing']);
  });

  it('orders by each strategy', () => {
    const p = only({ agility: 30, fishing: 90, attack: 65 });
    const ids = (s: 'goals' | 'lowest' | 'xphr' | 'milestone') =>
      rankSkills(plans, p, 'active', s, extra).picks.map((x) => x.skill.id);
    expect(ids('lowest')).toEqual(['agility', 'fishing']);
    expect(ids('xphr')).toEqual(['fishing', 'agility']);
    expect(ids('goals')).toEqual(['agility', 'fishing']);
    const m = rankSkills(plans, p, 'active', 'milestone', extra);
    expect(m.picks[0]).toMatchObject({
      skill: { id: 'agility' },
      milestone: { level: 60, label: 'Sepulchre' },
    });
    expect(m.picks[1]!.milestone).toBeNull();
  });

  it('orders goals by max-efficiency hours when given, and flags fallbacks', () => {
    const p = only({ agility: 70, fishing: 60 });
    const effortHours = (skill: string) => (skill === 'fishing' ? 500 : 100);
    const r = rankSkills(plans, p, 'active', 'goals', { ...extra, effortHours });
    expect(r.picks.map((x) => [x.skill.id, x.effortHours, x.fallback])).toEqual([
      ['fishing', 500, false],
      ['agility', 100, true],
    ]);
    expect(r.picks[1]!.reason).toMatch(/locked/);
  });

  it('lets the tick band covering the level compete in an active session when asked', () => {
    const cooking: SkillPlanLike = {
      skill: { id: 'cooking', name: 'Cooking' },
      guide: {
        fast: [
          step(35, 99, 'Make jugs of wine', { xpPerHourLow: 470_000, xpPerHourHigh: 490_000 }),
        ],
        afk: [step(1, 99, 'Cook karambwan', { xpPerHourLow: 141_000 })],
        profit: [],
        tick: [
          step(1, 30, '1t poison karambwan', { xpPerHourLow: 172_800, xpPerHourHigh: 172_800 }),
          step(30, 99, '1t karambwan', {
            requirements: ['Tai Bwo Wannai Trio'],
            xpPerHourLow: 663_600,
            xpPerHourHigh: 808_000,
          }),
        ],
      },
      combatMethods: [],
    };
    // A quest name the app knows, so the requirement is checked rather than left to the player.
    const p = { ...only({ cooking: 75 }), questNames: new Set([...QUESTS, 'Tai Bwo Wannai Trio']) };
    const name = (pl: Player, mode: 'active' | 'afk', tick?: boolean) =>
      rankSkills([cooking], pl, mode, 'xphr', { ...extra, tick }).picks[0]!.method.name;
    // Off by default, and never in an AFK session.
    expect(name(p, 'active')).toBe('Make jugs of wine');
    expect(name(p, 'afk', true)).toBe('Cook karambwan');
    // On, but the quest is not ticked: the open fast band still wins, nothing is listed blocked.
    const locked = rankSkills([cooking], p, 'active', 'xphr', { ...extra, tick: true });
    expect(locked.picks[0]!.method.name).toBe('Make jugs of wine');
    expect(locked.blocked).toEqual([]);
    const quest = { ...p, questsDone: { 'Tai Bwo Wannai Trio': true } } as Player;
    const pick = rankSkills([cooking], quest, 'active', 'xphr', { ...extra, tick: true }).picks[0]!;
    expect(pick.method).toMatchObject({ name: '1t karambwan', source: 'tick' });
    expect(pick.fallback).toBe(false);
    // An earlier tick band is never a stand-in: in a gap there is no tick option.
    const gap: SkillPlanLike = {
      ...cooking,
      guide: {
        ...cooking.guide!,
        tick: [step(1, 30, '1t poison karambwan', { xpPerHourLow: 1e6 })],
      },
    };
    expect(
      rankSkills([gap], p, 'active', 'xphr', { ...extra, tick: true }).picks[0]!.method.name,
    ).toBe('Make jugs of wine');
  });

  it('skips skills at their goal under the goals strategy only', () => {
    const p = only({ fishing: 90 });
    p.skills = p.skills.map((s) => (s.id === 'fishing' ? { ...s, goal: 90 } : s));
    expect(rankSkills(plans, p, 'active', 'goals', extra).picks).toEqual([]);
    expect(rankSkills(plans, p, 'active', 'lowest', extra).picks).toHaveLength(1);
  });
});

describe('money', () => {
  const maker = (name: string, gp: number | null, intensity: string | null, reqs = {}) =>
    ({
      name,
      wikiUrl: '',
      intensity,
      members: true,
      skillReqs: Object.entries(reqs).map(([skill, level]) => ({ skill, level: level as number })),
      gpPerHour: gp,
      live: true,
    }) satisfies MoneyMakerLike;

  it('splits by intensity', () => {
    expect([moneyMode('Low'), moneyMode('Moderate'), moneyMode('High'), moneyMode(null)]).toEqual([
      'afk',
      'active',
      'active',
      null,
    ]);
  });

  it('ranks what the levels meet by GP/hr, and what is a few levels off', () => {
    const makers = [
      maker('A', 1_000_000, 'High', { slayer: 80 }),
      maker('B', 2_000_000, 'High', { slayer: 95 }),
      maker('C', 500_000, 'Moderate'),
      maker('D', 5_000_000, 'Low'),
      maker('E', null, 'High'),
      maker('F', 9_000_000, 'High', { hunter: 60 }),
    ];
    const r = rankMoney(makers, { slayer: 87, hunter: null }, 'active');
    expect(r.eligible.map((p) => p.maker.name)).toEqual(['A', 'C']);
    expect(r.almost.map((p) => p.maker.name)).toEqual(['B']);
  });
});

describe('nearestUnlocks', () => {
  it('lists quests short only of known levels, fewest levels first', () => {
    const p = player({ agility: 20, thieving: 40, herblore: null });
    const quests = [
      { name: 'Far', skillReqs: [{ skill: 'thieving', level: 60 }], questReqs: [] },
      { name: 'Near', skillReqs: [{ skill: 'agility', level: 25 }], questReqs: [] },
      {
        name: 'Blocked',
        skillReqs: [{ skill: 'agility', level: 21 }],
        questReqs: ['The Grand Tree'],
      },
      { name: 'Unknown', skillReqs: [{ skill: 'herblore', level: 3 }], questReqs: [] },
      { name: 'Ready', skillReqs: [{ skill: 'agility', level: 10 }], questReqs: [] },
    ];
    expect(nearestUnlocks(quests, p, () => false).map((u) => [u.item.name, u.levels])).toEqual([
      ['Near', 5],
      ['Far', 20],
    ]);
  });
});

describe('runs', () => {
  const options = [
    { id: 'guam', name: 'Guam', level: 9, minutes: 80, xp: 111, wikiUrl: '' },
    { id: 'ranarr', name: 'Ranarr', level: 32, minutes: 80, xp: 300, wikiUrl: '' },
  ];

  it('picks the highest option the level allows', () => {
    expect(bestRunOption(options, 40)?.id).toBe('ranarr');
    expect(bestRunOption(options, 10)?.id).toBe('guam');
    expect(bestRunOption(options, 5)).toBeNull();
    expect(bestRunOption(options, null)).toBeNull();
  });

  it('counts down to ready', () => {
    const timer = { readyAt: '2026-12-15T11:20:00.000Z' };
    expect(runStatus(timer, new Date('2026-12-15T10:30:00.000Z'))).toMatchObject({
      state: 'growing',
      remainingMs: 50 * 60_000,
    });
    expect(runStatus(timer, new Date('2026-12-15T11:20:00.000Z')).state).toBe('ready');
    expect(runStatus(undefined, new Date()).state).toBe('idle');
  });

  it('formats durations', () => {
    expect(formatDuration(0)).toBe('now');
    expect(formatDuration(30_000)).toBe('1 min');
    expect(formatDuration(65 * 60_000)).toBe('1 h 05 min');
    expect(formatDuration(16 * 3_600_000)).toBe('16 h');
    expect(formatDuration(26 * 3_600_000)).toBe('1 d 2 h');
  });
});
