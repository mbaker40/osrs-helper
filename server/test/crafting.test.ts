/**
 * Crafting unique tabs: the pure parsers behind `pnpm sync:crafting` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildGems,
  buildHideItems,
  buildJewellery,
  buildLeathers,
  coinAmounts,
  eodanDisagreements,
  liftRowspans,
  parseBoltTips,
  parseCrushChart,
  parseEnchantSpell,
  parseEnchanted,
  parseItemTable,
  parseJewelleryLevels,
  parseMaterials,
  parseTanLeather,
  parseTanners,
  parseThreadUses,
  parseUnenchanted,
  parseYakCuring,
  validateGems,
  validateHides,
} from '../scripts/lib/crafting.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { craftingHub } from '../src/skills/crafting/index.js';
import type { SkillAction } from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

const STAMP = { skill: 'crafting' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };

const JEWELLERY = `==Normal (unenchanted) jewellery==
[[Gold]] can be crafted into plain rings, necklaces, bracelets, or amulets.

{|class="wikitable"
|-
!colspan=10|Unenchanted jewellery
|-
!colspan=2|Gemstone!!colspan=2|Ring!!colspan=2|Necklace!!colspan=2|Bracelet!!colspan=2|Amulet
|-
|{{NA|colspan=2}}||{{plinkt|Gold ring|txt=Gold}}||{{plinkt|Gold necklace|txt=Gold}}||{{plinkt|Gold bracelet|txt=Gold}}||{{plinkt|Gold amulet|txt=Gold}}
|-
|{{plinkt|Emerald|rowspan=2}}||{{plinkt|Emerald ring|txt=Emerald|rowspan=2}}||{{plinkt|Emerald necklace|txt=Emerald|rowspan=2}}||{{plinkt|Emerald bracelet|txt=Emerald|rowspan=2}}||{{plinkt|Emerald amulet|txt=Emerald}}
|-
|{{plinkt|Pre-nature amulet}}
|}

===Crafting===
{| class="wikitable sortable align-center-1 align-center-2 align-left-3 align-left-6" style="text-align: right;"
! rowspan="2" |Members
! colspan="2" rowspan="2" | Item
! colspan="2" |{{SCP|Crafting|link=y}}
! rowspan="2" |Materials
|-
!Level
!Exp
|-
|{{members|no}}
|{{plinkt|Emerald ring}}
|27
|55
|{{plink|Gold bar}}<br/>{{plink|Emerald}}
|}

==Enchanted jewellery==
{|class="wikitable align-center-1 align-center-3"
|-
!colspan=12|Enchanted jewellery
|-
!colspan=2|Gemstone!!colspan=2|Spell!!colspan=2|Ring!!colspan=2|Necklace!!colspan=2|Bracelet!!colspan=2|Amulet
|-
|{{plinkt|Emerald|rowspan=2}}||{{plinkt|Lvl-2 Enchant|rowspan=2}}||{{plinkt|Ring of dueling|rowspan=2}}||{{plinkt|Binding necklace|rowspan=2}}||{{plinkt|Castle wars bracelet|rowspan=2}}||{{plinkt|Amulet of defence}}
|-
|{{plinkt|Amulet of Nature}}
|}
`;

const spellRow = (from: string, to: string, sold: string | null, after = '') => `|-
|{{plinkt|${from}}} 
|{{Coins|{{GEP|${from}}}}}
|{{plinkt|${to}}}${after}
|${sold ? `{{Coins|{{GEP|${sold}}}}}` : '{{NA}}'}
|{{NA}}
`;
const ENCHANT = `{{Infobox Spell
|name = Lvl-2 Enchant
|members = No
|level = 27
|spellbook = Normal
|exp = 37
|cost = {{RuneReq|Air=3|Cosmic=1}}
|speed = 3 ticks (7 on autocast)
}}
==List of items==
{| class="wikitable sortable"
! colspan="3" | Unenchanted
! colspan="3" | Enchanted
! rowspan="2" | Profit{{Refn|Includes spell costs; column assumes an appropriate rune-providing item is used.|group=e}}
|-
! colspan="2" | Item
![[GE]] price
! colspan="2" | Item
![[GE]] price
${spellRow('Emerald ring', 'Ring of dueling', 'Ring of dueling(8)')}${spellRow('Emerald necklace', 'Binding necklace', 'Binding necklace')}${spellRow('Emerald bracelet', 'Castle wars bracelet', 'Castle wars bracelet(3)')}${spellRow('Emerald amulet', 'Amulet of defence', 'Amulet of defence')}${spellRow('Pre-nature amulet', 'Amulet of Nature', null, '{{Refn|Requires completion of [[The Dig Site]] quest.|group=e}}')}|}
==Cost==
`;

function action(
  item: string,
  level: number,
  xp: number,
  inputs: Record<string, number>,
  more: Partial<SkillAction> = {},
): SkillAction {
  return {
    id: item.toLowerCase(),
    name: item,
    category: 'Jewellery',
    level,
    xp,
    members: false,
    ticks: 3,
    inputs: Object.entries(inputs).map(([i, quantity]) => ({ item: i, itemId: null, quantity })),
    outputs: [{ item, itemId: null, quantity: 1 }],
    tools: [],
    facilities: [],
    otherSkills: [],
    source: 'recipe',
    wikiPage: item,
    ...more,
  };
}

const ITEMS = buildItemIndex(
  [
    'Gold bar',
    'Emerald',
    'Ball of wool',
    'Emerald ring',
    'Ring of dueling(8)',
    'Cosmic rune',
    'Air rune',
    'Thread',
    'Leather',
    'Cowhide',
    'Snakeskin',
    'Snakeskin boots',
    'Jade',
    'Uncut jade',
    'Jade bolt tips',
  ].map((name, i) => ({ id: i + 1, name })),
);

const JEWELLERY_ACTIONS = [
  action('Gold ring', 5, 15, { 'Gold bar': 1 }),
  action('Gold necklace', 6, 20, { 'Gold bar': 1 }),
  action('Gold bracelet', 7, 25, { 'Gold bar': 1 }),
  action('Gold amulet (u)', 8, 30, { 'Gold bar': 1 }),
  action('Gold amulet', 1, 4, { 'Gold amulet (u)': 1, 'Ball of wool': 1 }),
  action('Gold tiara', 42, 35, { 'Gold bar': 1 }),
  action('Emerald ring', 27, 55, { Emerald: 1, 'Gold bar': 1 }),
  action('Emerald necklace', 29, 65, { Emerald: 1, 'Gold bar': 1 }, { source: 'calc' }),
  action('Emerald necklace', 29, 60, { Emerald: 1, 'Gold bar': 1 }),
  action('Emerald bracelet', 30, 65, { Emerald: 1, 'Gold bar': 1 }),
  action('Emerald amulet (u)', 31, 70, { Emerald: 1, 'Gold bar': 1 }),
  action('Emerald amulet', 1, 4, { 'Emerald amulet (u)': 1, 'Ball of wool': 1 }),
  action('Pre-nature amulet', 1, 4, { 'Emerald amulet (u)': 1, 'Magic string': 1 }),
  action('Unstrung symbol', 16, 50, { 'Silver bar': 1 }),
  action('Unblessed symbol', 1, 4, { 'Unstrung symbol': 1, 'Ball of wool': 1 }),
];

const jewelleryParts = () => ({
  unenchanted: parseUnenchanted(JEWELLERY),
  enchanted: parseEnchanted(JEWELLERY),
  levels: parseJewelleryLevels(JEWELLERY),
  silver: ['Unstrung symbol'],
  spells: new Map([['Lvl-2 Enchant', parseEnchantSpell(ENCHANT, 'Lvl-2 Enchant')]]),
});

describe('jewellery', () => {
  it('moves a rowspan inside {{plinkt}} out to the cell', () => {
    expect(liftRowspans('|{{plinkt|Emerald|rowspan=2}}')).toBe('|rowspan=2|{{plinkt|Emerald}}');
    expect(liftRowspans('|{{plinkt|Emerald}}')).toBe('|{{plinkt|Emerald}}');
  });

  it('reads the grids once per item, spanning cells included', () => {
    expect(parseUnenchanted(JEWELLERY).map((c) => [c.gem, c.type, c.page])).toEqual([
      [null, 'ring', 'Gold ring'],
      [null, 'necklace', 'Gold necklace'],
      [null, 'bracelet', 'Gold bracelet'],
      [null, 'amulet', 'Gold amulet'],
      ['Emerald', 'ring', 'Emerald ring'],
      ['Emerald', 'necklace', 'Emerald necklace'],
      ['Emerald', 'bracelet', 'Emerald bracelet'],
      ['Emerald', 'amulet', 'Emerald amulet'],
      ['Emerald', 'amulet', 'Pre-nature amulet'],
    ]);
    expect(parseEnchanted(JEWELLERY)[0]).toEqual({
      gem: 'Emerald',
      type: 'ring',
      page: 'Ring of dueling',
      spell: 'Lvl-2 Enchant',
    });
  });

  it('reads a spell: level, XP, runes and the name each item sells under', () => {
    const spell = parseEnchantSpell(ENCHANT, 'Lvl-2 Enchant');
    expect(spell).toMatchObject({
      level: 27,
      xp: 37,
      runes: [
        { item: 'Air rune', quantity: 3 },
        { item: 'Cosmic rune', quantity: 1 },
      ],
    });
    expect(spell.items.get('Emerald ring')).toEqual({
      page: 'Ring of dueling',
      name: 'Ring of dueling',
      sold: 'Ring of dueling(8)',
      note: null,
    });
    expect(spell.items.get('Pre-nature amulet')).toMatchObject({
      sold: null,
      note: 'Requires completion of The Dig Site quest.',
    });
  });

  it('joins grids, recipes and spells, and adds stringing to amulets', () => {
    const rows = buildJewellery(jewelleryParts(), JEWELLERY_ACTIONS, ITEMS);
    expect(rows.map((r) => r.id)).toEqual([
      'gold-ring',
      'gold-necklace',
      'gold-bracelet',
      'gold-amulet-u',
      'gold-amulet',
      'emerald-ring',
      'emerald-necklace',
      'emerald-bracelet',
      'emerald-amulet-u',
      'emerald-amulet',
      'pre-nature-amulet',
      'unstrung-symbol',
      'unblessed-symbol',
      'gold-tiara',
    ]);
    const by = (id: string) => rows.find((r) => r.id === id)!;
    expect(by('emerald-necklace').xp).toBe(60); // the recipe, not the calculator
    expect(by('emerald-amulet-u').enchant).toBeNull();
    expect(by('emerald-amulet')).toMatchObject({ level: 31, xp: 74, metal: 'Gold' });
    expect(by('emerald-amulet').inputs.map((i) => i.item)).toEqual([
      'Emerald',
      'Gold bar',
      'Ball of wool',
    ]);
    expect(by('unblessed-symbol')).toMatchObject({ level: 16, xp: 54, metal: 'Silver' });
    expect(by('emerald-ring').enchant).toMatchObject({
      item: 'Ring of dueling(8)',
      itemId: ITEMS.get('Ring of dueling(8)')!.id,
      magicLevel: 27,
    });
  });

  it('fails when the page and the recipe disagree', () => {
    const changed = JEWELLERY_ACTIONS.map((a) =>
      a.name === 'Emerald ring' ? { ...a, xp: 56 } : a,
    );
    expect(() => buildJewellery(jewelleryParts(), changed, ITEMS)).toThrow(/Emerald ring: recipe/);
  });
});

const TANNER = `==Locations==
{| class="wikitable sortable"
!Name
!Location
!Members
!Bank distance
!Notes
!Maplink
!class=leagues-global-flag | League Region
|-
|[[Ellis]] 
|[[Al Kharid]]
|{{Members|no}}
|29-35
|Both the [[ring of dueling]] and the [[amulet of glory]] can be used to teleport to Al Kharid, and Ellis is near a bank.
|{{Map|name=Ellis|3274,3192|rectX=9|rectY=7|mtype=rectangle|type=maplink}}
|class=leagues-global-flag | {{LeagueRegion|Desert}}
|-
|[[Tanner (Crafting Guild)|Tanner]]
|[[Crafting Guild]] {{FloorNumber|uk=1}}
|{{Members|no}}
|4-10 (hard [[Falador Diary]] or 99 [[Crafting]])<br/>
106-112 (otherwise)
|Requires {{SCP|Crafting|40|link=yes}}.
|{{Map|name=Tanner (Crafting Guild)|2933,3285|plane=1|r=5|mtype=square|type=maplink}}
|class=leagues-global-flag | {{LeagueRegion|Asgarnia}}
|-
|[[Sbott]]
|[[Canifis]]
|{{Members|yes}}
|25-32
|He charges higher prices for tanning, a bit over twice what other tanners charge.
|{{Map|name=Sbott|3488,3500|r=4|mtype=square|type=maplink}}
|class=leagues-global-flag | {{LeagueRegion|Morytania}}
|-
|[[Eodan]]
|Crypt of the Moon ([[Forthos Dungeon]])
|{{Members|yes}}
|~108 (assuming shortcuts are unlocked)
|He tans hides at a higher cost than other tanners.
|{{Map|name=Eodan|1810,9951|mapID=32|r=3|mtype=square|type=maplink}}
|class=leagues-global-flag | {{LeagueRegion|Kourend}}
|-
|[[Chouani]]
|[[Auburnvale]]
|{{Members|yes}}
|44-48
|Requires the completion of [[Children of the Sun]] to use. She charges higher prices for tanning.
|{{Map|name=Chouani|mtype=polygon|1372,3362|1372,3363|type=maplink}}
|class=leagues-global-flag | {{LeagueRegion|Varlamore}}
|}

==Leathers==
{| class="wikitable align-center-1 align-center-3"
! colspan="2" rowspan="2" |Raw material
! colspan="2" rowspan="2" |Product
! rowspan="2" |{{SCP|Crafting}} Level<ref>There is no Crafting level required to use a tanner to tan hides.</ref>
! colspan="3" |Tanning price
|-
!Standard
![[Sbott]] (Canifis)/[[Chouani]] (Auburnvale)
![[Eodan]] (Forthos)<ref name="Eodan">Eodan's prices adjust for each completed tier of the [[Kourend & Kebos Diary]].</ref>
|-
|{{plinkt|Cowhide}}
|{{plinkt|Leather}}
|1
|{{Coins|1}}
|{{Coins|2}}
|{{Coins|2}}-{{NoCoins|10}}
|-
|{{plinkt|Snake hide}}
|{{plinkt|Snakeskin}}
|45
|{{Coins|15}}
|{{Coins|25}}
|{{Coins|30}}-{{NoCoins|150}}
|}
`;

const EODAN = `==Leathers==
{|class="wikitable"
!rowspan="2" colspan="2"|Raw material
!rowspan="2" colspan="2"|Product
!colspan="5"|Tanning Price with Kourend Diaries
|-
!None
!Easy
!Medium
!Hard
!Elite
|-
|{{plinkt|Cowhide}}||{{plinkt|Leather}}||{{Coins|10}}||{{Coins|8}}||{{Coins|6}}||{{Coins|4}}||{{Coins|2}}
|-
|{{plinkt|Snake hide}}<br/>([[Tai Bwo Wannai Cleanup]])||{{plinkt|Snakeskin}}||{{Coins|200}}||{{Coins|160}}||{{Coins|120}}||{{Coins|80}}||{{Coins|40}}
|}
`;

const YAK = `==Creation==
{{Recipe
|notes = {{SCP|Quest}} Partial completion of [[The Fremennik Isles]]
|members = Yes
|ticks = 1
|facilities = Thakkrad Sigmundson
|mat1 = Yak-hide
|mat2 = Coins
|mat2quantity = 5
|mat2cost = 1
|output1 = Cured yak-hide
}}`;

const TAN_LEATHER = `{{Infobox Spell
|name = Tan Leather
|level = 78
|spellbook = Lunar
|exp = 81
|cost = {{RuneReq|Astral=2|Nature=1|Fire=5}}
}}
'''Tan Leather''' is a [[Lunar spells|Lunar spell]] which tans up to 5 hides in the player's inventory without the usual cost associated with [[tanner]]s. In order to cast the spell the player must have completed the hard tier of the [[Fremennik Diary]].`;

const itemTable = (heading: string, extra: string, rows: string) => `===${heading}===
{|class="wikitable align-left-3" style="text-align:center;"
!{{SCP|Crafting}} Level
!colspan=2|Item
!Materials
!Experience
${extra}!Members
${rows}|}
`;
const ARMOUR =
  itemTable(
    'Leather',
    '',
    `|-
|1
|{{plinkt|Leather gloves}}
|{{plink|Leather}}
|13.8
|{{Members|no}}
|-
|32
|{{plinkt|Spiky vambraces (disambiguation)|pic=Spiky vambraces|txt=Spiky vambraces}} <ref>Spiky vambraces includes the leather and dragonhide versions.</ref>
|{{plink|Leather}} or {{plink|Dragon leather|pic=Green dragon leather}}<br/>{{plink|Kebbit claws}}
|5.5
|{{Members|yes}}
|-
|41
|{{plinkt|Studded body}}
|{{plink|Leather body}}<br/>{{plink|Steel studs}}
|40
|{{Members|yes}}
`,
  ) +
  ['Dragonhides', 'Yak hide', 'Hueycoatl hide armour']
    .map((h) =>
      itemTable(
        h,
        '',
        `|-
|41
|{{plinkt|Studded body}}
|{{plink|Leather body}}<br/>{{plink|Steel studs}}
|40
|{{Members|yes}}
`,
      ),
    )
    .join('') +
  itemTable(
    'Snakeskin',
    '!Experience/snakeskin\n',
    `|-
|35
|{{plinkt|Broodoo shield|pic=Broodoo shield (disease)}}
|{{plink|Snakeskin}} x2<br/>{{plink|Tribal mask|pic=Tribal mask (disease)}}<br/>{{plink|Nails|pic=Steel nails}} x8
|100
|50
|{{Members|yes}}
|-
|45
|{{plinkt|Snakeskin boots}}
|{{plink|Snakeskin}} x6
|30
|5
|{{Members|yes}}
`,
  );
const HIDE_ACTIONS = [
  action('Leather gloves', 1, 13.8, { Leather: 1 }, { tools: ['Costume needle'] }),
  action('Leather gloves', 1, 13.8, { Leather: 1, Thread: 1 }, { tools: ['Needle'] }),
  action('Snakeskin boots', 45, 30, { Snakeskin: 6, Thread: 1 }, { tools: ['Needle'] }),
  ...['Bronze nails', 'Steel nails'].map((nails) =>
    action('Broodoo shield (disease)', 35, 100, {
      Snakeskin: 2,
      'Tribal mask (disease)': 1,
      [nails]: 8,
    }),
  ),
];

describe('hides', () => {
  const leathers = () =>
    buildLeathers(parseTanners(TANNER), parseYakCuring(YAK), ['Hueycoatl hide'], ITEMS);

  it('reads amounts and materials', () => {
    expect(coinAmounts('{{Coins|2}}-{{NoCoins|10}}', 'x')).toEqual([2, 10]);
    expect(() => coinAmounts('free', 'x')).toThrow(/no coins/);
    expect(parseMaterials('{{plink|Nails|pic=Steel nails}} x8<br/>{{plink|Hammer}}')).toEqual([
      { item: 'Nails', pic: 'Steel nails', quantity: 8 },
      { item: 'Hammer', pic: null, quantity: 1 },
    ]);
  });

  it('groups tanners by price, with what each needs', () => {
    const { prices, groups } = parseTanners(TANNER);
    expect(prices[1]).toEqual({
      hide: 'Snake hide',
      leather: 'Snakeskin',
      standard: 15,
      higher: 25,
      eodan: { low: 30, high: 150 },
    });
    expect(groups.map((g) => g.tanners.map((t) => [t.name, t.location, t.requirement]))).toEqual([
      [
        ['Ellis', 'Al Kharid', null],
        ['Tanner', 'Crafting Guild', 'Crafting 40'],
      ],
      [
        ['Sbott', 'Canifis', null],
        ['Chouani', 'Auburnvale', 'Children of the Sun'],
      ],
      [['Eodan', 'Crypt of the Moon (Forthos Dungeon)', null]],
    ]);
  });

  it("reports where Eodan's own page disagrees", () => {
    expect(eodanDisagreements(EODAN, parseTanners(TANNER).prices)).toEqual([
      "Snake hide: Eodan's page says 40-200, the Tanner page says 30-150",
    ]);
  });

  it('reads yak curing, the spell and thread', () => {
    expect(parseYakCuring(YAK)).toEqual({
      hide: 'Yak-hide',
      leather: 'Cured yak-hide',
      coins: 5,
      curer: 'Thakkrad Sigmundson',
      requirement: 'The Fremennik Isles (partial)',
    });
    expect(parseTanLeather(TAN_LEATHER)).toMatchObject({
      magicLevel: 78,
      hidesPerCast: 5,
      requirement: 'Hard Fremennik Diary',
    });
    expect(
      parseThreadUses('Each spool of thread can be used five times before it is consumed.'),
    ).toBe(5);
    expect(() => parseThreadUses('Thread is used with a needle.')).toThrow(/not found/);
  });

  it('builds items with the needle recipe, a fifth of a spool and the pictured nails', () => {
    const { items, skipped } = buildHideItems(ARMOUR, HIDE_ACTIONS, leathers().leathers, 5, ITEMS);
    expect(items.map((i) => [i.id, i.leatherId, i.leatherQuantity])).toEqual([
      ['leather-gloves', 'leather', 1],
      ['broodoo-shield-disease', 'snakeskin', 2],
      ['snakeskin-boots', 'snakeskin', 6],
    ]);
    expect(items[0]!.otherInputs).toEqual([
      { item: 'Thread', itemId: ITEMS.get('Thread')!.id, quantity: 0.2 },
    ]);
    expect(items[1]!.otherInputs.map((i) => i.item)).toEqual([
      'Tribal mask (disease)',
      'Steel nails',
    ]);
    expect(skipped).toContain('Spiky vambraces (disambiguation)');
    expect(skipped).toContain('Studded body');
  });

  it('fails when a recipe and the page disagree, and flags a thin snapshot', () => {
    const changed = HIDE_ACTIONS.map((a) => (a.name === 'Snakeskin boots' ? { ...a, xp: 31 } : a));
    expect(() => buildHideItems(ARMOUR, changed, leathers().leathers, 5, ITEMS)).toThrow(
      /Snakeskin boots: recipe/,
    );
    const { leathers: rows, groups } = leathers();
    const spell = { ...parseTanLeather(TAN_LEATHER), runes: [] };
    expect(
      validateHides({ ...STAMP, tannerGroups: groups, spell, leathers: rows, items: [] }),
    ).toEqual(['hides: only 0 items', 'Tan Leather: level or runes']);
  });
});

const GEMS = itemTable(
  'Gems',
  '!Crush Experience\n',
  `|-
|13
|{{plinkt|Jade}}
|{{plink|Uncut jade}}
|20
|5
|{{Members|yes}}
|-
|20
|{{plinkt|Sapphire}}
|{{plink|Uncut sapphire}}
|50
|{{NA}}
|{{Members|no}}
`,
);
const CHART = `===Cutting chance===
{{Skilling success chart|label=Gem cutting rates
|label1=Jade|low1=100|high1=245|req1=13|color1=green|image1=Jade.png
}}`;
const FLETCHING = `===Fletching===
{|class="wikitable sortable" style="text-align: center;"
|-
!{{SCP|Fletching}} Level
!Input
!Material Cost<ref>Cost calculated assuming all inputs are purchased from the [[Grand Exchange]].</ref>
!Output
!Sell Price
|-
|26
|{{plink|Jade}}
|{{Coins|{{GEP|Jade}}}}
|{{plink|Jade bolt tips}} x12
|{{Coins|{{GEP|Jade bolt tips|12}}}}
|-
|}`;

describe('gems', () => {
  const actions = [
    action('Jade', 13, 20, { 'Uncut jade': 1 }),
    action('Sapphire', 20, 50, { 'Uncut sapphire': 1 }),
  ];

  it('joins cutting, crush chance and bolt tips', () => {
    const tips = new Map([
      ['Jade', parseBoltTips(FLETCHING, 'Jade')],
      ['Sapphire', parseBoltTips('No such section', 'Sapphire')],
    ]);
    const gems = buildGems(
      parseItemTable(GEMS, 'Gems'),
      parseCrushChart(CHART),
      tips,
      actions,
      ITEMS,
    );
    expect(gems[0]).toMatchObject({
      id: 'jade',
      uncut: 'Uncut jade',
      crush: { xp: 5, low: 100, high: 245 },
      boltTips: { item: 'Jade bolt tips', quantity: 12, fletchingLevel: 26 },
    });
    expect(gems[1]).toMatchObject({ id: 'sapphire', crush: null, boltTips: null });
    expect(validateGems({ ...STAMP, gems })).toEqual(['gems: only 2']);
  });

  it('fails when crush XP has no chance to go with it', () => {
    expect(() =>
      buildGems(parseItemTable(GEMS, 'Gems'), new Map(), new Map(), actions, ITEMS),
    ).toThrow(/Jade: crush XP/);
  });

  it('fails when the columns change', () => {
    expect(() => parseItemTable(GEMS.replace('!Materials', '!Uses'), 'Gems')).toThrow(/columns/);
  });
});

describe('crafting hub', () => {
  it('gives empty tabs, not an error, before the first sync', async () => {
    expect(await craftingHub(emptyLoaders())).toEqual({
      jewellery: { syncedAt: null, sources: [], items: [] },
      hides: {
        syncedAt: null,
        sources: [],
        tannerGroups: [],
        spell: null,
        leathers: [],
        items: [],
      },
      gems: { syncedAt: null, sources: [], gems: [] },
    });
  });
});
