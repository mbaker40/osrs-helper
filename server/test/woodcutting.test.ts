/**
 * Woodcutting unique tabs: the pure parsers behind `pnpm sync:woodcutting` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki responses; no network.
 */
import { describe, expect, it } from 'vitest';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import {
  buildAxes,
  buildForestry,
  buildTrees,
  parseAxeTable,
  parseAxes,
  parseForestryShop,
  parseShopEntries,
  parseSkillReqs,
  validateAxes,
  validateForestry,
  validateTrees,
} from '../scripts/lib/woodcutting.js';
import { treeGpPerXp, woodcuttingHub } from '../src/skills/woodcutting/index.js';
import type {
  SkillAction,
  WoodcuttingAxesSnapshot,
  WoodcuttingForestrySnapshot,
  WoodcuttingTreesSnapshot,
} from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

// The Axe page, trimmed to a few rows of each table.
const AXE = `==Uses==
* [[Grim Tales]]: 1 × any axe to chop down the beanstalk

==Standard axes==
{| class="wikitable align-center-1 align-center-3 align-center-4 align-right-5 align-right-6"
!colspan=2|Item
!{{SCP|Woodcutting}}
!{{SCP|Attack}}
!Shop price
![[Grand Exchange|GE]] price
!Weight
|-
|{{plinkt|Bronze axe}}
|1
|1
|{{coins|16}}{{efn|Sold by [[Bob]].|name="Bob"}}{{efn|Sold by [[Lunami]].|name="Lunami"}}
|{{coins|{{GEP|Bronze axe}}}}
|1.360&nbsp;kg
|-
|{{plinkt|Black axe}}
|11
|10
|{{NA|Not sold}}
|{{coins|{{GEP|Black axe}}}}
|1.360&nbsp;kg
|-
|{{plinkt|Rune axe}}
|41
|40
|{{coins|40,960}}{{efn|Sold by [[Perry]].|name="Perry"}}
|{{coins|{{GEP|Rune axe}}}}
|1.360&nbsp;kg
|-
|{{plinkt|Crystal axe}}{{efn|Also requires the [[Song of the Elves]] quest and 50 [[Agility]] to use.}}
|71
|70
|{{NA|Not sold}}
|{{NA|Untradeable}}
|0.907&nbsp;kg
|}
{{Notelist}}

===Bonuses===
{{Infotable Bonuses|Bronze axe|Black axe|Rune axe|Crystal axe#Active|sort=aslash|nototals=yes}}

==Felling axes==
{{Main|Felling axe}}
{| class="wikitable align-center-1 align-center-3 align-center-4 align-right-5 align-right-6"
!colspan=2|Item
!{{SCP|Woodcutting}}
!{{SCP|Attack}}
![[Grand Exchange|GE]] price
!Weight
|-
|{{plinkt|Bronze felling axe}}
|1
|1
|{{coins|{{GEP|Bronze felling axe}}}}
|1.814&nbsp;kg
|-
|{{plinkt|Crystal felling axe}}{{efn|Also requires the [[Song of the Elves]] quest and 50 [[Agility]] to use.}}
|71
|70
|{{NA|Untradeable}}
|1.36&nbsp;kg
|}
{{Notelist}}

==Other axes==
{| class="wikitable align-right-6"
!colspan=2|Item
!{{SCP|Woodcutting}}
!{{SCP|Attack}}
!Shop price
![[Grand Exchange|GE]] price
!Weight
|-
|{{plinkt|Blessed axe}}
|21
|20
|{{NA|Not sold}}
|{{NA|Untradeable}}
|1.162&nbsp;kg
|-
|{{plinkt|Infernal axe}}<ref>Also requires 85 [[Firemaking]] to use.</ref>
|61
|60
|{{NA|Not sold}}
|{{NA|Untradeable}}
|1.814&nbsp;kg
|-
|{{plinkt|3rd Age axe}}
|61
|65
|{{NA|Not sold}}
|{{coins|{{GEP|3rd Age axe}}}}
|1.360&nbsp;kg
|}
<references />

==Relative Chance for Standard Axes==
{| class="wikitable" style="text-align:center;"
!
!Bronze Axe
|-
|Bronze Axe
| --
|}
`;

