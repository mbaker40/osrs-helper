/**
 * Thieving unique tabs: the pure parsers behind `pnpm sync:thieving` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import {
  buildLoot,
  buildPlunder,
  buildSteals,
  buildTargets,
  chanceAt,
  infoboxQuests,
  noteRequirements,
  pageRequirements,
  parseChests,
  parseCurves,
  parseDoors,
  parseHelp,
  parseLocations,
  parsePlaceQuests,
  parsePlunder,
  parsePortRobertsSailing,
  parseStalls,
  parseTargets,
  plainCoins,
  splitAside,
  validatePlunder,
  validatePickpocketing,
  validateStalls,
  wildernessOf,
} from '../scripts/lib/thieving.js';
import { thievingHub } from '../src/skills/thieving/index.js';
import { emptyLoaders } from './helpers.js';

const STAMP = {
  skill: 'thieving' as const,
  syncedAt: '2026-12-15T00:00:00.000Z',
  sources: [],
};
const ITEMS = buildItemIndex([
  { id: 562, name: 'Chaos rune' },
  { id: 1623, name: 'Uncut sapphire' },
  { id: 9026, name: 'Ivory comb' },
  { id: 26945, name: "Pharaoh's sceptre (uncharged)" },
]);
const drop = (page: string, item: string, quantity: string, rarity: string, extra = {}) => ({
  page_name: page,
  item_name: item,
  drop_json: JSON.stringify({
    'Drop type': 'thieving',
    'Drop Quantity': quantity,
    Rarity: rarity,
    'Alt Rarity': '',
    'Dropped from': page,
    ...extra,
  }),
});

const NPCS = `===Equipment===
Wearing certain [[armour|equipment]] grants benefits to pickpocketing.

*The [[Rogue equipment|rogue outfit]] grants a chance of getting double loot when pickpocketing NPCs. Wearing the full set guarantees getting double loot. It does not increase success rate.
*The [[gloves of silence]] increases the success rate of pickpocketing by 5%. Degrade, but can be repaired. Requires [[Hunter]] level 54 to wear.
*[[Dodgy necklace]] provides a 25% chance to avoid being stunned and taking damage when failing a pickpocket. Each necklace has 10 charges.
*The [[Thieving cape]] (and by extension, the [[Max cape]]) will provide an additional 10% chance of being successful when pickpocketing NPCs.

===Other effects===
The [[Shadow Veil]] spell from the [[Arceuus spellbook]] provides a 15% chance to avoid being stunned and taking damage when failing a pickpocket. Requires [[Magic]] level 47 and duration scales with Magic level.

Completing the [[medium Ardougne Diary]] grants a 10% increased success rate for pickpocketing NPCs in [[Ardougne]].

===Thievable NPCs===
{| class="wikitable sortable align-center-1"
!colspan="2"| Name
!{{SCP|Thieving}} Level
![[Experience|XP]]
!{{plinkp|Ardougne cloak 3}} 100% success lvl
![[Stun (status)|Stun]] damage 
!Notes
|-
|{{plinkt|Man|pic=Thief Man}}/[[Woman]]/[[Citizen (Civitas illa Fortis)|Citizen]]
| 1 || 8 || 85 || 1
| Found all around [[Gielinor]].
|-
|{{plinkt|H.A.M. Member|pic=Thief Ham (Woman)}}
|15 || 22.2 || 91 || 1-3
|Wearing [[H.A.M. clothing]] reduces chances of being jailed.{{CiteTwitter|author=Mod Ash|quote=HAM kit doesn't reduce getting caught|name=ham}}<br/>Also drops [[easy clue scroll]]s commonly.
|-
|{{chatlp|Digsite workman|pic=Digsite workman (1) chathead}} || [[Digsite workman]]
|25 || 10.4 || ''Unknown'' || 1
|Pickpocketing workmen is twice as slow as pickpocketing any other NPC.
|-
|{{plinkt|Cave goblin (Dorgesh-Kaan)|pic=Thief Cave goblin|txt=Cave goblin}}
|36 || 40 || ''Unknown'' || 1
|Found in [[Dorgesh-Kaan]] after completion of {{SCP|Quest}} [[Death to the Dorgeshuun]].
|-
|{{plinkt|Guard|pic=Thief Guard}}
|40 || 46.8 || 95 || 2
|
|-
|{{plinkt|Knight of Ardougne|pic=Thief Knight}}/[[Knight of Varlamore]]
|55 || 84.3 || 95 || 3
|Knights of Varlamore require completion of {{SCP|Quest}} [[Children of the Sun]] to access [[Varlamore]].
|-
|{{plinkt|Menaphite Thug|pic=Thief Menaphite thug}}
|65 || 137.5 || {{NA}} || 5
|Partial completion of {{SCP|Quest}} [[The Feud]] to use [[blackjack]]s.
|-
|{{plinkt|Elf (Thieving)|pic=Thief Elf|txt=Elf}}
|85 || 353.3 || {{NA}} || 5
|Partial completion of {{SCP|Quest}} [[Mourning's End Part I]] to access [[Lletya]].
(However, only elves in [[Prifddinas]], which requires  {{SCP|Quest}} [[Song of the Elves]], drop [[Enhanced crystal teleport seed|enhanced teleport seeds]].)
|-
|{{plinkt|TzHaar-Hur|pic=Thief TzHaar-Hur}}
|90 || 103.4 || {{NA}} || 4
|Requires a {{plink|Fire cape}} to access the inner city of [[Mor Ul Rek]].
|}
{{Reflist}}
`;

const KNIGHT = `{{Infobox Monster
|leagueRegion = kandarin
}}
==Locations==
{{LocTableHead}}
{{LocLine|name=Knight of Ardougne|location=[[East Ardougne]]|levels=46|mapID=0}}
{{LocLine|name=Knight of Ardougne|location=[[West Ardougne]] {{SCP|Quest}} - |levels=46|mapID=0}}
==Thieving info==
{{Thieving info
|name = Knight of Ardougne
|level = 55
|xp = 84.3
|type = Pickpocket
|timename = [[Stun_(status)#Thieving|Stun]] Timer
|time = 4.8s
}}
<!--{{Skilling success chart|label=Old pickpocket chance|label1=Normal|low1=1|high1=2|req1=55}}-->
{{Skilling success chart|label=Knight of Ardougne pickpocket chance
|label1=Normal|low1=50|high1=240|req1=55|color1=grey
|label2=Gloves of silence|low2=52|high2=252|req2=55|color2=black
|label3=Ardougne Diary|low3=55|high3=264|req3=55|color3=green
|label4=Thieving cape + Ardougne Diary|low4=60|high4=290|req4=99|color4=purple
}}`;

describe('pickpocketing', () => {
  const rows = parseTargets(NPCS);
  const by = (name: string) => rows.find((r) => r.name === name)!;

  it('gives every NPC of a shared row its own entry', () => {
    expect(rows.slice(0, 3).map((r) => [r.name, r.page, r.level, r.xp])).toEqual([
      ['Man', 'Man', 1, 8],
      ['Woman', 'Woman', 1, 8],
      ['Citizen', 'Citizen (Civitas illa Fortis)', 1, 8],
    ]);
    expect(rows).toHaveLength(12);
  });
  it('reads damage ranges, footnoted notes and the chathead row', () => {
    expect(by('H.A.M. Member')).toMatchObject({
      damageMin: 1,
      damageMax: 3,
      note: 'Wearing H.A.M. clothing reduces chances of being jailed. Also drops easy clue scrolls commonly.',
    });
    expect(by('Digsite workman')).toMatchObject({ level: 25, xp: 10.4, damageMax: 1 });
    expect(by('Guard').note).toBe('');
  });
  it('tells a stated level, N/A and Unknown apart', () => {
    expect(by('Guard')).toMatchObject({ neverFails: 'level', neverFailsLevel: 95 });
    expect(by('Elf')).toMatchObject({ neverFails: 'always-can-fail', neverFailsLevel: null });
    expect(by('Cave goblin')).toMatchObject({ neverFails: 'unknown', neverFailsLevel: null });
  });
  it('reads requirements, leaving out quests that only unlock blackjacks', () => {
    expect(by('Cave goblin').requirements).toEqual(['Death to the Dorgeshuun']);
    expect(by('Menaphite Thug').requirements).toEqual([]);
    expect(by('Knight of Ardougne').requirements).toEqual([]);
    expect(by('Knight of Varlamore').requirements).toEqual(['Children of the Sun']);
    expect(by('Elf').requirements).toEqual([
      "Mourning's End Part I (partial) for Lletya",
      'Song of the Elves for Prifddinas',
    ]);
    expect(by('TzHaar-Hur').requirements).toEqual(['Fire cape']);
    expect(noteRequirements('', 'Guard')).toEqual([]);
  });
  it('throws when a column changes or a cell cannot be read', () => {
    expect(() => parseTargets(NPCS.replace('!Notes', '!Loot'))).toThrow(/columns have changed/);
    expect(() => parseTargets(NPCS.replace('|40 || 46.8', '|40 || lots'))).toThrow(/Guard/);
    expect(() => parseTargets('')).toThrow(/Thievable NPCs/);
  });

  it('reads the pickpocket chart, not the commented-out one', () => {
    const curves = parseCurves(KNIGHT, 'Knight');
    expect(curves.map((c) => [c.bonus, c.low, c.high])).toEqual([
      ['none', 50, 240],
      ['gloves', 52, 252],
      ['diary', 55, 264],
      ['cape-diary', 60, 290],
    ]);
    // The Wiki: "Players stop failing ... at level 95 with the medium diary perk".
    expect(chanceAt(curves[2]!, 94)).toBeLessThan(1);
    expect(chanceAt(curves[2]!, 95)).toBe(1);
    expect(
      parseCurves(
        '{{Skilling success chart|label=Knock-Out chance|label1=Bandit|low1=80|high1=240}}',
        'x',
      ),
    ).toEqual([]);
  });
  it('cleans up places', () => {
    expect(parseLocations(KNIGHT)).toEqual(['East Ardougne', 'West Ardougne']);
  });

  it('builds a target from its page and loot', () => {
    const page = { title: 'Knight of Ardougne', text: KNIGHT };
    const { targets, warnings } = buildTargets(
      [by('Knight of Ardougne')],
      new Map([['Knight of Ardougne', page]]),
      [
        drop(page.title, 'Coins', '50', 'Always'),
        drop(page.title, 'Rocky', '1', '1/257,211'),
        drop(page.title, 'Bones', '1', 'Always', { 'Drop type': 'combat' }),
      ],
      ITEMS,
    );
    expect(warnings).toEqual([]);
    expect(targets[0]).toMatchObject({
      id: 'knight-of-ardougne',
      stunSeconds: 4.8,
      coins: 50,
      neverFailsLevel: 95,
      wilderness: false,
      note: '',
    });
    expect(targets[0]!.loot.map((l) => l.name)).toEqual(['Coins']);
  });
  it('reports a page that disagrees with the table', () => {
    const text = KNIGHT.replace('|xp = 84.3', '|xp = 85').replace('|high3=264', '|high3=262');
    const { warnings } = buildTargets(
      [by('Knight of Ardougne')],
      new Map([['Knight of Ardougne', { title: 'Knight of Ardougne', text }]]),
      [],
      ITEMS,
    );
    expect(warnings).toHaveLength(2);
    expect(() => buildTargets([by('Guard')], new Map(), [], ITEMS)).toThrow(/"Guard" not found/);
  });

  it('reads the bonuses and their levels', () => {
    const help = new Map(parseHelp(NPCS).map((h) => [h.id, h]));
    expect(help.get('gloves-of-silence')).toMatchObject({ successPercent: 5, needs: 'Hunter 54' });
    expect(help.get('dodgy-necklace')).toMatchObject({ avoidStunPercent: 25 });
    expect(help.get('shadow-veil')).toMatchObject({ avoidStunPercent: 15 });
    expect(help.get('ardougne-diary-hard')).toMatchObject({ successPercent: 10 });
    expect(help.get('rogue-equipment')).toMatchObject({ doubleLoot: true });
    expect(() => parseHelp(NPCS.replace('by 5%', 'a little'))).toThrow(/gloves of silence/);
  });
});

describe('loot', () => {
  const page = (title: string, text = '') => ({ title, text });
  it('keeps quantities, second rates and versions, most common first', () => {
    const title = "Chest (Rogues' Castle)";
    const medium = { 'Dropped from': `${title}#Medium Wilderness Diary` };
    const hard = { 'Dropped from': `${title}#Hard Wilderness Diary` };
    const loot = buildLoot(
      page(title),
      [
        drop(title, 'Uncut sapphire', '5 (noted)', '4/66', medium),
        drop(title, 'Uncut sapphire', '6 (noted)', '4/66', hard),
        drop(title, 'Chaos rune', '40–1,000', '10/66', medium),
        drop(title, 'Chaos rune', '40–1,000', '10/66', hard),
        drop('Another page', 'Coins', '1', 'Always'),
      ],
      ITEMS,
    );
    expect(
      loot.map((l) => [l.name, l.itemId, l.quantityMin, l.quantityMax, l.noted, l.version]),
    ).toEqual([
      ['Chaos rune', 562, 40, 1000, false, ''],
      ['Uncut sapphire', 1623, 5, 5, true, 'Medium Wilderness Diary'],
      ['Uncut sapphire', 1623, 6, 6, true, 'Hard Wilderness Diary'],
    ]);
    expect(loot[0]!.oneIn).toBeCloseTo(6.6);
  });
  it('splits a page shared by two kinds of bandit', () => {
    const title = 'Bandit (Pollnivneach)';
    const rows = [
      drop(title, 'Coins', '40', 'Always', { 'Dropped from': `${title}#Bearded` }),
      drop(title, 'Coins', '50', 'Always', { 'Dropped from': `${title}#No beard` }),
    ];
    expect(plainCoins(buildLoot(page(title), rows, ITEMS, /^Bearded$/))).toBe(40);
    expect(plainCoins(buildLoot(page(title), rows, ITEMS, /^(?!Bearded$)/))).toBe(50);
  });
  it('adds lines the page keeps out of the bucket', () => {
    const text =
      '{{DropsLineSkill|name=Coins|quantity=40|rarity=Always|bucket=No|skill=Thieving}}\n' +
      '{{DropsLineSkill|name=Chaos rune|quantity=1|rarity=1/2|skill=Thieving}}';
    expect(plainCoins(buildLoot(page('Fremennik citizen', text), [], ITEMS))).toBe(40);
  });
  it('has coins per pickpocket only for one fixed amount and nothing else', () => {
    const coins = (quantity: string, rarity = 'Always') =>
      buildLoot(page('P'), [drop('P', 'Coins', quantity, rarity)], ITEMS);
    expect(plainCoins(coins('280–350'))).toBeNull();
    expect(plainCoins(coins('85', '79/85'))).toBeNull();
    expect(plainCoins([...coins('80'), ...coins('80')])).toBeNull();
  });
  it('keeps a rate with no figure as text, and throws on a quantity it cannot read', () => {
    const [row] = buildLoot(page('P'), [drop('P', 'Chaos rune', '1', 'Very rare')], ITEMS);
    expect(row).toMatchObject({ rarity: 'Very rare', oneIn: null });
    expect(() => buildLoot(page('P'), [drop('P', 'Chaos rune', 'some', '1/2')], ITEMS)).toThrow(
      /Chaos rune/,
    );
  });
});

const STALLS = `{| class="wikitable sortable"
! colspan=2 | Stall
!{{SCP|Thieving}}Level
!Exp.
!Items
!Location
!Respawn Time
! XP/Hr <!--Calculated by \`(3600s/(Respawn Time + 1.8s)) * XP\`-->
!class="leagues-global-flag"|Leagues Region
|-
|{{plinkt|Veg stall (Port Roberts)|pic=Cabbage}}
|2
|5
|[[Onion]], [[cabbage]], [[potato]], [[tomato]], or [[garlic]]
|[[Port Roberts]]
|2.4 seconds
|7,500 <ref name="marketplace-thieving">Theoretical maximum, Port Roberts Market Guards reduce actual XP/Hr.</ref>
|class="leagues-global-flag"|{{leagueRegion|None}}
|-
|{{plinkt|Bakery stall|pic=Bread}}
|5
|16
|[[Cake]], [[chocolate slice]] or [[bread]]
|[[East Ardougne]], [[Keldagrim]], [[Great Kourend]], [[Civitas illa Fortis]]
|2.4 seconds (9.6 seconds in [[Keldagrim]])
| 13,700 (5,000 in [[Keldagrim]])
|class="leagues-global-flag"|{{leagueRegion|Kandarin,Fremennik,Kourend,Varlamore}}
|-
|[{{plinkt|Silk stall (Port Roberts)|pic=Silk}}
|20
|24
|[[Silk]]
|[[Port Roberts]]
|2.4 seconds
|36,000<ref name="marketplace-thieving"/>
|class="leagues-global-flag"|{{leagueRegion|None}}
|-
|{{plinkt|Gem stall (Port Roberts)|pic=Sapphire}}
|75
|129.5
||[[Sapphire|Cut]] or [[uncut sapphire]]
|[[Port Roberts]]
|2.4 seconds
|194,250<ref name="marketplace-thieving"/>
|class="leagues-global-flag"|{{leagueRegion|None}}
|}`;
const CHESTS = `===Thievable chests===
{| class="wikitable sortable align-center-1"
! colspan=2 |Chest!!{{SCP|Thieving}} Level!![[Experience]]!!Location(s)!!Respawn Time
|-
|{{plinkt|Chest (Underwater)|pic=Glistening tear 5|txt=Underwater Agility and Thieving chest}}||1||4.5||[[Underwater]]||?
|-
|{{plinkt|Chest (nature runes)|pic=Nature rune|txt=Nature rune chest}}{{Refn|Disabled in seasonal modes.|group=t}}||28||25||[[East Ardougne]], [[Pirates' Hideout]], [[Rellekka]]||8 seconds
|-
|{{plinkt|Rusty chest|pic=Bronze cannonball|txt=Rusty pirate chest}}||33||90||[[Dognose Island]], [[Vatrachos Island]]||0 seconds
|-
|{{plinkt|Chest (Dorgesh-Kaan Rich)|pic=Uncut sapphire|txt=Dorgesh-Kaan rich chest}}||78||650||[[Dorgesh-Kaan]]||300 seconds
|}
===Pickable doors===
{| class="wikitable sortable"
!Door!!Level!!Exp.!!Lockpick!!Location
|-
|[[Door (East Ardougne)#North|Door to 10 Coin Chest]]||1||3.2||No||[[East Ardougne]]; the door to the empty house
|-
|[[Door (Ross' House)|Door to Ross's House]]||13||15||No||[[East Ardougne]]; the door to the house with the [[File:Cooking range icon.png]] just south of the north bank
|-
|[[Door (Magic axe hut)|Magic Axe Hut Door]]||23||22.5||Yes||Level 54 [[Wilderness]]; north-east of the [[Ardougne lever]]
|-
|[[Ancient Gate]]||50||10||Yes||[[Shaman Caves]]
|}`;

describe('stalls, chests and doors', () => {
  it('reads stalls with asides, footnotes and stray markup', () => {
    const stalls = parseStalls(STALLS);
    expect(stalls.map((s) => [s.name, s.level, s.xp, s.respawnSeconds, s.xpPerHour])).toEqual([
      ['Veg stall (Port Roberts)', 2, 5, 2.4, 7500],
      ['Bakery stall', 5, 16, 2.4, 13700],
      ['Silk stall (Port Roberts)', 20, 24, 2.4, 36000],
      ['Gem stall (Port Roberts)', 75, 129.5, 2.4, 194250],
    ]);
    expect(stalls[1]).toMatchObject({
      respawnNote: '9.6 seconds in Keldagrim',
      xpPerHourNote: '5,000 in Keldagrim',
      locations: ['East Ardougne', 'Keldagrim', 'Great Kourend', 'Civitas illa Fortis'],
    });
    expect(stalls[2]!.xpPerHourNote).toMatch(/^Theoretical maximum/);
    expect(splitAside('8 seconds')).toEqual({ main: '8 seconds', aside: '' });
    expect(() => parseStalls(STALLS.replace('|7,500 ', '|fast '))).toThrow(/Veg stall/);
  });
  it('reads chests, with an unknown respawn as null', () => {
    const chests = parseChests(CHESTS);
    expect(chests.map((c) => [c.name, c.page, c.respawnSeconds])).toEqual([
      ['Underwater Agility and Thieving chest', 'Chest (Underwater)', null],
      ['Nature rune chest', 'Chest (nature runes)', 8],
      ['Rusty pirate chest', 'Rusty chest', 0],
      ['Dorgesh-Kaan rich chest', 'Chest (Dorgesh-Kaan Rich)', 300],
    ]);
    expect(() => parseChests(CHESTS.replace('8 seconds', 'soon'))).toThrow(/respawn/);
  });
  it('reads doors and their lockpicks', () => {
    const doors = parseDoors(CHESTS);
    expect(doors.map((d) => [d.name, d.page, d.requirements])).toEqual([
      ['Door to 10 Coin Chest', 'Door (East Ardougne)', []],
      ["Door to Ross's House", "Door (Ross' House)", []],
      ['Magic Axe Hut Door', 'Door (Magic axe hut)', ['Lockpick']],
      ['Ancient Gate', 'Ancient Gate', ['Lockpick']],
    ]);
    expect(doors[1]!.locations[0]).toContain('the house with the cooking range just south');
  });

  const RUSTY = `{{Infobox Scenery
|quest = No
|location = [[Vatrachos Island]], [[Dognose Island]]
|leagueRegion = none
}}
The '''rusty chest''' is located on [[Dognose Island|Dognose]] and [[Vatrachos Island]]s requiring level 40 and 46 [[Sailing]] respectively to [[Mooring point|moor]] at.
==Thieving info==
{{Thieving info|name = Rusty chest|level = 33|xp = 90|type = Chest}}`;
  it('reads what a page asks for', () => {
    const rusty = parseChests(CHESTS)[2]!;
    expect(pageRequirements(rusty, RUSTY)).toEqual([
      'Sailing 40 for Dognose Island',
      'Sailing 46 for Vatrachos Island',
    ]);
    expect(() => pageRequirements(rusty, RUSTY.replace('40 and 46', 'some'))).toThrow(/Sailing/);
    expect(
      infoboxQuests(`{{Infobox Scenery
|quest1 = [[The Fremennik Trials]]
|location1 = [[Rellekka]]
|quest2 = [[Throne of Miscellania]]
|location2 = [[Miscellania]], [[Etceteria]]
|quest3 = No
|location3 = [[The Warrens]]
}}`),
    ).toEqual([
      'The Fremennik Trials (Rellekka)',
      'Throne of Miscellania (Miscellania, Etceteria)',
    ]);
    expect(infoboxQuests('|quest = [[Monkey Madness I]]')).toEqual(['Monkey Madness I']);
    expect(infoboxQuests('|quest = No')).toEqual([]);
    expect(parsePortRobertsSailing('|requirement = {{SCP|Sailing|50}}')).toBe(50);
    expect(() => parsePortRobertsSailing('')).toThrow();
    expect(parsePlaceQuests(NPCS).get('Dorgesh-Kaan')).toBe('Death to the Dorgeshuun');
  });
  it('knows what is in the Wilderness', () => {
    expect(wildernessOf('|leagueRegion = Wilderness')).toBe('all');
    expect(wildernessOf('|leagueRegion = Kandarin, Fremennik, Wilderness')).toBe('some');
    expect(wildernessOf('|leagueRegion = Kandarin')).toBe('none');
  });
  it('joins pages, loot and places into rows', () => {
    const parsed = [parseStalls(STALLS)[0]!, parseChests(CHESTS)[3]!, parseDoors(CHESTS)[2]!];
    const pages = new Map(
      parsed.map((p) => [p.page, { title: p.page, text: '|quest = No\n|leagueRegion = none' }]),
    );
    const { rows } = buildSteals(
      parsed,
      pages,
      [drop('Chest (Dorgesh-Kaan Rich)', 'Uncut sapphire', '1', '1/15')],
      ITEMS,
      50,
      parsePlaceQuests(NPCS),
    );
    expect(rows.map((r) => [r.id, r.requirements, r.wilderness, r.loot.length])).toEqual([
      ['stall-veg-stall-port-roberts', ['Sailing 50'], 'none', 0],
      ['chest-dorgesh-kaan-rich-chest', ['Death to the Dorgeshuun'], 'none', 1],
      ['door-magic-axe-hut-door', ['Lockpick'], 'all', 0],
    ]);
  });
});

const roomRows = [
  [21, 60, 40, 40, 20, '4,200'],
  [31, 90, 60, 60, 30, '2,800'],
  [41, 150, 100, 100, 50, '1,600'],
  [51, 215, 140, 140, 70, '950'],
  [61, 300, 200, 200, 100, '800'],
  [71, 450, 300, 300, 150, '750'],
  [81, 675, 450, 450, 225, '650'],
  [91, 825, 550, '{{NA}}', 275, '650'],
] as const;
const runRows = [
  ['21-30', '1/2,100', '1/4,200', '1/4,200'],
  ['31-40', '~1/840', '~1/1,680', '~1/1,680'],
  ['41-50', '~1/410', '~1/820', '~1/820'],
  ['51-60', '~1/220', '~1/301', '~1/440'],
  ['61-70', '~1/142', '~1/172', '~1/284'],
  ['71-80', '~1/103', '~1/118', '~1/206'],
  ['81-90', '~1/78.5', '~1/87', '~1/157'],
  ['91+', '~1/63.5', '~1/69', '~1/126'],
];
const PLUNDER = `==Guide==
The player will appear in the first room, and a timer of five minutes will commence.

===Gameplay===
In each room, the player will first need to disarm a spear trap. It grants 10 Thieving experience when disarmed.

*'''[[Urn (Pyramid Plunder)|Urns]]:''' Every room contains exactly 13 lootable urns (bar the third room, which contains one fewer).

==Experience==
{|class="wikitable"
!Room
!Lvl Req
!Urn<ref group="n">Searching an urn grants as much experience as first checking and then searching one.</ref>
!Chest<ref group="n">No experience is gained from the chest if a [[Scarab swarm]] is found.</ref>
!Door<ref group="n">Experience for opening doors is halved when using a [[lockpick]].</ref>
!Sarcophagus<ref group="n">Sarcophagi grant [[Strength]] experience.</ref>
${roomRows
  .map(
    ([lvl, urn, chest, door, str], i) =>
      `|-\n|'''${i + 1}'''\n|{{SCP|Thieving|${lvl}+}}||${urn}||${chest}||${door}||{{SCP|Strength|${str}}}`,
  )
  .join('\n')}
|}
<references group="n" />

===Experience rates and strategy===
In the most optimal scenario, up to 120,000 [[Thieving]] experience can be gained per hour at level 71, and upwards of 275,000 experience at level 91, accounting for failed searches and the occasional resupply.

* The [[Grand Gold Chest|golden chests]] in room 4 and beyond. With low Thieving, it is advisable to also search chests in earlier rooms.
* All [[Urn (Pyramid Plunder)|urns]] in the second to last and last possible room. A player should save at least 90 seconds for the last room.

==Rewards==
{| class="wikitable sortable align-center-1 align-left-2 align-left-3" style="text-align: right;"
! colspan="2" |Artefact
!Rooms
!Sold for
![[GE]] price
!Difference
|-
|{{plinkt|Ivory comb}}
|1–2
|{{Coins|50}}
|{{Coins|{{GEP|ivory comb}}}}
|{{Coins|50 - {{GEP|ivory comb}}}}
|-
|{{plinkt|Stone statuette}}
|All
|{{Coins|200}}
|{{Coins|{{GEP|stone statuette}}}}
|{{Coins|200 - {{GEP|stone statuette}}}}
|}

===Sceptre===
{|class="wikitable"
!Room
!Lvl Req
!Sarcophagus
!Chest
${roomRows
  .map(([lvl, , , , , o], i) => `|-\n|'''${i + 1}'''\n|{{SCP|Thieving|${lvl}+}}\n|1/${o}\n|1/${o}`)
  .join('\n')}
|}

If the player searches all golden chests as far as their level allows, the cumulative rates are as below.
{| class="wikitable"
|+
!Level
!Cumulative Rate
!Cumulative Rate
(Skipping Room 1-3 
Sarcophagi)
!Chest-only Cumulative Rate
${runRows.map(([l, ...odds]) => `|-\n|'''${l}'''\n${odds.map((o) => `|${o}`).join('\n')}`).join('\n')}
|}

==Collection log==
Pyramid Plunder has a single [[collection log]] item.
{{Sync}}
{{Collection log list|cname1=Pharaoh's sceptre (uncharged)}}
`;

describe('Pyramid Plunder', () => {
  const plunder = { ...STAMP, ...buildPlunder(parsePlunder(PLUNDER), ITEMS) };

  it('reads the rooms with their urns and sceptre odds', () => {
    expect(plunder.rooms).toHaveLength(8);
    expect(plunder.rooms[2]).toEqual({
      room: 3,
      level: 41,
      urns: 12,
      urnXp: 150,
      chestXp: 100,
      doorXp: 100,
      sarcophagusStrengthXp: 50,
      sceptreOneIn: 1600,
    });
    expect(plunder.rooms[7]).toMatchObject({
      level: 91,
      urns: 13,
      doorXp: null,
      sceptreOneIn: 650,
    });
  });
  it('reads the strategy figures', () => {
    expect(plunder).toMatchObject({
      minutesPerRun: 5,
      spearTrapXp: 10,
      chestsFromRoom: 4,
      lastRoomSeconds: 90,
      rates: [
        { level: 71, xpPerHour: 120000 },
        { level: 91, xpPerHour: 275000 },
      ],
    });
  });
  it('reads the odds of a run, open-ended levels included', () => {
    expect(plunder.sceptreRuns[0]).toEqual({
      levelFrom: 21,
      levelTo: 30,
      everything: 2100,
      skipEarlySarcophagi: 4200,
      chestsOnly: 4200,
    });
    expect(plunder.sceptreRuns[7]).toMatchObject({ levelFrom: 91, levelTo: 99, everything: 63.5 });
  });
  it('reads artefacts, and takes the tick id from the collection log', () => {
    expect(plunder.artefacts).toEqual([
      expect.objectContaining({
        id: 'ivory-comb',
        itemId: 9026,
        roomFrom: 1,
        roomTo: 2,
        templetonPrice: 50,
      }),
      expect.objectContaining({ id: 'stone-statuette', itemId: null, roomFrom: 1, roomTo: 8 }),
    ]);
    expect(plunder.unique).toEqual({
      id: 'pharaohs-sceptre',
      name: "Pharaoh's sceptre (uncharged)",
      itemId: 26945,
      wikiPage: "Pharaoh's sceptre",
    });
  });
  it('passes its checks, and throws when the page changes', () => {
    expect(validatePlunder(plunder)).toEqual([]);
    expect(validatePlunder({ ...plunder, rooms: plunder.rooms.slice(1) })).not.toEqual([]);
    expect(() => parsePlunder(PLUNDER.replace('exactly 13', 'many'))).toThrow(/urn count/);
    expect(() => parsePlunder(PLUNDER.replace('!Door<', '!Gate<'))).toThrow(/columns have changed/);
    expect(() =>
      parsePlunder(PLUNDER.replace("cname1=Pharaoh's", "cname1=A|cname2=Pharaoh's")),
    ).toThrow(/2 items/);
  });
});

describe('checks and hub model', () => {
  it('rejects snapshots that are too short', () => {
    expect(validatePickpocketing({ ...STAMP, targets: [], help: [] })).not.toEqual([]);
    expect(validateStalls({ ...STAMP, rows: [] })).toHaveLength(3);
  });
  it('gives empty tabs before the first sync', async () => {
    const hub = await thievingHub(emptyLoaders());
    expect(hub.pickpocketing).toEqual({ syncedAt: null, sources: [], targets: [], help: [] });
    expect(hub.stalls.rows).toEqual([]);
    expect(hub.pyramidPlunder).toMatchObject({ rooms: [], unique: null, spearTrapXp: null });
  });
});
