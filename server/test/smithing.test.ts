/**
 * Smithing unique tabs: the pure parsers behind `pnpm sync:smithing` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import {
  buildMetal,
  furnaceBars,
  parseBarXp,
  parseFoundryRewards,
  parseFurnaceFees,
  parseFurnaceRates,
  parseMetals,
  parseMoulds,
  parseSmithables,
  validateBlastFurnace,
  validateFoundry,
  validateSmithables,
} from '../scripts/lib/smithing.js';
import { materialCost, saleValue, smithingHub } from '../src/skills/smithing/index.js';
import type { ItemQty, SkillAction } from '../src/snapshots/types.js';
import type { PriceBook } from '../src/sources/prices.js';
import { emptyLoaders } from './helpers.js';

// "Blast Furnace": two sections, trimmed to a few rows.
const FURNACE = `==Requirements==
* Started {{SCP|Quest}} [[The Giant Dwarf]] to gain access to [[Keldagrim]].
* {{NoCoins|2500|c}} per 10 minutes of use. {{SCP|Smithing|60|link=yes}}{{Boostable|no}} allows you to skip this fee.
** Equipping the [[Ring of Charos(a)]] will reduce the entrance fee to {{NoCoins|1250|c}}, if you go through [[Blast Furnace Foreman]]'s dialogue {{Chat option|1|3|2|3}}.
* On Blast Furnace [[World#Themed worlds|themed worlds]], {{NoCoins|72000|c}} per hour (1,200 coins per minute) must be deposited into the [[coffer (Blast Furnace)|coffer]] near the bank chest to pay the dwarven workers operating the blast furnace. The fee is time-based ({{NoCoins|12|c}} per [[RuneScape clock|tick]]). Coins in the coffer are only spent while logged in at the Blast Furnace basement on a Blast Furnace world. The unspent amount can be withdrawn at any time, even in non-Blast Furnace worlds.


==Experience rates==
{| class="wikitable align-left-2 sortable" style="text-align:center;"
! colspan="2" rowspan="2" class="unsortable" |Bar
! colspan="2" |{{SCP|Smithing}}&nbsp;[[Smithing]]
! colspan="2" |Default
! colspan="2" |[[Coal bag]]
|-
!Level
!XP
! class="unsortable" |Bars/h<!--
Assumptions (these are not meant to be tick-perfect, just generally fast)
Ice gloves + stampots
Coal+Coal trip: 27 ticks
Coal+Ore+Retrieve bars trip: 29 ticks
Plain ore trip: 24 ticks (22 is tick perfect)
Multiply calculated rates by 0.98 to account for stam pot usage/conveyor stall/general server lag.
Round down to nearest multiple of 50 for upper bound. Lower bound is 85% and rounded down as well.
-->
! data-sort-type="number" |XP/h
! class="unsortable" |Bars/h
! data-sort-type="number" |XP/h
|-
|{{plinkt|Bronze bar|txt=Bronze}}||1||6.2||2,900–3,400||18,000–20,100|| data-sort-value="18.0" {{NA|colspan=2|No change}}
|-
|{{plinkt|Silver bar|txt=Silver}}||20||13.6||5,800–6,850||78,900–93,200|| data-sort-value="78.9" {{NA|colspan=2|No change}}
|-
|{{plinkt|Lead bar|txt=Lead}}||25||15.5||2,900–3,400||45,000-52,700|| data-sort-value="45" {{NA|colspan=2|No change}}
|-
|{{plinkt|Steel bar|txt=Steel}}||30||17.5||2,900–3,400||50,800–59,500||4,650–5,450||81,400–95,400
|-
|{{plinkt|Gold bar|txt=Gold}}||40||22.5||5,800–6,850||130,500–154,100|| data-sort-value="130.5" {{NA|colspan=2|No change}}
|-
|{{plinkt|Goldsmith gauntlets|txt=Gold (gauntlets)}}||40||56.2||5,600–6,600||314,700–370,900|| data-sort-value="314.7" {{NA|colspan=2|No change}}
|-
|{{plinkt|Smithing cape|txt=Gold (Smithing cape)}}||99||56.2||5,800–6,850||326,000–385,000<ref group="n">At "[[RuneScape clock|tick-perfect]]" rates, players can achieve upwards of 420,000 experience per hour.</ref>|| data-sort-value="326.0" {{NA|colspan=2|No change}}
|-
|{{plinkt|Mithril bar|txt=Mithril}}||50||30||1,900–2,250||57,000–67,500||3,150–3,700||94,500–111,000
|-
|{{plinkp|Mithril bar}}{{plinkp|Gold bar}}||[[Mithril bar|Mithril]] hybrid<ref name="hybrid" group="n">Hybrid method combining smelting of gold and another primary ore. See [[/Strategies#Hybrid method]].</ref>||50||{{#expr:(30 + 56.2) / 2 round 1}}<ref name="hybrid xp" group="n">Average experience per bar of primary metal and gold with gauntlets.</ref>||{{NA|colspan=2|N/A<ref name="hybrid coal bag" group="n">Hybrid bar patterns require the use of the coal bag.</ref>}}||2,225–2,625 mithril</br>2,225–2,625 gold||191,800–226,300
|-
|{{plinkt|Adamantite bar|txt=Adamantite}}||70||37.5||1,450–1,700||54,400–63,800||2,400–2,800||90,000–105,000
|-
|{{plinkp|Adamantite bar}}{{plinkp|Gold bar}}||[[Adamantite bar|Adamantite]] hybrid<ref name="hybrid" group="n" />||70||{{#expr:(37.5 + 56.2 * 2) / 3 round 1}}<ref name="hybrid xp" group="n">Average experience per bar of primary metal and gold with gauntlets.</ref>||{{NA|colspan=2|N/A<ref name="hybrid coal bag" group="n" />}}||1,475–1,750 adamantite</br>2,950–3,500 gold||221,100–262,300
|}
<references group="n" />`;

// "Giants' Foundry": both mould tables and the rewards, trimmed. The stated total is for these rows.
const FOUNDRY = `===Default moulds===
{| class="wikitable sortable align-left-1 align-left-2" style="text-align:center;"
! rowspan="2" | Mould name
! rowspan="2" | Mould type
! colspan="6" | Style
! rowspan="2" | Optimal<br/>commissions
|-
! Broad
! Narrow
! Heavy
! Light
! Spiked
! Flat
|-
|[[File:Chopper Forte.png|link=]] Chopper Forte
|Forte
|4
|{{NA|0}}
|{{NA|0}}
|4
|{{NA|0}}
|4
|{{NA|0}}
|-
|[[File:Saw Tip.png|link=]] Saw Tip
|Tip
|6
|{{NA|0}}
|8
|{{NA|0}}
|8
|{{NA|0}}
|1
|}

===Purchasable moulds===
Purchasing all of them costs a total of 1150 [[Foundry Reputation|foundry reputation]] points.
{| class="wikitable sortable lighttable align-left-2 align-left-3" style="text-align:center;"
! rowspan="2" | Level
! rowspan="2" | Mould name
! rowspan="2" | Mould type
! rowspan="2" | Cost ([[Foundry Reputation|Rep]])
! colspan="6" | Style
! rowspan="2" | Optimal<br/>commissions
|-
! Broad
! Narrow
! Heavy
! Light
! Spiked
! Flat
|-
|{{SCP|Smithing|50}}
|[[File:Stiletto Forte.png|link=]] Stiletto Forte
|Forte
|300
|{{NA|0}}
|8
|{{NA|0}}
|10
|{{NA|0}}
|8
|2
|-
|{{SCP|Smithing|71}}
|[[File:Fleur de Blade.png|link=]] Fleur de Blade
|Blade
|400
|4
|{{NA|0}}
|18
|{{NA|0}}
|1
|{{NA|0}}
|4
|-
|{{SCP|Smithing|81}}
|[[File:The Point!.png|link=]] The Point!
|Tip
|450
|2
|{{NA|0}}
|{{NA|0}}
|1
|{{NA|0}}
|22
|3 + 1 tied<ref name="b" />
|}

==Rewards==
{| class="wikitable sortable lighttable align-left-2" style="text-align:center;"
|+Giants Foundry Item Rewards
! colspan="2" |Item
!Foundry Reputation
|-
|{{plinkt|Double ammo mould|pic=Double ammo mould}}<ref group="n">Can only be purchased if the player has completed the [[Dwarf Cannon]] quest.</ref>
|2,000
|-
|{{plinkt|Kovac's grog}}
|300
|-
|{{plinkt|Ore pack (Giants' Foundry)|txt=Ore pack}}
|200
|-
|{{plinkt|Smiths gloves}}<ref group="n">Can be used on a pair of [[ice gloves]] to create [[smiths gloves (i)]], which combine the effects of both.</ref>
|3,500
|}
<references group="n" />`;

// "Giants' Foundry/Mould List", the same moulds.
const MOULD_LIST = `{| class="wikitable sortable lighttable"
|+ Tip Moulds
|-
! Mould !! Level !! Points !! Narrow !! Broad !! Light !! Heavy !! Flat !! Spiked
|-
|[[File:Saw Tip.png|link=]] Saw Tip || 15 || - || - || 6 || - || 8 || - || 8
|-
|[[File:The Point!.png|link=]] The Point! || 81 || 450 || - || 2 || 1 || - || 22 || -
|}

{| class="wikitable sortable lighttable"
|+ Blade Moulds
|-
! Mould !! Level !! Points !! Narrow !! Broad !! Light !! Heavy !! Flat !! Spiked
|-
|[[File:Fleur de Blade.png|link=]] Fleur de Blade || 71 || 400 || - || 4 || - || 18 || - || 1
|}

{| class="wikitable sortable lighttable"
|+ Forte Moulds
|-
! Mould !! Level !! Points !! Narrow !! Broad !! Light !! Heavy !! Flat !! Spiked
|-
|[[File:Chopper Forte.png|link=]] Chopper Forte || 15 || - || - || 4 || 4 || - || 4 || -
|-
|[[File:Stiletto Forte.png|link=]] Stiletto Forte || 50 || 300 || 8 || - || 10 || - || 8 || -
|}`;

// "Template:SmithingTableHead", up to the XP switch.
const HEAD = `<includeonly>{| class="wikitable sortable align-left-3" style="text-align:center;"
{{#vardefine:bar_xp|{{#switch:{{lc:{{{type}}}}}
|    bronze = 12.5
|      iron = 25
|     steel = 37.5
|      gold = 30
|   mithril = 50
|adamantite = 62.5
|    runite = 75
}}}}
`;

// "Template:Smithing/Steel bar", trimmed.
const STEEL = `{{SmithingTableHead|type=steel|displayHA={{{displayHA|yes}}}}}
{{SmithingTableRow|item=Steel dagger|level=30|bars=1|members=no}}
{{SmithingTableRow|item=Steel nails|level=34|bars=1|qty=15|members=no}}
{{SmithingTableRow|item=Steel dart tip|txt=Dart tips|level=34|bars=1|qty=10|members=yes|ref=<ref group="s">Requires completion of [[The Tourist Trap]].</ref>}}
{{SmithingTableRow|item=Steel spear|level=35|xp=75|bars=1|members=yes|extracost={{GEP|Willow logs}}|ref=<ref group="s" name="barb">Requires 1 willow [[log]] and the [[Barbarian Training]] [[miniquest]].</ref>}}
{{SmithingTableRow|item=Steel hasta|level=35|xp=75|bars=1|members=yes|ref=<ref group="s" name="barb"/>}}
{{SmithingTableRow|item=Steel cannonball|level=35|bars=1|xp=25.6|qty=4|members=yes|ref=<ref group="s">Requires completion of [[Dwarf Cannon]].</ref>}}
{{SmithingTableRow|item=Steel platebody|level=48|bars=5|members=no}}`;

// "Template:Smithing/Gold bar", whole.
const GOLD = `{| class="wikitable align-left-3" style="text-align:center;"
!{{SCP|Smithing}} Level
! colspan="2" |Item
!Experience
!Bars
!Members
|-
|50
|{{plinkt|Gold helmet|txt=Helmet}}<ref>Requires completion of [[Between a Rock...]].</ref>
|30
|3
|{{Members|yes}}
|-
|50
|{{plinkt|Gold bowl|txt=Bowl}}<ref>Requires completion of [[Legends' Quest]].</ref>
|30
|2
|{{Members|yes}}
|}
<references />`;

const qty = (item: string, quantity = 1, itemId: number | null = 1): ItemQty => ({
  item,
  itemId,
  quantity,
});
const action = (
  over: Pick<SkillAction, 'level' | 'xp' | 'inputs' | 'outputs' | 'facilities'>,
): SkillAction => ({
  id: over.outputs[0]!.item.toLowerCase().replaceAll(' ', '-'),
  name: over.outputs[0]!.item,
  wikiPage: over.outputs[0]!.item,
  members: true,
  ticks: 5,
  tools: [],
  otherSkills: [],
  category: 'Smithing',
  source: 'recipe',
  ...over,
});
const bar = (name: string, level: number, xp: number, inputs: ItemQty[]) =>
  action({ level, xp, inputs, outputs: [qty(`${name} bar`)], facilities: ['Blast Furnace'] });

const ACTIONS = [
  bar('Bronze', 1, 6.2, [qty('Copper ore'), qty('Tin ore')]),
  bar('Silver', 20, 13.7, [qty('Silver ore')]),
  bar('Lead', 25, 15.5, [qty('Lead ore', 2)]),
  bar('Steel', 30, 17.5, [qty('Iron ore'), qty('Coal')]),
  bar('Gold', 40, 22.5, [qty('Gold ore')]),
  bar('Mithril', 50, 30, [qty('Mithril ore'), qty('Coal', 2)]),
  bar('Adamantite', 70, 37.5, [qty('Adamantite ore'), qty('Coal', 3)]),
];
const BARS = furnaceBars(ACTIONS);

describe('Blast Furnace', () => {
  it('reads the coffer and foreman fees', () => {
    expect(parseFurnaceFees(FURNACE)).toEqual({
      cofferPerHour: 72000,
      foremanFee: 2500,
      foremanFeeCharos: 1250,
      foremanMinutes: 10,
      foremanFreeLevel: 60,
    });
    expect(() => parseFurnaceFees(FURNACE.replace('per 10 minutes', 'per visit'))).toThrow(
      /foreman/,
    );
  });

  const rates = parseFurnaceRates(FURNACE, BARS);
  const rate = (id: string) => rates.find((r) => r.id === id);

  it('reads a bar that gains from the coal bag, and one that does not', () => {
    expect(rates).toHaveLength(11);
    expect(rate('steel')).toEqual({
      id: 'steel',
      name: 'Steel',
      level: 30,
      xpPerBar: 17.5,
      needs: null,
      note: '',
      coalBagHelps: true,
      coalBagRequired: false,
      products: [
        {
          barId: 'steel-bar',
          perHour: { low: 2900, high: 3400 },
          perHourCoalBag: { low: 4650, high: 5450 },
        },
      ],
      xpPerHour: { low: 50800, high: 59500 },
      xpPerHourCoalBag: { low: 81400, high: 95400 },
    });
    expect(rate('lead')).toMatchObject({
      coalBagHelps: false,
      xpPerHour: { low: 45000, high: 52700 },
      xpPerHourCoalBag: { low: 45000, high: 52700 },
    });
  });

  it('keeps the recipe XP where the page rounds it, and names the item behind boosted gold', () => {
    expect(rate('silver')?.xpPerBar).toBe(13.7);
    expect(rate('gold')).toMatchObject({ xpPerBar: 22.5, needs: null });
    expect(rate('gold-gauntlets')).toMatchObject({ xpPerBar: 56.2, needs: 'Goldsmith gauntlets' });
    expect(rate('gold-smithing-cape')).toMatchObject({ level: 99, needs: 'Smithing cape' });
    expect(rate('gold-smithing-cape')?.note).toMatch(/420,000 experience per hour/);
  });

  it('works out the average XP of a hybrid from its bars', () => {
    expect(rate('mithril-hybrid')).toMatchObject({
      xpPerBar: 43.1,
      coalBagRequired: true,
      xpPerHour: null,
      products: [
        { barId: 'mithril-bar', perHour: null, perHourCoalBag: { low: 2225, high: 2625 } },
        { barId: 'gold-bar', perHour: null, perHourCoalBag: { low: 2225, high: 2625 } },
      ],
    });
    expect(rate('adamantite-hybrid')?.xpPerBar).toBe(50);
  });

  it('fails on a changed column, an unreadable rate or XP that disagrees with the recipe', () => {
    expect(() => parseFurnaceRates(FURNACE.replace('!Level', '!Lvl'), BARS)).toThrow();
    expect(() => parseFurnaceRates(FURNACE.replace('4,650–5,450', 'lots'), BARS)).toThrow(
      /Steel.*not a range/,
    );
    expect(() => parseFurnaceRates(FURNACE.replace('||17.5||', '||19||'), BARS)).toThrow(
      /does not match the recipe/,
    );
  });

  it('flags rates that do not add up', () => {
    const snapshot = {
      skill: 'smithing' as const,
      syncedAt: '',
      sources: [],
      fees: parseFurnaceFees(FURNACE),
      bars: BARS,
      rates,
    };
    const tooFew = /^only/;
    expect(validateBlastFurnace(snapshot).filter((e) => !tooFew.test(e))).toEqual([]);
    const wrong = rates.map((r) =>
      r.id === 'steel' ? { ...r, xpPerHour: { low: 1, high: 2 } } : r,
    );
    expect(validateBlastFurnace({ ...snapshot, rates: wrong })).toContain(
      'rate steel: bars/h times XP is not its XP/h',
    );
  });
});

describe("Giants' Foundry", () => {
  const items = buildItemIndex([{ id: 27014, name: "Kovac's grog" }]);

  it('reads both mould tables, with default levels from the mould list', () => {
    const moulds = parseMoulds(FOUNDRY, MOULD_LIST);
    expect(moulds.map((m) => [m.id, m.type, m.level, m.cost])).toEqual([
      ['chopper-forte', 'Forte', 15, null],
      ['saw-tip', 'Tip', 15, null],
      ['stiletto-forte', 'Forte', 50, 300],
      ['fleur-de-blade', 'Blade', 71, 400],
      ['the-point', 'Tip', 81, 450],
    ]);
    expect(moulds[1]).toMatchObject({
      broad: 6,
      narrow: 0,
      heavy: 8,
      light: 0,
      spiked: 8,
      flat: 0,
    });
  });

  it('fails when the two pages disagree or the total is off', () => {
    expect(() => parseMoulds(FOUNDRY, MOULD_LIST.replace('|| 71 ||', '|| 72 ||'))).toThrow(
      /Fleur de Blade: level is 71/,
    );
    expect(() => parseMoulds(FOUNDRY.replace('1150', '5400'), MOULD_LIST)).toThrow(
      /add up to 1150/,
    );
  });

  it('reads rewards with their footnotes, and ids from the Wiki item name', () => {
    const rewards = parseFoundryRewards(FOUNDRY, items);
    expect(rewards.map((r) => [r.id, r.name, r.cost, r.itemId])).toEqual([
      ['double-ammo-mould', 'Double ammo mould', 2000, null],
      ['kovacs-grog', "Kovac's grog", 300, 27014],
      ['ore-pack-giants-foundry', 'Ore pack', 200, null],
      ['smiths-gloves', 'Smiths gloves', 3500, null],
    ]);
    expect(rewards[0]!.note).toBe(
      'Can only be purchased if the player has completed the Dwarf Cannon quest.',
    );
  });

  it('flags a mould and a reward that would share a tick', () => {
    const moulds = parseMoulds(FOUNDRY, MOULD_LIST);
    const [reward] = parseFoundryRewards(FOUNDRY, items);
    const errors = validateFoundry({
      skill: 'smithing',
      syncedAt: '',
      sources: [],
      moulds,
      rewards: [{ ...reward!, id: 'the-point' }],
    });
    expect(errors.some((e) => e.includes('the-point'))).toBe(true);
  });
});

describe('smithables', () => {
  const barXp = parseBarXp(HEAD);
  const steel = parseSmithables(STEEL, 'Template:Smithing/Steel bar', barXp);
  const metal = { name: 'Steel', bar: 'Steel bar', template: 'Template:Smithing/Steel bar' };
  const items = buildItemIndex([]);

  it('lists the metals and skips Dragon', () => {
    const page = `===Smithing tables===
====Steel====
{{Smithing/Steel bar|displayHA=yes}}
====Gold====
{{Smithing/Gold bar}}
====Dragon====

Although there are no [[Orikalkum|Dragon]] bars in the game, there are several dragon tier items.
`;
    expect(parseMetals(page).map((m) => [m.name, m.bar, m.template])).toEqual([
      ['Steel', 'Steel bar', 'Template:Smithing/Steel bar'],
      ['Gold', 'Gold bar', 'Template:Smithing/Gold bar'],
    ]);
    expect(() => parseMetals(page.replace('{{Smithing/Gold bar}}', ''))).toThrow(/Gold/);
  });

  it('uses bar XP times bars unless the row states its own, and repeats named footnotes', () => {
    const row = (item: string) => steel.find((r) => r.item === item);
    expect(row('Steel platebody')).toMatchObject({ level: 48, bars: 5, xp: 187.5, quantity: 1 });
    expect(row('Steel nails')).toMatchObject({ xp: 37.5, quantity: 15, members: false });
    expect(row('Steel cannonball')).toMatchObject({ xp: 25.6, quantity: 4 });
    expect(row('Steel hasta')?.note).toBe(
      'Requires 1 willow log and the Barbarian Training miniquest.',
    );
  });

  it("reads gold's plain table", () => {
    expect(parseSmithables(GOLD, 'Template:Smithing/Gold bar', barXp)).toEqual([
      {
        item: 'Gold helmet',
        level: 50,
        bars: 3,
        xp: 30,
        quantity: 1,
        members: true,
        note: 'Requires completion of Between a Rock....',
      },
      {
        item: 'Gold bowl',
        level: 50,
        bars: 2,
        xp: 30,
        quantity: 1,
        members: true,
        note: "Requires completion of Legends' Quest.",
      },
    ]);
  });

  const spear = action({
    level: 35,
    xp: 75,
    inputs: [qty('Steel bar'), qty('Willow logs')],
    outputs: [qty('Steel spear', 1, 1241)],
    facilities: ['Barbarian anvil'],
  });
  const spearRow = steel.filter((r) => r.item === 'Steel spear');

  it('joins a row to its one recipe, keeping the extra materials', () => {
    const built = buildMetal(metal, spearRow, [...ACTIONS, spear], items);
    expect(built.items).toEqual([
      expect.objectContaining({
        id: 'steel-spear',
        bars: 1,
        itemId: 1241,
        inputs: spear.inputs,
        facility: 'Barbarian anvil',
      }),
    ]);
  });

  it('fails on no recipe, two recipes or different XP', () => {
    expect(() => buildMetal(metal, spearRow, [], items)).toThrow(/0 recipes match Steel spear/);
    expect(() => buildMetal(metal, spearRow, [spear, spear], items)).toThrow(/2 recipes/);
    expect(() => buildMetal(metal, spearRow, [{ ...spear, xp: 70 }], items)).toThrow(/75 XP/);
  });

  it('flags a short snapshot', () => {
    const metals = [buildMetal(metal, spearRow, [spear], items)];
    const errors = validateSmithables({ skill: 'smithing', syncedAt: '', sources: [], metals });
    expect(errors).toContain('only 1 metals');
    expect(errors).toContain('metal steel: only 1 items');
  });
});

describe('smithingHub', () => {
  it('gives empty tabs before the first sync', async () => {
    const hub = await smithingHub(emptyLoaders());
    expect(hub.blastFurnace).toEqual({
      syncedAt: null,
      sources: [],
      fees: null,
      bars: [],
      rates: [],
    });
    expect(hub.foundry).toMatchObject({ moulds: [], rewards: [] });
    expect(hub.smithables.metals).toEqual([]);
  });
});

describe('prices', () => {
  const book = {
    byId: (id: number) => ({ 1: { high: 10, low: 8 }, 2: { high: null, low: 5 } })[id] ?? null,
  } as unknown as PriceBook;

  it('buys at the high price and sells at the low one', () => {
    expect(materialCost([qty('Coal', 3)], book)).toBe(30);
    expect(saleValue(1, 15, book)).toBe(120);
  });

  it('is unknown when any price or id is missing', () => {
    expect(materialCost([qty('Coal'), qty('Iron ore', 1, 2)], book)).toBeNull();
    expect(materialCost([qty('Coal'), qty('Blurite ore', 1, null)], book)).toBeNull();
    expect(saleValue(null, 1, book)).toBeNull();
    expect(saleValue(3, 1, book)).toBeNull();
  });
});
