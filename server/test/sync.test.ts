/**
 * Pure parsing/normalising functions behind the sync scripts. Fixtures are trimmed copies of
 * real OSRS Wiki responses; nothing here touches the network.
 */
import { describe, expect, it } from 'vitest';
import {
  hubVariant,
  mergeActions,
  parseCalcModule,
  parseRecipeRow,
  validateActionsSnapshot,
  type RecipeDraft,
} from '../scripts/lib/actions.js';
import { parseDiaryPage } from '../scripts/lib/diaries.js';
import { evalLuaModule } from '../scripts/lib/lua.js';
import {
  buildMoneyMakers,
  parseMoneyMaker,
  parseScpSkills,
  parseSkillCategory,
} from '../scripts/lib/moneymakers.js';
import { buildItemIndex, parseNumber, slugify, toSkillId } from '../scripts/lib/normalize.js';
import {
  buildQuests,
  parseBucketRequirements,
  parseQuestBucket,
  parseQuestPage,
  parseQuestReqs,
  parseQuestXpTables,
} from '../scripts/lib/quests.js';
import { mergeSyncedAt, serialize } from '../scripts/lib/snapshot.js';
import { bucketQuery, bucketUrl, rawPageUrl } from '../scripts/lib/wiki.js';
import type { ActionsSnapshot } from '../src/snapshots/types.js';

const items = buildItemIndex([
  { id: 91, name: 'Guam potion (unf)', members: true },
  { id: 221, name: 'Eye of newt', members: false },
  { id: 121, name: 'Attack potion(3)', members: true },
  { id: 436, name: 'Copper ore', members: false },
  { id: 7936, name: 'Pure essence', members: true },
  { id: 561, name: 'Nature rune', members: false },
  { id: 2552, name: 'Ring of dueling(8)', members: true },
]);

const ATTACK_POTION = {
  page_name: 'Attack potion',
  uses_material: ['Guam potion (unf)', 'Eye of newt'],
  uses_skill: ['Herblore'],
  production_json:
    '{"ticks":"2","materials":[{"quantity":"1","name":"Guam potion (unf)","image":"Guam potion (unf).png"},{"quantity":"1","name":"Eye of newt","image":"Eye of newt.png"}],"skills":[{"experience":"25","level":"3","name":"Herblore","boostable":"Yes"}],"members":true,"output":{"cost":165,"quantity":"1","name":"Attack potion(3)","image":"Attack potion(3).png"}}',
  uses_facility: [''],
  uses_tool: [''],
  is_members_only: '',
};
const ADAMANT_KEEL = {
  page_name: 'Adamant keel',
  uses_material: ['Adamant keel parts', 'Lead bar'],
  uses_skill: ['Sailing', 'Construction'],
  production_json:
    '{"ticks":"5","materials":[{"quantity":"10","name":"Adamant keel parts","image":"Adamant keel parts.png"},{"quantity":"5","name":"Lead bar","image":"Lead bar.png"}],"facilities":"Boat schematics","skills":[{"experience":"0","level":"66","name":"Sailing","boostable":"Yes"},{"experience":"1,761","level":"62","name":"Construction","boostable":"Yes"}],"members":true,"output":{"cost":0,"quantity":"1","name":"Adamant keel","subtxt":"Skiff","image":"Adamant keel icon.png"}}',
  uses_facility: ['Boat schematics'],
  uses_tool: [''],
  is_members_only: '',
};
// Skilling-node rows: no ticks/members/output, tools and facilities as wikitext.
const COPPER_ITEM_PAGE = {
  page_name: 'Copper ore',
  uses_skill: ['Mining', '', '', '', ''],
  uses_facility: ['Copper rocks'],
  uses_tool: ['Pickaxe'],
  production_json:
    '{"name":"Copper Rock","materials":[],"tools":"[[Pickaxe]]","skills":[{"experience":"17.5","level":"1","name":"Mining","boostable":""}],"facilities":"[[Copper rocks]]","output":""}',
};
const COPPER_ROCK_PAGE = {
  page_name: 'Copper rocks',
  uses_skill: ['Mining', '', '', '', ''],
  uses_tool: ['Pickaxe'],
  production_json:
    '{"name":"Copper rocks","materials":[],"tools":"[[Pickaxe]]","skills":[{"experience":"17.5","level":"1","name":"Mining","boostable":""}],"facilities":"","output":""}',
};
const withSkill = (level: string, experience: string) => ({
  page_name: 'Gem rocks',
  uses_skill: ['Mining'],
  production_json: JSON.stringify({
    name: 'Gem rocks',
    materials: [],
    skills: [{ experience, level, name: 'Mining', boostable: '' }],
    output: '',
  }),
});

