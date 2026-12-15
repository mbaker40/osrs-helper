/**
 * Runecraft unique tabs: the pure parsers behind `pnpm sync:runecraft` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki responses; no network.
 */
import { describe, expect, it } from 'vitest';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import {
  buildPouches,
  buildRewards,
  buildRunes,
  crossCheckDrops,
  extractFootnotes,
  parseCapacityTable,
  parseMultipleRunes,
  parsePouchTable,
  parseRate,
  parseRewards,
  parseRuneTable,
  plain,
  pouchId,
  runeActionFacts,
  sectionText,
  splitParams,
  validatePouches,
  validateRift,
  validateRunes,
} from '../scripts/lib/runecraft.js';
import { runecraftHub } from '../src/skills/runecraft/index.js';
import type {
  RunecraftPouchesSnapshot,
  RunecraftRiftSnapshot,
  RunecraftRunesSnapshot,
  SkillAction,
} from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

// The Runecraft page, trimmed to a few rows of each table.
const RUNECRAFT = `==Crafting runes==
In the Runecraft skill, magical [[runes]] are crafted.
{| class="wikitable sortable align-center-1 align-center-2 align-right-4"
! rowspan="2" |{{skill clickpic|Runecraft}}<br/>Level
! rowspan="2" colspan="2" |Rune
! rowspan="2" |Exp
! rowspan="2" |Essence<br/>required
! rowspan="2" |GE Price
! colspan="2" |Members?
|-
!Use
!Craft
|-
|1
|{{plinkt|Air rune|txt=Air}}
|5
|[[Rune essence|Normal]]/[[Pure essence|Pure]]
|{{Coins|{{GEP|Air rune}}}}
|{{members|no}}
|{{members|no}}
|-
|6
|{{plinkt|Mist rune|txt=Mist}}
|data-sort-value="8.5"|8&nbsp;/&nbsp;8.5{{Refn|The experience gained from creating this rune changes based on which altar you use to create them. Note a 50% chance of failure, so this is the experience per rune created, not per essence used.|name=VariableXP|group=a}}
|[[Pure essence|Pure]]
|{{Coins|{{GEP|Mist rune}}}}
|{{members|Yes}}
|{{members|Yes}}
|-
|9
|{{plinkt|Earth rune|txt=Earth}}
|6.5
|[[Rune essence|Normal]]/[[Pure essence|Pure]]
|{{Coins|{{GEP|Earth rune}}}}
|{{members|no}}
|{{members|no}}
|-
|10
|{{plinkt|Dust rune|txt=Dust}}
|data-sort-value="9"|8.3&nbsp;/&nbsp;9{{Refn|name=VariableXP|group=a}}
|[[Pure essence|Pure]]
|{{Coins|{{GEP|Dust rune}}}}
|{{members|Yes}}
|{{members|Yes}}
|-
|44
|{{plinkt|Nature rune|txt=Nature}}
|9
|[[Pure essence|Pure]]
|{{Coins|{{GEP|Nature rune}}}}
|{{members|no}}
|{{members|yes}}
|-
|77
|{{plinkt|Blood rune|txt=Blood}}
|10.5
|[[Pure essence|Pure]]
|{{Coins|{{GEP|Blood rune}}}}
|{{members|yes}}
|{{members|yes}}
|-
|77
|{{plinkt|Blood rune|txt=Blood}}<br />([[Kourend]])
|23.8
|[[Dark essence block|Dark]]
|{{Coins|{{GEP|Blood rune}}}}
|{{members|yes}}
|{{members|yes}}
|}
{{Reflist|group=a}}

==Essence==
Any talisman can be fused with a [[tiara]].

==Essence pouches==
{{Main|Essence pouch}}
[[Essence pouch]]es hold varying amounts of essence.

{| class="wikitable align-center-1"
! colspan="2" |Type
!Runecraft Level
!Capacity
!Cumulative capacity
!Uses before decay (approx.)
!Dropped or Obtained by
|-
|{{plinkt|Small pouch}}
|1
|3
|3
|No decay
|[[Abyssal guardian]], [[Abyssal leech|leech]], [[Abyssal walker|walker]], or [[Dark Mage (Abyss)|Dark mage]]
|-
|{{plinkt|Medium pouch}}
|25
|6
|9
|45
|[[Abyssal guardian]], [[Abyssal leech|leech]], [[Abyssal walker|walker]]
|-
|{{plinkt|Large pouch}}
|50
|9
|18
|29
|[[Abyssal guardian]], [[Abyssal leech|leech]], [[Abyssal walker|walker]]
|-
|{{plinkt|Giant pouch}}
|75
|12
|30
|10
|[[Abyssal guardian]], [[Abyssal leech|leech]], [[Abyssal walker|walker]]
|-
|{{plinkt|Colossal pouch}}
|25-85{{note|Capacity varies based on Runecrafting level, ranging from 8 at level 25 to 40 at level 85. It degrades after 320 essence stored, for 8 uses at level 85.}}
|40
|40
|8
|Created using all previous pouches and an [[abyssal needle]]
|}

==Other equipment==
[[File:Raiments of the eye equipped male.png|thumb|120px|Raiments of the Eye]]
==Multiple runes==
As a player's Runecraft level increases, they can make more [[runes]].

{| class="wikitable align-left-2" style="text-align:center;"
|-
! colspan=2 |Rune
!Lvl for 1x
!Lvl for 2x!!Lvl for 3x!!Lvl for 4x!!Lvl for 5x!!Lvl for 6x!!Lvl for 7x!!Lvl for 8x!!Lvl for 9x!!Lvl for 10x
|-
|{{plinkt|Air rune|txt=Air}}
|1||11||22||33||44||55||66||77||88||99
|-
|{{plinkt|Earth rune|txt=Earth}}
|9||26||52||78||104{{efn|
Players can only craft five [[earth runes]] per essence with a base Runecraft level of 99 and a +5 boost from an orange [[spicy stew]]. Earth runes are currently the only runes with a multiple-rune crafting level requirement higher than 99 that is reachable with existing boosts.}}||-||-||-||-||-
|-
|{{plinkt|Nature rune|txt=Nature}}
|44||91||-||-||-||-||-||-||-||-
|}
{{notelist}}

===Runic extracts===
Players can use [[runic extract]]s.
`;

