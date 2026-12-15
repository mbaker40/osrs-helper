/**
 * Slayer unique tabs: the pure parsers behind `pnpm sync:slayer` and the hub model. Fixtures are
 * trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  joinRewards,
  parseAssignments,
  parseMasters,
  parsePoints,
  parseRequirements,
  parseRewards,
  parseTasks,
  prepare,
  validateMasters,
  validatePoints,
  validateRewards,
} from '../scripts/lib/slayer.js';
import { plain } from '../scripts/lib/runecraft.js';
import { slayerHub } from '../src/skills/slayer/index.js';
import type { SlayerMastersSnapshot } from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

const STAMP = { skill: 'slayer' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
const QUESTS = [
  'Barbarian Training',
  'Bone Voyage',
  'Desert Treasure I',
  'Dragon Slayer I',
  'Dragon Slayer II',
  'Elemental Workshop I',
  'Elemental Workshop II',
  'Fairytale II - Cure a Queen',
  'Fallen From Grace',
  'Lost City',
  'Priest in Peril',
  'Shilo Village',
  'The Path of Glouphrie',
  'Watchtower',
];

const ASSIGNMENTS = `==List of assignments==
{| class="wikitable sortable align-center-9 sticky-header"
!{{SCP|Slayer}}
!Task
!Superiors and alternatives
!Location
!Required Items
!Other requirements
!style="width:150px;"|[[Slayer master]](s)
|-
|85
|[[Slayer task/Abyssal demons|Abyssal demons]]
|
* [[Abyssal Sire]]
|
* [[Slayer Tower]]
|{{NA}}
|
* {{SCP|Quest}} [[Priest in Peril]] or [[Fairytale II - Cure a Queen]]
* {{SCP|Combat|85}}
|{{chatlp|Krystilia}}{{efn|name=UnlockW|Task must be unlocked with [[Slayer reward point]]s to be assigned by Krystilia.}} {{chatlp|Duradel}}
|-
|1
|[[Slayer task/Aviansie|Aviansie]]
|
* [[Kree'arra]]
|
* [[God Wars Dungeon]]
|
* Distanced attacks
** {{SCP|Ranged|link=yes}}
|
* {{SCP|Strength|60}} or {{SCP|Agility|60}}
* [[Watch the birdie]]
|{{chatlp|Krystilia}} {{chatlp|Duradel}}
|-
|1
|[[Slayer task/Blue dragons|Blue dragons]]
|
* [[Vorkath]]
|
* [[Taverley Dungeon]]
|{{NA}}
|
* {{SCP|Quest}} [[Dragon Slayer I]]
|{{chatlp|Konar}}
|-
|66
|[[Slayer task/Fossil Island wyverns|Fossil Island Wyverns]]
|{{NA}}
|{{NA}}
|{{NA}}
|
* {{SCP|Combat|60}}
|{{chatlp|Duradel}}
|-
|1
|[[Frost dragon]]s
|{{NA}}
|{{NA}}
|{{NA}}
|
* {{SCP|Sailing|87}}
|{{chatlp|Duradel}}
|-
|57
|[[Slayer task/Zygomites|Zygomites]]
|{{NA}}
|{{NA}}
|{{NA}}
|
* {{SCP|Quest}} [[Lost City]]
|{{chatlp|Duradel}}
|}
`;

const DURADEL = `<!-- Unlock Requirement sort value is in the format {slayer req}{combat req} -->
{| class="wikitable sortable lighttable qc-active"
!Monster
!Amount
![[Slayer Rewards#Extend|Extended amt.]]
!Unlock requirement
!class="unsortable"|Alternative(s)
![[Task weight|Weight]]
|-
|[[Slayer task/Abyssal demons|Abyssal Demons]]
|130-200
|200-250
|data-sort-value="8585"|{{SCP|Slayer|85}}, {{SCP|Combat|85}}, completion of [[Priest in Peril]] or [[Fairytale II - Cure a Queen]] {{CiteTwitter|author=Mod Ash|url=https://twitter.com/JagexAsh/status/1122846921331224576|date=29 April 2019|quote=(...) Abyssal demons will accept Fairy Tale II for abyss access.}}
|[[Abyssal Sire]], [[Reanimated abyssal]]
|{{+=|weight|12|echo=2}}
|-
|[[Slayer task/Aviansie|Aviansie]]
|120-200
|200-250
|data-sort-value="0"|Unlocked the ''Watch the birdie'' ability via spending 80 [[Slayer reward points]]
|[[Kree'arra]]
|{{+=|weight|8|echo=2}}
|-
|[[Boss#Slayer bosses|Boss]]<ref group="n">The odds of getting a specific [[Slayer task|task]] are much smaller.</ref>
|3-35<ref group="n">The maximum amount assigned can be increased by completing tiers of the [[Combat Achievements]].</ref>
| {{NA}}
|data-sort-value="0"|Unlocked the ''Like a boss'' ability via spending 200 [[Slayer reward points]], as well as various requirements for specific bosses
| {{NA|None}}
|{{+=|weight|12|echo=2}}
|-
|[[Slayer task/Fossil Island wyverns|Fossil Island Wyverns]]
|data-sort-value="20"|20-50
|55-75
|data-sort-value="6660"|{{SCP|Slayer|66}}, {{SCP|Combat|60}}, completion of [[Bone Voyage]], completion of [[Elemental Workshop I]]
|[[Ancient Wyvern]] ({{SCP|Slayer|82}})
|{{+=|weight|7|echo=2}}
|-
|[[Frost dragon]]s
|70-120
|180-240
|data-sort-value="87"|{{SCP|Sailing|87}}, {{SCP|Combat|85}}, partial completion of [[Dragon Slayer I]]
|{{NA}}
|{{+=|weight|5|echo=2}}<ref group="n">The weight of this task can be increased from '''5''' to '''8''' by purchasing the ''Chance of Heavy Frost'' unlock.</ref>
|-
|[[Slayer task/Zygomites|Mutated Zygomites]]
|20-30
| {{NA}}
|{{SCP|Slayer|57}}, {{SCP|Combat|60}}, completion of [[Lost City]]
| {{NA|None}}
|2
|-
! colspan="5"|Total [[task weight]]
!{{#var:weight}}
|}`;

const KONAR = `==Tasks==
{| class="wikitable sortable lighttable qc-active"
!Monster
!data-sort-value=""|Possible locations
!Amount
![[Slayer_Rewards#Extend|Extended amt.]]
!class="sortable"|Unlock requirement
!class="unsortable"|Alternative(s)
![[Task weight|Weight]]
|-
|[[Blue dragon]]s
|
*[[Catacombs of Kourend]]
*[[Myths' Guild Dungeon]]
|data-sort-value="120"|120-170
| {{NA}}
|data-sort-value="65"|{{SCP|Combat|65}}, partial completion of [[Dragon Slayer I]], completion of [[Watchtower]] for access to [[Ogre Enclave]]
|
*[[Catacombs of Kourend]]: [[Brutal blue dragon]] ({{SCP|Combat|100}} required)
|{{+=|weight|4|echo=2}}
|-
!colspan="6" |Total [[task weight]]
!{{#var:weight}}
|}`;

const KRYSTILIA = `==Tasks==
{| class="wikitable sortable lighttable"
|-
! Monster
! Amount
![[Slayer Rewards#Extend|Extended amt.]]
! Combat Level
! Slayer Exp
! Location
! Wilderness Level
! [[Slayer task#Task weighing|Task weight]]
|-
| [[Abyssal demon]]s<ref group="n">Only assigned to players if they have completed the [[Priest in Peril]] quest and have at least {{SCP|Slayer|85|link=yes}}.</ref><ref group="n" name="barrage">Slayer task assignments of abyssal demons, dust devils, jellies, and nechryaels from Krystilia can be enabled or disabled for free. This is done via the Rewards Shop's "I Wildy More Slayer" unlock.</ref>
| 75-125
|200-250
| 124
| 150
| [[Wilderness Slayer Cave]]
| 35-39
| {{+=|weight|5|echo=2}}
|-
| [[Aviansie]]<ref group="n" name="gwd">Only assigned to players who have either {{SCP|Agility|60|link=yes}} or {{SCP|Strength|60|link=yes}} to access the [[Wilderness God Wars Dungeon]].</ref><ref group="n">Only assigned to players who have unlocked ''[[Slayer Rewards#Unlock|Watch the birdie]]'' via spending 80 [[Slayer reward points]].</ref><ref group="n">[[Armadylean guard]]s also count if fought in the Wilderness.</ref>
| 75-125
|200-250
| data-sort-value="69" | 69-137
| 70-139
| [[Wilderness God Wars Dungeon]]
| 26-29
| {{+=|weight|7|echo=2}}
|-
| rowspan="7" | [[Wilderness boss]]es / [[demi-bosses]]<ref group="n">Only assigned to players who have unlocked ''[[Boss#Boss slayer|Like a boss]]'' via spending 200 [[Slayer reward points]].</ref>
| rowspan="7" | 3-35
| {{NA|rowspan=7}}
| 470
| 312
| [[Callisto]]<ref group="n"> [[Artio]] also counts.</ref>: South of the [[Demonic Ruins]]
|42
| rowspan="7" |{{+=|weight|8|echo=2}}
|-
|305
|250
|[[Chaos Elemental]]: West of the [[Rogues' Castle]]
|52-54
|-
! colspan="7" |Total [[task weight]]
!{{#var:weight}}
|}`;

const REWARDS = `{{Infobox Shop
|name = Slayer Rewards
|location1 = [[Burthorpe]]
|location3 = [[Edgeville]]
|location7 = [[Mount Karuulm]]
|location9 = [[Shilo Village (location)|Shilo Village]]
|location10 = [[Wyrmscraig Cavern]]
|owner1 = [[Turael]]/[[Aya]]
|owner3 = [[Krystilia]]
|owner7 = [[Konar quo Maten]]
|owner9 = [[Duradel]]/[[Kuradal]]
|owner10 = [[Mortimer]]
}}
==Rewards==
===Unlock===
{| class="wikitable sortable lighttable align-center-1 align-center-3"
! class="unsortable" |
!Unlock
!Points cost
!Toggle<ref name="toggle" group="n">Some unlocks can be toggled freely.</ref>
!Notes
|-
|[[File:Slayer helmet.png|link=]]
|Malevolent Masquerade 
|400
| {{Yes|Permanent}}
|Learn to assemble a [[Slayer helmet]], which requires level 55 [[Crafting]].
|-
|
[[File:Aviansie icon.png|link=]]
|Watch the Birdie
|80
| {{No}}
|[[Duradel]] and [[Krystilia]] will be able to assign you [[Aviansie]] as your task. Requires level 60 [[Agility]] or 60 [[Strength]] to unlock.
|-
|
[[File:Like a boss.png|link=]]
|Like a Boss
|200
| {{No}}
|''Main article: [[Boss Slayer]]'' <br>[[Duradel]] and [[Krystilia]] will be able to assign various [[Boss Slayer|boss monsters]] as your task.
|-
|[[File:Wyvern bones.png|link=]]
|Stop the Wyvern
|500
| {{Yes}}
|Stops you getting [[Fossil Island]] [[Wyvern]] tasks, without counting towards your blocked task limit.
|-
|[[File:Larran's_key_4.png|link=]]
|I Wildy More Slayer
|0
| {{Yes}}
| [[Krystilia]] will be able to assign Abyssal Demons as your task.
|-
|[[File:Frost dragon bones.png|link=]]
|Chance of Heavy Frost
|100
| {{No}}
|Weighting increased from 5 to 8 for [[Frost dragon]] tasks from [[Nieve]] and [[Duradel]].<ref group="n">After completion of [[Troubled Tortugans]].</ref>
|}
===Extend===
{| class="wikitable sortable lighttable align-center-1 align-center-3"
! class="unsortable" |
!Unlock
!Points cost
!Toggle
!Notes
|-
|[[File:Abyssal demon icon.png|link=]]
| Augment my Abbies
|100
| {{No}}
|Number of [[abyssal demon]]s assigned is increased to 200-250.
|-
|[[File:Aviansie icon.png|link=]]
|Birds of a Feather
|100
| {{No}}
|Number of [[aviansie]] assigned is increased to 200-250.
|-
|[[File:Fossil Island wyverns icon.png|link=]]
|Wyver-nother Two
|100
| {{No}}
|Number of [[Fossil Island Wyvern]]s assigned is increased to 55-75.
|-
|[[File:Frost dragon bones.png|link=]]
|I see Dragons
|100
| {{No}}
|Number of [[frost dragon]]s assigned is increased to 180-240
|}
===Buy===
{{StoreTableHead|delta=0|currency=Points|column1=GP/point|column2=Notes}}
{{StoreLine|name=Broad bolts|displayname=Broad bolts (x250)|stock=inf|restock=|sell=35|buy=N/A|column1={{Coins|{{GEP|Broad bolts|250}}/35 round 0}}|column2=Bolts that can damage [[Turoth]]s and [[Kurask]].}}
{{StoreTableBottom}}
===Tasks===
{| class="wikitable"
!Action
! style="white-space:nowrap;" |Points cost
!Notes
|-
| style="white-space:nowrap;" |Cancel task
|30-100
|Cancels the player's current assignment without penalties.

There is a maximum limit of 7 types of assignments that can be blocked on one account.
|}
===Cosmetics===
{| class="wikitable sortable lighttable align-center-1 align-center-3"
! class="unsortable" |
!Unlock
!Points cost
!Toggle
!Notes
|-
|{{plinkp|Black slayer helmet}}
|King Black Bonnet
|1,000
| {{Yes|Permanent}}
|Learn how to combine a [[Kbd heads|KBD head]] with your Slayer helmet to colour it [[Black slayer helmet|black]].
|}
`;

const MASTERS = `{| class="wikitable sortable"
!class="unsortable" |Slayer Master
!Levels required<ref group="n" name="combat">The combat level requirements can be bypassed by achieving 99 Slayer.</ref>
![[Slayer reward point|Points]] per Task
!Block cost
! class="unsortable" |Notes
|-
|[[Turael]]/[[Aya]]<ref group="n" name="WGS">After the events of [[While Guthix Sleeps]], Turael is replaced by Aya.</ref>
|data-sort-value="0" |None
|0
|40
|
|-
|[[Krystilia]]
|data-sort-value="0" |None
|25
|100
|
* All tasks are within the [[Wilderness]]
* Does not take into account the player's combat level (can assign monsters of any level)
|-
|[[Konar quo Maten|Konar]]
|{{SCP|Combat|75}}
|18 (20 with [[Kourend & Kebos Diary#Elite|elite Kourend & Kebos Diary]])
|80
|
* Monsters must be killed in specified locations
|-
|[[Duradel]]/[[Kuradal]]{{NamedRef|name=WGS|group=n}}
|{{SCP|Combat|100}} and {{SCP|Slayer|50}}
|15
|100
| 
* Requires completion of [[Shilo Village]]
|-
|[[Mortimer]]
|{{SCP|Combat|100}} and {{SCP|Slayer|70}}
|0 (5-40 with [[Mortimer#Tasks|modifiers]])
|120 
|
* Requires partial completion of [[Fallen From Grace]] (to gain access to [[Wyrmscraig Cavern]])
* Tasks are more expensive to skip (100 points), cannot be skipped with [[Turael]], and have only 2 block slots
|}`;

const POINTS = `Slayer points are not awarded for the first four tasks a player completes but are rewarded for their fifth and further tasks.
*5x points every 10th task
*15x points every 50th task
*25x points every 100th task
*35x points every 250th task
*50x points every 1,000th task
{|class="wikitable" style="text-align:center;"
![[Slayer Master]]
!Points per task
!Points per 10th
!Points per 50th
!Points per 100th
!Points per 250th
!Points per 1,000th
!Notes
|-
|[[Turael]] / [[Aya]]
|0
|0
|0
|0
|0
|0
|Tasks assigned by Turael give no points but '''do''' contribute to the four needed to start gaining points.
|-
|[[Duradel]] / [[Kuradal]]
|15
|75
|225
|375
|525
|750
|Requires combat level 100 and Slayer level 50.
|-
|[[Konar quo Maten]]
|18
(20)<ref name="Kourend Diary" group="n">Completion of the [[Kourend & Kebos Diary#Elite|Elite]] [[Kourend & Kebos Diary]] increases the Slayer reward points obtained.</ref>
|90
(100)<ref name="Kourend Diary" group="n" />
|270
(300)<ref name="Kourend Diary" group="n" />
|450
(500)<ref name="Kourend Diary" group="n" />
|630
(700)<ref name="Kourend Diary" group="n" />
|900
(1,000)<ref name="Kourend Diary" group="n" />
|Requires combat level 75.
|-
|[[Krystilia]]
|25
|125
|375
|625
|875
|1,250
|Assignments from her have a '''separate task completion counter''' from standard assignments.
|-
|[[Mortimer]]
|0-40
|0-40
|0-40
|0-40
|0-40
|0-40
|This amount is not increased by milestones, and tasks from him do not contribute towards the task completion counter at other Slayer Masters.
|}`;

const assignments = parseAssignments(ASSIGNMENTS, QUESTS);
const tasks = (page: string, master: string) => parseTasks(page, master, assignments, QUESTS);
const req = (wikitext: string) => parseRequirements(plain(prepare(wikitext)), QUESTS, 'test');

describe('parseRequirements', () => {
  it('reads levels, alternatives and quests', () => {
    expect(
      req(
        '{{SCP|Slayer|60}}, {{SCP|Combat|65}}, {{SCP|Magic|50}}, completion of [[Priest in Peril]]',
      ),
    ).toEqual({
      slayerLevel: 60,
      combatLevel: 65,
      levelReqs: [[{ skill: 'magic', level: 50 }]],
      questReqs: [{ anyOf: ['Priest in Peril'], partial: false }],
      unlock: null,
    });
    expect(req('level 60 in {{SCP|Strength}} or {{SCP|Agility}}').levelReqs).toEqual([
      [
        { skill: 'strength', level: 60 },
        { skill: 'agility', level: 60 },
      ],
    ]);
  });

  it('takes the longest quest name, and both of two quests', () => {
    expect(req('completion of [[Dragon Slayer II]]').questReqs).toEqual([
      { anyOf: ['Dragon Slayer II'], partial: false },
    ]);
    expect(req('completion of [[Bone Voyage]] and [[Elemental Workshop I]]').questReqs).toEqual([
      { anyOf: ['Bone Voyage'], partial: false },
      { anyOf: ['Elemental Workshop I'], partial: false },
    ]);
  });

  it('marks started and partly done quests', () => {
    expect(req('started [[Desert Treasure I]]').questReqs[0]!.partial).toBe(true);
    expect(
      req('Progressed the [[Barbarian Training]] [[miniquest]] up to crafting Pyre ships.')
        .questReqs,
    ).toEqual([{ anyOf: ['Barbarian Training'], partial: true }]);
  });

  it('throws on words it does not know', () => {
    expect(() => req('{{SCP|Slayer|60}}, a lucky [[coin]]')).toThrow(/cannot read requirement/);
  });
});

describe('parseTasks', () => {
  it("reads Duradel's table", () => {
    const list = tasks(DURADEL, 'duradel');
    expect(list.map((t) => [t.id, t.weight])).toEqual([
      ['abyssal-demons', 12],
      ['aviansie', 8],
      ['bosses', 12],
      ['fossil-island-wyverns', 7],
      ['frost-dragons', 5],
      ['zygomites', 2],
    ]);
    expect(list[0]).toMatchObject({
      name: 'Abyssal demons',
      amountLow: 130,
      amountHigh: 200,
      extendedLow: 200,
      extendedHigh: 250,
      slayerLevel: 85,
      combatLevel: 85,
      questReqs: [{ anyOf: ['Priest in Peril', 'Fairytale II - Cure a Queen'], partial: false }],
      unlock: null,
      filled: false,
      wikiPage: 'Slayer task/Abyssal demons',
    });
    expect(list[2]).toMatchObject({ unlock: 'Like a boss', extendedLow: null, amountHigh: 35 });
    expect(list[4]).toMatchObject({ raisedWeight: 8, raise: 'Chance of Heavy Frost' });
  });

  it('fills a row that only names its unlock from the list of assignments', () => {
    const aviansie = tasks(DURADEL, 'duradel')[1]!;
    expect(aviansie.filled).toBe(true);
    expect(aviansie.unlock).toBe('Watch the birdie');
    expect(aviansie.levelReqs).toEqual([
      [
        { skill: 'strength', level: 60 },
        { skill: 'agility', level: 60 },
      ],
    ]);
  });

  it("keeps Konar's locations, and skips a quest that only opens one of them", () => {
    expect(tasks(KONAR, 'konar-quo-maten')[0]).toMatchObject({
      locations: ['Catacombs of Kourend', "Myths' Guild Dungeon"],
      questReqs: [{ anyOf: ['Dragon Slayer I'], partial: true }],
    });
  });

  it("reads Krystilia's requirements from footnotes and her bosses as one task", () => {
    const list = tasks(KRYSTILIA, 'krystilia');
    expect(list.map((t) => [t.id, t.weight, t.unlock])).toEqual([
      ['abyssal-demons', 5, 'I Wildy More Slayer'],
      ['aviansie', 7, 'Watch the birdie'],
      ['bosses', 8, 'Like a boss'],
    ]);
    expect(list[0]).toMatchObject({
      slayerLevel: 85,
      questReqs: [{ anyOf: ['Priest in Peril'], partial: false }],
      locations: ['Wilderness Slayer Cave'],
    });
    expect(list[1]!.levelReqs[0]).toHaveLength(2);
  });

  it('throws on a task it cannot name, an amount it cannot read and a wrong total', () => {
    expect(() => tasks(KONAR.replace('[[Blue dragon]]s', '[[Pink dragon]]s'), 'konar')).toThrow(
      /not in the list of assignments/,
    );
    expect(() => tasks(KONAR.replace('120-170', 'Varies'), 'konar')).toThrow(/cannot read amount/);
    expect(() => tasks(KONAR.replace('!{{#var:weight}}', '!5'), 'konar')).toThrow(/page says 5/);
  });
});

const parsedMasters = parseMasters(MASTERS, REWARDS, QUESTS);

describe('parseMasters', () => {
  it('joins levels, quests, places and block slots', () => {
    expect(parsedMasters.map((m) => [m.id, m.name, m.location, m.blockCost, m.blockSlots])).toEqual(
      [
        ['turael', 'Turael/Aya', 'Burthorpe', 40, 7],
        ['krystilia', 'Krystilia', 'Edgeville', 100, 7],
        ['konar-quo-maten', 'Konar quo Maten', 'Mount Karuulm', 80, 7],
        ['duradel', 'Duradel/Kuradal', 'Shilo Village', 100, 7],
        ['mortimer', 'Mortimer', 'Wyrmscraig Cavern', 120, 2],
      ],
    );
    expect(parsedMasters[3]).toMatchObject({
      combatLevel: 100,
      slayerLevel: 50,
      questReqs: [{ anyOf: ['Shilo Village'], partial: false }],
      ignoresCombatLevel: false,
    });
    expect(parsedMasters[1]!.ignoresCombatLevel).toBe(true);
    expect(parsedMasters[4]!.questReqs).toEqual([{ anyOf: ['Fallen From Grace'], partial: true }]);
  });
});

const PAGES: Record<string, string> = { krystilia: KRYSTILIA, duradel: DURADEL };
const withTasks = parsedMasters
  .filter((m) => PAGES[m.id])
  .map((m) => ({ ...m, tasks: tasks(PAGES[m.id]!, m.id) }));

describe('rewards', () => {
  const parsed = parseRewards(REWARDS);
  const joined = joinRewards(withTasks, parsed);

  it('reads all five sections', () => {
    expect(parsed.map((r) => [r.section, r.id, r.points, r.pointsHigh, r.toggle])).toEqual([
      ['unlock', 'malevolent-masquerade', 400, 400, 'permanent'],
      ['unlock', 'watch-the-birdie', 80, 80, 'paid'],
      ['unlock', 'like-a-boss', 200, 200, 'paid'],
      ['unlock', 'stop-the-wyvern', 500, 500, 'free'],
      ['unlock', 'i-wildy-more-slayer', 0, 0, 'free'],
      ['unlock', 'chance-of-heavy-frost', 100, 100, 'paid'],
      ['extend', 'augment-my-abbies', 100, 100, 'paid'],
      ['extend', 'birds-of-a-feather', 100, 100, 'paid'],
      ['extend', 'wyver-nother-two', 100, 100, 'paid'],
      ['extend', 'i-see-dragons', 100, 100, 'paid'],
      ['buy', 'broad-bolts', 35, 35, null],
      ['tasks', 'cancel-task', 30, 100, null],
      ['cosmetics', 'king-black-bonnet', 1000, 1000, 'permanent'],
    ]);
    expect(parsed[2]!.effect).toBe(
      'Duradel and Krystilia will be able to assign various boss monsters as your task.',
    );
    expect(parsed[5]!.effect).toMatch(/After completion of Troubled Tortugans\.$/);
    expect(parsed.find((r) => r.id === 'cancel-task')!.effect).toBe(
      "Cancels the player's current assignment without penalties.",
    );
  });

  it('links rewards and tasks both ways', () => {
    const duradel = joined.masters.find((m) => m.id === 'duradel')!;
    const links = (id: string) => {
      const t = duradel.tasks.find((x) => x.id === id)!;
      return [t.unlockedBy, t.extendedBy, t.raisedBy, t.removedBy];
    };
    expect(links('aviansie')).toEqual(['watch-the-birdie', 'birds-of-a-feather', null, null]);
    expect(links('frost-dragons')).toEqual([null, 'i-see-dragons', 'chance-of-heavy-frost', null]);
    expect(links('fossil-island-wyverns')).toEqual([
      null,
      'wyver-nother-two',
      null,
      'stop-the-wyvern',
    ]);
    expect(joined.rewards.find((r) => r.id === 'watch-the-birdie')!.tasks).toEqual([
      {
        taskId: 'aviansie',
        taskName: 'Aviansie',
        effect: 'unlock',
        masters: ['krystilia', 'duradel'],
      },
    ]);
  });

  it('finds no errors, until the page and the task tables disagree', () => {
    const masters = { ...STAMP, masters: joined.masters };
    expect(validateRewards({ ...STAMP, rewards: joined.rewards }, masters)).toEqual([]);
    const wrong = joined.rewards.map((r) =>
      r.id === 'like-a-boss' ? { ...r, effect: r.effect.replace(' and Krystilia', '') } : r,
    );
    expect(validateRewards({ ...STAMP, rewards: wrong }, masters)).toEqual([
      'Like a Boss: page says duradel; task tables say duradel, krystilia',
    ]);
  });

  it('reports missing masters and short lists', () => {
    const errors = validateMasters({ ...STAMP, masters: joined.masters });
    expect(errors).toContain('no master "nieve"');
    expect(errors).toContain('duradel: only 6 tasks');
  });
});

describe('parsePoints', () => {
  const masters = parsedMasters.map((m) => ({ ...m, tasks: [] }));

  it('reads points, diaries and streaks', () => {
    const p = parsePoints(POINTS, masters);
    expect(p.tasksWithoutPoints).toBe(4);
    expect(p.milestones).toEqual([
      { every: 10, multiplier: 5 },
      { every: 50, multiplier: 15 },
      { every: 100, multiplier: 25 },
      { every: 250, multiplier: 35 },
      { every: 1000, multiplier: 50 },
    ]);
    expect(p.masters.map((m) => [m.id, m.points, m.diaryPoints, m.modifierMax, m.streak])).toEqual([
      ['turael', 0, null, null, 'shared'],
      ['duradel', 15, null, null, 'shared'],
      ['konar-quo-maten', 18, 20, null, 'shared'],
      ['krystilia', 25, null, null, 'own'],
      ['mortimer', 0, null, 40, 'none'],
    ]);
    expect(p.masters[2]!.diary).toEqual({ tier: 'Elite', area: 'Kourend & Kebos' });
    const snapshot: SlayerMastersSnapshot = { ...STAMP, masters };
    expect(validatePoints({ ...STAMP, ...p }, snapshot)).toEqual([]);
    expect(validatePoints({ ...STAMP, ...p, masters: p.masters.slice(1) }, snapshot)).toEqual([
      'points: no row for Turael/Aya',
    ]);
  });

  it('throws when a bonus is not the stated multiple, or the opening rule changes', () => {
    expect(() => parsePoints(POINTS.replace('|225', '|230'), masters)).toThrow(/not 15 times/);
    expect(() => parsePoints(POINTS.replace('first four', 'first five'), masters)).toThrow(
      /first four/,
    );
  });
});

describe('slayerHub', () => {
  it('is empty before the first sync', async () => {
    expect(await slayerHub(emptyLoaders())).toEqual({
      masters: { syncedAt: null, sources: [], masters: [] },
      rewards: { syncedAt: null, sources: [], rewards: [] },
      points: {
        syncedAt: null,
        sources: [],
        tasksWithoutPoints: null,
        milestones: [],
        masters: [],
      },
    });
  });
});