const MINING_CALC = `return {
	{   
    	name = 'Copper ore',
        level = 1,
        xp = 17.5,
        members = 'No',
        type = 'Regular'
    }, {   
    	name = 'Stardust',
    	title = 'Stardust (free-to-play)',
        level = 10,
        xp = 16,
        members = 'No',
        type = 'Other'
    },
    --- Shipwreck Salvaging
    {
    	name = 'Fisherman\\'s shipwreck',
    	level = 15,
    	xp = 15.5, --- 10 + 5.5
    	type = 'Salvaging'
    }, {
        name = 'Steel bar',
        level = 30,
        xp = 17.5,
        materials = {
            { name = 'Iron ore', quantity = 1 },
            { name = 'Ring of forging', quantity = 1/140 }
        },
        outputQuantity = 2,
        members = 'Yes',
        type = 'Smelting'
    }
}`;

describe('normalize', () => {
  it('parses wiki numbers and rejects everything else', () => {
    expect(parseNumber('1,761')).toBe(1761);
    expect(parseNumber('17.5')).toBe(17.5);
    expect(parseNumber(54)).toBe(54);
    for (const bad of [
      'Varies',
      '?',
      'na',
      '',
      '25–75',
      '50-75',
      '2 * damage',
      '70+',
      null,
      undefined,
    ]) {
      expect(parseNumber(bad)).toBeNull();
    }
  });

  it('maps skill names and slugs', () => {
    expect(toSkillId('Runecraft')).toBe('runecraft');
    expect(toSkillId(' Hitpoints ')).toBe('hitpoints');
    expect(toSkillId('Quest point')).toBeNull();
    expect(toSkillId('Combat')).toBeNull();
    expect(slugify('Weapon poison(+)')).toBe('weapon-poison-plus');
    expect(slugify("Fisherman's shipwreck (Salvaging/Sorting)")).toBe(
      'fishermans-shipwreck-salvaging-sorting',
    );
  });
});

describe('wiki url builders', () => {
  it('builds bucket and raw urls', () => {
    const q = bucketQuery('recipe', ['page_name', 'uses_skill'], ['uses_skill', 'Mining']);
    expect(q).toBe(
      "bucket('recipe').select('page_name','uses_skill').where('uses_skill','Mining')",
    );
    expect(bucketUrl(`${q}.limit(5000).offset(0).run()`)).toContain(
      'api.php?action=bucket&format=json&query=bucket(',
    );
    expect(rawPageUrl('Module:Skill calc/Mining')).toBe(
      'https://oldschool.runescape.wiki/w/Module:Skill_calc/Mining?action=raw',
    );
    expect(rawPageUrl('Module:Questreq/data')).toBe(
      'https://oldschool.runescape.wiki/w/Module:Questreq/data?action=raw',
    );
  });
});

describe('lua evaluation', () => {
  it('evaluates calc modules: comments, escapes, arithmetic', () => {
    const { rows, skipped } = parseCalcModule(evalLuaModule(MINING_CALC));
    expect(skipped).toEqual([]);
    expect(rows.map((r) => r.name)).toEqual([
      'Copper ore',
      'Stardust',
      "Fisherman's shipwreck",
      'Steel bar',
    ]);
    expect(rows[1]).toMatchObject({
      title: 'Stardust (free-to-play)',
      level: 10,
      xp: 16,
      members: false,
      type: 'Other',
    });
    expect(rows[2]!.members).toBe(true); // `members` omitted in the module
    expect(rows[3]!.materials[1]).toEqual({ name: 'Ring of forging', quantity: 1 / 140 });
    expect(rows[3]!.outputQuantity).toBe(2);
  });

  it('evaluates `local t = {...} return t` with block comments and string keys', () => {
    const v = evalLuaModule(
      "--[[ doc\n ['x'] = {} --]]\nlocal t = { ['A b'] = { ['quests'] = {}, ['skills'] = { {'Mining', 40, 'boostable'} } } }\nreturn t",
    );
    expect(v).toEqual({ 'A b': { quests: [], skills: [['Mining', 40, 'boostable']] } });
  });

  it('has no standard library and reports errors', () => {
    expect(() => evalLuaModule('return os.time()')).toThrow(/Lua runtime error/);
    expect(() => evalLuaModule('return {')).toThrow(/Lua syntax error/);
    expect(() => parseCalcModule(evalLuaModule('return 5'))).toThrow();
  });
});