// The "Capacity" section of the Colossal pouch page.
const COLOSSAL = `The '''colossal pouch''' is the largest of the five [[essence pouch]]es.

==Capacity==
The maximum essence held by the pouch scales with the player's base Runecraft level.<ref>{{PlainCiteNews|url=https://secure.runescape.com/m=news/guardians-of-the-rift-changes-out-now?oldschool=1|title=Guardians of the Rift Changes Out Now!|newsdate=November 13, 2024}}</ref>

{| class="wikitable" style="text-align:center"
! colspan="1"|Runecraft level
!Capacity
!Full uses before decay
|-
|25
|8
|40
|-
|50
|16
|20
|-
|75
|27
|11
|-
|85
|40
|8
|}

==Degrading==
The pouch [[Degradation|degrades]] based on essence stored.
`;

// The Rewards Guardian page, trimmed to a few lines of each table.
const REWARDS = `The '''Rewards Guardian''' is a rift guardian.<ref>Based upon receiving an average of 15 pearls per successful roll, with a 1/7 chance.</ref>

==Rewards==
{{DropLogProject|jagex=yes}}

{{Average drop value|mob=Rewards Guardian|killname=search}}

===Rare reward table===
''The rare reward table is rolled separately from the main reward table.''

{{DropsTableHead}}
{{DropsLineReward|name=Atlax's diary|quantity=1|rarity=1/20|Raritynotes={{efn|name=unique|Only rolled if the player hasn't received one before.}}}}
{{DropsLineReward|name=Catalytic talisman|quantity=1|rarity=1/200}}
{{DropsLineReward|name=Abyssal needle|quantity=1|rarity=1/300|Raritynotes={{efn|name=unique}}}}
{{DropsLineReward|name=Abyssal red dye|quantity=1|rarity=1/1200|Raritynotes={{efn|name=dye|There is a 1/400 chance of receiving a dye, and each can be exchanged for other colours by speaking to [[Apprentice Felix]].}}}}
{{DropsLineReward|name=Abyssal green dye|quantity=1|rarity=1/1200|Raritynotes={{efn|name=dye}}}}
{{DropsLineReward|name=Abyssal blue dye|quantity=1|rarity=1/1200|Raritynotes={{efn|name=dye}}}}
{{DropsTableBottom}}
{{notelist}}

===Essence pouches===
''There is a 15/140 chance of receiving a pouch that the player does not own. Pouches are prepacked with 2, 4, 6, or 8 [[pure essence]] in proportion to its size.''

{{DropsTableHead}}
{{DropsLineReward|name=Large pouch|bucketname=Large pouch#New|quantity=1|rarity=15/140}}
{{DropsTableBottom}}

===Runes===
''If the player does not have the Runecraft level to craft a given rune, the quantity is lowered if received.''
<!--The formula for quantities tries to scale it exponentially.

if rc lvl < required lvl:
min = base amount / 10 -->
{{DropsTableHead}}
{{DropsLineReward|name=Air rune|quantity=400-500|rarity=4/140|altrarity=4/125|raritynotes={{Refn|The drop rates are increased if players own all [[essence pouch]]es or a [[colossal pouch]].|name=pouch|group=d}}}}
{{DropsLineReward|name=Blood rune|quantity=5-120|rarity=10/140|altrarity=10/125|raritynotes={{NamedRef|pouch|group=d}}}}
{{DropsTableBottom}}
{{Reflist|group=d}}

===Talismans===
''There is a 16/140 chance of rolling the talisman drop table, or 16/125 if players own all [[essence pouch]]es or a [[colossal pouch]].''
{{DropsTableHead}}
{{DropsLineReward|name=Law talisman|quantity=1|rarity=16/4900|altrarity=16/4375|raritynotes={{NamedRef|pouch|group=d}}<ref group=d>If the player has not completed [[Troll Stronghold]], this drop will be replaced with an [[air talisman]].</ref>}}
{{DropsLineReward|name=Death talisman|quantity=1 (noted)|rarity=16/4900|altrarity=16/4375|raritynotes={{NamedRef|pouch|group=d}}}}
{{DropsTableBottom}}

===Tertiary===
{{DropsTableHead}}
{{DropsLineReward|name=Abyssal protector|quantity=1|rarity=1/4000}}
{{DropsTableBottom}}

==Products==
{{Uses facility list|Rewards Guardian}}
`;

