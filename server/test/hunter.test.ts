/**
 * Hunter unique tabs: the pure parsers behind `pnpm sync:hunter` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages (whole rows removed, rowspans adjusted to
 * match); no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildBirdhouses,
  expandScp,
  parseBirdhouseRecipe,
  parseBirdhouseTable,
  parseFillMinutes,
  parseGridTables,
  parseHunterAreas,
  parseRumours,
  validateAreas,
  validateBirdhouses,
  validateRumours,
} from '../scripts/lib/hunter.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { hunterHub, logCostPerRun } from '../src/skills/hunter/index.js';
import { loadHunterAreas, loadHunterBirdhouses, loadHunterRumours } from '../src/snapshots/load.js';
import type { HunterBirdhousesSnapshot } from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

const NOW = '2026-12-15T00:00:00.000Z';

// Hunters' Rumours: the tier table, nine creature rows and the whole drop rate table.
const RUMOURS = `==List of rumours==
{{Has calculator|Calculator:Hunter/Rumours|nogetext=1}}
Players can choose four tiers of rumours, with each having their own unboostable [[Hunter]] level requirements:
{| class="wikitable"
! Tier
! Level
! Guild Hunter
|-
| Novice || {{SCP|Hunter|46}} || [[Huntmaster Gilman (Novice)|Huntmaster Gilman]]
|-
| Adept || {{SCP|Hunter|57}} || [[Guild Hunter Cervus (Adept)|Guild Hunter Cervus]] or [[Guild Hunter Ornus (Adept)|Guild Hunter Ornus]]
|-
| Expert || {{SCP|Hunter|72}} || [[Guild Hunter Aco (Expert)|Guild Hunter Aco]] or [[Guild Hunter Teco (Expert)|Guild Hunter Teco]]
|-
| Master || {{SCP|Hunter|91}}<ref>Also requires completion of {{SCP|Quest}} [[At First Light]].</ref> || [[Guild Hunter Wolf (Master)|Guild Hunter Wolf]]
|}
<references/>

{| class="wikitable sortable lighttable"
!Level
! colspan="2" |Hunter creature
!Locations
! colspan="2" |Method
!Novice (Gilman)
!Adept (Cervus)
!Adept (Ornus)
!Expert (Aco)
!Expert (Teco)
!Master (Wolf)
!class="leagues-global-flag" |[[League]] region(s) 
|-
|{{SCP|Hunter|19}}||{{ilinkt|Tropical wagtail}}||[[Feldip Hunter area]]<br>[[The Great Conch]]<br>[[Tlati Rainforest]]||{{plinkt|Bird snare}}||{{Yes}}||{{No}}||{{No}}||{{No}}||{{No}}||{{No}}||class="leagues-global-flag"|{{DPIcon|Kandarin,Varlamore}}
|-
|{{SCP|Hunter|29}}<ref name="morytania">Also requires completion of {{SCP|Quest}} [[Priest in Peril]].</ref>||{{plinkt|Swamp lizard (Hunter)|txt=Swamp lizard|pic=Swamp lizard}}||[[Canifis Hunter area]]<br>North-west of [[Slepe]]||{{plinkt|Net trap|pic=Net trap (item)}}||{{Yes}}||{{Yes}}||{{No}}||{{No}}||{{No}}||{{No}}||class="leagues-global-flag"|{{DPIcon|Morytania}}
|-
|{{SCP|Hunter|49}}||{{ilinkt|Razor-backed kebbit}}||[[Piscatoris Hunter area]]||{{plinkt|Tracking|pic=Noose wand}}||{{Yes}}||{{Yes}}||{{No}}||{{No}}||{{No}}||{{No}}||class="leagues-global-flag"|{{DPIcon|Kandarin}}
|-
|{{SCP|Hunter|51}}||{{ilinkt|Sabre-toothed kebbit}}||[[Rellekka Hunter area]]||{{plinkt|Deadfall|pic=Logs}}||{{Yes}}||{{Yes}}||{{Yes}}||{{Yes}}||{{Yes}}||{{No}}||class="leagues-global-flag"|{{DPIcon|Fremennik}}
|-
|{{SCP|Hunter|53}}<ref name="box trap"/>||{{plinkt|Chinchompa (Hunter)|txt=Grey chinchompa|pic=Chinchompa}}||[[Piscatoris Hunter area]]<br>[[Kourend Woodland]]<br>[[Isle of Souls]]||{{plinkt|Box trap}}||{{Yes}}||{{Yes}}||{{No}}||{{Yes}}||{{Yes}}||{{No}}||class="leagues-global-flag"|{{DPIcon|Kandarin,Kourend,Misthalin}}
|-
|{{SCP|Hunter|60}}<ref name="goat">Also requires completion of {{SCP|Quest}} [[Sheep Herder]] and {{SCP|Sailing|62|link=yes}}.</ref>||{{plinkt|Wyrmscraig Goat|txt=Wyrmscraig goat|pic=Wyrmscraig goat fur}}||[[Wyrmscraig]]||{{plinkt|Goat pit|pic=Cattleprod}}||{{Yes}}||{{Yes}}||{{No}}||{{No}}||{{Yes}}||{{No}}||class="leagues-global-flag"|{{DPIcon|None}}
|-
|{{SCP|Hunter|63}}<ref name="box trap"/>||{{plinkt|Carnivorous chinchompa|pic=Red chinchompa|txt=Red chinchompa}}||[[Chinchompa Island]]<br>[[Feldip Hunter area]]<br>[[The Great Conch]]<br>[[Gwenith Hunter area]]<br>[[Red chinchompa hunting ground]]<ref name="row">Requires completion of [[Hard Western Provinces Diary]].</ref><br>[[Tlati Rainforest]]||{{plinkt|Box trap}}||{{Yes}}||{{Yes}}||{{Yes}}||{{Yes}}||{{Yes}}||{{Yes}}||class="leagues-global-flag"|{{DPIcon|Kandarin,Tirannwn,Varlamore}}
|-
|{{SCP|Hunter|80}}<ref>Also requires completion of {{SCP|Quest}} [[Bone Voyage]] and {{SCP|Herblore|31|link=yes}}.</ref>||{{ilinkt|Herbiboar}}||[[Mushroom Forest]] on [[Fossil Island]]||{{plinkt|Tracking|pic=Magic secateurs}}||{{Yes}}||{{No}}||{{No}}||{{No}}||{{Yes}}||{{Yes}}||class="leagues-global-flag"|{{DPIcon|Misthalin}}
|-
|{{SCP|Hunter|91}}||{{ilinkt|Moonlight antelope}}||[[The Burrow]]||{{plinkt|Spiked pit|pic=Teasing stick}}||{{Yes}}||{{No}}||{{No}}||{{No}}||{{No}}||{{Yes}}||class="leagues-global-flag"|{{DPIcon|Varlamore}}
|}
<references />

===Drop rates===
{| class="wikitable sortable"
|-
! colspan="2" | Hunting method !! Drop rate{{CiteNews|url=https://secure.runescape.com/m=news/varlamore-tweaks--drop-rates?oldschool=1|title=Varlamore Tweaks & Drop Rates#Hunters' Rumours - Drop_rates|newsdate=3 April 2024|quote=We're also going to give you the drop rates for Creature parts when doing a Rumour.}} !! Pity threshold<br>(without outfit) !! Pity threshold<br>(with outfit) !! Adjusted drop rate<br>(without outfit) !! Adjusted drop rate<br>(with outfit)
|-
| {{plinkt|Bird snare}} || 1/20 || 40 || 38 || 1/17.42 || 1/17.15
|-
| {{plinkt|Box trap}} || 1/50 || 100 || 94 || 1/43.36 || 1/42.51
|-
| {{plinkt|Insect net}} || 1/40 || 80 || 76 || 1/34.72 || 1/34.16
|-
| {{plinkt|Deadfall|pic=Logs}} || 1/15 || 30 || 28 || 1/13.10 || 1/12.82
|-
| {{plinkt|Falconry|pic=Falconer's glove}} || 1/10 || 20 || 18 || 1/8.78 || 1/8.49
|-
| {{plinkt|Net trap|pic=Net trap (item)}} || 1/25 || 50 || 46 || 1/21.75 || 1/21.17
|-
| {{plinkt|Spiked pit|pic=Teasing stick}} || 1/15 || 30 || 28 || 1/13.10 || 1/12.82
|-
| {{plinkt|Goat pit|pic=Cattleprod}}|| 1/48 || 96 || 90 || 1/41.64 || 1/40.78
|- 
| {{plinkt|Tracking|pic=Noose wand}} (kebbit) || 1/15 || 30 || 28 || 1/13.10 || 1/12.82
|-
| {{plinkt|Tracking|pic=Magic secateurs}} (herbiboar) || 1/7 || 14 || 12 || 1/6.19 || 1/5.89
|}

==Rewards==
`;

// Bird house trapping/Table: the first two tiers.
const BIRDHOUSES = `{| class="wikitable align-left-2 align-left-5" style="text-align: center"
! colspan="4" | {{SCP|Crafting|link=yes}}
! colspan="2" | {{SCP|Hunter|link=yes}}
! colspan="2" | XP per 4 houses{{efn|Total experience from four bird houses, equivalent to one run.}}
! colspan="2" | Effective XP/Hour{{efn|Effective XP/hour is not real time XP/hour. Effective rates show the expected XP/hour for the time spent doing the method. If a birdhouse run takes 80 seconds, then an hour of doing birdhouse runs would be 45 laps or 180 birdhouses. The effective XP/hour rate is therefore 4 * 45 * BirdhouseXP. The time taken per birdhouse run factors in the time taken to swap from doing something else into doing birdhouses and back again. The birdhouse run portion (banking for the items needed for the run, harvesting and replacing the birdhouses, and then banking the harvest) takes around 70 seconds.}}
! colspan="2" | # to goal{{efn|Number of birdhouses before getting to the next tier of birdhouse (or level 99 for Redwood birdhouses).}}
|-
! colspan="2" | Item
! Level{{efn|The Crafting level required to craft bird houses.}}
! XP
! Level{{efn|The Hunter level required to place bird houses. This level can be boosted.}}
! XP
! {{SCP|Crafting|link=yes}}
! {{SCP|Hunter|link=yes}}
!{{SCP|Crafting|link=yes}}
!{{SCP|Hunter|link=yes}}
! Birdhouses
! Runs
|-
| {{plinkt|Bird house (item)|pic=Bird house|txt=Regular}} || 5 || 15
| 5 ||  112
| 60 || 448
| 2,700
| 20,160
| 19
| 4.75
|-
| {{plinkt|Oak bird house|txt=Oak}} || 15 || 20
| 14 || 168
| 80 || 672
|3,600
|30,240
| 32
| 8
|}
{{Notelist}}
`;

const BIRDHOUSE_LEAD = `{{External|rs=Birdhouses}}
[[File:Bird house trapping.png|thumb|300px|A bird house trap that has been set.]]
'''Bird house trapping''' is a [[Hunter]] technique that is used to catch birds. With this technique, the player sets up bird houses on [[Fossil Island]] and fills them with seeds. After waiting around 50 minutes, a bird house will be completely filled with birds and can be looted.

==Bird houses==
Bird house traps are made using the [[Crafting]] skill requiring [[Woodcutting#Types_of_trees|logs]] and a piece of [[clockwork]] with a [[hammer]] and [[chisel]]. They are then placed in designated spots on [[Fossil Island]] to catch birds, providing a passive method of training Hunter and gaining resources.

`;

// The Oak bird house page's recipe.
const OAK_PAGE = `==Creation==
{{Recipe
|skill1 = Crafting
|skill1lvl = 15
|skill1boostable = Yes
|skill1exp = 20
|members = Yes
|ticks = 2
|ticksnote = Make-all is 2, then 3 ticks.
|tools = Chisel, Hammer
|mat1 = Oak logs
|mat2 = Clockwork
|output1 = Oak bird house
}}
`;
const REGULAR_PAGE = OAK_PAGE.replace('skill1lvl = 15', 'skill1lvl = 5')
  .replace('skill1exp = 20', 'skill1exp = 15')
  .replace('mat1 = Oak logs', 'mat1 = Logs');
const PAGES = new Map([
  ['Bird house (item)', { text: REGULAR_PAGE }],
  ['Oak bird house', { text: OAK_PAGE }],
]);

// Hunter: rows of the "Hunter areas" table with every span and cell form the page uses.
const AREAS = `==Hunter areas==
There are several designated Hunter areas that form a habitat housing multiple [[Hunter creatures]], though these are not the only areas where Hunter creatures can be found.

After completion of the [[Eagles' Peak]] quest, a player can use the [[eagle transport system]] to fly an eagle from Eagles' Peak in the woodland area to three of these Hunter areas: snow, jungle, and desert.

{| class="wikitable sortable"
!Hunter guide's name
!Area
!{{SCP|Hunter}}
! colspan=2 |Hunter creatures
!Map
|-
| rowspan=4 |Aerial
| rowspan=4 |[[Lake Molch]]
| align="centre" |35
| align="centre" {{plinkt|Bluegill}}
| rowspan=4 align="centre" | {{Map|name=Lake Molch|zoom=1|x=1370|y=3633|height=200|width=300}}
|-
| align="centre" |51
| align="centre" {{plinkt|Common tench}}
|-
| align="centre" |68
| align="centre" {{plinkt|Mottled eel}}
|-
| align="centre" |87
| align="centre" {{plinkt|Greater siren}}
|-
|Ape Atoll
|[[Kruk's Dungeon]]
| align="centre" |60
| align="centre" {{plinkt|Maniacal monkey (Hunter)|pic=Maniacal monkey icon|txt=Maniacal monkey}}
|{{NA}}
|-
|Karamja
|[[Karamja Hunter area]]
| align="centre" |41
| align="centre" {{plinkt|Horned graahk|pic=Horned graahk icon}}
|{{NA}}
|-
| rowspan=2 |Jungle
| rowspan=2 |West of [[Musa Point]]
| align="centre" |1
| align="centre" {{plinkt|Crimson swift|pic=Crimson swift icon}}
| {{NA|colspan=1|rowspan=2}}
|-
| align="centre" |19
| align="centre" {{plinkt|Tropical wagtail|pic=Tropical wagtail icon}}
|-
| rowspan=3 |Other
|[[Gwenith Hunter area]]
| align="centre" |63
| align="centre" {{plinkt|Carnivorous chinchompa|pic=Red chinchompa}}
|{{NA}}
|-
|[[Underwater|Fossil Island underwater]]
| align="centre" |44
| align="centre" {{plinkt|Fish shoal|pic=Pufferfish}}
|{{NA}}
|-
|[[Mushroom Forest]] and<br/>[[Fossil Island Volcano]]
| align="centre" |5
| align="centre" {{plinkt|Bird house|pic=Oak bird house}}s
|{{NA}}
|}

==Miscellaneous==
`;

describe('expandScp', () => {
  it('keeps skill levels and drops the quest icon', () => {
    expect(expandScp('{{SCP|Hunter|46}}, {{SCP|Crafting|link=yes}}, {{SCP|Quest}} [[X]]')).toBe(
      'Hunter 46, Crafting,  [[X]]',
    );
    expect(expandScp('{{SCP|Sailing|62|link=yes}}')).toBe('Sailing 62');
  });
});

describe('parseGridTables', () => {
  const grid = (body: string) => parseGridTables(`{| class="x"\n${body}\n|}`, 't')[0];

  it('repeats cells across rowspans and colspans', () => {
    expect(grid('! A !! colspan="2" | B\n|-\n| rowspan=2 | 1\n| 2 || 3\n|-\n| 4\n| 5')).toEqual({
      headers: [['A', 'B', 'B']],
      rows: [
        ['1', '2', '3'],
        ['1', '4', '5'],
      ],
    });
  });

  it('reads the span of an {{NA}} cell and attributes before {{plinkt}}', () => {
    const table = grid(
      '! A !! colspan=2 | B !! C\n|-\n| 1\n| align="centre" {{plinkt|X}}\n| {{NA|colspan=1|rowspan=2}}\n|-\n| 2\n| {{plinkt|Y}}',
    );
    expect(table?.rows[1]).toEqual([
      '2',
      '{{plinkt|Y}}',
      '{{plinkt|Y}}',
      '{{NA|colspan=1|rowspan=2}}',
    ]);
    expect(table?.rows[0]?.[1]).toBe('{{plinkt|X}}');
  });

  it('refuses rows that do not fit the grid', () => {
    expect(() => grid('! A !! B\n|-\n| 1')).toThrow('row 2 fills 1 columns, expected 2');
    expect(() => grid('! A !! B\n|-\n| rowspan=2 | 1\n| 2')).toThrow('past the last row');
    expect(() => grid('! A !! B\n|-\n| 1 || rowspan=2 | 2\n|-\n| colspan=2 | 3')).toThrow(
      'overlaps',
    );
  });
});

describe('parseRumours', () => {
  const parsed = parseRumours(RUMOURS);

  it('reads the tiers, and the quest only Master needs', () => {
    expect(parsed.tiers).toEqual([
      { id: 'novice', name: 'Novice', level: 46, quest: null },
      { id: 'adept', name: 'Adept', level: 57, quest: null },
      { id: 'expert', name: 'Expert', level: 72, quest: null },
      { id: 'master', name: 'Master', level: 91, quest: 'At First Light' },
    ]);
  });

  it('reads the guild hunters of each tier', () => {
    expect(parsed.hunters.map((h) => [h.id, h.tier])).toEqual([
      ['huntmaster-gilman', 'novice'],
      ['guild-hunter-cervus', 'adept'],
      ['guild-hunter-ornus', 'adept'],
      ['guild-hunter-aco', 'expert'],
      ['guild-hunter-teco', 'expert'],
      ['guild-hunter-wolf', 'master'],
    ]);
    expect(parsed.hunters[1]).toMatchObject({
      name: 'Guild Hunter Cervus',
      wikiPage: 'Guild Hunter Cervus (Adept)',
    });
  });

  it('reads a creature with its assigners, footnote and locations', () => {
    expect(parsed.creatures).toHaveLength(9);
    expect(parsed.creatures.find((c) => c.id === 'swamp-lizard')).toEqual({
      id: 'swamp-lizard',
      name: 'Swamp lizard',
      level: 29,
      note: 'Also requires completion of Priest in Peril.',
      locations: [
        { name: 'Canifis Hunter area', note: '' },
        { name: 'North-west of Slepe', note: '' },
      ],
      method: 'Net trap',
      dropRateId: 'net-trap',
      assignedBy: ['huntmaster-gilman', 'guild-hunter-cervus'],
      wikiPage: 'Swamp lizard (Hunter)',
    });
    // The skill level in a footnote survives, and a location keeps its own footnote.
    expect(parsed.creatures.find((c) => c.id === 'wyrmscraig-goat')?.note).toBe(
      'Also requires completion of Sheep Herder and Sailing 62.',
    );
    expect(
      parsed.creatures.find((c) => c.id === 'red-chinchompa')?.locations.filter((l) => l.note),
    ).toEqual([
      {
        name: 'Red chinchompa hunting ground',
        note: 'Requires completion of Hard Western Provinces Diary.',
      },
    ]);
  });

  it('tells the two kinds of Tracking apart', () => {
    const rate = (id: string) => parsed.creatures.find((c) => c.id === id)?.dropRateId;
    expect(rate('razor-backed-kebbit')).toBe('tracking-kebbit');
    expect(rate('herbiboar')).toBe('tracking-herbiboar');
  });

  it('reads the drop rates', () => {
    expect(parsed.dropRates).toHaveLength(10);
    expect(parsed.dropRates[2]).toEqual({
      id: 'insect-net',
      method: 'Insect net',
      oneIn: 40,
      pity: 80,
      pityWithOutfit: 76,
      adjustedOneIn: 34.72,
      adjustedOneInWithOutfit: 34.16,
    });
  });

  it('fails on a changed column, an unknown answer and an unreadable number', () => {
    expect(() => parseRumours(RUMOURS.replace('!Locations', '!Places'))).toThrow('Places');
    expect(() => parseRumours(RUMOURS.replace('{{No}}', 'Sometimes'))).toThrow(
      '"Sometimes" is not yes or no',
    );
    expect(() => parseRumours(RUMOURS.replace('|| 1/20 ||', '|| Common ||'))).toThrow(
      'cannot read the rate "Common"',
    );
    expect(() => parseRumours(RUMOURS.replace('{{SCP|Hunter|19}}', '?'))).toThrow(
      'no Hunter level',
    );
  });

  it('rejects a truncated table', () => {
    const snapshot = { skill: 'hunter' as const, syncedAt: NOW, sources: [], ...parsed };
    expect(validateRumours(snapshot)).toEqual(['only 9 rumour creatures']);
  });
});

describe('bird houses', () => {
  const parsed = parseBirdhouseTable(BIRDHOUSES);
  const items = buildItemIndex([
    { id: 1511, name: 'Logs' },
    { id: 1521, name: 'Oak logs' },
  ]);

  it('reads the table, the run size and the assumption behind the rates', () => {
    expect(parsed).toMatchObject({ housesPerRun: 4, runSeconds: 80 });
    expect(parsed.notes.hunterLevel).toContain('This level can be boosted.');
    expect(parsed.notes.effectiveXpPerHour).toContain('not real time XP/hour');
    expect(parsed.tiers[1]).toEqual({
      id: 'oak',
      name: 'Oak',
      craftingLevel: 15,
      craftingXp: 20,
      hunterLevel: 14,
      hunterXp: 168,
      craftingXpPerRun: 80,
      hunterXpPerRun: 672,
      craftingXpPerHour: 3600,
      hunterXpPerHour: 30240,
      housesToGoal: 32,
      runsToGoal: 8,
      wikiPage: 'Oak bird house',
    });
  });

  it('fails on a cell that is not a number', () => {
    expect(() => parseBirdhouseTable(BIRDHOUSES.replace('|30,240', '|?'))).toThrow(
      'Oak, column 10',
    );
  });

  it('reads the wait between runs, and fails when the sentence goes', () => {
    expect(parseFillMinutes(BIRDHOUSE_LEAD)).toBe(50);
    expect(() => parseFillMinutes('A bird house.')).toThrow('how long a house takes');
  });

  it('takes the log from the recipe and checks it against the table', () => {
    expect(parseBirdhouseRecipe(OAK_PAGE, 'Oak')).toEqual({
      log: 'Oak logs',
      craftingLevel: 15,
      craftingXp: 20,
    });
    expect(
      buildBirdhouses(parsed.tiers, PAGES, items).map((t) => [t.id, t.log, t.logItemId]),
    ).toEqual([
      ['regular', 'Logs', 1511],
      ['oak', 'Oak logs', 1521],
    ]);
    expect(() => buildBirdhouses(parsed.tiers, new Map(), items)).toThrow('not found');
    expect(() =>
      buildBirdhouses(
        parsed.tiers,
        new Map([...PAGES, ['Oak bird house', { text: REGULAR_PAGE }]]),
        items,
      ),
    ).toThrow('disagree on Crafting');
  });

  it('validates the arithmetic between the columns', () => {
    const tiers = buildBirdhouses(parsed.tiers, PAGES, items);
    const snapshot: HunterBirdhousesSnapshot = {
      skill: 'hunter',
      syncedAt: NOW,
      sources: [],
      housesPerRun: 4,
      fillMinutes: 50,
      runSeconds: 80,
      notes: parsed.notes,
      tiers,
    };
    expect(validateBirdhouses(snapshot)).toEqual(['only 2 bird houses; the table lists 9']);
    const bad = { ...tiers[1]!, hunterXpPerRun: 600 };
    expect(validateBirdhouses({ ...snapshot, tiers: [tiers[0]!, bad] }).join('\n')).toMatch(
      /oak: XP per run[\s\S]*oak: effective XP\/hour/,
    );
  });

  it('prices a run of logs, and has no figure without a price', () => {
    expect(logCostPerRun({ housesPerRun: 4 }, { high: 50 })).toBe(200);
    expect(logCostPerRun({ housesPerRun: 4 }, { high: null })).toBeNull();
    expect(logCostPerRun({ housesPerRun: 4 }, null)).toBeNull();
  });
});

describe('parseHunterAreas', () => {
  const rows = parseHunterAreas(AREAS);

  it('carries the guide and area down their rowspans', () => {
    expect(rows.map((r) => [r.guide, r.area, r.level, r.creature])).toEqual([
      ['Aerial', 'Lake Molch', 35, 'Bluegill'],
      ['Aerial', 'Lake Molch', 51, 'Common tench'],
      ['Aerial', 'Lake Molch', 68, 'Mottled eel'],
      ['Aerial', 'Lake Molch', 87, 'Greater siren'],
      ['Ape Atoll', "Kruk's Dungeon", 60, 'Maniacal monkey'],
      ['Karamja', 'Karamja Hunter area', 41, 'Horned graahk'],
      ['Jungle', 'West of Musa Point', 1, 'Crimson swift'],
      ['Jungle', 'West of Musa Point', 19, 'Tropical wagtail'],
      ['Other', 'Gwenith Hunter area', 63, 'Carnivorous chinchompa'],
      ['Other', 'Fossil Island underwater', 44, 'Fish shoal'],
      ['Other', 'Mushroom Forest and Fossil Island Volcano', 5, 'Bird houses'],
    ]);
  });

  it('links the area and the creature to their pages', () => {
    expect(rows[4]).toMatchObject({
      id: 'ape-atoll-kruks-dungeon-maniacal-monkey',
      areaPage: "Kruk's Dungeon",
      creaturePage: 'Maniacal monkey (Hunter)',
    });
    expect(rows[6]?.areaPage).toBe('Musa Point');
    expect(rows[9]?.areaPage).toBe('Underwater');
  });

  it('fails when a rowspan no longer matches its rows', () => {
    expect(() => parseHunterAreas(AREAS.replace('rowspan=4 |Aerial', 'rowspan=3 |Aerial'))).toThrow(
      /fills \d columns/,
    );
  });

  it('rejects a truncated table', () => {
    expect(validateAreas({ skill: 'hunter', syncedAt: NOW, sources: [], rows })).toEqual([
      'only 11 Hunter area rows',
    ]);
  });
});

describe('hunterHub', () => {
  it('answers with empty lists before the sync has run', async () => {
    const none = { syncedAt: null, sources: [] };
    expect(await hunterHub(emptyLoaders())).toEqual({
      rumours: { ...none, tiers: [], hunters: [], creatures: [], dropRates: [] },
      birdhouses: { ...none, housesPerRun: null, fillMinutes: null, runSeconds: null, tiers: [] },
      areas: { ...none, rows: [] },
    });
  });

  it('serves the committed snapshots, which are valid, with wiki links', async () => {
    const [rumours, birdhouses, areas] = [
      loadHunterRumours()!,
      loadHunterBirdhouses()!,
      loadHunterAreas()!,
    ];
    expect([
      ...validateRumours(rumours),
      ...validateBirdhouses(birdhouses),
      ...validateAreas(areas),
    ]).toEqual([]);
    const hub = await hunterHub(
      emptyLoaders({
        loadHunterRumours: () => rumours,
        loadHunterBirdhouses: () => birdhouses,
        loadHunterAreas: () => areas,
      }),
    );
    expect(hub.rumours.hunters[0]?.wikiUrl).toBe(
      'https://oldschool.runescape.wiki/w/Huntmaster_Gilman_(Novice)',
    );
    expect(hub.birdhouses.tiers[0]).toMatchObject({ id: 'regular', housesPerRun: 4 });
    expect(hub.areas.rows[0]).toMatchObject({
      areaUrl: 'https://oldschool.runescape.wiki/w/Lake_Molch',
      creatureUrl: 'https://oldschool.runescape.wiki/w/Bluegill',
    });
  });
});