describe('recipe rows', () => {
  it('parses a potion recipe', () => {
    const p = parseRecipeRow(ATTACK_POTION, 'herblore');
    expect(p).toEqual({
      ok: true,
      value: {
        name: 'Attack potion(3)',
        wikiPage: 'Attack potion',
        level: 3,
        xp: 25,
        members: true,
        ticks: 2,
        inputs: [
          { name: 'Guam potion (unf)', quantity: 1 },
          { name: 'Eye of newt', quantity: 1 },
        ],
        output: { name: 'Attack potion(3)', quantity: 1 },
        tools: [],
        facilities: [],
        otherSkills: [],
        matchNames: ['Attack potion(3)', 'Attack potion'],
      },
    });
  });

  it('reads the row from the point of view of the requested skill', () => {
    const sailing = parseRecipeRow(ADAMANT_KEEL, 'sailing');
    expect(sailing.ok && sailing.value).toMatchObject({
      name: 'Adamant keel (Skiff)',
      level: 66,
      xp: 0,
      facilities: ['Boat schematics'],
      otherSkills: [{ skill: 'construction', level: 62, xp: 1761 }],
    });
    const con = parseRecipeRow(ADAMANT_KEEL, 'construction');
    expect(con.ok && con.value).toMatchObject({
      level: 62,
      xp: 1761,
      otherSkills: [{ skill: 'sailing', level: 66, xp: 0 }],
    });
    expect(parseRecipeRow(ADAMANT_KEEL, 'mining')).toEqual({
      ok: false,
      reason: 'skill not in production_json.skills',
    });
  });

  it('handles skilling-node rows, varying xp and unusable levels', () => {
    const node = parseRecipeRow(COPPER_ITEM_PAGE, 'mining');
    expect(node.ok && node.value).toMatchObject({
      name: 'Copper Rock',
      members: null,
      ticks: null,
      output: null,
      tools: ['Pickaxe'],
      facilities: ['Copper rocks'],
      xp: 17.5,
    });
    const varies = parseRecipeRow(withSkill('50', 'Varies'), 'mining');
    expect(varies.ok && varies.value.xp).toBeNull();
    const range = parseRecipeRow(withSkill('45', '50-75'), 'mining');
    expect(range.ok && range.value.xp).toBeNull();
    expect(parseRecipeRow(withSkill('Varies', '32'), 'mining').ok).toBe(false);
    expect(parseRecipeRow({ page_name: 'X', production_json: 'not json' }, 'mining').ok).toBe(
      false,
    );
  });
});

describe('mergeActions', () => {
  const drafts = (rows: Record<string, unknown>[], skill: 'mining' | 'herblore'): RecipeDraft[] =>
    rows.map((r) => {
      const p = parseRecipeRow(r, skill);
      if (!p.ok) throw new Error(p.reason);
      return p.value;
    });

  it('folds a calc row into the matching recipe and keeps unmatched calc rows', () => {
    const calc = parseCalcModule(evalLuaModule(MINING_CALC)).rows;
    const { actions, stats } = mergeActions(
      drafts([COPPER_ITEM_PAGE, COPPER_ROCK_PAGE], 'mining'),
      calc,
      items,
    );
    expect(stats).toEqual({
      recipeActions: 1,
      calcActions: 3,
      calcMerged: 1,
      nodeDuplicates: 1,
      duplicatesDropped: 0,
      membersAssumed: 0,
    });
    const copper = actions.find((a) => a.id === 'copper-rock')!;
    expect(copper).toEqual({
      id: 'copper-rock',
      name: 'Copper Rock',
      category: 'Regular', // from the calc row
      level: 1,
      xp: 17.5,
      members: false, // from the calc row
      ticks: null,
      inputs: [],
      outputs: [{ item: 'Copper ore', itemId: 436, quantity: 1 }], // the page is a GE item
      tools: ['Pickaxe'],
      facilities: ['Copper rocks'],
      otherSkills: [],
      source: 'recipe',
      wikiPage: 'Copper ore',
    });
    expect(actions.map((a) => a.id)).toEqual([
      'copper-rock',
      'stardust-free-to-play',
      'fishermans-shipwreck',
      'steel-bar',
    ]);
    const steel = actions.find((a) => a.id === 'steel-bar')!;
    expect(steel.source).toBe('calc');
    expect(steel.inputs).toEqual([
      { item: 'Iron ore', itemId: null, quantity: 1 },
      { item: 'Ring of forging', itemId: null, quantity: 0.007143 },
    ]);
  });

  it('prefers recipe inputs/outputs and resolves item ids by exact name', () => {
    const calc = parseCalcModule(
      evalLuaModule(
        "return { { name = 'Attack potion(3)', title = 'Attack potion', level = 3, xp = 25, materials = { { name = 'Guam leaf', quantity = 1 } }, members = 'Yes', type = 'Regular potions' } }",
      ),
    ).rows;
    const { actions, stats } = mergeActions(drafts([ATTACK_POTION], 'herblore'), calc, items);
    expect(stats.calcMerged).toBe(1);
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      category: 'Regular potions',
      source: 'recipe',
      inputs: [
        { item: 'Guam potion (unf)', itemId: 91, quantity: 1 },
        { item: 'Eye of newt', itemId: 221, quantity: 1 },
      ],
      outputs: [{ item: 'Attack potion(3)', itemId: 121, quantity: 1 }],
    });
  });

  it('is order-independent and gives repeated names unambiguous ids', () => {
    const a = drafts(
      [ATTACK_POTION, { ...ATTACK_POTION, uses_tool: ['Pestle and mortar'] }, ATTACK_POTION],
      'herblore',
    );
    const one = mergeActions(a, [], items);
    const two = mergeActions([...a].reverse(), [], items);
    expect(serialize(one.actions)).toBe(serialize(two.actions));
    expect(one.stats.duplicatesDropped).toBe(1);
    expect(one.actions.map((x) => x.id)).toEqual(['attack-potion-3', 'attack-potion-3--2']);
  });
});

