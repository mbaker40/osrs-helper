import { describe, expect, it } from 'vitest';
import {
  allDiaries,
  allQuests,
  buildSkillHub,
  diaryTierId,
  listSkills,
  moneyMakerBelongs,
  wikiUrl,
} from '../src/hub/hub.js';
import { fixtureLoaders, HERBLORE_HUB } from './fixtures.js';
import { emptyLoaders } from './helpers.js';

describe('wikiUrl', () => {
  it('uses underscores and URI-encodes the page', () => {
    expect(wikiUrl('Prayer potion')).toBe('https://oldschool.runescape.wiki/w/Prayer_potion');
    expect(wikiUrl("Eadgar's Ruse")).toBe("https://oldschool.runescape.wiki/w/Eadgar's_Ruse");
    expect(wikiUrl('Kourend & Kebos Diary')).toBe(
      'https://oldschool.runescape.wiki/w/Kourend_%26_Kebos_Diary',
    );
    expect(wikiUrl('What Lies Below?')).toBe(
      'https://oldschool.runescape.wiki/w/What_Lies_Below%3F',
    );
  });

  it('keeps subpages and section anchors', () => {
    expect(wikiUrl('Money making guide/Mining runite ore')).toBe(
      'https://oldschool.runescape.wiki/w/Money_making_guide/Mining_runite_ore',
    );
    expect(wikiUrl('Ardougne Diary#Hard')).toBe(
      'https://oldschool.runescape.wiki/w/Ardougne_Diary#Hard',
    );
  });
});

describe('diaryTierId', () => {
  it('is <area-slug>-<tier-lower>', () => {
    expect(diaryTierId('Ardougne', 'Hard')).toBe('ardougne-hard');
    expect(diaryTierId('Kourend & Kebos', 'Elite')).toBe('kourend-kebos-elite');
    expect(diaryTierId('Western Provinces', 'Easy')).toBe('western-provinces-easy');
  });
});

describe('listSkills', () => {
  it('marks only skills that have a hub.json', async () => {
    const skills = await listSkills(fixtureLoaders());
    expect(skills).toHaveLength(24);
    expect(skills.filter((s) => s.hasHub).map((s) => s.id)).toEqual(['herblore']);
    expect(skills[23]).toEqual({
      id: 'sailing',
      name: 'Sailing',
      category: 'SUPPORT',
      members: true,
      icon: '/icons/skills/sailing.png',
      hasHub: false,
    });
  });
});