// dropsline bucket rows for the lines above, as the API returns them (drop_json trimmed).
const dropRow = (item: string, rarity: string) => ({
  page_name: 'Rewards Guardian',
  item_name: item,
  drop_json: JSON.stringify({ Rarity: rarity, 'Drop Quantity': '1', 'Dropped item': item }),
});
const DROPS = [
  dropRow("Atlax's diary", '1/20'),
  dropRow('Catalytic talisman', '1/200'),
  dropRow('Abyssal needle', '1/300'),
  dropRow('Abyssal red dye', '1/1,200'),
  dropRow('Abyssal green dye', '1/1,200'),
  dropRow('Abyssal blue dye', '1/1,200'),
  dropRow('Large pouch#New', '15/140'),
  dropRow('Air rune', '4/140'),
  dropRow('Blood rune', '10/140'),
  dropRow('Law talisman', '16/4,900'),
  dropRow('Death talisman', '16/4,900'),
  dropRow('Abyssal protector', '1/4,000'),
];

const action = (
  name: string,
  inputs: string[],
  facility: string,
  quantity = 1,
  source: SkillAction['source'] = 'recipe',
): SkillAction => ({
  id: name,
  name,
  category: 'Regular',
  level: 1,
  xp: 5,
  members: true,
  ticks: 1,
  inputs: inputs.map((item) => ({ item, itemId: null, quantity: 1 })),
  outputs: [{ item: name, itemId: null, quantity }],
  tools: [],
  facilities: facility ? [facility] : [],
  otherSkills: [],
  source,
  wikiPage: name,
});
// Shaped like actions.json: essence variants, a core, an extract, a calculator row.
const ACTIONS: SkillAction[] = [
  action('Air rune', ['Rune essence'], 'Air Altar'),
  action('Air rune', ['Pure essence'], 'Air Altar'),
  action('Air rune', ['Pure essence', 'Warped extract'], 'Air Altar', 256),
  action('Earth rune', ['Pure essence'], 'Earth Altar'),
  action('Earth rune', ['Daeyalt essence'], '', 1, 'calc'),
  {
    ...action('Mist rune', ['Pure essence', 'Water rune', 'Water talisman'], 'Air Altar'),
    name: 'Mist rune (Air Altar)',
  },
  {
    ...action('Mist rune', ['Pure essence', 'Air rune', 'Air talisman'], 'Water Altar'),
    name: 'Mist rune (Water Altar)',
  },
  action('Dust rune', ['Pure essence', 'Earth rune', 'Earth talisman'], 'Air Altar'),
  action('Nature rune', ['Pure essence'], 'Nature Altar'),
  action('Blood rune', ['Pure essence'], 'Blood Altar'),
  action('Blood rune', ['Dark essence fragments'], 'Blood Altar (Kourend)'),
  action('Mind rune', ['Mind core'], 'Mind Altar', 11),
];