describe('actions snapshot validation', () => {
  const base = (): ActionsSnapshot => ({
    skill: 'herblore',
    syncedAt: '2026-01-01T00:00:00.000Z',
    sources: [{ label: 'recipe bucket', url: 'https://oldschool.runescape.wiki/api.php' }],
    actions: mergeActions(
      [(parseRecipeRow(ATTACK_POTION, 'herblore') as { ok: true; value: RecipeDraft }).value],
      [],
      items,
    ).actions,
  });

  it('accepts a good snapshot and rejects bad ones', () => {
    expect(validateActionsSnapshot(base(), 'standard')).toEqual([]);
    expect(validateActionsSnapshot({ ...base(), actions: [] }, 'standard')).toEqual([
      'standard hub has no actions',
    ]);
    expect(validateActionsSnapshot({ ...base(), actions: [] }, 'combat')).toEqual([]);
    const dup = base();
    dup.actions.push({ ...dup.actions[0]! });
    expect(validateActionsSnapshot(dup, 'standard').join()).toMatch(/duplicate id/);
    const lvl = base();
    lvl.actions[0]!.level = 120;
    expect(validateActionsSnapshot(lvl, 'standard').join()).toMatch(/level 120 not 1-99/);
    const noName = base();
    noName.actions[0]!.name = '';
    expect(validateActionsSnapshot(noName, 'standard').join()).toMatch(/no name/);
  });

  it('picks the hub variant', () => {
    expect(hubVariant('sailing', false, 9)).toBe('combat');
    expect(hubVariant('sailing', false, 50)).toBe('standard');
    expect(hubVariant('sailing', true, 0)).toBe('standard');
    expect(hubVariant('strength', false, 54)).toBe('combat');
    expect(hubVariant('magic', true, 277)).toBe('standard');
  });
});

describe('snapshot serialisation', () => {
  it('keeps the old syncedAt (and bytes) when only syncedAt differs', () => {
    const old = serialize({ syncedAt: '2026-01-01T00:00:00.000Z', rows: [1, 2] });
    expect(old.endsWith('\n')).toBe(true);
    expect(old).toContain('\n  "rows": [\n    1,');
    expect(mergeSyncedAt({ syncedAt: '2026-06-01T00:00:00.000Z', rows: [1, 2] }, old)).toEqual({
      text: old,
      changed: false,
    });
    const changed = mergeSyncedAt({ syncedAt: '2026-06-01T00:00:00.000Z', rows: [1, 3] }, old);
    expect(changed.changed).toBe(true);
    expect(changed.text).toContain('2026-06-01');
    expect(mergeSyncedAt({ syncedAt: 'x', rows: [] }, null).changed).toBe(true);
    expect(mergeSyncedAt({ syncedAt: 'x', rows: [] }, 'garbage').changed).toBe(true);
  });
});

const SCP = (skill: string, level: string) =>
  `<span class="scp" data-skill="${skill}" data-level="${level}" style="position:relative;display:inline-block;height:1em;">[[File:${skill} icon.png|link=${skill}|alt=${skill}]] ${level} [[${skill}]]</span>`;
const NOT_BOOSTABLE =
  ' <sup class="nowrap">[<span title="This requirement is not boostable" style="cursor:help; text-decoration: underline dotted;">not boostable</span>]</sup>';

