/**
 * Construction unique tabs: the pure parsers behind `pnpm sync:construction` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildHomes,
  buildMilestones,
  buildPlanks,
  checkHiringRules,
  expandVars,
  parseBullets,
  parseContractRewards,
  parseContractTiers,
  parseMilestones,
  parsePlankMake,
  parseSawmillPrices,
  parseServants,
  parseTripsPerPayment,
  validateHomes,
  validateMilestones,
  validatePlanks,
} from '../scripts/lib/construction.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { constructionHub, contractCost } from '../src/skills/construction/index.js';
import { emptyLoaders } from './helpers.js';

const STAMP = {
  skill: 'construction' as const,
  syncedAt: '2026-12-15T00:00:00.000Z',
  sources: [],
};

const contractTable = (novicePlanks = '{{#var:avg_planks_novice}}') => `{| class="wikitable"
! Tier !!colspan=2| Item
! Average planks<br/>(per contract)
! Average<br/>{{plink|Steel bar}}
! Average cost<br/>(per contract)
! Average xp<br/>(per contract)
! GP/xp
! Average xp<br/>([[Construction outfit|Outfit]])
! GP/xp<br/>(with [[Construction outfit|Outfit]])
|-
| '''Beginner'''
| {{plinkt|Plank}}
| {{#var:avg_planks_beginner}}
| {{#var:avg_bars_beginner}}
| {{Coins|-({{GEP|Plank}}*{{#var:avg_planks_beginner}}) round 0}}
| {{#var:avg_xp_beginner}}
| {{Coins|-({{GEP|Plank}}*{{#var:avg_planks_beginner}}) / {{#var:avg_xp_beginner}} round 2}}
| {{#var:avg_xp_outfit_beginner}}
| {{Coins|-({{GEP|Plank}}*{{#var:avg_planks_beginner}}) / {{#var:avg_xp_outfit_beginner}} round 2}}
|-
| '''Novice'''
| {{plinkt|Oak plank}}
| ${novicePlanks}
| {{#var:avg_bars_novice}}
| {{Coins|-({{GEP|Oak plank}}*{{#var:avg_planks_novice}}) round 0}}
| {{#var:avg_xp_novice}}
| {{Coins|-({{GEP|Oak plank}}*{{#var:avg_planks_novice}}) / {{#var:avg_xp_novice}} round 2}}
| {{#var:avg_xp_outfit_novice}}
| {{Coins|-({{GEP|Oak plank}}*{{#var:avg_planks_novice}}) / {{#var:avg_xp_outfit_novice}} round 2}}
|}`;

// "Mahogany Homes", trimmed to two tiers and two of the three cost tabs.
const homesPage = (sawmillTab = contractTable()) => `==Experience costs==
{| class="wikitable"
|-
!colspan=2|Item
!XP/Material (Build)
|-
|{{plinkt|Plank}}
|22.5
|}

The average costs and experience '''per contract''' are listed below.
{{Var|avg_planks_beginner|10.06}}<!--
-->{{Var|avg_planks_novice|10.09}}<!--
-->{{Var|avg_bars_beginner|0.40}}<!--
-->{{Var|avg_bars_novice|0.40}}<!--
-->{{Var|avg_xp_beginner|879.3}}<!--
-->{{Var|avg_xp_novice|1894.1}}<!--
-->{{Var|avg_xp_outfit_beginner|901.3}}<!--
-->{{Var|avg_xp_outfit_novice|1941.5}}
<tabber>
|-|Grand Exchange=
${contractTable()}
|-|Sawmill only=
${sawmillTab}
</tabber>

==Experience rates==
{| class="wikitable"
!Tier
!Estimated XP/hr
!Estimated XP/hr
(plank sack)
!Planks/hr
!Planks/hr
(plank sack)
!Bars/hr
!Estimated GP/hr
!Estimated GP/hr
(plank sack)
|-
|Beginner
|30,000–35,000
|35,000–40,000
|350–400
|375–425
|~18
|{{Coins|-({{GEP|Plank|375}} + {{GEP|Steel bar|18}})}}
|{{Coins|-({{GEP|Plank|400}} + {{GEP|Steel bar|18}})}}
|-
|Novice
|65,000–75,000
|75,000–85,000
|375–425
|425–475
|~22
|{{Coins|-({{GEP|Oak plank|400}} + {{GEP|Steel bar|22}})}}
|{{Coins|-({{GEP|Oak plank|450}} + {{GEP|Steel bar|22}})}}
|}

==Rewards==
{| class="wikitable align-center-1"
!Tier
!{{SCP|Construction}}
![[Carpenter points|Points]]<br>awarded
!Experience<br>awarded
!Experience<br>awarded<br />(with [[carpenter's outfit]])
!Estimated<br>cost-per-point
!Estimated<br>resources-per-point
|-
|Beginner
|1
|2
|500
|512.5
|{{Coins|9.7*{{GEP|Plank}}/2+0.5*{{GEP|Steel bar}}/2}}
|4.85 {{ilink|Plank|pic=Plank|txt=Planks}}<br>0.25 {{ilink|Steel bar|pic=Steel bar|txt=Steel bars}}
|-
|Novice
|20
|3
|1,250
|1,281.2
|{{Coins|9.84*{{GEP|Oak plank}}/3+0.5*{{GEP|Steel bar}}/3}}
|3.28 {{ilink|Oak plank|pic=Oak plank|txt=Oak planks}}<br>0.17 {{ilink|Steel bar|pic=Steel bar|txt=Steel bars}}

|}

===Stock===
[[Carpenter points]] can be exchanged for various rewards at the [[Mahogany Homes Reward Shop]]:
{{StoreTableHead|currency=Points|hidestock=y|hiderestock=y|hidebuy=y|hidege=y|hidecaption=y|column1=Notes|bucket=No}}
{{StoreLine|name=Supply crate (Mahogany Homes)|displayname=Supply crate|sell=25|buy=N/A|stock=inf|gemw=no|column1=Contains [[Construction]] materials}}
{{StoreLine|name=Hosidius blueprints|sell=2000|buy=N/A|stock=inf|gemw=no|column1=Unlocks the Hosidius Wall Kit.}}
{{StoreTableBottom}}
`;

describe('Mahogany Homes', () => {
  it('joins the three tables and fills in the page variables', () => {
    const tiers = parseContractTiers(homesPage());
    expect(tiers).toHaveLength(2);
    expect(tiers[1]).toEqual({
      id: 'novice',
      name: 'Novice',
      level: 20,
      points: 3,
      completionXp: 1250,
      plank: 'Oak plank',
      avgPlanks: 10.09,
      avgBars: 0.4,
      avgXp: 1894.1,
      avgXpWithOutfit: 1941.5,
      xpPerHourLow: 65000,
      xpPerHourHigh: 75000,
      sackXpPerHourLow: 75000,
      sackXpPerHourHigh: 85000,
    });
  });

  it('fails when the tabs disagree, a variable is unset or a column changes', () => {
    expect(() => parseContractTiers(homesPage(contractTable('11')))).toThrow(/tabs disagree/);
    expect(() => expandVars('{{#var:missing}}')).toThrow(/not set/);
    expect(() => parseContractTiers(homesPage().replace('!Bars/hr', '!Bars'))).toThrow(/columns/);
  });

  it('reads the reward shop, with ids from the Wiki item name', () => {
    expect(parseContractRewards(homesPage())).toEqual([
      {
        id: 'supply-crate-mahogany-homes',
        name: 'Supply crate',
        cost: 25,
        description: 'Contains Construction materials',
        wikiPage: 'Supply crate (Mahogany Homes)',
      },
      {
        id: 'hosidius-blueprints',
        name: 'Hosidius blueprints',
        cost: 2000,
        description: 'Unlocks the Hosidius Wall Kit.',
        wikiPage: 'Hosidius blueprints',
      },
    ]);
  });

  it('adds item ids, and rejects a page that lost rows', () => {
    const items = buildItemIndex([
      { id: 960, name: 'Plank' },
      { id: 2353, name: 'Steel bar' },
    ]);
    const built = buildHomes(parseContractTiers(homesPage()), items);
    expect(built.barItemId).toBe(2353);
    expect(built.tiers.map((t) => t.plankItemId)).toEqual([960, null]);
    const errors = validateHomes({
      ...STAMP,
      ...built,
      rewards: parseContractRewards(homesPage()),
    });
    expect(errors).toEqual([
      'only 2 contract tiers; the Wiki lists 4',
      'only 2 rewards; the Wiki lists 8',
    ]);
  });

  it('prices a contract only when both materials have a price', () => {
    const tier = { avgPlanks: 10, avgBars: 0.5 };
    expect(contractCost(tier, { high: 400 }, { high: 600 })).toBe(4300);
    expect(contractCost(tier, { high: 400 }, null)).toBeNull();
    expect(contractCost(tier, { high: null }, { high: 600 })).toBeNull();
  });
});

// "Construction", with a row or two of each "Notable milestones" table. The page has another
// "Teleports" heading further up.
const CONSTRUCTION = `===How to get to your house===
====Teleports====
Text.
==Notable milestones==
{{Main|Construction/Level up table}}

===Rooms===
{| class="wikitable align-center-1 align-center-3 align-center-6"
!colspan="2"|Room
!Level<br/>requirement
!Notable furniture
!Uses
!Cost
|-
|{{plinkt|Superior garden|pic=Superior garden icon}}
|65 ({{SCP|Construction}})
<small>[60 <ref name=":0" group="m">Using a +5 boost from an orange [[Spicy stew|spicy stew.]]</ref>]</small>
|
*[[Superior garden#Pool|Pool]]
|
*In this room players can plant a [[fairy ring]] (code {{Fairycode|diq}}) or [[spirit tree]].
*Pools will restore certain stats, depending on the type of pool built.
|{{Coins|75000}}
|-
|}

===POH locations===
{{Table/POH locations}}

===Teleports===
{| class="wikitable align-center-1 align-center-4 align-center-5"
! colspan=2 |Item
!Room<br/>(Hotspot)
!Level<br/>requirement
!Experience<br/>given
!Materials
!Cost (GE)
!Teleport location
|-
|{{plinkt|Spirit tree (Construction)|pic=Spirit tree (Construction) icon}}
|[[Superior garden]]<br/>([[Teleport space]])
|75 ({{SCP|Construction}})
<small>[70<ref name=":0" group="m" />]</small><br />83 ({{SCP|Farming}})
|350
|
*1 {{plink|Spirit sapling}}{{Refn|name=water|A [[watering can]] with at least 1 dose is required.}}
|N/A
|
* Allows unlimited teleports to the locations of other [[spirit trees]]. 
|}
{{Reflist|name=water}}

===Pool===
{| class="wikitable align-center-1 align-center-4 align-center-5"
! colspan=2 |Item
!Room<br/>(Hotspot)
!Level<br/>requirement
!Experience<br/>given
!Materials
!Restores
![[GE]] price
|-
|{{plinkt|Revitalisation pool|pic=Revitalisation pool icon}}
|[[Superior garden]]<br/>([[Pool space]])
|70 ({{SCP|Construction}})
<small>[62<ref name=":1" group="m">Using a +5 boost from an orange [[spicy stew]], together with a +3 boost from a [[crystal saw]].</ref>]</small>
|850
|
*10 {{plink|Stamina potion(4)}}s
|
*[[Special attack]] energy
*[[Run energy]]
|{{Coins|{{GEP|Stamina potion(4)|10}}}}
|}

===Spellbook altar===
{| class="wikitable align-center-1 align-center-4 align-center-5 align-center-8"
! colspan=2 |Item
!Room<br/>(Hotspot)
!Level<br/>requirement
!Experience<br/>given
!Materials
!Switches to
![[GE]] price
|-
|{{plinkt|Dark altar (Construction)|pic=Dark altar (Construction) icon|txt=Dark altar}}
|[[Achievement Gallery]]<br/>([[Altar space]])
|80 ({{SCP|Construction}})
<small>[75<ref name=":0" group="m" />]</small>
|3,880
|
*5,000 {{plink|Soul rune}}s
|
*[[Arceuus spellbook]]
|{{Coins|{{GEP|Soul rune|5000}}}}
|}

===Shipbuilding===
{| class="wikitable align-center-1 align-center-3"
! colspan=2 |Item
!Level<br/>requirement
!Uses
|-
|{{ilinkt|Teleport focus (facility)|txt=Teleport focus|pic=Teleport focus (facility) icon}}
|49 ({{SCP|Construction}})<br/>55 ({{SCP|Sailing}})
|
*Allows player to teleport their boat to the nearest dock
|}
<references group="m" />

==Miscellaneous==
`;

const titleMap = (hops: Record<string, string> = {}) =>
  new Map(
    [
      'Superior garden',
      'Spirit tree (Construction)',
      'Revitalisation pool',
      'Dark altar (Construction)',
      'Teleport focus (facility)',
    ].map((t) => [t, { title: hops[t] ?? t }]),
  );

describe('house milestones', () => {
  const sections = parseMilestones(CONSTRUCTION);
  const first = (id: string) => sections.find((s) => s.id === id)!.rows[0]!;

  it('reads each table by its own columns', () => {
    expect(sections.map((s) => [s.id, s.givesLabel, s.rows.length])).toEqual([
      ['rooms', 'Uses', 1],
      ['teleports', 'Teleport location', 1],
      ['pool', 'Restores', 1],
      ['spellbook-altar', 'Switches to', 1],
      ['shipbuilding', 'Uses', 1],
    ]);
    expect(first('rooms')).toMatchObject({
      level: 65,
      boostedLevel: 60,
      room: null,
      xp: null,
      materials: ['75,000 coins'],
      gives: [
        'In this room players can plant a fairy ring (code DIQ) or spirit tree.',
        'Pools will restore certain stats, depending on the type of pool built.',
      ],
    });
    expect(first('pool')).toMatchObject({
      room: 'Superior garden (Pool space)',
      xp: 850,
      materials: ['10 Stamina potion(4)'],
      gives: ['Special attack energy', 'Run energy'],
    });
    expect(first('spellbook-altar')).toMatchObject({ name: 'Dark altar', xp: 3880 });
  });

  it('reads other skills, shared footnotes and a footnote that adds a material', () => {
    expect(first('teleports')).toMatchObject({
      level: 75,
      boostedLevel: 70,
      boostNote: 'Using a +5 boost from an orange spicy stew.',
      otherReqs: [{ skill: 'farming', level: 83 }],
      materials: ['1 Spirit sapling', 'A watering can with at least 1 dose is required.'],
    });
    expect(first('shipbuilding')).toMatchObject({
      level: 49,
      boostedLevel: null,
      boostNote: '',
      otherReqs: [{ skill: 'sailing', level: 55 }],
    });
  });

  it('takes ids from canonical titles and adds the section to a repeated one', () => {
    const ids = (hops?: Record<string, string>) =>
      buildMilestones(sections, titleMap(hops)).flatMap((s) => s.rows.map((r) => r.id));
    expect(ids({ 'Teleport focus (facility)': 'Teleportation focus (facility)' })).toEqual([
      'superior-garden',
      'spirit-tree-construction',
      'revitalisation-pool',
      'dark-altar-construction',
      'teleportation-focus-facility',
    ]);
    expect(ids({ 'Teleport focus (facility)': 'Superior garden' }).at(-1)).toBe(
      'superior-garden-shipbuilding',
    );
    expect(() => buildMilestones(sections, new Map())).toThrow(/no Wiki page/);
  });

  it('fails on a level, a template or columns it does not know', () => {
    expect(() =>
      parseMilestones(CONSTRUCTION.replace('49 ({{SCP|Construction}})', 'Varies')),
    ).toThrow(/cannot read the level/);
    expect(() => parseMilestones(CONSTRUCTION.replace('!Switches to', '!Swaps'))).toThrow(
      /columns/,
    );
    expect(() => parseBullets('*{{Mystery|1}} of these', 'Row')).toThrow(/unknown template/);
  });

  it('validates the built rows', () => {
    const built = buildMilestones(sections, titleMap());
    expect(validateMilestones({ ...STAMP, sections: built })).toEqual([
      'only 5 milestones; the Wiki lists more',
    ]);
  });
});

const SAWMILL = `==Prices==
{| class="wikitable"
|-
!colspan=2|Item
!Cost
!colspan=2|Log needed
|-
|{{plinkt|Plank}}
|{{coins|100}}
|{{plinkt|Logs}}
|-
|{{plinkt|Mahogany plank}}
|{{coins|1500}}
|{{plinkt|Mahogany logs}}
|}

== Stock ==
`;

const PLANK_MAKE = `{{External|rs}}
{{Infobox Spell
|name = Plank Make
|level = 86
|spellbook = Lunar
|exp = 90
|cost = {{RuneReq|Astral=2|Nature=1|Earth=15}}<sup></sup>{{plinkp|Coins|pic=Coins 25}}
|quest = [[Dream Mentor]]
}}
===Cost comparison===
{| class="wikitable"
! colspan="2" rowspan="2" |Log 
! colspan="2" rowspan="2" |Plank
! colspan="2" | Cost in [[coins]]
|-
!Plank Make
![[Sawmill]]
|-
|{{Plinkt|Logs}}
|{{Plinkt|Plank}}
|{{coins|70}}
|{{coins|100}}
|-
|{{Plinkt|Mahogany logs}}
|{{Plinkt|Mahogany plank}}
|{{coins|1050}}
|{{coins|1500}}
|}
`;

const SERVANTS = `==Types of servants==
<onlyinclude>
{| class="wikitable align-center-1 align-center-3 align-center-6"
! colspan="2" | Servant
!{{SCP|Construction}}<br/>Level
!Cost
!Food served
!Sawmill
!Capacity
!Cost per trip
!Minimum cost per item
!Trip time
!Maximum cost per hour
|-
|[[File:Rick chathead.png|x50px]]
|[[Rick]]
|20
|500 coins
|[[Shrimps]]
|No
|6 items
|{{Coins|{{#expr:500/8 round 0}}}}
|{{Coins|{{#expr:500/8/6 round 0}}}}
|100 [[game tick|ticks]] (60s)
|{{Coins|{{#expr:500/8/60*3600 round 0}}}}
|-
|[[File:Cook (servant) chathead.png|x50px]]
|[[Cook (servant)|Cook]]
|30
|3,000 coins
|[[Pineapple pizza]]
|Yes
|16 items
|{{Coins|{{#expr:3000/8 round 0}}}}
|{{Coins|{{#expr:3000/8/16 round 0}}}}
|28 ticks (16.8s)
|{{Coins|{{#expr:3000/8/17*3600 round 0}}}}
|}</onlyinclude>

==Payment==
After using a servant's paid services eight times, players are required to either pay or fire them.
`;

describe('planks and servants', () => {
  const items = buildItemIndex([
    { id: 960, name: 'Plank' },
    { id: 1511, name: 'Logs' },
    { id: 9075, name: 'Astral rune' },
  ]);

  it('joins the two fee tables', () => {
    const { planks, plankMake } = buildPlanks(
      parseSawmillPrices(SAWMILL),
      parsePlankMake(PLANK_MAKE),
      items,
    );
    expect(planks[0]).toEqual({
      id: 'plank',
      name: 'Plank',
      itemId: 960,
      log: 'Logs',
      logItemId: 1511,
      sawmillFee: 100,
      plankMakeFee: 70,
      wikiPage: 'Plank',
    });
    expect(planks[1]).toMatchObject({ itemId: null, sawmillFee: 1500, plankMakeFee: 1050 });
    expect(plankMake).toEqual({
      magicLevel: 86,
      quest: 'Dream Mentor',
      runes: [
        { item: 'Astral rune', itemId: 9075, quantity: 2 },
        { item: 'Nature rune', itemId: null, quantity: 1 },
        { item: 'Earth rune', itemId: null, quantity: 15 },
      ],
    });
  });

  it('fails when the pages disagree on a fee', () => {
    const dearer = parseSawmillPrices(SAWMILL.replace('{{coins|1500}}', '{{coins|1600}}'));
    expect(() => buildPlanks(dearer, parsePlankMake(PLANK_MAKE), items)).toThrow(/disagree/);
  });

  it('reads servants and checks their cost formulas against the wage', () => {
    const trips = parseTripsPerPayment(SERVANTS);
    expect(trips).toBe(8);
    const servants = parseServants(SERVANTS, trips);
    expect(servants[1]).toEqual({
      id: 'cook-servant',
      name: 'Cook',
      level: 30,
      wage: 3000,
      food: 'Pineapple pizza',
      sawmill: true,
      capacity: 16,
      tripTicks: 28,
      tripSeconds: 16.8,
      wikiPage: 'Cook (servant)',
    });
    expect(servants[0]).toMatchObject({ sawmill: false, tripSeconds: 60 });
    expect(() => parseServants(SERVANTS, 10)).toThrow(/formulas/);
    expect(() => parseTripsPerPayment('==Payment==\nPay them.')).toThrow(/how often/);
  });

  it('checks the hiring rule the tab repeats', () => {
    const rule =
      "*The player's house must have at least two [[bedroom]]s with beds constructed in each one.";
    expect(() => checkHiringRules(rule)).not.toThrow();
    expect(() => checkHiringRules(rule.replace('two', 'three'))).toThrow(/two bedrooms/);
  });

  it('validates fees, tick lengths and row counts', () => {
    const built = buildPlanks(parseSawmillPrices(SAWMILL), parsePlankMake(PLANK_MAKE), items);
    const servants = parseServants(SERVANTS, 8).map((s) => ({ ...s, tripSeconds: 60 }));
    expect(validatePlanks({ ...STAMP, ...built, tripsPerPayment: 8, servants })).toEqual([
      'only 2 planks; the Wiki lists 7',
      'only 2 servants; the Wiki lists 5',
      'servant cook-servant: 28 ticks is not 60 seconds',
    ]);
  });
});

describe('constructionHub', () => {
  it('gives empty tabs before the first sync', async () => {
    expect(await constructionHub(emptyLoaders())).toEqual({
      mahoganyHomes: { syncedAt: null, sources: [], tiers: [], rewards: [] },
      milestones: { syncedAt: null, sources: [], sections: [] },
      planks: {
        syncedAt: null,
        sources: [],
        planks: [],
        plankMake: null,
        tripsPerPayment: null,
        servants: [],
      },
    });
  });
});