const ITEMS = buildItemIndex([
  { id: 556, name: 'Air rune' },
  { id: 557, name: 'Earth rune' },
  { id: 561, name: 'Nature rune', members: true },
  { id: 565, name: 'Blood rune', members: true },
  { id: 1436, name: 'Rune essence' },
  { id: 7936, name: 'Pure essence', members: true },
  { id: 26798, name: 'Catalytic talisman', members: true },
]);

const NOW = '2026-12-15T00:00:00.000Z';

describe('wikitext helpers', () => {
  it('splits template parameters outside nested templates and links', () => {
    expect(splitParams('a|b={{c|d}}|[[e|f]]|g')).toEqual(['a', 'b={{c|d}}', '[[e|f]]', 'g']);
  });

  it('renders item links, wiki links, breaks and non-breaking spaces as words', () => {
    expect(plain("{{plinkt|Air rune|txt=Air}}<br />([[Kourend]]) 8&nbsp;/&nbsp;8.5 ''x''")).toBe(
      'Air (Kourend) 8 / 8.5 x',
    );
    expect(plain('[[Abyssal leech|leech]], or [[Dark Mage (Abyss)|Dark mage]]')).toBe(
      'leech, or Dark mage',
    );
  });

  it('cuts a section at the next heading of the same or a higher level', () => {
    expect(sectionText(RUNECRAFT, 'Multiple runes')).toContain('Lvl for 2x');
    // A deeper heading belongs to the section; the next one of the same level ends it.
    expect(sectionText(RUNECRAFT, 'Multiple runes')).toContain('runic extract');
    expect(sectionText(RUNECRAFT, 'Essence')).toBe('Any talisman can be fused with a [[tiara]].\n');
    expect(sectionText(REWARDS, 'Rewards')).toContain('===Tertiary===');
    expect(sectionText(REWARDS, 'Rewards')).not.toContain('Uses facility list');
    expect(sectionText(RUNECRAFT, 'No such heading')).toBeNull();
  });

  it('lifts footnotes out and gives a named reference its definition', () => {
    const f = extractFootnotes(
      'a{{efn|name=dye|One [[x|roll]].}} b{{efn|name=dye}} c{{NamedRef|dye|group=d}} d<ref group=d>Two.</ref>',
    );
    expect(f.text).not.toMatch(/efn|NamedRef|ref/);
    expect(f.notes).toEqual([
      { name: 'dye', text: 'One roll.' },
      { name: 'dye', text: 'One roll.' },
      { name: 'dye', text: 'One roll.' },
      { name: null, text: 'Two.' },
    ]);
  });
});