describe('quests', () => {
  it('de-duplicates the bucket and drops guide subpages', () => {
    const rows = [
      {
        page_name: "Cook's Assistant",
        official_difficulty: 'Novice',
        official_length: 'Very Short',
        requirements: 'None',
      },
      {
        page_name: 'Recipe for Disaster/Full guide',
        official_difficulty: 'Special',
        official_length: 'Very Long',
      },
      {
        page_name: 'Recipe for Disaster/Full guide',
        official_difficulty: 'Special',
        official_length: 'Very Long',
      },
      {
        page_name: 'While Guthix Sleeps',
        official_difficulty: 'Grandmaster',
        official_length: 'very long',
      },
      { page_name: 'Burial at Sea', official_length: '' },
      {
        page_name: "Cook's Assistant",
        official_difficulty: 'Novice',
        official_length: 'Very Short',
      },
    ];
    expect(parseQuestBucket(rows).map((q) => [q.name, q.difficulty, q.length])).toEqual([
      ['Burial at Sea', null, null],
      ["Cook's Assistant", 'Novice', 'Very Short'],
      ['While Guthix Sleeps', 'Grandmaster', 'Very Long'],
    ]);
  });

  it('parses Module:Questreq/data', () => {
    const lua = `local questReqs = {
    ['Animal Magnetism'] = {
        ['quests'] = { 'Ernest the Chicken', 'Priest in Peril', 'The Restless Ghost' },
        ['skills'] = {
            {'Crafting', 19},
            {'Prayer', 31, 'ironman'},
            {'Woodcutting', 35, 'ironman', 'boostable'},
            {'Mining', 40, 'boostable'},
            {'Quest point', 16},
            {'Barbarian Assault: Healer', 5}
        }
    },
    ['Below Ice Mountain'] = { ['quests'] = {}, ['skills'] = { {'Quest point', 16} } },
}
return questReqs`;
    const reqs = parseQuestReqs(evalLuaModule(lua));
    expect(reqs.get('Animal Magnetism')).toEqual({
      questReqs: ['Ernest the Chicken', 'Priest in Peril', 'The Restless Ghost'],
      skillReqs: [
        { skill: 'prayer', level: 31, boostable: false, ironmanOnly: true },
        { skill: 'crafting', level: 19, boostable: false, ironmanOnly: false },
        { skill: 'mining', level: 40, boostable: true, ironmanOnly: false },
        { skill: 'woodcutting', level: 35, boostable: true, ironmanOnly: true },
      ],
    });
    expect(reqs.get('Below Ice Mountain')).toEqual({ questReqs: [], skillReqs: [] });
  });

  it('reads requirements from bucket markup when Questreq has no entry', () => {
    const markup = [
      `* ${SCP('Thieving', '66')}${NOT_BOOSTABLE}`,
      `* ${SCP('Runecraft', '52')}`,
      '*Completion of the following quests:',
      '** [[The Heart of Darkness]]',
      "*** [[Twilight's Promise]]",
      '** [[Perilous Moons]]',
      `*A method of obtaining oak logs:`,
      `**${SCP('Woodcutting', '15')} to chop [[oak trees]]`,
    ].join('\n');
    expect(parseBucketRequirements(markup)).toEqual({
      skillReqs: [
        { skill: 'runecraft', level: 52, boostable: true, ironmanOnly: false },
        { skill: 'thieving', level: 66, boostable: false, ironmanOnly: false },
      ],
      questReqs: ['Perilous Moons', 'The Heart of Darkness'],
    });
    expect(parseBucketRequirements('None')).toEqual({ skillReqs: [], questReqs: [] });
  });

  const TAI_BWO = `{{Infobox Quest
|name = Tai Bwo Wannai Trio
|number = 68
|image = [[File:Tai Bwo Wannai Trio.png|300px]]
|members = Yes
|series = [[Quests/Series#Karamja|Karamja]], #2
}}
'''Tai Bwo Wannai Trio''' is a quest. Needs {{SCP|Cooking|30|link=yes}}.
==Rewards==
{{Quest rewards
|image=[[File:Tai Bwo Wannai Trio reward scroll.png|centre]]
|qp=2
|rewards=
*2,000 [[Coins]] (awarded by [[Timfraku]] immediately upon quest completion)
*{{SCP|Cooking|5,000}} [[Cooking]] [[experience]] (claimed upon speaking to [[Tinsay]] after quest completion)
*{{SCP|Fishing|5,000}} [[Fishing]] experience (claimed upon speaking to [[Tiadeche]] after quest completion)
*{{SCP|Attack|2,500}} [[Attack]] experience, {{SCP|Strength|2,500}} [[Strength]] experience, and a [[Rune_spear#Karambwan_poison|karambwan-poisoned rune spear]]
*Ability to wield the [[Fremennik blade]] (with {{SCP|Attack|30}})
**4x 25,000 experience in [[Magic]] or {{SCP|Ranged|25,000}} experience
}}
`;

  it('parses a quest page', () => {
    expect(parseQuestPage(TAI_BWO)).toEqual({
      members: true,
      questPoints: 2,
      xpRewards: [
        { skill: 'attack', xp: 2500 },
        { skill: 'strength', xp: 2500 },
        { skill: 'fishing', xp: 5000 },
        { skill: 'cooking', xp: 5000 },
      ],
    });
    const cooks =
      "{{Infobox Quest\n|name = Cook's Assistant\n|members = No\n}}\n{{Quest rewards\n|name = Cook's Assistant\n|qp = 1\n|rewards = \n* {{SCP|Cooking|300|link=yes}} [[experience]]\n* Permission to use the [[Cooking range (Lumbridge Castle)|Cook-o-matic 100]].\n}}";
    expect(parseQuestPage(cooks)).toEqual({
      members: false,
      questPoints: 1,
      xpRewards: [{ skill: 'cooking', xp: 300 }],
    });
    const inline =
      '{{Quest rewards\n|name=The Fremennik Trials|image=[[File:x.png|centre]]|qp=3|rewards=*{{SCP|Agility|2,812.4}} [[Agility]] [[experience]]\n*{{SCP|Attack|2,812.4}} [[Attack]] experience\n*A [[herring]]}}';
    expect(parseQuestPage(inline)).toEqual({
      members: null,
      questPoints: 3,
      xpRewards: [
        { skill: 'attack', xp: 2812.4 },
        { skill: 'agility', xp: 2812.4 },
      ],
    });
    const mini =
      '{{Infobox Miniquest\n|name = Mage Arena I\n|members = Yes\n}}\nNo rewards template.';
    expect(parseQuestPage(mini)).toEqual({ members: true, questPoints: null, xpRewards: [] });
  });

  const XP_TABLE = `==Set experience==
This section lists the experience.
==={{plink|Agility|pic=Agility icon}}===
{| class="wikitable sortable"
!Quest
!Members
!Experience<br/>reward
|-
|- data-rowid="Recruitment Drive"
|[[Recruitment Drive]]
|Yes||1,000.5|| -
|[[Sir Leye]] ''(level 20)''
|-
|- data-rowid="The Depths of Despair"
|[[The Depths of Despair]]
|Yes||{{+=|agility|1,500|echo=2}}||{{SCP|Agility|18|sort=yes}}
|[[Sand Snake]] ''(level 36)''
|}
==={{plink|Herblore|pic=Herblore icon}}===
{| class="wikitable"
|- data-rowid="Recruitment Drive"
|[[Recruitment Drive]]
|Yes||{{+=|herblore|1,000|echo=2}}|| -
|None
|}
==Skill choice==
|- data-rowid="Client of Kourend"
|[[Client of Kourend]]
|Yes||{{+=|choice|1,000|echo=2}}||-
`;

  it('parses the "Quest experience rewards" tables', () => {
    const t = parseQuestXpTables(XP_TABLE);
    expect([...t.keys()].sort()).toEqual(['Recruitment Drive', 'The Depths of Despair']);
    expect(t.get('Recruitment Drive')).toEqual([
      { skill: 'agility', xp: 1000.5 },
      { skill: 'herblore', xp: 1000 },
    ]);
    expect(t.get('The Depths of Despair')).toEqual([{ skill: 'agility', xp: 1500 }]);
  });

  it('assembles rows, Questreq first then the bucket fallback', () => {
    const list = parseQuestBucket([
      {
        page_name: 'Animal Magnetism',
        official_difficulty: 'Intermediate',
        official_length: 'Medium',
        requirements: `*${SCP('Slayer', '99')}`,
      },
      {
        page_name: 'Sleeping Giants',
        official_difficulty: 'Intermediate',
        official_length: 'Very Short',
        requirements: `*${SCP('Smithing', '15')}${NOT_BOOSTABLE}`,
      },
    ]);
    const reqs = new Map([
      [
        'Animal Magnetism',
        {
          questReqs: ['Priest in Peril'],
          skillReqs: [
            { skill: 'slayer' as const, level: 18, boostable: false, ironmanOnly: false },
          ],
        },
      ],
    ]);
    const pages = new Map([
      [
        'Sleeping Giants',
        { members: true, questPoints: 1, xpRewards: [{ skill: 'smithing' as const, xp: 6000 }] },
      ],
    ]);
    expect(buildQuests(list, reqs, pages)).toEqual([
      {
        name: 'Animal Magnetism',
        wikiPage: 'Animal Magnetism',
        difficulty: 'Intermediate',
        length: 'Medium',
        members: true,
        questPoints: null,
        skillReqs: [{ skill: 'slayer', level: 18, boostable: false, ironmanOnly: false }],
        questReqs: ['Priest in Peril'],
        xpRewards: [],
      },
      {
        name: 'Sleeping Giants',
        wikiPage: 'Sleeping Giants',
        difficulty: 'Intermediate',
        length: 'Very Short',
        members: true,
        questPoints: 1,
        skillReqs: [{ skill: 'smithing', level: 15, boostable: false, ironmanOnly: false }],
        questReqs: [],
        xpRewards: [{ skill: 'smithing', xp: 6000 }],
      },
    ]);
  });
});

