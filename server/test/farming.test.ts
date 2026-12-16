/**
 * Farming unique tabs: the pure parsers behind `pnpm sync:farming` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildCrops,
  diariesIn,
  mergeReqs,
  parseAllotmentPatches,
  parseBalloonRoutes,
  parseCarried,
  parseContracts,
  parseFruitTreeXp,
  parseGrowth,
  parsePatchPage,
  parsePayment,
  parseProfitYield,
  parseReqs,
  parseSeedPage,
  parseSpecialPatches,
  parseSpell,
  parseTithePlants,
  parseTitheRewards,
  parseTransport,
  parseUnlocks,
  unwrapConditions,
  validateRewards,
  type LinkedPage,
} from '../scripts/lib/farming.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { farmingHub } from '../src/skills/farming/index.js';
import { emptyLoaders } from './helpers.js';

const STAMP = { skill: 'farming' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };
const INDEX = {
  quests: new Set([
    'Ghosts Ahoy',
    'Making Friends with My Arm',
    "Mourning's End Part I",
    'Desert Treasure II - The Fallen Empire',
    'Troubled Tortugans',
    'Tree Gnome Village',
    'The Grand Tree',
    'Fairytale I - Growing Pains',
    'Fairytale II - Cure a Queen',
    "Twilight's Promise",
  ]),
  diaryAreas: ['Ardougne', 'Falador', 'Kourend & Kebos', 'Lumbridge & Draynor', 'Morytania'],
};

const TREE_SEEDS = String.raw`{| class="wikitable" style="text-align:center"
|-
! rowspan="2" |Level
! rowspan="2" style="min-width: 140px;" |Seed / <br/>Sapling
! rowspan="2" |Protection
! rowspan="2" |Growth time{{efn|group=n|''N×40 mins'' means the crop will grow a little for each 40 minutes. This happens N times until it is fully grown.}}
! rowspan="2" |Plant
! rowspan="2" |Crop
! colspan="3" |Experience
! colspan="2" |Cost
! colspan="2" |Cost per XP
! rowspan="2" |Uses{{efn|group=n|All tree roots can be used to make [[supercompost]] and [[crossbow string]].}}
|-
!Plant{{efn|group=n|The experience awarded on top of the experience from checking the health, or if the plant died, upon clearing it.}}
!Check-health
!Total
!Seed
!+ Prot
!Seed
!+ Prot
|-
|rowspan="2"|15
|{{plink|Acorn}}
|rowspan="2"|{{plinkp|Tomatoes(5)}}<br/>[[Tomatoes|Tomatoes(5)]] ×1{{efn|group=n|name=basket|All baskets required must be filled with 5 produce.}}
|rowspan="2"|4×40 mins<br/><small>(2hrs 40mins)</small>
|rowspan="2"|{{ilink|Oak tree (Farming)|txt=Oak|pic=Oak tree (grown)|size=50x50}}
|rowspan="2"|{{plinkp|Oak logs}} {{plinkp|Oak roots}}<br/>[[Oak logs]] & [[Oak roots|roots]]
|rowspan="2"|14
|rowspan="2"|467.3
|rowspan="2"|481.3
|{{Coins|-{{GEP|Acorn|1}}}}
|{{Coins|-({{GEP|Acorn|1}} + {{GEP|Tomatoes(5)|1}})}}
|{{Coins|-({{GEP|Acorn|1}} / 481.3)}}
|{{Coins|-({{GEP|Acorn|1}} + {{GEP|Tomatoes(5)|1}})/481.3}}
|align="left" rowspan="2"|[[Oak roots|Roots]]: [[Axeman's folly]] ingredient
|-
|{{plink|Oak sapling}}
|{{Coins|-{{GEP|Oak sapling|1}}}}
|{{Coins|-({{GEP|Oak sapling|1}} + {{GEP|Tomatoes(5)|1}})}}
|{{Coins|-({{GEP|Oak sapling|1}} / 481.3)}}
|{{Coins|-({{GEP|Oak sapling|1}} + {{GEP|Tomatoes(5)|1}})/481.3}}
|}`;

const HERB_SEEDS = String.raw`{| class="wikitable sortable lighttable align-left-4" style="text-align:center"
|-
! rowspan="2" |Level
! rowspan="2" |Seed
! rowspan="2" |Growth time{{efn|group=n|''N×20 mins'' means the crop will grow a little for each 20 minutes. This happens N times until it is fully grown.}}
! rowspan="2" class="unsortable" |Plant
! rowspan="2" class="unsortable" |Crop
! colspan="3" |Experience
! rowspan="2" class="unsortable" |Uses
! rowspan="2" |Average Profit{{efn|group=n|The average profit is premised on the use of ultracompost, magic secateurs and the Farming cape. Assumes average of 8.8 herbs per seed in a standard (non-protected) herb patch based on an empirical sample. Use the farming calculator for a more accurate, player skill based average profit in the "see also" section below.}}
|-
!Plant{{efn|group=n|This experience is gained upon harvesting the final herb, rather than when planting the seed, or if the patch died, upon clearing the patch.}}
!Harvest
!Total{{efn|group=n|Assumes 8 herbs are picked.}}
|-
|9
|{{plinkp|Guam seed}}<br/>[[Guam seed|Guam]]
|4×20 mins
|{{ilink|Guam leaf (plant)|txt=Guam|pic=Guam leaf stage 5|size=50x50}}
|{{plinkp|Grimy guam leaf}}<br/>[[Grimy guam leaf]]
|11
|12.5
|111
| align="left" |Ingredient of
*[[Attack potion]]
*[[Guam tar]]
*[[Guthix rest]]
|{{Coins|({{GEP|Grimy guam leaf|8.8}}-{{GEP|Guam seed|1}}-{{GEP|Ultracompost|1}})}}
|}`;

const HOPS_SEEDS = String.raw`{| class="wikitable lighttable align-left-7 align-right-9 align-left-12" style="text-align:center"
|-
! rowspan="2" |Level
! rowspan="2" |Seed
! rowspan="2" |Protection{{efn|group=n|Each sack or basket must be fully filled with produce to serve as protection payment (i.e. 10 produce for sacks, and 5 for baskets).}}
! rowspan="2" |Growth time{{efn|group=n|''N×10 mins'' means the crop will grow a little and can be watered again for each 10 minutes. This happens N times until it is fully grown.}}
! rowspan="2" colspan="3" |Plant
! rowspan="2" |Crop
! rowspan="2" |Value
! colspan="2" |Experience
! rowspan="2" |Uses
|-
!Plant{{efn|group=n|The experience awarded upon fully harvesting the patch, or if the patch died, upon clearing it.}}
!Harvest{{efn|group=n|The experience awarded for each hop harvested. The expected yield depends on Farming level and equipment. See [[Variable crop yield]].}}
|-
|3
|{{plinkp|Barley seed}}<br/>[[Barley seed|Barley]] {{x}} 4
|{{plinkp|Compost}}<br/>[[Compost]] {{x}} 3
|4×10 mins
|[[File:Barley (grown).png|link=Barley (plant)|50x50px]]
|{{NoBorder}}
|[[Barley (plant)|Barley]]
|{{plinkp|Barley}}<br/>[[Barley]]
|{{Coins|{{GEP|Barley}}}}
|8.5
|9.5
|
*Making [[barley malt]]
*Protecting [[Jute (plant)|jute plants]]
|-
|4
|{{plinkp|Hammerstone seed}}<br/>[[Hammerstone seed|Hammerstone]] {{x}} 4
|{{plinkp|Marigolds}}<br/>[[Marigold]] {{x}} 1
|4×10 mins
|[[File:Hammerstone Hops (grown).png|link=Hammerstone Hops (plant)|50x50px]]
|{{NoBorder}}
|[[Hammerstone Hops (plant)|Hammerstone]]
|{{plinkp|Hammerstone hops}}<br/>[[Hammerstone hops|Hops]]
|{{Coins|{{GEP|Hammerstone hops}}}}
|9
|10
|
*[[Dwarven stout]] ingredient
|}`;

const FRUIT_SEEDS = String.raw`{| class="wikitable lighttable sortable" style="text-align:center"
|-
! rowspan="2" |Level
! rowspan="2" |Seed / <br/>Sapling
! rowspan="2" |Protection
! rowspan="2" |Growth time{{efn|group=n|''N×160 mins'' means the crop will grow a little for each 160 minutes. This happens N times until it is fully grown.}}
! rowspan="2" |Plant
! rowspan="2" |Crop
! rowspan="2" |XP{{efn|group=n|Assumes 6 fruits are harvested.}}
! colspan="2" |Cost
! colspan="2" |Cost per XP
|-
!Seed
!+ Protection
!Seed
!+ Protection
|-
|rowspan="2"|27
|{{plink|Apple tree seed|txt=Apple}}
|rowspan="2"|{{plinkp|Sweetcorn}}<br/>[[Sweetcorn]]×9
|rowspan="2"|6×160 mins<br/><small>(16 Hours)</small>
|rowspan="2"|{{ilink|Apple tree|txt=Apple|pic=Apple tree (grown)|size=50x50}}
|rowspan="2"|{{plinkp|Cooking apple}}<br/>[[Cooking apple]]
|rowspan="2"|1,272.5
|{{Coins|-{{GEP|Apple tree seed|1}}}}
|{{Coins|-({{GEP|Apple tree seed|1}} + {{GEP|Sweetcorn|9}})}}
|{{Coins|-{{GEP|Apple tree seed|1}} / 1272.5 }}
|{{Coins|-({{GEP|Apple tree seed|1}} + {{GEP|Sweetcorn|9}}) / 1272.5 }}
|-
|{{plink|Apple sapling}}
|{{Coins|-{{GEP|Apple sapling|1}}}}
|{{Coins|-({{GEP|Apple sapling|1}} + {{GEP|Sweetcorn|9}})}}
|{{Coins|-{{GEP|Apple sapling|1}} / 1272.5 }}
|{{Coins|-({{GEP|Apple sapling|1}} + {{GEP|Sweetcorn|9}}) / 1272.5 }}
|}`;

const FRUIT_TRAINING = String.raw`{| class="wikitable align-center-1"
|+Fruit tree table
! rowspan=2 |{{SCP|Farming}} Level
! rowspan=2 colspan=2 |Seed
! rowspan=2 colspan=2 |Payment
! rowspan=2 |Growth time
! colspan=4 |Experience
! colspan="2" |Total cost<ref group="F">Seed Cost, Protection cost and 200 coins for removal, minus worth what is harvested.</ref>
! colspan="2" |GP/XP 
|-
!Plant
!Check
!Harvesting
!Total
!No harvest
!Harvest
!No harvest
!Harvest
|-
|27
|{{plinkt|Apple tree seed|txt=Apple}}
|{{plinkp|Sweetcorn}}||9 [[sweetcorn]]s
|16hr (6x160 min)
|22
|1,199.5
|51
|1,272.5
|{{Coins|-({{GEP|Apple tree seed}}+{{GEP|Sweetcorn|9}}+200)}}
|{{Coins|-({{GEP|Apple tree seed}}+{{GEP|Sweetcorn|9}}+200-{{GEP|Cooking apple|6}})}}
|{{Coins|-({{GEP|Apple tree seed}}+{{GEP|Sweetcorn|9}}+200)/1221.5}}
|{{Coins|-({{GEP|Apple tree seed}}+{{GEP|Sweetcorn|9}}+200-{{GEP|Cooking apple|6}})/1272.5}}
|}`;

const TREE_PATCHES = String.raw`{| class="wikitable lighttable align-center-1" style="width:1000px;max-width:100%"
!style="width:25%;" |Location
!style="width:55%;" |Closest teleport
!class="unsortable" |Map
!class="unsortable leagues-global-flag" |[[League]] region
|-
|[[Falador Park]]<ref group="t">Patch will become disease-free upon completion of the Elite tier of the [[Falador Diary#Elite|Falador Diary]].</ref><br/>''Gardener: [[Heskel]]
|
*[[Ring of wealth]] to [[Falador Park]]
*[[Falador Teleport]]
*[[Skills necklace]] to the [[Mining Guild]]
|{{Map|3004, 3373|r=2.5|mtype=square|height=212|width=212|group=tree}}
|class="leagues-global-flag"|{{LeagueRegion|Asgarnia}}
|}`;

const ALLOTMENT_PATCHES = String.raw`=={{{title|Allotment/Flower/Herb}}} patches==
{{#if:{{{main|}}}|{{main|{{{main}}}}}|}}
{{#if:{{{seealso|}}}|{{see also|Allotment patch|Flower patch|Herb patch}}|}}
{| class="wikitable sortable lighttable align-center-2" style="width:1000px;max-width:100%"
!style="width:15%;" |Types
!style="width:15%;" |Location
!style="width:40%;" |Closest teleport
!class="unsortable" |Map
!class="sortable leagues-global-flag" |[[League]] region
!style="width:30%;" |Bonus
{{#ifeq:{{{herb|}}}|only||{{!}}-
{{!}}
*Two [[Allotment patch|Allotment]]
*[[Flower patch|Flower]]
*[[Herb patch|Herb]]
{{!}}South of [[Falador]]<br/>''Gardener: [[Elstan]]
{{!}}
*[[Explorer's ring 2]] or higher
*[[Ring of the elements]] to [[Air Altar]]
*[[Spirit tree]] to [[Port Sarim]]
*[[Draynor Manor Teleport]]
*[[Amulet of glory]] to [[Draynor Village]]
*[[Skills necklace]] to [[Mining Guild]]
*[[Ring of wealth]] to [[Falador Park]]
*[[Falador Teleport]]
{{!}}{{Map|3055,3308|r=6|mtype=square|height=212|width=212|group=allotment}}
{{!}}class="leagues-global-flag"{{!}}{{LeagueRegion|Asgarnia}}
{{!}}
*10% increased experience after completing the [[Medium Falador]] diary.}}
{{#if:{{{flower|}}}{{{allotment|}}}||{{!}}-
{{!}}
*[[Herb patch|Herb]]
{{!}}[[Weiss]]<br/>''Gardener: [[Boulder]]''
(The [[Fire of Nourishment]] must be built)
{{!}}
*[[Icy basalt]] (Can be accessed via a [[Portal Chamber]] or [[Portal Nexus]])
*[[Fairy ring]] code {{Fairycode|dks}}, then travel on [[Larry]]'s boat on the coast north-west, then run to the patch on the west side of Weiss.
*[[Ring of shadows]] to [[Ghorrock Dungeon]] (requires completion of [[Desert Treasure II - The Fallen Empire]] and having obtained a [[frozen tablet]] from [[Duke Sucellus]])
{{!}}{{Map|2847,3933|r=3|mtype=square|height=212|width=212|group=herb}}
{{!}}class="leagues-global-flag"{{!}}{{LeagueRegion|Fremennik}}
{{!}}
*Disease-free unlocked with [[Making Friends with My Arm]].}}
|}`;

const UNIQUE_PATCHES = String.raw`===Unique patches===
{| class="wikitable sortable align-left-5" style="width:1300px;max-width:100%;text-align:center"
!style="width:8%;" | Patch
!style="width:5%;" |Level
!style="width:12%;" |Seed
!style="width:12%;" |Location
!style="width:40%;" class="unsortable" |Closest teleport
!style="width:5%;" class="unsortable" |Map
!class="unsortable leagues-global-flag" |[[League]] region
|-
|[[Coral nursery (patch)|Coral nursery]]
|28/<br>52/<br>77
|style="text-align:left;" |{{plink|Elkhorn frag}}<br>{{plink|Pillar frag}}<br>{{plink|Umbral frag}}
|[[Coral Nurseries]]<br>''Gardener: [[Chet]]''<br>(2 nurseries)
(requires completion of <br>[[Troubled Tortugans]])
|
*[[Fairy rings|Fairy ring]] code {{Fairycode|CJQ}}
|{{Map|rectX=10|rectY=4|3297,8861|plane=1|mapID=-1|mtype=rectangle|height=212|width=212|group=coral}}
|}`;

const REWARD_SHOP = String.raw`===Reward shop===
[[File:Farmer Gricoller's Rewards interface.png|thumb|250x250px|The rewards interface.]]
{{Main|Farmer Gricoller's Rewards}}
Multiple pieces of clothing can be purchased. Obtaining the full [[farmer's outfit]] requires a total of 400 points, with a total of 75 points required for all untradeable rewards and unlocks.

{| class="wikitable lighttable sortable align-center-1"
! colspan="2" | Rewards
! Points<br/>required
! Time to Unlock {{Refn|Earning 35 points by harvesting 100 fruits with the 25x4 method takes roughly 19 minutes.}}
! XP Boost
! Boost per point<br/>(% per point)
! Notes
|-
| {{plinkp|Farmer's strawhat}}<br/>{{plinkp|Farmer's strawhat (female)}}
| [[Farmer's strawhat]]
| 75
| 0 h 41 min
| 0.4%
| 0.0053
| A piece of the [[farmer's outfit]]. Appearance differs between body types.{{Refn|Players will receive the version of the outfit of the body type that they are at the time the piece is obtained. After using the [[make-over mage]] to change body types, the player's farming outfit will convert to the body type they currently are when you try to equip it.|name=Outfit difference}}
|- class="nohighlight"
| {{plinkt|Compost}}
| 1
| 0 h 01 min
| N/A
| N/A
| rowspan="2" | Reduces chance of crops becoming diseased while growing throughout the plant cycle and increasing the minimum and maximum number of crops received upon harvest. The supercompost version is more potent.
|- class="nohighlight"
| {{plinkt|Supercompost}}
| 5
| 0 h 03 min
| N/A
| N/A
|}`;

const COMBO = String.raw`===Combo method===
This method has a round trip of 19 minutes and 30 seconds. Providing no plants die, this grants 107 points per hour and the following experience rates per hour:
{| class="wikitable"
!Condition
!Golovanova {{SCP|Farming|34}}
!Bologano {{SCP|Farming|54}}
!Logavano {{SCP|Farming|74}}
|-
|Without [[farmer's outfit]]
|28,273
|65,970
|108,380
|-
|With [[Farmer's outfit|outfit]] (on deposit only)
|28,936
|67,517
|110,921
|-
|With [[Farmer's outfit|outfit]] (on deposit and harvest)
|28,980
|67,619
|111,090
|}`;

const HARD_TASKS = String.raw`====Hard contract tasks (85 Farming)====
{| class="wikitable sortable" style="text-align:center"
! rowspan="2" | Task Unlock Level
! rowspan="2" | Seed
! rowspan="2" | Protection
! rowspan="2" | Growth time<ref name="growth" group="n">''N×X mins'' means the crop will grow a little for each X minutes. This happens N times until it is fully grown.</ref>
! rowspan="2" | Patch Type
! rowspan="2" | Tier
|-

|-
| 85
| {{plinkp|Maple seed}}<br/>[[Maple seed|Maple tree]]
| {{plink|Oranges|txt=Oranges(5)}}
| data-sort-value="320" | 5 hrs 20 mins (8×40 mins)
| Tree
| 5
|}`;

const BALLOON = String.raw`{| class="wikitable lighttable"
!Destination
!Logs required
!{{SCP|Firemaking}} Level
!NPC
|-
|[[Taverley]]
|1 [[Normal log]] (10 during quest)
|20 {{Boostable|yes}}
|[[Assistant Stan]]
|-
|[[Grand Tree]]
|1 [[Magic logs]] (3 for unlock)
|60 {{Boostable|yes}}
|[[Assistant Le Smith]] ([[Assistant Lori]] after<br>starting [[Monkey Madness II]])
|}

{|class="wikitable align-center-2"
! Destination
! colspan="2" | Log type<ref group="n">All trips require one log of the appropriate type.</ref>
! Cost
! Activity
|-
| [[Taverley]]
| {{plinkt|Logs}}
| {{Coins|{{GEP|Logs}}}}
| Access to a [[tree patch]], the [[crystal key]] chest, the [[Taverley Dungeon|Taverley Dungeon,]] and a [[POH]] portal. Buying [[vial]]s.
|-
| [[Grand Tree]]
| {{plinkt|Magic logs}}
| {{Coins|{{GEP|Magic logs}}}}
| [[Tree patch]], [[fruit tree patch]], [[Spirit Tree]] teleport, [[gnome glider]]s, [[Gnome Stronghold Agility Course]], [[Monkey Madness II]] quest. Best entry point if you have access to the [[Achievement diary cape]]. Unlocking this route is a requirement for {{SCP|Quest|[[Monkey Madness II]]}}.
|}`;

const page = (title: string, text: string): [string, LinkedPage] => [title, { title, text }];
const item = (extra: string, text = '') => `{{Infobox Item\n${extra}\n}}\n${text}`;
const PAGES = new Map([
  page('Ring of wealth', item('|tradeable = Yes\n|stackable = No')),
  page('Skills necklace', item('|tradeable = Yes\n|stackable = No')),
  page('Icy basalt', item('|tradeable = Yes\n|stackable = Yes')),
  page('Ring of shadows', item('|tradeable = No')),
  page('Hosidius teleport', item('|tradeable = No\n|stackable = Yes')),
  page('Camelot teleport (tablet)', item('|tradeable = Yes\n|stackable = Yes')),
  page(
    'Ectophial',
    item(
      '|tradeable = No',
      "The '''ectophial''' is a reward for completing the [[Ghosts Ahoy]] quest.",
    ),
  ),
  page(
    'Farming cape',
    item(
      '|tradeable = No',
      "The '''Farming cape''' can be purchased by players who have achieved [[skill mastery]] (level 99) in [[Farming]].",
    ),
  ),
  page(
    'Camelot Teleport',
    `{{Infobox Spell
|name = Camelot Teleport
|level = 45
|spellbook = Normal
|cost = {{RuneReq|Law=1|Air=5}}
}}`,
  ),
  page(
    'Teleport to House',
    '{{Infobox Spell\n|level = 40\n|spellbook = Normal\n|cost = {{RuneReq|Earth=1|Law=1|Air=1}}\n}}',
  ),
]);

describe('crop tables', () => {
  it('joins a tree seed with the sapling row below it', () => {
    expect(parseSeedPage(TREE_SEEDS, 'tree', 'Tree')).toEqual([
      expect.objectContaining({
        name: 'Oak',
        level: 15,
        seed: 'Acorn',
        sapling: 'Oak sapling',
        payment: [{ item: 'Tomatoes(5)', quantity: 1 }],
        plantXp: 14,
        checkXp: 467.3,
        totalXp: 481.3,
        growthStages: 4,
        stageMinutes: 40,
        produce: 'Oak logs',
      }),
    ]);
  });

  it('reads how many herbs the totals and the profit column assume', () => {
    const [guam] = parseSeedPage(HERB_SEEDS, 'herb', 'Herb');
    expect(guam).toMatchObject({
      seed: 'Guam seed',
      plantXp: 11,
      harvestXp: 12.5,
      harvestCount: 8,
      totalXp: 111,
      produce: 'Grimy guam leaf',
    });
    expect(parseProfitYield(HERB_SEEDS)).toBe(8.8);
  });

  it('reads seeds per patch and the payment from the hops table', () => {
    const [barley, hammerstone] = parseSeedPage(HOPS_SEEDS, 'hops', 'Hops');
    expect(barley).toMatchObject({
      name: 'Barley',
      seedsPerPatch: 4,
      payment: [{ item: 'Compost', quantity: 3 }],
      harvestCount: null,
    });
    expect(hammerstone?.payment).toEqual([{ item: 'Marigolds', quantity: 1 }]);
  });

  it('splits fruit tree XP with the training table and checks the total', () => {
    const items = buildItemIndex([]);
    const parsed = parseSeedPage(FRUIT_SEEDS, 'fruit-tree', 'Fruit');
    const split = parseFruitTreeXp(FRUIT_TRAINING);
    const [apple] = buildCrops(parsed, split, new Map(), new Map([['Apple tree seed', 1]]), items);
    expect(apple).toMatchObject({
      sapling: 'Apple sapling',
      seedsPerPatch: 1,
      plantXp: 22,
      checkXp: 1199.5,
      harvestXp: 8.5,
      harvestCount: 6,
    });
    const wrong = parsed.map((c) => ({ ...c, totalXp: 1300 }));
    expect(() => buildCrops(wrong, split, new Map(), new Map(), items)).toThrow('1272.5');
  });

  it('refuses a growth time or payment it cannot read', () => {
    expect(parseGrowth('3 {{x}} 640 mins<br/><small>(32 Hours)</small>', 'x')).toEqual({
      stages: 3,
      minutes: 640,
    });
    expect(() => parseGrowth('a while', 'x')).toThrow('growth time');
    expect(parsePayment('{{NA|Immune to disease}}', 'x')).toEqual([]);
    expect(() => parsePayment('[[Something]]', 'x')).toThrow('payment');
  });
});

describe('requirements', () => {
  it('reads levels, quests and diaries, and tells part-done quests apart', () => {
    expect(
      parseReqs("Started {{SCP|Quest}} [[Mourning's End Part I]] and {{SCP|Farming|65}}", INDEX),
    ).toEqual({
      skills: [{ skill: 'farming', level: 65 }],
      quests: [{ name: "Mourning's End Part I", partial: true }],
      diaries: [],
      other: [],
    });
    expect(diariesIn('after completing the Easy Kourend & Kebos Diary.', INDEX.diaryAreas)).toEqual(
      ['kourend-kebos-easy'],
    );
    expect(diariesIn('the Elite tier of the Falador Diary', INDEX.diaryAreas)).toEqual([
      'falador-elite',
    ]);
  });

  it('keeps the higher level and the finished quest when merging', () => {
    const reqs = (level: number, partial: boolean) => ({
      skills: [{ skill: 'farming' as const, level }],
      quests: [{ name: 'A', partial }],
      diaries: [],
      other: [],
    });
    expect(mergeReqs(reqs(65, true), reqs(45, false))).toEqual(reqs(65, false));
  });

  it('fails when a line that states a requirement has gone', () => {
    expect(() =>
      parseUnlocks(
        {
          'Farming training': '',
          'Farming runs': '',
          'Gnome glider': '',
          'Balloon transport system': '',
        },
        INDEX,
      ),
    ).toThrow('no line matches');
  });
});

describe('patch tables', () => {
  it('reads a tree patch with its gardener and disease-free note', () => {
    const [falador] = parsePatchPage(
      TREE_PATCHES,
      { page: 'Tree patch/Patches', type: 'tree', typeName: 'Tree' },
      INDEX,
    );
    expect(falador).toMatchObject({ location: 'Falador Park', gardener: 'Heskel', count: 1 });
    expect(falador?.bonuses).toEqual([
      {
        text: 'Patch will become disease-free upon completion of the Elite tier of the Falador Diary.',
        diseaseFree: true,
        requirements: { skills: [], quests: [], diaries: ['falador-elite'], other: [] },
      },
    ]);
  });

  it('unwraps the template conditions and splits a row by patch type', () => {
    expect(unwrapConditions('{{#if:{{{herb|}}}||{{!}}-\n{{!}}[[A|b]]}}')).toBe('|-\n|[[A|b]]');
    const rows = parseAllotmentPatches(ALLOTMENT_PATCHES, INDEX);
    expect(rows.map((r) => [r.type, r.location, r.count])).toEqual([
      ['allotment', 'South of Falador', 2],
      ['flower', 'South of Falador', 1],
      ['herb', 'South of Falador', 1],
      ['herb', 'Weiss', 1],
    ]);
    expect(rows[0]?.bonuses[0]?.requirements.diaries).toEqual(['falador-medium']);
    expect(rows[3]).toMatchObject({
      gardener: 'Boulder',
      requirements: { other: ['The Fire of Nourishment must be built'] },
      bonuses: [{ diseaseFree: true }],
    });
  });

  it('reads a row that has no League cell', () => {
    expect(parseSpecialPatches(UNIQUE_PATCHES, INDEX)).toEqual([
      expect.objectContaining({
        type: 'coral-nursery',
        location: 'Coral Nurseries',
        gardener: 'Chet',
        count: 2,
        plantLevel: 28,
        requirements: {
          skills: [],
          quests: [{ name: 'Troubled Tortugans', partial: false }],
          diaries: [],
          other: [],
        },
      }),
    ]);
  });

  it('tells items, spells and networks apart in the teleport lines', () => {
    const lines = parseTransport(
      `
*[[Ring of wealth]] to [[Falador Park]]
*[[Camelot Teleport]] then run east
*[[Fairy rings|Fairy ring]] code {{Fairycode|alq}}
*[[Hosidius]] portal: [[Teleport to House]] spell or [[Scroll of Redirection|redirected]] house tab
*[[Ring of shadows]] to Ghorrock (requires completion of [[Desert Treasure II - The Fallen Empire]])`,
      PAGES,
      INDEX,
      'x',
    );
    expect(lines.map(({ items, spell, networks }) => [items, spell, networks])).toEqual([
      [['Ring of wealth'], null, []],
      [[], 'Camelot Teleport', []],
      [[], null, ['Fairy ring']],
      [['Hosidius teleport'], 'Teleport to House', []],
      [['Ring of shadows'], null, []],
    ]);
    expect(lines[2]?.text).toBe('Fairy ring code ALQ');
    expect(lines[4]?.requirements.quests).toEqual([
      { name: 'Desert Treasure II - The Fallen Empire', partial: false },
    ]);
  });

  it('reads the log and level of each balloon route, and which need unlocking', () => {
    expect(parseBalloonRoutes(BALLOON)).toEqual([
      {
        destination: 'Taverley',
        log: 'Logs',
        requirements: {
          skills: [{ skill: 'firemaking', level: 20 }],
          quests: [],
          diaries: [],
          other: [],
        },
      },
      {
        destination: 'Grand Tree',
        log: 'Magic logs',
        requirements: {
          skills: [{ skill: 'firemaking', level: 60 }],
          quests: [],
          diaries: [],
          other: ['Balloon route to Grand Tree unlocked'],
        },
      },
    ]);
  });

  it('reads a spell, its tablet, and what an untradeable item needs', () => {
    expect(parseSpell('Camelot Teleport', PAGES, INDEX)).toEqual({
      name: 'Camelot Teleport',
      magicLevel: 45,
      spellbook: 'Normal',
      runes: [
        { item: 'Law rune', quantity: 1 },
        { item: 'Air rune', quantity: 5 },
      ],
      quests: [],
      tablet: 'Camelot teleport (tablet)',
    });
    expect(parseCarried('Icy basalt', PAGES, INDEX)).toMatchObject({
      tradeable: true,
      stackable: true,
    });
    expect(parseCarried('Ectophial', PAGES, INDEX).requirements.quests).toEqual([
      { name: 'Ghosts Ahoy', partial: false },
    ]);
    expect(parseCarried('Farming cape', PAGES, INDEX).requirements.skills).toEqual([
      { skill: 'farming', level: 99 },
    ]);
  });
});

describe('rewards', () => {
  it('splits permanent rewards from repeat buys and checks the stated total', () => {
    expect(parseTitheRewards(REWARD_SHOP).map((r) => [r.id, r.cost, r.permanent])).toEqual([
      ['farmers-strawhat', 75, true],
      ['compost', 1, false],
      ['supercompost', 5, false],
    ]);
    expect(() => parseTitheRewards(REWARD_SHOP.replace('of 75 points', 'of 80 points'))).toThrow(
      'the page says 80',
    );
  });

  it('checks contract tasks against the summary table', () => {
    const summary = `===Contract difficulty vs. seed pack tiers===
{| class="wikitable"
! Easy
| 1
|-
! Medium
| 1
|-
! Hard
| 1
|}
`;
    const tasks = (['Easy', 'Medium', 'Hard'] as const)
      .map((n) => HARD_TASKS.replace('Hard', n))
      .join('\n');
    expect(parseContracts(`${summary}\n${tasks}\n`)[2]).toEqual({
      id: 'hard',
      name: 'Hard',
      level: 85,
      tasks: [{ name: 'Maple tree', level: 85, patchType: 'Tree', packTier: 5 }],
    });
    expect(() => parseContracts(`${summary.replace('| 1', '| 2')}\n${tasks}\n`)).toThrow(
      'summary says 2',
    );
  });

  it('reads the combo method rates', () => {
    const tithe = `fruit—1,500, 3,500, or 5,750 experience for bonus experience of 250 times the harvest experience
*[[Golovanova seed]]s ({{SCP|Farming|34}})
*[[Bologano seed]]s ({{SCP|Farming|54}})
*[[Logavano seed]]s ({{SCP|Farming|74}})`;
    expect(parseTithePlants(tithe, COMBO)[2]).toEqual({
      id: 'logavano',
      name: 'Logavano',
      level: 74,
      harvestXp: 23,
      bonusXp: 5750,
      xpPerHour: 108380,
      xpPerHourWithOutfit: 111090,
    });
  });

  it('reports a contract task below its tier', () => {
    const errors = validateRewards({
      ...STAMP,
      plants: [],
      rewards: [],
      sackFruit: 100,
      sackPoints: 35,
      pointsPerHour: 107,
      contracts: [
        {
          id: 'hard',
          name: 'Hard',
          level: 85,
          tasks: [{ name: 'Oak', level: 45, patchType: 'Tree', packTier: 3 }],
        },
      ],
      seedPacks: [],
    });
    expect(errors).toEqual([
      'seed packs: 0 tiers, expected 5',
      'Hard contract Oak: level 45, seed pack tier 3',
    ]);
  });
});

describe('farmingHub', () => {
  it('gives empty lists, not an error, before the first sync', async () => {
    const hub = await farmingHub(emptyLoaders());
    expect(hub.crops).toEqual({ syncedAt: null, sources: [], crops: [] });
    expect(hub.runSetup.rules).toBeNull();
    expect(hub.patches.patches).toEqual([]);
    expect(hub.rewards.pointsPerHour).toBeNull();
  });
});
