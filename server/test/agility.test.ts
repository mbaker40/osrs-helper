/**
 * Agility unique tabs: the pure parsers behind `pnpm sync:agility` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildCourses,
  buildSepulchre,
  parseCourses,
  parseMarks,
  parseRange,
  parseRequirements,
  parseSepulchreShop,
  parseShortcutXp,
  parseShortcuts,
  validateCourses,
  validateSepulchre,
  validateShortcuts,
} from '../scripts/lib/agility.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { agilityHub } from '../src/skills/agility/index.js';
import { emptyLoaders } from './helpers.js';

// "Agility", the full list, trimmed to a few rows.
const COURSES = `=== Full list ===
{| class="wikitable sortable align-center-1 align-center-2 align-center-5 align-center-6"
!{{SCP|Agility}}
! colspan=2 |Course
!Category
!Experience per hour<ref group="d">These are the highest possible experience per hour rates, assuming perfect laps, often only achievable at higher Agility levels. So expect to get (slightly) lower rates, depending on Agility level and concentration.</ref>
!Reward item
!Notes
|-
|1||{{plinkt|Gnome Stronghold Agility Course|pic=Swamp toad (item)}}||Regular Course
|10,000||{{plinkp|Mark of Grace}}||It is impossible to fail any of the obstacles on this course.
|-
|1||{{plinkt|Brimhaven Agility Arena|pic=Agility arena ticket}}||Special Course
|70,000||{{plinkp|Agility arena ticket}}{{plinkp|Brimhaven voucher}}<ref group="d">This course gives one ticket and one voucher together.</ref>||Some obstacles in the arena require level 20 or 40 Agility to pass.
|-
|-
|40||{{plinkt|Canifis Rooftop Course|pic=Mark of Grace}}||Rooftop Agility Course
|19,200||{{plinkp|Mark of Grace}}||Access to this course requires completion of {{SCP|Quest}} [[Priest in Peril]]. Players stop failing this course at 64 Agility.
|-
|45||{{plinkt|Shayzien Advanced Course|pic=Shayzien helm (5)}}||Advanced Course
|30,000||{{plinkp|Mark of Grace}}
|A [[Crossbow]] and a [[Mith grapple|Mith Grapple]] is required to complete this course.
|-
|50||{{plinkt|Colossal Wyrm Agility Course|pic=Calcified_acorn}}||Regular Course
|31,000||{{plinkp|Termites}}<ref group="d" name="bone-shards">This course occasionally gives [[bone shards]] when receiving termites.</ref>||Completion of {{SCP|Quest}} [[Children of the Sun]] is required to access this course.
|-
|52||{{plinkt|Wilderness Agility Course|pic=Skull (item)}}||Regular Course
|66,600||{{plinkp|Wilderness agility ticket}}<ref group="d">This course gives [[Agility dispenser#Rewards|additional rewards]] when receiving tickets if a {{coins|150000}} fee is paid.</ref>||~47,500 XP from the course plus ~19,100 from tickets (when redeeming 101 or more).

Level 52 is required to access the course. However, only level 49 is required to pass all obstacles.

Even at level 99 Agility it is still possible to fail an obstacle.
|-
|52||{{plinkt|Hallowed Sepulchre|pic=Hallowed symbol}}||Special Course
|81,000||{{plinkp|Hallowed mark}}<ref group="d">This course gives [[Coffin (Hallowed Sepulchre)#Loot table|additional rewards]] when receiving marks.</ref>||
Access to this course requires completion of {{SCP|Quest}} [[Sins of the Father]].
|-
|62||{{plinkt|Colossal Wyrm Agility Course|pic=Calcified_acorn}}||Advanced Course
|44,000||{{plinkp|Termites}}<ref group="d" name="bone-shards" />||Completion of {{SCP|Quest}} [[Children of the Sun]] is required to access this course.
|-
|65||{{plinkt|Prison of Ræun|pic=Sunken treasure 1}}||Special Course
|84,000||{{plinkp|Mark of Grace}}<ref group="d">This course gives additional rewards when looting [[Chest (Prison of Ræun)|rewards chest]] and [[Chest (Ghostly sail fabric)|secret chest]].</ref>|| Access to this course requires completion of {{SCP|Quest}} [[The Graveyard]].
|-
|}
<references group="d" />`;

// "Mark of Grace", the marks table, trimmed to the courses above.
const MARKS = `===Marks of grace per hour===
{| class="wikitable sortable"
|+
!Course
!Level
!Marks/h<ref group="a">The following values are the approximate number of marks of grace spawned per hour of rooftop Agility training, assuming the player's Agility is not 20 levels or more above the course requirement (unless noted otherwise), which would make the chance of spawning a mark of grace 5 times lower.</ref>
|-
|[[Gnome Stronghold Agility Course]]
|1
|10-12
|-
|[[Brimhaven Agility Arena]]
|1
|8<ref group="a">By purchasing [[Amylase packs]] from [[Pirate Jackie the Fruit]] and selling them to [[Grace]].</ref><ref group="a" name="constant" />
|-
|[[Shayzien Agility Course#Basic course|Basic Shayzien Agility Course]]
|1
|7-9
|-
|[[Canifis Rooftop Course]]
|40
|16-18<ref group="a" name="constant">Notable, rate stays the same through all levels.</ref>
|-
|[[Shayzien Agility Course#Advanced course|Advanced Shayzien Agility Course]]
|45
|10 (approx.)
|-
|-
|[[Colossal Wyrm Agility Course|Colossal Wyrm Course (Basic)]]
|50
|11-13<ref group="a" name="wyrm">By purchasing [[Amylase packs]] from [[Worm Tongue]] and selling them to [[Grace]]. See more [[Colossal Wyrm Agility Course#Rewards|here]].</ref><ref group="a" name="constant" />
|-
| rowspan="4" |[[Seers' Village Rooftop Course]]
| rowspan="4" |60
|11-13.8 (base)
|-
|12-14.4 ([[Easy Diary Kandarin|easy diary]])
|-
|13-15 ([[Medium Diary Kandarin|medium diary]])
|-
|14-16.6 ([[Hard Diary Kandarin|hard diary]])
|-
|[[Colossal Wyrm Agility Course|Colossal Wyrm Course (Advanced)]]
|62
|17-18<ref group="a" name="wyrm" /><ref group="a" name="constant" />
|-
|[[Prison of Ræun|Prison of Ræun (high-intensity)]]
|65
|30
|}
<references group="a" />`;

// "Shortcuts", trimmed. The second table must not be read.
const SHORTCUTS = `==List of shortcuts==
This is a list of all Agility shortcuts.
<onlyinclude>{{clear}}
{| class="wikitable sortable align-center-1 align-center-2 align-center-6 sticky-header"
!Level(s)
!Icon
!Shortcut
! class="unsortable" |Location
! class="unsortable" |Notes
!XP
|-
|{{SCP|Agility|1}}
|[[File:Agility jump (interface item, 1).png]]
|[[Stepping stone (Lumbridge Swamp Caves)|Stepping stones]]
|[[Lumbridge Swamp Caves]] stepping stones
|Stepping stones in the central Lumbridge Swamp Caves. This shortcut provides varying experience for success and failure.
|3 (1 on failure)
|-
|{{SCP|Agility|8}}<br />{{SCP|Strength|19}}<br />{{SCP|Ranged|37}}<br />(grapple)

{{SCP|Agility|48}}<br />(barehanded)
|[[File:Agility balance (interface item, 1).png]]
|[[Broken Raft]]
|([[Mith grapple]]) Over the [[River Lum]] to [[Al Kharid]]. Can alternatively be crossed without the grapple, having no Strength and Ranged requirements, but with a higher Agility level requirement.
|South of [[Lumbridge]]. Provides slightly quicker route between [[Lumbridge Swamp]] and [[Al Kharid]]. Goes both ways.
|{{NA}}
|-
|{{SCP|Agility|35}}
|[[File:Agility climb (interface item, 1).png]]
|[[Trellis (Varrock)|Trellis]]
|[[Varrock Palace]] garden
|Allows quicker access to [[Queen Ellamaria]]'s garden, destination for a [[master clue scroll]].
Requires completion of [[Garden of Tranquillity]].
|0
|-
|{{SCP|Agility|30}}
|[[File:Agility jump (interface item, 1).png]]
|[[Stepping stones (Karamja)|Stepping stones]]
|Stepping stones near the waterfall east of [[Shilo Village (location)|Shilo Village]]
|Allows alternative access to the eastern island of Karamja, including the [[Shipyard (Karamja)|Karamja Shipyard]], without requiring the log crossing further north.
|3 or 1 (if failed)
|-
|{{SCP|Agility|43}}
|[[File:Agility jump (interface item, 1).png]]
|[[Strange floor (Fremennik Slayer Dungeon)|Strange floor]]
|[[Fremennik Slayer Dungeon]] near [[pyrefiend]]s
|Shortcut between the [[cave crawler]] area and the [[Pyrefiend]] area. There's a chance of taking a few points of damage when using this shortcut.
|5 × 2
|-
|{{SCP|Agility|70}}
|[[File:Agility contortion (interface item, 1).png]]
|[[Big window (Al Kharid)|Big window]]/[[Broken wall (Al Kharid)|Broken wall]]
|[[Al Kharid Palace]] southern window
|Requires completion of [[Prince Ali Rescue]]. Quick passage between the [[Al Kharid Palace]] and [[Shantay Pass]].
|0
|-
|{{SCP|Agility|69}}<br/>{{SCP|Construction|59}}
|[[File:Agility climb (interface item, 1).png]]
|[[Bridge (Mausoleum)]]
|[[Bridge (Mausoleum)|Mausoleum bridge]] jump
|Shortcut to jump over the bridge between mainland [[Morytania]] and the [[Mausoleum]]. (Shortcut requires 59 [[Construction]], a [[hammer]], 12 [[Teak plank|teak planks]], and 56 [[Mithril nails|nails]] to build.)
|0
|-
|{{SCP|Agility|54}}
|[[File:Agility contortion (interface item, 1).png]]
|[[Dark tunnel (Motherlode Mine)|Dark tunnel]]
|[[Motherlode Mine]] eastern wall shortcut
|Requires completion of Medium [[Falador Diary]].
|0
|-
|{{SCP|Agility|54}}
|[[File:Agility contortion (interface item, 1).png]]
|[[Dark tunnel (Motherlode Mine)|Dark tunnel]]
|[[Motherlode Mine]] southern wall shortcut
|Provides quick access to the south portion of the mine.
|0
|-
|{{SCP|Agility|61}}
|[[File:Agility climb (interface item, 1).png]]
|[[Spikey chain (Slayer Tower medium)|Spikey chain]]
|[[Slayer Tower]] medium spiked chain climb
|Shortcut between [[Crawling Hand]] area and [[Aberrant spectre]] area on the {{FloorNumber|uk=1}}. [[Nose peg]] or [[Slayer helmet]] required due to Aberrant spectres. There's a chance of taking a few points of damage when using this shortcut.
|0
|-
|{{SCP|Agility|57}}
|[[File:Agility climb (interface item, 1).png]]
|[[Broken fence (Rellekka)|Broken fence]]
|[[Rellekka]] east fence shortcut
|Provides faster travel to Rellekka from the [[fairy ring]] {{Fairycode|DKS}}
|0
|-
|{{SCP|Agility|63}}
|[[File:Agility jump (interface item, 1).png]]
|[[Strange floor (Forthos Dungeon)|Strange floor]]
|[[Forthos Dungeon]] jump
|Leads to the [[red dragon]]s. Failing this jump will cause 1-5 damage.
|10 (5 on fail)
|}
</onlyinclude>

==List of Agility Areas==
This is a list of all Agility areas and the obstacles which must be crossed in order to enter them.
<onlyinclude>
{| class="wikitable sortable align-center-1 align-center-2 align-center-6 sticky-header"
!Level(s)
!Icon
!Obstacle
! class="unsortable" |Location
! class="unsortable" |Notes
!XP
|-
|{{SCP|Agility|1}}
|[[File:Agility jump (interface item, 2).png]]
|[[Stepping stone (Lumbridge Swamp Caves)|Stepping stones]]
|[[Lumbridge Swamp Caves]] stepping stones
|Stepping stones to the [[Chasm of Tears]]. This shortcut provides varying experience for success and failure.<br>Although accessible at level 1 Agility, the chance of success scales with Agility level.
|3 (1 on failure)
|-
|}`;

// "Hallowed Sepulchre", the reward shop, trimmed.
const SHOP = `===Reward shop===
{{Main|Mysterious Hallowed Goods}}
While looting [[Coffin (Hallowed Sepulchre)|coffins]] the player will be rewarded with [[Hallowed marks]]. These can be used in the reward shop in order to purchase the following unique items:
{| class="wikitable align-center-1 align-center-3"
! colspan="2" |Reward
! style="white-space:nowrap;" |Cost in {{plinkp|Hallowed mark}}
!Description
|-
|{{plinkt|Hallowed crystal shard|txt=Hallowed&nbsp;crystal&nbsp;shard}}
|{{Currency|Hallowed mark|1}}
|Used to teleport to the Hallowed Sepulchre lobby. They can be purchased from the [[Mysterious Hallowed Goods]] shop.
|-
|{{plinkt|Hallowed token}}
|{{Currency|Hallowed mark|10}}
|This token, when consumed within the Hallowed Sepulchre, will add an extra minute to the remaining time. You may use more than one token per attempt.
|-
|{{plinkt|Dark dye}}
|{{Currency|Hallowed mark|300}}
|This dye can be used on any piece of the [[Graceful outfit|Graceful outfit]] to recolour it into the Hallowed Graceful variant. A total of 6 dark dyes are needed to recolour the full set.
|}
The equipable Hallowed items acquired from the shop count as Saradomin items for the purpose of regaining run energy from the Magical Obelisks at the end of each floor, as well as for protection purposes in [[God Wars Dungeon]].`;

const stamp = { skill: 'agility' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };

describe('courses', () => {
  const courses = parseCourses(COURSES);
  const find = (name: string, level?: number) =>
    courses.find((c) => c.name === name && (level == null || c.level === level))!;

  it('reads every row with its level, category, rate and rewards', () => {
    expect(courses.map((c) => [c.name, c.level])).toEqual([
      ['Gnome Stronghold Agility Course', 1],
      ['Brimhaven Agility Arena', 1],
      ['Canifis Rooftop Course', 40],
      ['Shayzien Advanced Course', 45],
      ['Colossal Wyrm Agility Course', 50],
      ['Wilderness Agility Course', 52],
      ['Hallowed Sepulchre', 52],
      ['Colossal Wyrm Agility Course', 62],
      ['Prison of Ræun', 65],
    ]);
    expect(find('Brimhaven Agility Arena')).toEqual({
      name: 'Brimhaven Agility Arena',
      level: 1,
      category: 'Special Course',
      xpPerHourLow: 70000,
      xpPerHourHigh: 70000,
      rewards: ['Agility arena ticket', 'Brimhaven voucher'],
      rewardNote: 'This course gives one ticket and one voucher together.',
      note: 'Some obstacles in the arena require level 20 or 40 Agility to pass.',
      wikiPage: 'Brimhaven Agility Arena',
    });
  });

  it('keeps an amount written as a template, and notes that span lines', () => {
    const c = find('Wilderness Agility Course');
    expect(c.rewardNote).toContain('150,000 coins');
    expect(c.note).toContain('only level 49 is required to pass all obstacles. Even at level 99');
  });

  it('fails when the table or a row is not what it knows', () => {
    expect(() => parseCourses(COURSES.replace('!Category', '!Type'))).toThrow(/columns/);
    expect(() => parseCourses(COURSES.replace('perfect laps', 'anything'))).toThrow(/perfect laps/);
    expect(() => parseCourses(COURSES.replace('|40||', '|forty||'))).toThrow(/Canifis.*no level/);
    expect(() => parseCourses(COURSES.replace('{{plinkp|Termites}}', '{{Other|x}}'))).toThrow(
      /unknown template/,
    );
  });

  it('keeps ranges, and leaves a rate it cannot read empty', () => {
    const [low] = parseCourses(COURSES.replace('|10,000||', '|8,000–10,000||'));
    expect([low!.xpPerHourLow, low!.xpPerHourHigh]).toEqual([8000, 10000]);
    const [none] = parseCourses(COURSES.replace('|10,000||', '|Varies||'));
    expect([none!.xpPerHourLow, none!.xpPerHourHigh]).toEqual([null, null]);
  });
});

describe('marks of grace', () => {
  const marks = parseMarks(MARKS);

  it('reads ranges, approximations, diary rates and constant rates', () => {
    expect(marks.map((m) => [m.course, m.level, m.variant, m.low, m.high])).toEqual([
      ['Gnome Stronghold Agility Course', 1, null, 10, 12],
      ['Brimhaven Agility Arena', 1, null, 8, 8],
      ['Basic Shayzien Agility Course', 1, null, 7, 9],
      ['Canifis Rooftop Course', 40, null, 16, 18],
      ['Advanced Shayzien Agility Course', 45, null, 10, 10],
      ['Colossal Wyrm Course (Basic)', 50, null, 11, 13],
      ["Seers' Village Rooftop Course", 60, null, 11, 13.8],
      ["Seers' Village Rooftop Course", 60, 'easy diary', 12, 14.4],
      ["Seers' Village Rooftop Course", 60, 'medium diary', 13, 15],
      ["Seers' Village Rooftop Course", 60, 'hard diary', 14, 16.6],
      ['Colossal Wyrm Course (Advanced)', 62, null, 17, 18],
      ['Prison of Ræun (high-intensity)', 65, null, 30, 30],
    ]);
    expect(marks.filter((m) => m.approximate).map((m) => m.level)).toEqual([45]);
    expect(marks.filter((m) => m.constant).map((m) => m.course)).toEqual([
      'Brimhaven Agility Arena',
      'Canifis Rooftop Course',
      'Colossal Wyrm Course (Basic)',
      'Colossal Wyrm Course (Advanced)',
    ]);
    expect(marks[1]!.note).toBe(
      'By purchasing Amylase packs from Pirate Jackie the Fruit and selling them to Grace.',
    );
  });

  it('fails on a rate it cannot read and on a row outside its span', () => {
    expect(() => parseMarks(MARKS.replace('|10-12\n', '|lots\n'))).toThrow(/cannot read "lots"/);
    expect(() => parseMarks(MARKS.replaceAll('rowspan="4"', 'rowspan="3"'))).toThrow(/row spans/);
    expect(() => parseMarks(MARKS.replace('5 times lower', 'lower'))).toThrow(/20-level rule/);
  });

  it('joins by name and level, with the mapped wordings', () => {
    const parsed = parseCourses(COURSES);
    const here = marks.filter((m) => !/^Basic Shayzien|^Seers/.test(m.course));
    const rows = buildCourses(parsed, here);
    const rates = Object.fromEntries(rows.map((r) => [r.id, r.marks.map((m) => m.high)]));
    expect(rates).toMatchObject({
      'canifis-rooftop-course': [18],
      'shayzien-advanced-course': [10],
      'colossal-wyrm-agility-course-50': [13],
      'colossal-wyrm-agility-course-62': [18],
      'wilderness-agility-course': [],
      'hallowed-sepulchre': [],
    });
    expect(rows.at(-1)!.marks[0]).toMatchObject({ variant: 'high-intensity', high: 30 });
    expect(validateCourses({ ...stamp, courses: rows })).toEqual([
      'only 9 courses; the Wiki lists more',
    ]);
  });

  it('fails on a marks row that fits no course', () => {
    const parsed = parseCourses(COURSES);
    expect(() => buildCourses(parsed, marks)).toThrow(/"Basic Shayzien Agility Course"/);
    const canifis = marks.find((m) => m.course.startsWith('Canifis'))!;
    expect(() => buildCourses(parsed, [{ ...canifis, level: 41 }])).toThrow(/level 41/);
  });
});

describe('parseRange', () => {
  it('reads one figure or two, and nothing else', () => {
    expect(parseRange('10-13.8')).toEqual({ low: 10, high: 13.8 });
    expect(parseRange('22')).toEqual({ low: 22, high: 22 });
    for (const bad of ['', '12-10', '1-2-3', 'about 5']) expect(parseRange(bad)).toBeNull();
  });
});

describe('shortcuts', () => {
  const shortcuts = parseShortcuts(SHORTCUTS);
  const find = (id: string) => shortcuts.find((s) => s.id === id)!;

  it('reads only the first table, with unique ids', () => {
    expect(shortcuts.map((s) => s.id)).toEqual([
      'stepping-stone-lumbridge-swamp-caves-1',
      'broken-raft-8',
      'trellis-varrock-35',
      'stepping-stones-karamja-30',
      'strange-floor-fremennik-slayer-dungeon-43',
      'big-window-al-kharid-70',
      'bridge-mausoleum-69',
      'dark-tunnel-motherlode-mine-54',
      'dark-tunnel-motherlode-mine-54-2',
      'spikey-chain-slayer-tower-medium-61',
      'broken-fence-rellekka-57',
      'strange-floor-forthos-dungeon-63',
    ]);
    expect(validateShortcuts({ ...stamp, shortcuts })).toEqual([
      'only 12 shortcuts; the Wiki lists more',
    ]);
  });

  it('models alternatives and several skills', () => {
    expect(find('broken-raft-8').requirements).toEqual([
      {
        label: 'grapple',
        reqs: [
          { skill: 'agility', level: 8 },
          { skill: 'strength', level: 19 },
          { skill: 'ranged', level: 37 },
        ],
      },
      { label: 'barehanded', reqs: [{ skill: 'agility', level: 48 }] },
    ]);
    expect(find('bridge-mausoleum-69').requirements).toEqual([
      {
        label: null,
        reqs: [
          { skill: 'agility', level: 69 },
          { skill: 'construction', level: 59 },
        ],
      },
    ]);
  });

  it('reduces names and notes to plain text', () => {
    expect(find('big-window-al-kharid-70').name).toBe('Big window/Broken wall');
    expect(find('trellis-varrock-35').note).toMatch(
      /master clue scroll\. Requires completion of Garden of Tranquillity\.$/,
    );
    expect(find('broken-fence-rellekka-57').note).toMatch(/fairy ring DKS$/);
    expect(find('spikey-chain-slayer-tower-medium-61').note).toContain('on the 1st floor (UK).');
  });

  it('fails on levels it cannot read', () => {
    const at = (cell: string) => () => parseRequirements(cell, 'row');
    expect(at('')).toThrow(/no level/);
    expect(at('{{SCP|Agility|?}}')).toThrow(/cannot read/);
    expect(at('{{SCP|Strength|20}}')).toThrow(/no Agility level/);
    expect(at('{{SCP|Agility|8}}\n{{SCP|Agility|48}}')).toThrow(/without a label/);
  });

  it('reads every form of the XP cell, and fails on others', () => {
    const xp = (cell: string) => {
      const r = parseShortcutXp(cell, 'row');
      return [r.xp, r.xpOnFailure, r.xpText];
    };
    expect(xp('0')).toEqual([0, null, '']);
    expect(xp('8.5')).toEqual([8.5, null, '']);
    expect(xp('3 (1 on failure)')).toEqual([3, 1, '']);
    expect(xp('10 (5 on fail)')).toEqual([10, 5, '']);
    expect(xp('3 or 1 (if failed)')).toEqual([3, 1, '']);
    expect(xp('5 × 2')).toEqual([10, null, '5 × 2']);
    expect(xp('{{NA}}')).toEqual([null, null, '']);
    expect(() => xp('lots')).toThrow(/cannot read XP/);
    expect(() => xp('')).toThrow(/cannot read XP/);
  });
});

describe('Sepulchre shop', () => {
  it('reads the rows; ids come from the item name, never its display text', () => {
    const parsed = parseSepulchreShop(SHOP);
    expect(parsed.map((r) => [r.id, r.name, r.cost])).toEqual([
      ['hallowed-crystal-shard', 'Hallowed crystal shard', 1],
      ['hallowed-token', 'Hallowed token', 10],
      ['dark-dye', 'Dark dye', 300],
    ]);
    expect(parsed[2]!.description).toBe(
      'This dye can be used on any piece of the Graceful outfit to recolour it into the Hallowed Graceful variant. A total of 6 dark dyes are needed to recolour the full set.',
    );
    const rewards = buildSepulchre(parsed, buildItemIndex([{ id: 7, name: 'Dark dye' }]));
    expect(rewards.map((r) => r.itemId)).toEqual([null, null, 7]);
    expect(validateSepulchre({ ...stamp, rewards })).toEqual([
      'only 3 Sepulchre rewards; the shop has more',
    ]);
  });

  it('fails on a cost that is not in hallowed marks', () => {
    expect(() =>
      parseSepulchreShop(SHOP.replace('{{Currency|Hallowed mark|10}}', '{{Currency|Termites|10}}')),
    ).toThrow(/Hallowed token.*no cost/);
  });
});

describe('agilityHub', () => {
  it('answers with empty lists before the sync has run', async () => {
    const empty = { syncedAt: null, sources: [] };
    expect(await agilityHub(emptyLoaders())).toEqual({
      courses: { ...empty, courses: [] },
      shortcuts: { ...empty, shortcuts: [] },
      sepulchre: { ...empty, rewards: [] },
    });
  });

  it('swaps the page name for a Wiki link', async () => {
    const hub = await agilityHub(
      emptyLoaders({
        loadAgilityShortcuts: () => ({ ...stamp, shortcuts: parseShortcuts(SHORTCUTS) }),
      }),
    );
    expect(hub.shortcuts.syncedAt).toBe(stamp.syncedAt);
    expect(hub.shortcuts.shortcuts[1]).toMatchObject({
      name: 'Broken Raft',
      wikiUrl: 'https://oldschool.runescape.wiki/w/Broken_Raft',
    });
    expect(hub.shortcuts.shortcuts[1]).not.toHaveProperty('wikiPage');
  });
});