describe('diaries', () => {
  const PAGE = `==Overview==
{{Sync}}
<tabber>
|-|
Easy=
{| class="diary-table" style="text-align:center;"
| style="vertical-align:top" |
{{DiarySkillStats
|maxrefs=2
|boostable=true
|selectable=true
|Thieving = 5
|Total = 36
}}
| width="225px" style="vertical-align:top;" |
{| class="wikitable lighttable qc-active" style="width:inherit;"
!Quest requirements
|- data-rowid="Biohazard"
|[[Biohazard]]
|- data-rowid="Rune Mysteries"
|[[Rune Mysteries]]
|}
| style="vertical-align: top" |
|}

|-|
Medium=
{| class="diary-table" style="text-align:center;"
| style="vertical-align:top" |
{{DiarySkillStats
|maxrefs=2
|Strength = 38
|Smithing = 1
|SmithingNotes = <ref name="IronMed">[[File:Ironman chat badge.png]] [[Ironman Mode|Ironmen]] require 59 [[Smithing]] and 59 [[Fletching]] for a [[mith grapple]].</ref>
|Fishing = 81
|FishingNotes = {{boostable|n}}
|Runecraft = 65
|Quest = 20
|Total = 391
}}
| width="225px" style="vertical-align:top;" |
{| class="wikitable lighttable qc-active" style="width:inherit;"
! Quest requirements
|- data-rowid="The Hand in the Sand"
|[[The Hand in the Sand]] <ref name="SandMed"/>
|- data-rowid="Enlightened Journey"
|[[Enlightened Journey]]
|}
| width="400px" style="vertical-align:top" |
{| class="wikitable lighttable qc-active"
!Additional requirements
|-
|Started [[Fairytale II - Cure a Queen]]
|}
|}
{{Reflist}}

|-|
</tabber>
==Easy==
*{{SCP|Quest}} Completion of [[Rune Mysteries]]
`;

  it('parses each tier tab of a diary page', () => {
    expect(parseDiaryPage('Ardougne Diary', PAGE)).toEqual([
      {
        area: 'Ardougne',
        tier: 'Easy',
        wikiPage: 'Ardougne Diary',
        skillReqs: [{ skill: 'thieving', level: 5 }],
        questReqs: ['Biohazard', 'Rune Mysteries'],
      },
      {
        area: 'Ardougne',
        tier: 'Medium',
        wikiPage: 'Ardougne Diary',
        skillReqs: [
          { skill: 'strength', level: 38 },
          { skill: 'runecraft', level: 65 },
          { skill: 'smithing', level: 1 },
          { skill: 'fishing', level: 81 },
        ],
        questReqs: ['Enlightened Journey', 'The Hand in the Sand'],
      },
    ]);
    expect(() => parseDiaryPage('X Diary', 'no overview here')).toThrow(/no <tabber>/);
  });
});