describe('rune table', () => {
  const rows = parseRuneTable(RUNECRAFT);

  it('reads level, XP, essence and the craft members flag', () => {
    expect(rows).toHaveLength(7);
    expect(rows[0]).toEqual({
      name: 'Air rune',
      variant: null,
      level: 1,
      xpLow: 5,
      xpHigh: 5,
      members: false,
      essence: ['Rune essence', 'Pure essence'],
      note: '',
    });
    // Usable by free players, craftable only by members.
    expect(rows.find((r) => r.name === 'Nature rune')).toMatchObject({ level: 44, members: true });
  });

  it('reads the XP range and the shared footnote of combination runes', () => {
    const mist = rows.find((r) => r.name === 'Mist rune')!;
    const dust = rows.find((r) => r.name === 'Dust rune')!;
    expect(mist).toMatchObject({ xpLow: 8, xpHigh: 8.5, essence: ['Pure essence'] });
    expect(dust).toMatchObject({ xpLow: 8.3, xpHigh: 9 });
    expect(mist.note).toMatch(/^The experience gained .* not per essence used\.$/);
    expect(dust.note).toBe(mist.note);
  });

  it('keeps the second row of a rune apart by its qualifier', () => {
    expect(rows.filter((r) => r.name === 'Blood rune')).toMatchObject([
      { variant: null, xpHigh: 10.5, essence: ['Pure essence'] },
      { variant: 'Kourend', xpHigh: 23.8, essence: ['Dark essence block'] },
    ]);
  });

  it('fails loudly when the table loses a column', () => {
    expect(() => parseRuneTable(RUNECRAFT.replace('! rowspan="2" |Exp\n', ''))).toThrow(/column/);
    expect(() => parseRuneTable('==Crafting runes==\nNo table here.')).toThrow(/No table/);
  });
});

describe('multiple runes table', () => {
  const rows = parseMultipleRunes(RUNECRAFT);

  it('reads one level per multiplier and stops at the dashes', () => {
    expect(rows.map((r) => r.name)).toEqual(['Air rune', 'Earth rune', 'Nature rune']);
    expect(rows[0]!.levels).toEqual([1, 11, 22, 33, 44, 55, 66, 77, 88, 99]);
    expect(rows[2]!.levels).toEqual([44, 91]);
  });

  it('keeps a level above 99 with its footnote', () => {
    expect(rows[1]!.levels).toEqual([9, 26, 52, 78, 104]);
    expect(rows[1]!.note).toMatch(/^Players can only craft five earth runes .* existing boosts\.$/);
  });
});

describe('runes snapshot', () => {
  const built = buildRunes(
    parseRuneTable(RUNECRAFT),
    parseMultipleRunes(RUNECRAFT),
    ACTIONS,
    ITEMS,
  );
  const rune = (id: string) => built.runes.find((r) => r.id === id)!;

  it('takes altars and other inputs from actions.json, ignoring bulk recipes', () => {
    expect(runeActionFacts(ACTIONS, 'Air rune', null)).toEqual({
      altars: ['Air Altar'],
      alsoUses: [],
    });
    expect(runeActionFacts(ACTIONS, 'Mist rune', null)).toEqual({
      altars: ['Air Altar', 'Water Altar'],
      alsoUses: ['Air rune', 'Air talisman', 'Water rune', 'Water talisman'],
    });
    // A core makes 11 runes: not a per-essence recipe.
    expect(runeActionFacts(ACTIONS, 'Mind rune', null).altars).toEqual([]);
  });

  it('gives each row of a rune only its own altar', () => {
    expect(rune('blood-rune').altars).toEqual(['Blood Altar']);
    expect(rune('blood-rune-kourend').altars).toEqual(['Blood Altar (Kourend)']);
  });

  it('joins the multiple-rune levels, and gives one level to runes the table omits', () => {
    expect(rune('air-rune')).toMatchObject({ itemId: 556, level: 1 });
    expect(rune('air-rune').multipleLevels[1]).toBe(11);
    expect(rune('nature-rune').multipleLevels).toEqual([44, 91]);
    expect(rune('blood-rune').multipleLevels).toEqual([77]);
    expect(rune('blood-rune-kourend').multipleLevels).toEqual([77]);
    expect(rune('mist-rune').multipleLevels).toEqual([6]);
    expect(rune('earth-rune').note).toContain('spicy stew');
    expect(built.unmatched).toEqual([]);
  });

  it('lists every essence with its GE id', () => {
    expect(built.essences).toEqual([
      { name: 'Dark essence block', itemId: null },
      { name: 'Pure essence', itemId: 7936 },
      { name: 'Rune essence', itemId: 1436 },
    ]);
  });

  it('validates the snapshot', () => {
    const snapshot: RunecraftRunesSnapshot = {
      skill: 'runecraft',
      syncedAt: NOW,
      sources: [],
      essences: built.essences,
      runes: built.runes,
    };
    // The trimmed fixture is short of the real table, and nothing else is wrong with it.
    expect(validateRunes(snapshot)).toEqual([
      'only 7 runes; the rune table lists more',
      'fewer than 10 runes have multiple-rune levels',
    ]);
    const broken = {
      ...snapshot,
      runes: [{ ...rune('air-rune'), altars: [], multipleLevels: [2, 11] }],
    };
    expect(validateRunes(broken).join('\n')).toMatch(/no altar[\s\S]*1x level 2 differs/);
  });
});

