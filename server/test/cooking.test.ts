/**
 * Cooking unique tabs: the pure parsers behind `pnpm sync:cooking` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildBurnLevels,
  buildFoods,
  cookingLevelOf,
  parseBurnCell,
  parseBurnTables,
  parseFoods,
  parseHeals,
  validateBurnLevels,
  validateFoods,
} from '../scripts/lib/cooking.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { cookingHub, gpPerHitpoint } from '../src/skills/cooking/index.js';
import type { SkillAction } from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

// "Cooking/Burn level", each table trimmed to a few rows.
const BURN = `==Food types==
===Affected by cooking gauntlets===
{| class="wikitable sortable align-left-2" style="text-align:center;"
|-
!colspan=2 rowspan=2|Food
!rowspan=2|[[Fire]]
!rowspan=2|[[Range]]<sup><span style="border-bottom:1px black dotted" title="Lower chance of burning than on an open fire.">?</span></sup>
!colspan=2|[[Hosidius Kitchen|Hosidius]]<sup><span style="border-bottom:1px black dotted" title="The Hosidius Kitchen range multiplies the chance-to-not-burn roll by 1.05 or 1.10 with the elite diary completed.">?</span></sup>
!colspan=3|[[Cooking gauntlets|Gauntlets]]
!rowspan=2|[[Experience]]
!rowspan=2|Members?
|-
!5%
![[Kourend & Kebos Diary#Rewards 4|10%]]<ref group="h" name="kebos">The value will be N/A if the level required to not burn with the [[Elite Kourend & Kebos Diary]] completed is lower than the level required to complete the diary (level 84).</ref>
!Default<ref group="h" name="default">Using cooking gauntlets at a fire or normal range.</ref>
!Hosidius 5%
![[Kourend & Kebos Diary#Rewards 4|Hosidius 10%]]<ref group=h name=kebos />
|-
|{{plinkt|Lobster}}
|74
|74
|70
|{{NA}}
|64
|60
|{{NA}}
|120
|{{Members|no}}
|-
|{{plinkt|Shark}}
| -
| -
| -
|98
|94
|89
|84
|210
|{{Members|yes}}
|}

===Affected by Lumbridge Castle range===
{| class="wikitable sortable align-left-2" style="text-align:center;"
|-
!colspan="2"|Food
![[Fire]]
![[Range|Normal<br>range]]{{Note|Lower chance of burning than on an open fire.|?}}
![[Cooking range (Lumbridge Castle)|Castle<br/>range]]{{Note|Slightly lower chance to burn than both open fire and standard ranges.|?}}
![[Experience]]
!Members?
|-
|{{plinkt|Bread}}
|{{NA}}
|38
|34
|40
|{{Members|no}}
|-
|{{plinkt|Giant carp}}
|45
|{{NA}}
|41
|0
|{{Members|yes}}
|-
|{{plinkt|Mackerel}}
|45
|{{NA}}
|41
|60
|{{Members|yes}}
|-
|{{plinkt|Lean snail meat}}
|47
|50
|46
|80
|{{Members|yes}}
|-
|{{plinkt|Stew}}
|58
|{{NA}}
|54
|117
|{{Members|no}}
|}

===Meats===
{| class="wikitable sortable align-left-2" style="text-align:center;"
|-
!colspan=2 rowspan=2|Food
!rowspan=2|[[Fire]]
!rowspan=2|[[Range]]{{Note|Generally lower chance of burning than on an open fire. Value is N/A if it does not reduce burn chance.|?}}
!colspan=2|[[Hosidius Kitchen|Hosidius]]{{Note|The Hosidius Kitchen range multiplies the chance-to-not-burn roll by 1.05 or 1.10 with the elite diary completed.|?}}
!rowspan=2|[[Experience]]
!rowspan=2|Members?
|-
!5%
![[Kourend & Kebos Diary#Rewards 4|10%]]<ref group="h" name="kebos">The value will be N/A if the level required to not burn with the [[Elite Kourend & Kebos Diary]] completed is lower than the level required to complete the diary (level 84).</ref>
|-
|{{plinkt|Mackerel}}
|45
|{{NA}}
|42
|{{NA}}
|60
|{{Members|yes}}
|-
|{{plinkt|Lean snail meat}}
|47
|50
|47
|{{NA}}
|95
|{{Members|yes}}
|-
|{{plinkt|Bass}}
|79

|{{NA}}
|75
|{{NA}}
|130
|{{Members|yes}}
|-
|{{plinkt|Cooked chompy}}
|99
|{{NA}}
|{{NA}}
|{{NA}}
|100
|{{Members|yes}}
|-
|[[File:Haddock.png|link=Haddock]]
|[[Haddock]]
| -
| -
|99
|96
|180
|{{Members|yes}}
|}

===Other foods===
{| class="wikitable sortable align-left-2" style="text-align:center;"
|-
!colspan=2 rowspan=2|Food
!rowspan=2|[[Fire]]/[[Range]]
!colspan=2|[[Hosidius Kitchen|Hosidius]]{{Note|The Hosidius Kitchen range multiplies the chance-to-not-burn roll by 1.05 or 1.10 with the elite diary completed.|?}}
!rowspan=2|[[Experience]]
!rowspan=2|Members?
|-
!5%
![[Kourend & Kebos Diary#Rewards 4|10%]]<ref group="h" name="kebos">The value will be N/A if the level required to not burn with the [[Elite Kourend & Kebos Diary]] completed is lower than the level required to complete the diary (level 84).</ref>
|-
|{{plinkt|Stew}}
|58
|55
|{{NA}}
|117
|{{Members|no}}
|-
|{{plinkt|Fried onions}}
|77
|73
|{{NA}}
|60
|{{Members|yes}}
|}

===Ruins of Camdozaal fish===
{| class="wikitable sortable align-left-2" style="text-align:center;"
|-
!colspan=2|Fish
![[Preparation Table]]
!With [[Preparation buff]]
![[Experience]]
!Members?
|-
|{{plinkt|Guppy}}
|42
|36
|12
|{{Members|no}}
|}

===Raids food===
{| class="wikitable sortable align-left-2" style="text-align:center;"
|-
!colspan=2|Food
![[Fire]]
![[Experience]]
!Members?
|-
|{{plinkt|Kyren fish (6)|txt=Kyren fish}}
|99
|28
|{{Members|yes}}
|-
|{{plinkt|Psykk bat (6)|txt=Psykk bat}}
|?
|28
|{{Members|yes}}
|}

==Obtaining burnt food items==
===By safe cook level===
{| class="wikitable"
!Item
|-
|{{plinkt|Burnt shrimp}}
|}
`;

// "Food", the three tables trimmed to a few rows.
const FOOD = `==Popular foods==
{{see also|Food/All food}}
This list only includes some of the most popular foods. You can find a list of all foods [[Food/All_food|here]], and a list of all cooked foods under the [[Cooking]] skill.
{| class="wikitable sortable align-center-1 align-right-6 align-right-7"
! colspan=2 |Food
!Heals
! data-sort-type=number |Skills<br/>Needed
!Notes
!GP per heal{{efn|GP per heal on food that take multiple bites indicate the total hitpoints healed, rather than per bite or dose.}}
!GE price
!Members
|-
|{{plinkt|Bread}}
|5
|{{SCP|Cooking|1}}
|Baked by players, see [[Cooking]] skill.
Can be [[Thieving|stolen]] from [[East Ardougne#Marketplace|East Ardougne]], [[Keldagrim]], [[Kourend Castle]] and [[Hosidius]] Farmers' Market.
|{{Coins|{{GEP|Bread}}/5}}
|{{Coins|{{GEP|Bread}}}}
|{{members|No}}
|-
|{{plinkt|Peach}}
|8
|{{SCP|Magic|60}}
|Created with the [[Bones to Peaches]] magic spell or tablet after unlocking it from the [[Mage Training Arena]].<br/>Replenishable food source when bones are available.
|{{Coins|(({{GEP|Nature rune}} * 2)+({{GEP|Water rune}} * 4)+({{GEP|Earth rune}} * 4))/ 10 / 8}}
|{{Coins|({{GEP|Nature rune}} * 2)+({{GEP|Water rune}} * 4)+({{GEP|Earth rune}} * 4)}}{{efn|Estimate: Converting 10 bones with one spell.}}
|{{members|Yes}}
|-
|{{plinkt|Cake}}
| data-sort-value=12 |4 × 3
|{{SCP|Cooking|40}}
|Baked by players, see [[Cooking]] skill.<br/>Heals 4 Hitpoints per bite (3 bites total).<br/>Can be [[Thieving|stolen]] from [[East Ardougne#Marketplace|East Ardougne]], [[Keldagrim]], [[Kourend Castle]] and [[Hosidius]] Farmers' Market. 
|{{Coins|{{GEP|Cake}}/12}}
|{{Coins|{{GEP|Cake}}}}
|{{members|No}}
|-
|{{plinkt|Snowy_knight_(item)|txt=Snowy knight}}
| 15
|{{SCP|Hunter|35}}
|Caught via hunter while having a [[Butterfly jar]].<br/>Can be released to restore 15 Hitpoints.<br/>Use on another player with accept aid turned on to heal them and up to 3 other players in a 5x5 area around them (including yourself), healing up to 60 Hitpoints total.<br/>Will not increase the delay before your next attack.
|{{Coins|{{GEP|Snowy_knight_(item)}}/15}}
|{{Coins|{{GEP|Snowy_knight_(item)}}}}
|{{members|Yes}}
|-
|{{plinkt|Cooked kyatt}}
| data-sort-value=17 |9 + 8
|{{SCP|Cooking|51}} {{SCP|Hunter|55}}
|Caught via hunter. If a second hunter meat is eaten before the effect happens, only the most recent secondary heal will occur.
|{{Coins|{{GEP|Cooked kyatt}}/17}}
|{{Coins|{{GEP|Cooked kyatt}}}}
|{{members|Yes}}
|-
|{{plinkt|Guthix rest}}
| data-sort-value=20 |5 × 4
|{{SCP|Herblore|18}}
|Requires partial completion of [[One Small Favour]] to make and consume.<br/>Can boost 5 Hitpoints above max. Restores 5% run energy and reduces [[poison]] damage by 1 and reduces [[venom]] to poison.<br/>In many cases, it may not be considered food as it is a [[Herblore#Potions|potion]] made with the [[Herblore]] skill; however in some raids, it is a food and cannot be consumed.<br/>Will not increase the delay until your next attack.
|{{Coins|{{GEP|Guthix rest(4)}}/20}}
|{{Coins|{{GEP|Guthix rest(4)}}}}
|{{members|Yes}}
|-
|{{plinkt|Manta ray}}
|22
|{{SCP|Cooking|91}}{{SCP|Fishing|81}}
|Can be caught with fishing from [[Fishing Trawler]] [[minigame]], [[drift net fishing]], [[Tempoross]]<br/> Drops from [[Zulrah]], [[Vorkath]], and the [[Tombs of Amascut]].
|{{Coins|{{GEP|Manta ray}}/22}}
|{{Coins|{{GEP|Manta ray}}}}
|{{members|Yes}}
|-
|{{plinkt|Anglerfish}}
| data-sort-value=22 |3 to 22
|{{SCP|Cooking|84}} {{SCP|Fishing|82}}
|Caught by using a [[fishing rod]] with [[sandworms]].<br/>Healing dependent on the player's [[Hitpoints]] level (complex, [[Anglerfish#Formula for healing|see page]])<br/>Can boost Hitpoints above maximum equal to the amount it heals.
|{{Coins|{{GEP|Anglerfish}}/22}} – {{Coins|{{GEP|Anglerfish}}/3}}
|{{Coins|{{GEP|Anglerfish}}}}
|{{members|Yes}}
|-
|{{plinkt|Strawberries|txt=Basket of strawberries}}
| data-sort-value=30 |(1&nbsp;to&nbsp;6)&nbsp;×&nbsp;5
|{{SCP|Farming|31}}
|Contains 5 strawberries, each of which heals 1-6 Hitpoints (1 + 6% of hp).<br/>[[Strawberry]] spawn at [[Shayziens' Wall]] in [[Great Kourend]] for no requirements.
|{{Coins|{{GEP|Strawberries(5)}}/30}} – {{Coins|{{GEP|Strawberries(5)}}/5}}
|{{Coins|{{GEP|Strawberries(5)}}}}
|{{members|Yes}}
|-
|{{plinkt|Saradomin brew}}
| data-sort-value=64 |(3&nbsp;to&nbsp;16)&nbsp;×&nbsp;4
|{{SCP|Herblore|81}}
|Drunk in 4 sips, each healing for <math>Hitpoints * \\frac{15}{100} + 2</math> and can boost health above the maximum value.<br/>Due to it lowering offensive stats, it is typically used with [[super restore]] potions.<br/>It is not considered food as it is a [[Herblore#Potions|potion]] made with the [[Herblore]] skill.<br/>Will not increase the delay before your next attack.
|{{Coins|{{GEP|Saradomin brew(4)}}/(16*4)}} – {{Coins|{{GEP|Saradomin brew(4)}}/(3*4)}}
|{{Coins|{{GEP|Saradomin brew(4)}}}}
|{{members|Yes}}
|}

==Blighted foods==
[[Blighted]] foods can '''only''' be consumed in the [[Wilderness]], [[Ferox Enclave]], [[Mage Arena bank]], [[PvP world|PvP Worlds]], [[Castle Wars]] lobby, and [[Clan Wars]].
{| class="wikitable sortable align-center-1"
! colspan=2 |Food
!Heals
! data-sort-type=number |Skills<br/>Needed
!Notes
!GP per heal
!GE price
!Members
|-
|{{plinkt|Blighted manta ray}}
|22
|{{NA}}
|Can only be eaten in the [[Wilderness]] and other [[PvP]] locations.<br/>Purchased from the [[Soul Wars Reward Shop]] or [[Justine's stuff for the Last Shopper Standing]].
Can be acquired from Castle wars supply crate in quantities 15-25.
|{{Coins|{{GEP|Blighted manta ray}}/22}}
|{{Coins|{{GEP|Blighted manta ray}}}}
|{{members|Yes}}
|}

==Niche foods==
These foods can be more useful than the more commonly used foods, but will usually only see use in more niche scenarios due to their high cost, low trade volume, difficulty to obtain, or limited use cases. Some uses would include speed, endurance, or low-level challenges for various bosses, supplementing other food as a means to perform specific strategies, or [[Ironman mode|Ironmen]] who do not wish to train Cooking very high.
{| class="wikitable sortable align-center-1"
! colspan=2 |Food
!Heals
! data-sort-type=number |Skills<br/>Needed
!Notes
!GP per heal{{efn|GP per heal on food that take multiple bites indicate the total hitpoints healed, rather than per bite or dose.}}
!GE price
!Members
|-
|{{plinkt|Purple sweets}}
|1 to 3
|{{NA}}
|Restores 10% run energy per sweet, and can be stacked to heal thousands in one inventory slot.<br/>Only obtainable from [[Treasure Trails]] in small quantities, making them very expensive to use.
|{{Coins|{{GEP|Purple sweets}}/3}} – {{Coins|{{GEP|Purple sweets}}}}
|{{Coins|{{GEP|Purple sweets}}}}
|{{members|Yes}}
|-
|{{plinkt|Onions(10)}}
|1 × 10 or<br/>5 × 10
|None or<br/>{{SCP|Cooking|42}}
|Restores only 1 Hitpoint per [[Onion]], but is useful as a cheaper and more consistent option than [[Purple sweets]] for [[tick eating]], though it requires more inventory management in order to empty the sack and then eat.<br/>Without additional tools they are only practical for this purpose, as using these as a primary source of healing is slow.<br/>When combined with a [[knife]], [[bowl]], a means to cook it, and enough time out of combat to cook it, they can be made into [[Fried onions]], allowing each sack to heal 50 Hitpoints.
|{{Coins|{{GEP|Onions(10)}}/10}} or<br/>{{Coins|{{GEP|Onions(10)}}/50}}
|{{Coins|{{GEP|Onions(10)}}}}
|{{members|Yes}}
|-
|{{plinkt|Stymphike tartare}}
|26 + 1 poison
|Completion of [[The Blood Moon Rises]]
|Only obtainable and consumable in [[Vampyrium]], it is a non-tradeable food only dropped from the [[Maggot King]] which heals for 26 Hitpoints and poisons for 1 damage. It also has a [[Fast foods|non-standard eat delay]] of only 1 tick, meaning multiple can be consumed in quick succession. Additionally each piece consumed will delay the player's next attack by 4 additional ticks, as opposed to the standard 3 tick delay. These can be banked in the [[Sangvesti bank|buildable Sangvesti bank]] if players wish to save the tartare, however attempting to take the tartare out of Vampyrium with will result in it [[rotten stymphike tartare|rotting]] and will no longer be consumable.
|{{NA}}
|{{NA}} 
|{{members|Yes}}
|}
`;

const action = (name: string, level: number, xp: number): SkillAction => ({
  id: `${name}-${level}`,
  name,
  category: 'Food',
  level,
  xp,
  members: false,
  ticks: 4,
  inputs: [],
  outputs: [{ item: name, itemId: null, quantity: 1 }],
  tools: [],
  facilities: [],
  otherSkills: [],
  source: 'recipe',
  wikiPage: name,
});
const ACTIONS = [
  action('Lobster', 40, 120),
  action('Shark', 80, 210),
  action('Lean snail meat', 17, 80),
  action('Cooked chicken', 1, 30),
  action('Cooked chicken', 30, 30),
  // Garnishing a half-made batta, and making one from nothing.
  action('Worm batta', 1, 84),
  action('Worm batta', 27, 154),
  action('Bluefin', 87, 215),
];
const stamp = { skill: 'cooking' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };

describe('burn level tables', () => {
  const foods = buildBurnLevels(parseBurnTables(BURN), ACTIONS);
  const burnOf = (name: string) =>
    Object.fromEntries(
      foods.find((f) => f.name === name)!.burn.map((b) => [b.method, b.level ?? b.status]),
    );

  it('reads headers that span rows and columns', () => {
    expect(burnOf('Lobster')).toEqual({
      fire: 74,
      range: 74,
      hosidius_5: 70,
      hosidius_10: 'na',
      gauntlets: 64,
      gauntlets_hosidius_5: 60,
      gauntlets_hosidius_10: 'na',
    });
  });

  it('keeps "never stops burning", N/A, unknown and not listed apart', () => {
    expect(burnOf('Shark')).toMatchObject({ fire: 'never', hosidius_10: 98, gauntlets: 94 });
    expect(burnOf('Cooked chompy')).toMatchObject({ fire: 99, range: 'na' });
    expect(burnOf('Psykk bat')).toEqual({ fire: 'unknown' });
    expect(burnOf('Giant carp')).toEqual({ fire: 45, range: 'na', lumbridge: 41 });
  });

  it('joins a food that is in two tables into one row', () => {
    expect(foods.filter((f) => f.name === 'Mackerel')).toHaveLength(1);
    expect(burnOf('Mackerel')).toEqual({
      fire: 45,
      range: 'na',
      lumbridge: 41,
      hosidius_5: 42,
      hosidius_10: 'na',
    });
    // "Other foods" has one Fire/Range column, which fills the N/A in the Lumbridge table.
    expect(burnOf('Stew')).toMatchObject({ fire: 58, range: 58, lumbridge: 54, hosidius_5: 55 });
    expect(foods.every((f) => f.note === '')).toBe(true);
  });

  it('reads plain links beside a picture, stray blank lines and shortened names', () => {
    expect(burnOf('Haddock')).toMatchObject({ range: 'never', hosidius_5: 99, hosidius_10: 96 });
    expect(burnOf('Bass')).toMatchObject({ fire: 79, hosidius_5: 75 });
    expect(foods.find((f) => f.name === 'Kyren fish')).toMatchObject({
      id: 'kyren-fish-6',
      wikiPage: 'Kyren fish (6)',
    });
    expect(burnOf('Guppy')).toEqual({ preparation: 42, preparation_buff: 36 });
  });

  it('says so when two tables give different levels, and keeps the higher', () => {
    const lean = /(\{\{plinkt\|Lean snail meat\}\}\n\|)47/;
    const changed = buildBurnLevels(parseBurnTables(BURN.replace(lean, '$149')), ACTIONS);
    const row = changed.find((f) => f.name === 'Lean snail meat')!;
    expect(row.burn[0]).toEqual({ method: 'fire', status: 'stops', level: 49 });
    expect(row.note).toMatch(/both 49 and 47/);
  });

  it('fails on a column or a cell it does not know', () => {
    expect(() => parseBurnTables(BURN.replace('![[Preparation Table]]', '!Campfire'))).toThrow(
      /unknown column "Campfire"/,
    );
    expect(() => parseBurnTables(BURN.replace('|42\n|36', '|soon\n|36'))).toThrow(
      /Guppy.*cannot read the burn level/,
    );
    expect(parseBurnCell('100')).toBeNull();
    expect(parseBurnCell('')).toBeNull();
  });

  it('refuses a snapshot with far too few foods', () => {
    expect(validateBurnLevels({ ...stamp, foods }).join()).toMatch(/expected 80\+/);
  });
});

describe('cookingLevelOf', () => {
  it('uses the XP to pick between actions, then a level they all share', () => {
    expect(cookingLevelOf('Worm batta', [154], ACTIONS)).toBe(27);
    expect(cookingLevelOf('Cooked chicken', [30], ACTIONS)).toBe(1);
    // The burn table says 217 XP for bluefin and the recipe 215.
    expect(cookingLevelOf('Bluefin', [217], ACTIONS)).toBe(87);
  });
  it('is null when nothing makes the food or the levels stay ambiguous', () => {
    expect(cookingLevelOf('Peach', [], ACTIONS)).toBeNull();
    expect(cookingLevelOf('Worm batta', [], ACTIONS)).toBeNull();
  });
});

describe('parseHeals', () => {
  it.each([
    ['12', 12, 12],
    ['4 × 3', 12, 12],
    ['9 + 8', 17, 17],
    ['3 to 22', 3, 22],
    ['(1 to 6) × 5', 5, 30],
    ['26 + 1 poison', 26, 26],
  ])('%s', (text, low, high) => expect(parseHeals(text)).toEqual({ low, high }));
  it('gives no number for other wording', () => {
    expect(parseHeals('1 × 10 or 5 × 10')).toBeNull();
    expect(parseHeals('varies')).toBeNull();
  });
});

describe('food tables', () => {
  const items = buildItemIndex([
    { id: 4417, name: 'Guthix rest(4)' },
    { id: 10016, name: 'Snowy knight' },
    { id: 5406, name: 'Strawberries(5)' },
    { id: 391, name: 'Manta ray' },
  ]);
  const foods = buildFoods(parseFoods(FOOD), ACTIONS, items);
  const row = (name: string) => foods.find((f) => f.name === name);

  it('reads heals, levels and the item the Wiki prices', () => {
    expect(row('Manta ray')).toEqual({
      id: 'manta-ray',
      name: 'Manta ray',
      group: 'popular',
      healsLow: 22,
      healsHigh: 22,
      healsText: '22',
      healsScale: false,
      cookingLevel: 91,
      skillReqs: [
        { skill: 'cooking', level: 91 },
        { skill: 'fishing', level: 81 },
      ],
      requirementText: '',
      members: true,
      itemId: 391,
      wikiPage: 'Manta ray',
    });
    expect(row('Guthix rest')).toMatchObject({ healsLow: 20, healsText: '5 × 4', itemId: 4417 });
    expect(row('Snowy knight')).toMatchObject({ itemId: 10016, cookingLevel: null });
    expect(row('Basket of strawberries')).toMatchObject({
      healsLow: 5,
      healsHigh: 30,
      healsText: '(1 to 6) × 5',
      itemId: 5406,
    });
  });

  it('marks healing that depends on the Hitpoints level, not any range', () => {
    expect(foods.filter((f) => f.healsScale).map((f) => f.name)).toEqual([
      'Anglerfish',
      'Basket of strawberries',
      'Saradomin brew',
    ]);
    expect(row('Purple sweets')).toMatchObject({ healsLow: 1, healsHigh: 3, healsScale: false });
  });

  it("keeps the Wiki's words where there is no single number or level", () => {
    expect(row('Onions(10)')).toMatchObject({
      healsLow: null,
      healsText: '1 × 10 or 5 × 10',
      requirementText: 'None or Cooking 42',
      cookingLevel: null,
    });
    expect(row('Stymphike tartare')).toMatchObject({
      healsLow: 26,
      requirementText: 'Completion of The Blood Moon Rises',
      itemId: null,
    });
    expect(row('Blighted manta ray')).toMatchObject({ group: 'blighted', requirementText: '' });
  });

  it('fails on a changed header, and on a duplicate food', () => {
    expect(() => parseFoods(FOOD.replace('!Heals', '!Restores'))).toThrow(/columns have changed/);
    expect(validateFoods({ ...stamp, foods: [...foods, foods[0]!] }).join()).toMatch(
      /duplicate id/,
    );
  });
});

describe('cookingHub', () => {
  it('answers with empty lists before the sync has run', async () => {
    const empty = { syncedAt: null, sources: [], foods: [] };
    expect(await cookingHub(emptyLoaders())).toEqual({ burnLevels: empty, food: empty });
  });

  it('gives no GP per hitpoint without a price or a number', () => {
    expect(gpPerHitpoint({ high: 100 }, 20)).toBe(5);
    expect(gpPerHitpoint({ high: null }, 20)).toBeNull();
    expect(gpPerHitpoint(null, 20)).toBeNull();
    expect(gpPerHitpoint({ high: 100 }, null)).toBeNull();
  });
});