describe('money makers', () => {
  const NATURES = {
    page_name: 'Money making guide/Crafting nature runes through the Abyss',
    json: JSON.stringify({
      skillcategory: 'Runecraft',
      activity: 'Crafting [[nature rune]]s through the [[Abyss]]',
      members: true,
      outputs: [
        { name: 'Nature rune', value: 140, qty: 54, isph: false, pricetype: 'gemw' },
        { name: 'Nature rune', value: 140, qty: '32.4', isph: false, pricetype: 'gemw' },
        {
          name: 'Amulet of glory',
          value: 11494,
          qty: '0.16666666666667',
          isph: false,
          pricetype: 'gemw',
        },
      ],
      prices: {
        default_kph: 55,
        input_perkill: 1822.6666666667008,
        output_perkill: 14011.666666666704,
        output_perhour: 0,
        default_value: 644395.0000000002,
        input_perhour: 26000,
        kph_text: 'Trips per hour',
      },
      inputs: [
        { name: 'Pure essence', value: 2, qty: 54, isph: false, pricetype: 'gemw' },
        { name: 'Ring of dueling(8)', value: 3288, qty: 7.5, isph: true, pricetype: 'gemw' },
      ],
      category: 'Skilling',
      skill: `* ${SCP('Runecraft', '44')} (91 recommended)\n* ${SCP('Mining', '21')} (optional)\n* ${SCP('Hitpoints', '70+')} and <span class="scp" data-skill="Agility" style="position:relative;">[[File:Agility icon.png]] </span> (optional)\n* ${SCP('Combat', '85')}\n* ${SCP('Mining', '70')}`,
      intensity: 'High',
      quest: '[[Enter the Abyss]]',
      isperkill: true,
    }),
  };
  const SWAMP_TAR = {
    page_name: 'Money making guide/Collecting swamp tar from the Lady Zay',
    json: '{"inputs":[],"activity":"Collecting [[swamp tar]] from the [[Lady Zay]]","members":true,"prices":{"input":0,"value":5400,"output":5400},"category":"Collecting","skill":"None","intensity":"Low","quest":"[[Lunar Diplomacy]] started","outputs":[{"name":"Swamp tar","value":3,"qty":1800,"isph":true,"pricetype":"gemw"}]}',
  };

  it('reads skill requirements from SCP spans', () => {
    expect(parseScpSkills(JSON.parse(NATURES.json).skill)).toEqual([
      { skill: 'runecraft', level: 44 },
      { skill: 'hitpoints', level: 70 },
      { skill: 'mining', level: 21 },
    ]);
    expect(parseScpSkills('None')).toEqual([]);
  });

  it('converts per-kill quantities to per-hour and sums repeats', () => {
    expect(parseMoneyMaker(NATURES, items)).toEqual({
      name: 'Crafting nature runes through the Abyss',
      wikiPage: 'Money making guide/Crafting nature runes through the Abyss',
      category: 'Skilling',
      intensity: 'High',
      members: true,
      skills: ['runecraft'],
      skillReqs: [
        { skill: 'runecraft', level: 44 },
        { skill: 'hitpoints', level: 70 },
        { skill: 'mining', level: 21 },
      ],
      inputs: [
        { item: 'Pure essence', itemId: 7936, quantity: 2970 },
        { item: 'Ring of dueling(8)', itemId: 2552, quantity: 7.5 },
      ],
      outputs: [
        { item: 'Nature rune', itemId: 561, quantity: 4752 },
        { item: 'Amulet of glory', itemId: null, quantity: 9.166667 },
      ],
      wikiGpPerHour: 644395,
    });
  });

  it('handles guides without per-kill pricing, and sorts/de-duplicates names', () => {
    const tar = parseMoneyMaker(SWAMP_TAR, items)!;
    expect(tar).toMatchObject({
      name: 'Collecting swamp tar from the Lady Zay',
      skillReqs: [],
      inputs: [],
      wikiGpPerHour: 5400,
    });
    expect(tar.outputs).toEqual([{ item: 'Swamp tar', itemId: null, quantity: 1800 }]);
    expect(parseMoneyMaker({ page_name: 'x', json: '{' }, items)).toBeNull();
    const a = buildMoneyMakers([SWAMP_TAR, NATURES, SWAMP_TAR], items);
    const b = buildMoneyMakers([NATURES, SWAMP_TAR, SWAMP_TAR], items);
    expect(a).toEqual(b);
    expect(a.map((g) => g.name)).toEqual([
      'Collecting swamp tar from the Lady Zay',
      'Collecting swamp tar from the Lady Zay (2)',
      'Crafting nature runes through the Abyss',
    ]);
  });
});