// The Forestry Shop page's stock table, trimmed to the lines that differ in shape.
const SHOP = `The '''Forestry Shop''' is the shop for [[Forestry]] rewards.

==Stock==
{{StoreTableHead|currency=Anima-infused bark|hidestock=no|hiderestock=y|hidege=y|hidecaption=y|column1=Logs required|column2=Materials needed to craft|column3=Skill requirements|column4=Members|shopversion=(1),(2),(3),(4)}}
{{StoreLine|name=Forestry kit|displayname=Forestry kit|sell=0|buy=N/A|stock=inf|gemw=no|column1=None|column2=None|column3=None|column4={{Members|no}}|restock=}}
{{StoreLine|name=Secateurs blade|sell=20|buy=N/A|stock=inf|gemw=no|column1={{plinkp|Oak logs}} 10 [[Oak logs]] (noted)<br>{{plinkp|Willow logs}} 5 [[Willow logs]] (noted)|column2={{plinkp|Iron bar}} 1 [[Iron bar]]|column3={{SCP|Smithing|35|link=yes}}<br>{{SCP|Woodcutting|35|link=yes}}|column4={{Members|yes}}|members=Yes|restock=}}
{{StoreLine|name=Ritual mulch|sell=150|buy=N/A|stock=inf|gemw=no|column1={{plinkp|Maple logs}} 10 [[Maple logs]] (noted)|column2=A high-tier herb <br>([[Avantoe]] or higher)|column3={{SCP|Farming|50|link=yes}}<br>{{SCP|Woodcutting|68|link=yes}}|column4={{Members|yes}}|members=Yes|restock=}}
{{StoreLine|name=Log brace|sell=3000|buy=N/A|stock=inf|gemw=no|column1={{plinkp|Maple logs}} 300 [[Maple logs]] (noted)<br>{{plinkp|Yew logs}} 300 [[Yew logs]] (noted)|column2={{plinkp|Steel nails}} 45 [[Steel nails]]<br>{{plinkp|Rope}} 2 [[Rope]]<br>{{plinkp|Adamantite bar}} 3 [[Adamantite bars]]|column3={{SCP|Smithing|75|link=yes}}<br>{{SCP|Woodcutting|75|link=yes}}|column4={{Members|yes}}|members=Yes|restock=}}
{{StoreLine|name=Cape pouch|sell=2500|buy=2000|stock=inf|gemw=no|column1=None|column2=None|column3={{SCP|Woodcutting|99|link=yes}}||column4={{Members|yes}}|members=Yes|restock=}}
{{StoreLine|name=Log basket|bucketname=Log basket#Closed|sell=5000|buy=4000|stock=inf|gemw=no|column1={{plinkp|Oak logs}} 300 [[Oak logs]] (noted)<br>{{plinkp|Willow logs}} 300 [[Willow logs]] (noted)|column2=None|column3=None|column4={{Members|yes}}|members=Yes|restock=}}
{{StoreLine|name=Sawmill voucher|displayname=Sawmill voucher (x10)|sell=150|buy=N/A|stock=inf|gemw=no|column1=None|column2=None|column3=None|column4={{Members|yes}}|members=Yes|restock=}}
{{StoreLine|name=Forestry boots|sell=1250|buy=N/A|stock=inf|gemw=no|column1={{plinkp|Lumberjack boots}} 1 [[Lumberjack boots|Lumberjack Boots]]<br>{{plinkp|Oak logs}} 60 [[Oak logs]] (noted)<br>{{plinkp|Yew logs}} 60 [[Yew logs]] (noted)
<br>{{plinkp|Magic logs}} 60 [[Magic logs]] (noted)<br>{{plinkp|Redwood logs}} 60 [[Redwood logs]] (noted)|column2=None|column3=None|column4={{Members|yes}}|members=Yes|restock=}}
{{StoreTableBottom}}

==GP value==
{| class="wikitable sortable lighttable"
|-
|{{plinkt|Secateurs blade}}
|{{plinkp|Anima-infused bark}} 20 [[Anima-infused bark|Anima-infused Bark]]
|}
`;

const ITEMS = buildItemIndex([
  { id: 1351, name: 'Bronze axe' },
  { id: 1361, name: 'Black axe' },
  { id: 1359, name: 'Rune axe' },
  { id: 28196, name: 'Bronze felling axe' },
  { id: 20011, name: '3rd Age axe' },
  { id: 1521, name: 'Oak logs' },
  { id: 1519, name: 'Willow logs' },
  { id: 2351, name: 'Iron bar' },
  { id: 2361, name: 'Adamantite bar' },
  { id: 28159, name: 'Secateurs blade' },
  { id: 28628, name: 'Sawmill voucher' },
]);
const NOW = '2026-12-15T00:00:00.000Z';