describe('pouches', () => {
  const table = parsePouchTable(RUNECRAFT);
  const steps = new Map([['Colossal pouch', parseCapacityTable(COLOSSAL)]]);
  const pouches = buildPouches(table, steps);
  const snapshot = (rows = pouches): RunecraftPouchesSnapshot => ({
    skill: 'runecraft',
    syncedAt: NOW,
    sources: [],
    pouches: rows,
  });

  it('reads level, capacity and the plain-text columns', () => {
    expect(table.map((p) => [p.name, p.level, p.capacity, p.cumulativeCapacity])).toEqual([
      ['Small pouch', 1, 3, 3],
      ['Medium pouch', 25, 6, 9],
      ['Large pouch', 50, 9, 18],
      ['Giant pouch', 75, 12, 30],
      ['Colossal pouch', 25, 40, 40],
    ]);
    expect(table[0]).toMatchObject({
      levelMax: null,
      usesBeforeDecay: 'No decay',
      obtainedBy: 'Abyssal guardian, leech, walker, or Dark mage',
      note: '',
    });
  });

  it('reads the colossal pouch level range and its note', () => {
    expect(table[4]).toMatchObject({ level: 25, levelMax: 85, usesBeforeDecay: '8' });
    expect(table[4]!.note).toMatch(/^Capacity varies .* 8 at level 25 to 40 at level 85\./);
  });

  it('reads the capacity steps from the pouch page', () => {
    expect(steps.get('Colossal pouch')).toEqual([
      { level: 25, capacity: 8 },
      { level: 50, capacity: 16 },
      { level: 75, capacity: 27 },
      { level: 85, capacity: 40 },
    ]);
  });

  it('gives stable tick ids and marks the pouch that replaces the others', () => {
    expect(pouchId('Small pouch')).toBe('pouch-small');
    expect(pouches.map((p) => p.id)).toEqual([
      'pouch-small',
      'pouch-medium',
      'pouch-large',
      'pouch-giant',
      'pouch-colossal',
    ]);
    expect(pouches.map((p) => p.replacesPrevious)).toEqual([false, false, false, false, true]);
    expect(pouches[2]!.capacityByLevel).toEqual([{ level: 50, capacity: 9 }]);
    expect(pouches[4]!.capacityByLevel).toHaveLength(4);
  });

  it('needs a capacity table for a pouch with a level range', () => {
    expect(() => buildPouches(table, new Map())).toThrow(/Colossal pouch.*no capacity table/);
  });

  it('validates the snapshot against the table and its note', () => {
    expect(validatePouches(snapshot())).toEqual([]);
    const wrongSteps = pouches.map((p) =>
      p.id === 'pouch-colossal'
        ? { ...p, capacityByLevel: [{ level: 25, capacity: 10 }, ...p.capacityByLevel.slice(1)] }
        : p,
    );
    expect(validatePouches(snapshot(wrongSteps)).join('\n')).toContain('note says 8 at level 25');
    const wrongSum = pouches.map((p) =>
      p.id === 'pouch-large' ? { ...p, cumulativeCapacity: 20 } : p,
    );
    expect(validatePouches(snapshot(wrongSum)).join('\n')).toContain('expected 18');
  });
});