describe('money maker skill filing', () => {
  it('reads the wiki skillcategory into skill ids, in skill order', () => {
    expect(parseSkillCategory('Hunter, Crafting')).toEqual(['crafting', 'hunter']);
    expect(parseSkillCategory('Runecraft')).toEqual(['runecraft']);
    expect(parseSkillCategory(undefined)).toEqual([]);
    expect(parseSkillCategory('Combat')).toEqual([]);
  });
});

describe('recipe rows with the wiki -1 XP placeholder', () => {
  const cell = (craftingXp: string) => ({
    page_name: 'Weak cell',
    uses_skill: ['Runecraft'],
    production_json: JSON.stringify({
      name: 'Using weak cell',
      materials: [],
      skills: [
        { experience: '30', level: '27', name: 'Runecraft', boostable: '' },
        { experience: craftingXp, level: '', name: 'Crafting', boostable: '' },
      ],
      output: '',
    }),
  });
  it('drops a secondary skill that has -1 XP and no level', () => {
    const p = parseRecipeRow(cell('-1'), 'runecraft');
    expect(p.ok && p.value.otherSkills).toEqual([]);
  });
  it('keeps a secondary skill that gives XP', () => {
    const p = parseRecipeRow(cell('80'), 'runecraft');
    expect(p.ok && p.value.otherSkills).toEqual([{ skill: 'crafting', level: 1, xp: 80 }]);
  });
});