describe('axe tables', () => {
  const axes = parseAxes(AXE);
  const find = (name: string) => axes.find((a) => a.name === name)!;

  it('reads every table in page order with its group', () => {
    expect(axes.map((a) => [a.id, a.group])).toEqual([
      ['bronze-axe', 'standard'],
      ['black-axe', 'standard'],
      ['rune-axe', 'standard'],
      ['crystal-axe', 'standard'],
      ['bronze-felling-axe', 'felling'],
      ['crystal-felling-axe', 'felling'],
      ['blessed-axe', 'other'],
      ['infernal-axe', 'other'],
      ['3rd-age-axe', 'other'],
    ]);
  });

  it('reads levels and shop prices, with "Not sold" as no price', () => {
    expect(find('Bronze axe')).toEqual({
      id: 'bronze-axe',
      name: 'Bronze axe',
      group: 'standard',
      woodcuttingLevel: 1,
      attackLevel: 1,
      shopPrice: 16,
      wikiPage: 'Bronze axe',
      note: '',
    });
    expect(find('Rune axe')).toMatchObject({ woodcuttingLevel: 41, attackLevel: 40 });
    expect(find('Rune axe').shopPrice).toBe(40960);
    expect(find('Black axe').shopPrice).toBeNull();
    // The Attack level is not always the Woodcutting level minus one.
    expect(find('3rd Age axe')).toMatchObject({ woodcuttingLevel: 61, attackLevel: 65 });
  });

  it('gives felling axes no shop price: their table has no such column', () => {
    expect(find('Bronze felling axe')).toMatchObject({
      woodcuttingLevel: 1,
      attackLevel: 1,
      shopPrice: null,
    });
  });

  it('keeps the footnote on an axe, not the shop footnotes', () => {
    expect(find('Crystal axe').note).toBe(
      'Also requires the Song of the Elves quest and 50 Agility to use.',
    );
    expect(find('Infernal axe').note).toBe('Also requires 85 Firemaking to use.');
    expect(find('Bronze axe').note).toBe('');
  });

  it('leaves the Attack level null when the cell is not a number', () => {
    const page = AXE.replace(
      '|{{plinkt|Blessed axe}}\n|21\n|20',
      '|{{plinkt|Blessed axe}}\n|21\n|N/A',
    );
    expect(parseAxeTable(page, 'Other axes', 'other')[0]).toMatchObject({
      woodcuttingLevel: 21,
      attackLevel: null,
    });
  });

  it('fails on a column it does not know and on a row it cannot read', () => {
    expect(() =>
      parseAxeTable(AXE.replace('!Weight', '!Speed'), 'Standard axes', 'standard'),
    ).toThrow(/"Standard axes" table: unknown column "Speed"/);
    expect(() =>
      parseAxeTable(AXE.replace('{{coins|16}}', '16 coins'), 'Standard axes', 'standard'),
    ).toThrow(/row 1 \(Bronze axe\) has a shop price that is not coins or N\/A/);
    expect(() =>
      parseAxeTable(
        AXE.replace('|{{plinkt|Black axe}}\n|11', '|{{plinkt|Black axe}}\n|?'),
        'Standard axes',
        'standard',
      ),
    ).toThrow(/row 2 \(Black axe\) has no Woodcutting level/);
    expect(() =>
      parseAxeTable(
        AXE.replace('|{{NA|Untradeable}}\n|1.36&nbsp;kg', '|1.36&nbsp;kg'),
        'Felling axes',
        'felling',
      ),
    ).toThrow(/row 2 has 4 cells, expected 5/);
    expect(() => parseAxeTable(AXE, 'Dragon axes', 'other')).toThrow(/No "Dragon axes" section/);
  });

  it('resolves GE ids by item name and validates the snapshot', () => {
    const snapshot: WoodcuttingAxesSnapshot = {
      skill: 'woodcutting',
      syncedAt: NOW,
      sources: [],
      axes: buildAxes(axes, ITEMS),
    };
    const id = (name: string) => snapshot.axes.find((a) => a.name === name)!.itemId;
    expect(id('Rune axe')).toBe(1359);
    expect(id('3rd Age axe')).toBe(20011);
    expect(id('Crystal axe')).toBeNull();
    // The trimmed fixture is short of the real tables, and nothing else is wrong with it.
    expect(validateAxes(snapshot)).toEqual([
      'only 4 standard axes; "Standard axes" lists at least 9',
      'only 2 felling axes; "Felling axes" lists at least 9',
    ]);
    const broken = {
      ...snapshot,
      axes: [...snapshot.axes, { ...snapshot.axes[0]!, woodcuttingLevel: 120, shopPrice: 0 }],
    };
    expect(validateAxes(broken).join('\n')).toMatch(
      /axe bronze-axe: duplicate id[\s\S]*level 120 is not 1 to 99[\s\S]*bad shop price/,
    );
  });
});