describe('Rewards Guardian', () => {
  const parsed = parseRewards(REWARDS);
  const rewards = buildRewards(parsed, ITEMS);
  const reward = (id: string) => rewards.find((r) => r.id === id)!;
  const snapshot = (): RunecraftRiftSnapshot => ({
    skill: 'runecraft',
    syncedAt: NOW,
    sources: [],
    sections: parsed.sections,
    rewards,
  });

  it('parses rates with and without thousands separators', () => {
    expect(parseRate('1/300')).toEqual({ num: 1, den: 300 });
    expect(parseRate('48/4,900')).toEqual({ num: 48, den: 4900 });
    expect(parseRate('Always')).toBeNull();
    expect(parseRate('3/2')).toBeNull();
  });

  it('reads the headings, their notes and which are unique', () => {
    expect(parsed.sections).toEqual([
      {
        name: 'Rare reward table',
        note: 'The rare reward table is rolled separately from the main reward table.',
        unique: true,
      },
      {
        name: 'Essence pouches',
        note: 'There is a 15/140 chance of receiving a pouch that the player does not own. Pouches are prepacked with 2, 4, 6, or 8 pure essence in proportion to its size.',
        unique: false,
      },
      {
        name: 'Runes',
        note: 'If the player does not have the Runecraft level to craft a given rune, the quantity is lowered if received.',
        unique: false,
      },
      {
        name: 'Talismans',
        note: 'There is a 16/140 chance of rolling the talisman drop table, or 16/125 if players own all essence pouches or a colossal pouch.',
        unique: false,
      },
      { name: 'Tertiary', note: '', unique: true },
    ]);
  });

  it('takes uniques from the headings, not from a list of items', () => {
    expect(rewards.filter((r) => r.unique).map((r) => r.name)).toEqual([
      "Atlax's diary",
      'Catalytic talisman',
      'Abyssal needle',
      'Abyssal red dye',
      'Abyssal green dye',
      'Abyssal blue dye',
      'Abyssal protector',
    ]);
    expect(parseRewards(REWARDS, ['Runes']).rewards.filter((r) => r.unique)).toHaveLength(2);
  });

  it('reads rate, quantity and tick id', () => {
    expect(reward('rift-abyssal-needle')).toMatchObject({
      section: 'Rare reward table',
      rarity: { num: 1, den: 300 },
      altRarity: null,
      quantityMin: 1,
      quantityMax: 1,
      noted: false,
      itemId: null,
    });
    expect(reward('rift-atlaxs-diary').rarity).toEqual({ num: 1, den: 20 });
    expect(reward('rift-catalytic-talisman').itemId).toBe(26798);
    expect(reward('rift-air-rune')).toMatchObject({
      quantityMin: 400,
      quantityMax: 500,
      rarity: { num: 4, den: 140 },
      altRarity: { num: 4, den: 125 },
      itemId: 556,
    });
    expect(reward('rift-death-talisman')).toMatchObject({ quantityMax: 1, noted: true });
    expect(reward('rift-abyssal-protector').rarity).toEqual({ num: 1, den: 4000 });
  });

  it('resolves footnotes, including ones defined on an earlier line', () => {
    const once = "Only rolled if the player hasn't received one before.";
    expect(reward('rift-atlaxs-diary').notes).toEqual([once]);
    expect(reward('rift-abyssal-needle').notes).toEqual([once]);
    expect(reward('rift-blood-rune').notes).toEqual([
      'The drop rates are increased if players own all essence pouches or a colossal pouch.',
    ]);
    expect(reward('rift-law-talisman').notes[1]).toBe(
      'If the player has not completed Troll Stronghold, this drop will be replaced with an air talisman.',
    );
    expect(reward('rift-catalytic-talisman').notes).toEqual([]);
  });

  it('groups lines whose rates add up to the one rate their footnote states', () => {
    expect(rewards.filter((r) => r.exclusiveGroup).map((r) => [r.name, r.exclusiveGroup])).toEqual([
      ['Abyssal red dye', 'dye'],
      ['Abyssal green dye', 'dye'],
      ['Abyssal blue dye', 'dye'],
    ]);
    // The diary and the needle share a footnote too, but it states no combined rate.
    expect(reward('rift-abyssal-needle').exclusiveGroup).toBeNull();
    // Two dyes at 1/1200 do not add up to 1/400: no group.
    const twoDyes = REWARDS.replace(/\{\{DropsLineReward\|name=Abyssal blue dye[^\n]*\n/, '');
    expect(parseRewards(twoDyes).rewards.some((r) => r.exclusiveGroup)).toBe(false);
  });

  it('fails on a line it cannot read', () => {
    expect(() => parseRewards(REWARDS.replace('rarity=1/300', 'rarity=Rare'))).toThrow(
      /cannot read/,
    );
  });

  it('cross-checks names and rates against the dropsline bucket', () => {
    expect(crossCheckDrops(parsed.rewards, DROPS)).toEqual([]);
    expect(crossCheckDrops(parsed.rewards, DROPS.slice(1)).join('\n')).toMatch(
      /page has 12 reward lines, the dropsline bucket 11[\s\S]*Atlax's diary: not in the dropsline bucket/,
    );
    const changed = DROPS.map((d) =>
      d.item_name === 'Abyssal needle' ? dropRow('Abyssal needle', '1/250') : d,
    );
    expect(crossCheckDrops(parsed.rewards, changed)).toEqual([
      'Abyssal needle: page says 1/300, bucket 1/250',
    ]);
  });

  it('validates the snapshot', () => {
    // The trimmed fixture is short of the real table, and nothing else is wrong with it.
    expect(validateRift(snapshot())).toEqual(['only 12 rewards; the page lists more']);
    expect(validateRift(snapshot(), ['Rare reward table', 'Pets']).join('\n')).toContain(
      'no rewards under the "Pets" heading',
    );
  });
});

describe('runecraftHub', () => {
  it('answers with empty lists before the sync has run', async () => {
    expect(await runecraftHub(emptyLoaders())).toEqual({
      runes: { syncedAt: null, sources: [], essences: [], runes: [] },
      pouches: { syncedAt: null, sources: [], pouches: [] },
      rift: { syncedAt: null, sources: [], sections: [], rewards: [] },
    });
  });

  it('adds wiki links to snapshot rows', async () => {
    const built = buildRunes(
      parseRuneTable(RUNECRAFT),
      parseMultipleRunes(RUNECRAFT),
      ACTIONS,
      ITEMS,
    );
    const parsed = parseRewards(REWARDS);
    const hub = await runecraftHub(
      emptyLoaders({
        loadRunecraftRunes: () => ({
          skill: 'runecraft',
          syncedAt: NOW,
          sources: [{ label: 'x', url: 'https://example.org/' }],
          essences: built.essences,
          runes: built.runes,
        }),
        loadRunecraftPouches: () => ({
          skill: 'runecraft',
          syncedAt: NOW,
          sources: [],
          pouches: buildPouches(
            parsePouchTable(RUNECRAFT),
            new Map([['Colossal pouch', parseCapacityTable(COLOSSAL)]]),
          ),
        }),
        loadRunecraftRift: () => ({
          skill: 'runecraft',
          syncedAt: NOW,
          sources: [],
          sections: parsed.sections,
          rewards: buildRewards(parsed, ITEMS),
        }),
      }),
    );
    expect(hub.runes.syncedAt).toBe(NOW);
    expect(hub.runes.runes[0]).toMatchObject({
      id: 'air-rune',
      wikiUrl: 'https://oldschool.runescape.wiki/w/Air_rune',
    });
    expect(hub.pouches.pouches[4]).toMatchObject({
      id: 'pouch-colossal',
      wikiUrl: 'https://oldschool.runescape.wiki/w/Colossal_pouch',
    });
    expect(hub.rift.rewards[0]).toMatchObject({
      id: 'rift-atlaxs-diary',
      wikiUrl: "https://oldschool.runescape.wiki/w/Atlax's_diary",
    });
  });
});