describe('buildSkillHub', () => {
  it('builds a generated hub from the snapshots', async () => {
    const hub = await buildSkillHub('herblore', fixtureLoaders());
    expect(hub.skill).toMatchObject({ id: 'herblore', hasHub: true });
    expect(hub.variant).toBe('STANDARD');
    expect(hub.uniqueTabs).toEqual([{ id: 'herb-runs', label: 'Herb runs' }]);
    expect(hub.wikiTrainingUrl).toBe('https://oldschool.runescape.wiki/w/Herblore_training');
    expect(hub.syncedAt).toBe('2026-12-01T00:00:00.000Z');
    expect(hub.actions.map((a) => a.id)).toEqual(['prayer-potion', 'guam-tar']);
    expect(hub.actions[0]).toMatchObject({
      xp: 87.5,
      wikiUrl: 'https://oldschool.runescape.wiki/w/Prayer_potion',
    });
    expect(hub.actions[0]).not.toHaveProperty('wikiPage');
    expect(hub.guide?.fast).toHaveLength(1);
    expect(hub.guide).toMatchObject({ writtenAt: '2026-11-20', afk: [], profit: [] });
    expect(hub.combatMethods).toEqual([]);
  });

  it('keeps quests that require the skill or reward XP in it', async () => {
    const hub = await buildSkillHub('herblore', fixtureLoaders());
    expect(hub.quests.map((q) => q.name)).toEqual([
      'Druidic Ritual', // XP only
      "Eadgar's Ruse", // requirement and XP
      'Song of the Elves', // requirement only
    ]);
    expect(hub.quests[1]).toMatchObject({
      wikiUrl: "https://oldschool.runescape.wiki/w/Eadgar's_Ruse",
      skillReqs: [{ skill: 'herblore', level: 31, boostable: true, ironmanOnly: false }],
    });
    const agility = await buildSkillHub('agility', fixtureLoaders());
    expect(agility.quests.map((q) => q.name)).toEqual(['Song of the Elves']);
  });

  it('keeps diary tiers and money makers that require the skill', async () => {
    const herblore = await buildSkillHub('herblore', fixtureLoaders());
    expect(herblore.diaries.map((d) => d.id)).toEqual(['kourend-kebos-elite']);
    expect(herblore.moneyMakers.map((m) => m.name)).toEqual([
      'Making prayer potions',
      'Cleaning mystery herbs',
    ]);
    expect(herblore.moneyMakers[0]).toMatchObject({
      wikiUrl: 'https://oldschool.runescape.wiki/w/Money_making_guide/Making_prayer_potions',
      wikiGpPerHour: 111111,
    });

    const mining = await buildSkillHub('mining', fixtureLoaders());
    expect(mining.diaries.map((d) => d.id)).toEqual(['ardougne-hard', 'kourend-kebos-elite']);
    expect(mining.diaries[0]?.wikiUrl).toBe(
      'https://oldschool.runescape.wiki/w/Ardougne_Diary#Hard',
    );
    expect(mining.moneyMakers.map((m) => m.name)).toEqual(['Mining runite ore']);
    expect(mining.quests.map((q) => q.name)).toEqual(['Song of the Elves']);
  });

  it('lists each contributing source once', async () => {
    const hub = await buildSkillHub('herblore', fixtureLoaders());
    expect(hub.sources.map((s) => s.url)).toEqual([
      'https://oldschool.runescape.wiki/w/Herblore_training',
      'https://oldschool.runescape.wiki/api.php?bucket',
      'https://oldschool.runescape.wiki/w/Quests/List',
      'https://oldschool.runescape.wiki/w/Achievement_Diary',
      'https://oldschool.runescape.wiki/w/Money_making_guide',
    ]);
    const fletching = await buildSkillHub('fletching', fixtureLoaders());
    expect(fletching.sources.map((s) => s.url)).toEqual([
      'https://oldschool.runescape.wiki/w/Fletching_training',
    ]);
  });

  it('answers a valid empty hub for a skill with no hub.json', async () => {
    const hub = await buildSkillHub('Fletching', emptyLoaders());
    expect(hub).toEqual({
      skill: {
        id: 'fletching',
        name: 'Fletching',
        category: 'ARTISAN',
        members: true,
        icon: '/icons/skills/fletching.png',
        hasHub: false,
      },
      variant: 'STANDARD',
      uniqueTabs: [],
      wikiTrainingUrl: 'https://oldschool.runescape.wiki/w/Fletching_training',
      actions: [],
      guide: null,
      combatMethods: [],
      quests: [],
      diaries: [],
      moneyMakers: [],
      syncedAt: null,
      sources: [
        {
          label: 'OSRS Wiki: Fletching training',
          url: 'https://oldschool.runescape.wiki/w/Fletching_training',
        },
      ],
    });
  });

  it('defaults the variant from the registry and lets hub.json override it', async () => {
    for (const id of ['attack', 'strength', 'defence', 'hitpoints', 'ranged', 'slayer'])
      expect((await buildSkillHub(id, emptyLoaders())).variant).toBe('COMBAT');
    for (const id of ['magic', 'prayer', 'mining', 'sailing'])
      expect((await buildSkillHub(id, emptyLoaders())).variant).toBe('STANDARD');
    const forced = emptyLoaders({
      loadHub: () => ({ ...HERBLORE_HUB, skill: 'magic', variant: 'combat' }),
    });
    expect((await buildSkillHub('magic', forced)).variant).toBe('COMBAT');
  });

  it('returns combat methods with the schema enum for attention', async () => {
    const hub = await buildSkillHub('slayer', fixtureLoaders());
    expect(hub.variant).toBe('COMBAT');
    expect(hub.actions).toEqual([]);
    expect(hub.syncedAt).toBeNull();
    expect(hub.combatMethods).toHaveLength(1);
    expect(hub.combatMethods[0]).toMatchObject({
      id: 'burst-tasks',
      attention: 'HIGH',
      trains: ['slayer', 'magic', 'hitpoints'],
    });
  });

  it('leaves actions out of a combat hub even when an actions snapshot exists', async () => {
    const loaders = fixtureLoaders({
      loadHub: () => ({ ...HERBLORE_HUB, variant: 'combat' }),
    });
    const hub = await buildSkillHub('herblore', loaders);
    expect(hub.variant).toBe('COMBAT');
    expect(hub.actions).toEqual([]);
    expect(hub.syncedAt).toBeNull();
    expect(hub.sources.map((s) => s.url)).not.toContain(
      'https://oldschool.runescape.wiki/api.php?bucket',
    );
  });

  it('rejects an unknown skill as bad input', async () => {
    await expect(buildSkillHub('dungeoneering', fixtureLoaders())).rejects.toMatchObject({
      message: '"dungeoneering" is not an OSRS skill.',
      extensions: { code: 'BAD_USER_INPUT' },
    });
  });
});

describe('allQuests and allDiaries', () => {
  it('return every row with ids and wiki links', async () => {
    expect((await allQuests(fixtureLoaders())).map((q) => q.name)).toHaveLength(4);
    expect((await allDiaries(fixtureLoaders())).map((d) => d.id)).toEqual([
      'ardougne-hard',
      'kourend-kebos-elite',
    ]);
  });

  it('are empty before the shared snapshots exist', async () => {
    expect(await allQuests(emptyLoaders())).toEqual([]);
    expect(await allDiaries(emptyLoaders())).toEqual([]);
  });
});

describe('moneyMakerBelongs', () => {
  const raid = {
    skills: [],
    category: 'Combat/High',
    skillReqs: [
      { skill: 'attack' as const, level: 95 },
      { skill: 'mining' as const, level: 80 },
    ],
  };
  it('keeps a combat guide off a skilling hub that it only lists as a requirement', () => {
    expect(moneyMakerBelongs(raid, 'mining', false)).toBe(false);
  });
  it('shows a combat guide on a combat hub it requires', () => {
    expect(moneyMakerBelongs(raid, 'attack', true)).toBe(true);
  });
  it('follows the wiki filing when there is one', () => {
    const runes = {
      skills: ['runecraft' as const],
      category: 'Skilling',
      skillReqs: [
        { skill: 'runecraft' as const, level: 77 },
        { skill: 'mining' as const, level: 38 },
      ],
    };
    expect(moneyMakerBelongs(runes, 'runecraft', false)).toBe(true);
    expect(moneyMakerBelongs(runes, 'mining', false)).toBe(false);
  });
});