describe('Forestry shop', () => {
  const rewards = parseForestryShop(SHOP);
  const find = (id: string) => rewards.find((r) => r.id === id)!;

  it('reads every stock line and nothing after the table', () => {
    expect(rewards.map((r) => r.id)).toEqual([
      'forestry-kit',
      'secateurs-blade',
      'ritual-mulch',
      'log-brace',
      'cape-pouch',
      'log-basket',
      'sawmill-voucher',
      'forestry-boots',
    ]);
  });

  it('reads bark cost, logs, materials, skills and members', () => {
    expect(find('secateurs-blade')).toEqual({
      id: 'secateurs-blade',
      name: 'Secateurs blade',
      barkCost: 20,
      logs: [
        { item: 'Oak logs', quantity: 10 },
        { item: 'Willow logs', quantity: 5 },
      ],
      items: [],
      materials: [{ item: 'Iron bar', quantity: 1 }],
      materialNotes: [],
      skillReqs: [
        { skill: 'smithing', level: 35 },
        { skill: 'woodcutting', level: 35 },
      ],
      members: true,
      wikiPage: 'Secateurs blade',
    });
    expect(find('forestry-kit')).toMatchObject({
      barkCost: 0,
      logs: [],
      materials: [],
      skillReqs: [],
      members: false,
    });
  });

  it('names a material by its icon page, not the plural link', () => {
    expect(find('log-brace').materials).toEqual([
      { item: 'Steel nails', quantity: 45 },
      { item: 'Rope', quantity: 2 },
      { item: 'Adamantite bar', quantity: 3 },
    ]);
  });

  it('keeps a free-text material as text, joined across its line break', () => {
    expect(find('ritual-mulch')).toMatchObject({
      materials: [],
      materialNotes: ['A high-tier herb (Avantoe or higher)'],
    });
  });

  it('puts a required item that is not logs in its own list', () => {
    const boots = find('forestry-boots');
    expect(boots.items).toEqual([{ item: 'Lumberjack boots', quantity: 1 }]);
    // The line breaks before "<br>" in the middle of this cell.
    expect(boots.logs.map((l) => `${l.quantity} ${l.item}`)).toEqual([
      '60 Oak logs',
      '60 Yew logs',
      '60 Magic logs',
      '60 Redwood logs',
    ]);
    expect(parseShopEntries('1 [[Lumberjack boots|Lumberjack Boots]]')).toEqual([
      { item: 'Lumberjack boots', quantity: 1 },
    ]);
  });

  it('shows the display name but takes the id and page from the item name', () => {
    expect(find('sawmill-voucher')).toMatchObject({
      id: 'sawmill-voucher',
      name: 'Sawmill voucher (x10)',
      wikiPage: 'Sawmill voucher',
    });
  });

  it('reads a line with an empty parameter', () => {
    expect(find('cape-pouch')).toMatchObject({
      barkCost: 2500,
      skillReqs: [{ skill: 'woodcutting', level: 99 }],
      members: true,
    });
  });

  it('fails on a table or a line it cannot read', () => {
    expect(() => parseForestryShop('==Stock==\nNothing here.')).toThrow(
      /no \{\{StoreTableHead\}\}/,
    );
    expect(() => parseForestryShop(SHOP.replace('column1=Logs required', 'column1=Price'))).toThrow(
      /column1 is "Price", expected "Logs required"/,
    );
    expect(() => parseForestryShop(SHOP.replace('sell=20|', 'sell=twenty|'))).toThrow(
      /Secateurs blade: bark cost "twenty"/,
    );
    expect(() =>
      parseForestryShop(
        SHOP.replace(
          'column1={{plinkp|Maple logs}} 10 [[Maple logs]] (noted)',
          'column1=Some logs',
        ),
      ),
    ).toThrow(/Ritual mulch: cannot read required item "Some logs"/);
    expect(() => parseForestryShop(SHOP.replace('column4={{Members|no}}', 'column4=No'))).toThrow(
      /Forestry kit: cannot read the members column/,
    );
    expect(() => parseSkillReqs('{{SCP|Combat|35}}', 'x')).toThrow(/cannot read skill requirement/);
    expect(() => parseSkillReqs('35 Woodcutting', 'x')).toThrow(/cannot read skill requirement/);
  });

  it('resolves GE ids and validates the snapshot', () => {
    const snapshot: WoodcuttingForestrySnapshot = {
      skill: 'woodcutting',
      syncedAt: NOW,
      sources: [],
      rewards: buildForestry(rewards, ITEMS),
    };
    const blade = snapshot.rewards[1]!;
    expect(blade.itemId).toBe(28159);
    expect(blade.logs).toEqual([
      { item: 'Oak logs', itemId: 1521, quantity: 10 },
      { item: 'Willow logs', itemId: 1519, quantity: 5 },
    ]);
    expect(blade.materials).toEqual([{ item: 'Iron bar', itemId: 2351, quantity: 1 }]);
    // The GE id is looked up by the item name, not the display name.
    expect(snapshot.rewards.find((r) => r.id === 'sawmill-voucher')!.itemId).toBe(28628);
    expect(snapshot.rewards.find((r) => r.id === 'log-basket')!.itemId).toBeNull();
    // The trimmed fixture is short of the real table, and nothing else is wrong with it.
    expect(validateForestry(snapshot)).toEqual(['only 8 Forestry rewards; the shop lists more']);
    const broken = {
      ...snapshot,
      rewards: [...snapshot.rewards, { ...blade, barkCost: 1.5, materialNotes: ['[[Avantoe]]'] }],
    };
    expect(validateForestry(broken).join('\n')).toMatch(
      /reward secateurs-blade: duplicate id[\s\S]*bad bark cost[\s\S]*unparsed wiki markup/,
    );
  });
});

// Rows of server/data/skills/woodcutting/actions.json, trimmed to the fields that matter.
const action = (
  id: string,
  name: string,
  level: number,
  xp: number | null,
  output: [string, number | null] | null,
  over: Partial<SkillAction> = {},
): SkillAction => ({
  id,
  name,
  category: 'Regular',
  level,
  xp,
  members: true,
  ticks: null,
  inputs: [],
  outputs: output ? [{ item: output[0], itemId: output[1], quantity: 1 }] : [],
  tools: ['Axe'],
  facilities: [],
  otherSkills: [],
  source: 'recipe',
  wikiPage: output?.[0] ?? name,
  ...over,
});
const ACTIONS: SkillAction[] = [
  action('yew-tree', 'Yew tree', 60, 175, ['Yew logs', 1515], { members: false }),
  action('tree', 'Tree', 1, 0, null, { wikiPage: 'Tree (The Node)' }),
  action('tree--2', 'Tree', 1, 25, null, { wikiPage: 'Dead tree (2021 Christmas event)' }),
  action('tree--3', 'Tree', 1, 25, ['Logs', 1511], { members: false }),
  action('tree--4', 'Tree', 1, 25, ['Logs', 1511], { wikiPage: 'Tree (Varlamore)' }),
  action('dead-tree', 'Dead Tree', 1, 25, null, { wikiPage: 'Dead tree' }),
  action('fox-trap-disarm', 'Fox trap disarm', 1, null, null, { wikiPage: 'Fox trap' }),
  action('achey-tree', 'Achey Tree', 1, 25, ['Achey tree logs', 2862]),
  action('maple-tree', 'Maple tree', 45, 100, ['Maple logs', 1517]),
  action('maple-tree--2', 'Maple tree', 45, 110, ['Maple logs', 1517]),
  action('teak', 'Teak', 35, 85, ['Teak logs', 6333]),
  action('teak-tree', 'Teak tree', 35, 85, null),
  action('split-log', 'Split log', 56, 5, ['Split log', 10812], {
    inputs: [{ item: 'Arctic pine logs', itemId: 10810, quantity: 1 }],
  }),
  action('secateurs-attachment', 'Secateurs attachment', 35, 0, ['Secateurs attachment', 28161]),
];

describe('trees', () => {
  const trees = buildTrees(ACTIONS);

  it('keeps one row per item, level and XP, sorted by level then name', () => {
    expect(trees.map((t) => [t.id, t.level, t.xp, t.item])).toEqual([
      ['achey-tree', 1, 25, 'Achey tree logs'],
      ['tree--3', 1, 25, 'Logs'],
      ['teak', 35, 85, 'Teak logs'],
      ['maple-tree', 45, 100, 'Maple logs'],
      ['maple-tree--2', 45, 110, 'Maple logs'],
      ['yew-tree', 60, 175, 'Yew logs'],
    ]);
  });

  it('copies the action and its output item', () => {
    expect(trees.at(-1)).toEqual({
      id: 'yew-tree',
      name: 'Yew tree',
      level: 60,
      xp: 175,
      members: false,
      item: 'Yew logs',
      itemId: 1515,
      wikiPage: 'Yew logs',
    });
  });

  it('drops rows with no XP, no output, or inputs', () => {
    const ids = trees.map((t) => t.id);
    for (const dropped of ['tree', 'tree--2', 'dead-tree', 'fox-trap-disarm', 'teak-tree'])
      expect(ids).not.toContain(dropped);
    expect(ids).not.toContain('split-log');
    expect(ids).not.toContain('secateurs-attachment');
  });

  it('validates the snapshot', () => {
    const snapshot: WoodcuttingTreesSnapshot = {
      skill: 'woodcutting',
      syncedAt: NOW,
      sources: [],
      trees,
    };
    expect(validateTrees(snapshot)).toEqual(['only 6 trees; actions.json should have more']);
    expect(
      validateTrees({ ...snapshot, trees: [...trees, { ...trees[0]!, level: 0 }] }).join('\n'),
    ).toMatch(/tree achey-tree: duplicate id[\s\S]*level 0 is not 1 to 99/);
  });
});

describe('woodcuttingHub', () => {
  it('answers with empty lists before the sync has run', async () => {
    expect(await woodcuttingHub(emptyLoaders())).toEqual({
      axes: { syncedAt: null, sources: [], axes: [] },
      forestry: { syncedAt: null, sources: [], rewards: [] },
      trees: { syncedAt: null, sources: [], trees: [] },
    });
  });

  it('adds wiki links and the schema enum to snapshot rows', async () => {
    const hub = await woodcuttingHub(
      emptyLoaders({
        loadWoodcuttingAxes: () => ({
          skill: 'woodcutting',
          syncedAt: NOW,
          sources: [{ label: 'Axe', url: 'https://example.org/' }],
          axes: buildAxes(parseAxes(AXE), ITEMS),
        }),
        loadWoodcuttingForestry: () => ({
          skill: 'woodcutting',
          syncedAt: NOW,
          sources: [],
          rewards: buildForestry(parseForestryShop(SHOP), ITEMS),
        }),
        loadWoodcuttingTrees: () => ({
          skill: 'woodcutting',
          syncedAt: NOW,
          sources: [],
          trees: buildTrees(ACTIONS),
        }),
      }),
    );
    expect(hub.axes.syncedAt).toBe(NOW);
    expect(hub.axes.sources).toEqual([{ label: 'Axe', url: 'https://example.org/' }]);
    expect(hub.axes.axes.at(-1)).toMatchObject({
      id: '3rd-age-axe',
      group: 'OTHER',
      wikiUrl: 'https://oldschool.runescape.wiki/w/3rd_Age_axe',
    });
    expect(hub.forestry.rewards.find((r) => r.id === 'sawmill-voucher')).toMatchObject({
      name: 'Sawmill voucher (x10)',
      item: 'Sawmill voucher',
      wikiUrl: 'https://oldschool.runescape.wiki/w/Sawmill_voucher',
    });
    expect(hub.trees.trees.at(-1)).toMatchObject({
      id: 'yew-tree',
      wikiUrl: 'https://oldschool.runescape.wiki/w/Yew_logs',
    });
  });

  it('divides the sell price by the XP, and has no figure without a price', () => {
    expect(treeGpPerXp({ xp: 175 }, { low: 350 })).toBe(2);
    expect(treeGpPerXp({ xp: 175 }, { low: null })).toBeNull();
    expect(treeGpPerXp({ xp: 175 }, null)).toBeNull();
  });
});
