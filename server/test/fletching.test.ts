/**
 * Fletching unique tabs: the pure parsers behind `pnpm sync:fletching` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages (whole rows removed); no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildBows,
  buildProjectiles,
  buildVale,
  findRecipe,
  parseAscension,
  parseBowTables,
  parseDartTipQuest,
  parseItemTable,
  parseMaterials,
  parseOfferings,
  parseTotemRecipes,
  parseUnlocks,
  parseVale,
  validateBows,
  validateProjectiles,
  validateVale,
} from '../scripts/lib/fletching.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { fletchingHub } from '../src/skills/fletching/index.js';
import {
  loadActions,
  loadFletchingBows,
  loadFletchingProjectiles,
  loadFletchingValeTotems,
} from '../src/snapshots/load.js';
import { emptyLoaders } from './helpers.js';

const actions = loadActions('fletching')!.actions;
const STAMP = { skill: 'fletching' as const, syncedAt: '2026-12-15T00:00:00.000Z', sources: [] };

const BOW_HEAD = (item: string) => `{| class="wikitable sortable" style="text-align:right;"
! rowspan="2" |{{SCP|Fletching}} Level
! rowspan="2" colspan="2" class="unsortable" |${item}
! rowspan="2" class="unsortable" |Materials
! rowspan="2" |XP
! colspan="2" |GE Price
|-
!Profit
!GP/XP`;
const coins = '|{{Coins|{{GEP|Yew longbow}}-{{GEP|Yew logs}}}}';

const FLETCHING = `====Unstrung====
${BOW_HEAD('Unstrung bows')}
|-
|30
|{{plinkt|Unstrung comp bow|txt=Comp ogre}}
|{{plinkp|Achey tree logs}} {{plinkp|Wolf bones}}
|45
${coins}
${coins}
|-
|80
|{{plinkt|Magic shortbow (u)|txt=Magic short}}
|{{plinkp|Magic logs}}
|83.3
${coins}
${coins}
|}

====Strung====
${BOW_HEAD('Bows')}
|-
|30
|{{plinkt|Comp ogre bow|txt=Comp ogre}}
|{{plinkp|Unstrung comp bow}} {{plinkp|Bow string}}
|45
${coins}
${coins}
|-
|80
|{{plinkt|Magic shortbow|txt=Magic short}}
|{{plinkp|Magic shortbow (u)}} {{plinkp|Bow string}}
|83.2
${coins}
${coins}
|}

====Antler bolts====
{| class="wikitable align-center-1" style="text-align:right;"
!{{SCP|Fletching}} Level
! colspan="2" |Item
!Materials
!XP
!Profit
!GP/XP
|-
|72
|{{plinkp|Moonlight antler bolts}}<sup>×12</sup>
|[[Moonlight antler bolts|Moonlight]]
|{{plinkp|Moonlight antelope antler}}
|12
|{{Coins|{{GEP|Moonlight antler bolts|12}}-{{GEP|Moonlight antelope antler}}}}
|{{Coins|1}}
|}

====Spears====
{| class="wikitable sortable" style="text-align:right;"
!{{SCP|Fletching}} Level
! colspan="2" |Item
!Materials
!XP/spear
!XP/h<ref>Assumes 2,000 actions of 5 per hour.</ref>
!XP/h<br>(Active)<ref>Assumes 3,000 actions of 5 per hour, also assuming the first 2 sets of spears are made in rapid succession.</ref>
|-
|60
|{{plinkp|Hunter's spear}}<sup>×5</sup>
|[[Hunter's spear]]
|{{plinkp|Teak logs}} {{plinkp|Jerboa tail}}<sup>×5</sup> {{plinkp|Hunter spear tips}}<sup>×5</sup>
|1.9
|19,000
|28,500
|}
<references/>
`;

const CROSSBOWS = `<noinclude><big><font color="red" size="72">'''Profit and GP/XP intentionally excluded'''</font></big>
</noinclude>{| class="wikitable" style="text-align:center;"
!{{SCP|Fletching}} Level
!colspan="2"|Item
!Materials
!Experience
!Total
|-
|rowspan="3"|69
|{{plinkt|Yew stock|txt=Stock (yew)}}
|{{plinkp|Yew logs}}
|50
|rowspan="3"|200
|-
|{{plinkt|Runite crossbow (u)|txt=Rune (unstrung)}}
|{{plinkp|Yew stock}}{{plinkp|Runite limbs}}
|100
|-
|{{plinkt|Rune crossbow|txt=Rune (strung)}}
|{{plinkp|Runite crossbow (u)}}{{plinkp|Crossbow string}}
|50
|}`;

const SHIELDS = `{| class="wikitable sortable" style="text-align:right;"
!{{SCP|Fletching}} Level
! colspan="2" class="unsortable"|Shield
! class="unsortable" |Materials
!XP
!Profit
!GP/XP
|-
|57
|{{plinkt|Maple shield|txt=Maple}}
|{{plinkp|Maple logs}}<sup>×2</sup>
|116.5
${coins}
${coins}
|}`;

const ARROWS = `{| class="wikitable sortable" style="text-align:right;"
! rowspan="2" |{{SCP|Fletching}} Level
! rowspan="2" colspan="2" class="unsortable"|Arrow
! rowspan="2" class="unsortable" |Materials
! rowspan="2" |XP/arrow
! rowspan="2" |XP/h<ref>Assumes 3,000 actions per hour.</ref>
! colspan="3" |GE Price
|-
!GP/arrow
!Profit/arrow
!GP/XP
|-
|1
|{{plinkt|Headless arrow|txt=Headless}}
|{{plinkp|Arrow shaft}}{{plinkp|Feather}}
|1
|45,000
|1
|1
|1
|-
|52
|{{plinkt|Broad arrows|txt=Broad}}<ref>Requires the broader fletching [[Slayer reward point#Unlock|Slayer reward]].</ref>
|{{plinkp|Headless arrow}}{{plinkp|Broad arrowheads}}
|10
|450,000
|1
|{{NA}}
|1
|}
{{Reflist}}`;

const OGRE = `{| class="wikitable sortable" style="text-align:right;"
!{{SCP|Fletching}} Level
! colspan="2" class="unsortable" |Arrows
! class="unsortable" |Materials
!XP/arrow
!XP/h
!Profit/arrow
!GP/XP
|-
|5
|{{plinkt|Ogre arrow shaft|txt=Shaft}}{{efn|The amount given is random; between two and six will be made.|name=ogre1}}
|{{plinkp|Achey tree logs}}
|1.6
|12,800{{efn|Assumes 2,000 actions per hour.}}
|1
|1
|-
|5
|{{plinkt|Flighted ogre arrow|txt=Flighted}}
|{{plinkp|Ogre arrow shaft}} {{plinkp|Feather}}<sup>×4</sup>
|0.9
|16,200
|1
|1
|}
{{Notelist}}`;

const ASCENSION = `===Ascension Shards===
{| class="wikitable sortable" style="text-align:right;"
! {{SCP|Fletching}} Level
! Item
! XP
! XP/h<ref>Assumes ~2,600 actions per hour.</ref>
! Material cost
! Product value
|-
|86
|{{plinkp|Ascension bolts}}
|140
|365,000
|{{Coins|{{GEP|Ascension shards}}}}
|{{Coins|{{GEP|Ascension bolts|10}}}}
|}`;

const LEVELS = `|members5 =
* Fletch {{plink|ogre arrow shaft}}s (with {{SCP|Quest}} [[Big Chompy Bird Hunting]] completed)
* Fletch {{plink|shortbow}}s
* Required for {{SCP|Quest}} [[Big Chompy Bird Hunting]]
|members30 =
* Fletch {{plink|comp ogre bow}} (with partial completion of {{SCP|Quest}} [[Zogre Flesh Eaters]])
|members52 =
* Fletch {{plink|broad arrows}} (after purchasing the ability with 300 [[Slayer reward point]]s)`;

const unlocks = parseUnlocks(LEVELS);
const table = (name: string, xpHeader: string, rate: boolean) => ({
  kind: 'arrow' as const,
  page: name,
  section: null,
  xpHeader,
  rate,
});

describe('parseUnlocks', () => {
  it('reads quests, partial quests and the Slayer unlock, and nothing else', () => {
    expect([...unlocks]).toEqual([
      ['ogre arrow shaft', 'Big Chompy Bird Hunting'],
      ['comp ogre bow', 'Zogre Flesh Eaters (partial)'],
      ['broad arrows', 'Broader Fletching (300 Slayer reward points)'],
    ]);
    expect(() => parseUnlocks('* Fletch {{plink|shortbow}}s')).toThrow(/no quest/);
  });
});

describe('parseMaterials', () => {
  it('reads quantities and refuses anything else in the cell', () => {
    expect(parseMaterials('{{plinkp|Teak logs}} {{plinkp|Jerboa tail}}<sup>×5</sup>', 'x')).toEqual(
      [
        { item: 'Teak logs', quantity: 1 },
        { item: 'Jerboa tail', quantity: 5 },
      ],
    );
    expect(() => parseMaterials('{{plinkp|Teak logs}} or so', 'x')).toThrow(/cannot read/);
  });
});

describe('bows, crossbows and shields', () => {
  const tables = parseBowTables(FLETCHING, CROSSBOWS, SHIELDS);

  it('joins the stages of each product', () => {
    const bows = buildBows(tables, actions, unlocks);
    expect(bows.map((b) => [b.id, b.kind, b.level, b.log])).toEqual([
      ['comp-ogre-bow', 'ogre_bow', 30, 'Achey tree logs'],
      ['magic-shortbow', 'shortbow', 80, 'Magic logs'],
      ['rune-crossbow', 'crossbow', 69, 'Yew logs'],
      ['maple-shield', 'shield', 57, 'Maple logs'],
    ]);
    expect(bows[0]!.requirement).toBe('Zogre Flesh Eaters (partial)');
    expect(bows[2]!.steps.map((s) => [s.kind, s.xp])).toEqual([
      ['cut', 50],
      ['limbs', 100],
      ['string', 50],
    ]);
    expect(bows[3]!.steps[0]!.inputs[0]).toMatchObject({ item: 'Maple logs', quantity: 2 });
  });

  it("uses the recipe's XP for a difference that is known", () => {
    const bow = buildBows(tables, actions, unlocks)[1]!;
    expect(bow.steps.at(-1)!.xp).toBe(83.3);
  });

  it('fails on a new XP or level difference, or an item without a recipe', () => {
    const row = tables.shields[0]!;
    expect(() => findRecipe({ ...row, xp: 120 }, actions, 'Shields')).toThrow(
      /120 XP in the table/,
    );
    expect(() => findRecipe({ ...row, level: 58 }, actions, 'Shields')).toThrow(/level 58/);
    expect(() => findRecipe({ ...row, item: 'Pine shield' }, actions, 'Shields')).toThrow(
      /0 recipes match/,
    );
  });

  it('fails when the columns change', () => {
    expect(() => parseItemTable(SHIELDS.replace('!XP\n', '!Exp\n'), 'Shields', 'XP')).toThrow(
      /columns are/,
    );
  });

  it('validates row counts', () => {
    expect(validateBows({ ...STAMP, bows: buildBows(tables, actions, unlocks) })[0]).toMatch(
      /only 1 rows of kind shortbow/,
    );
    expect(validateBows(loadFletchingBows()!)).toEqual([]);
  });
});

describe('projectiles', () => {
  const pages = new Map([
    ['Fletching', FLETCHING],
    ['Arrows', ARROWS],
    ['Ogre', OGRE],
  ]);

  it('reads sets, unlocks and rates', () => {
    const rows = buildProjectiles(pages, actions, unlocks, [table('Arrows', 'XP/arrow', true)]);
    expect(rows[0]).toMatchObject({
      id: 'headless-arrow',
      xpPerSet: 15,
      xpPerHour: 45000,
      rateNote: 'Assumes 3,000 actions per hour.',
      requirement: null,
    });
    expect(rows[0]!.output.quantity).toBe(15);
    expect(rows[0]!.inputs.map((i) => [i.item, i.quantity])).toEqual([
      ['Arrow shaft', 15],
      ['Feather', 15],
    ]);
    expect(rows[1]).toMatchObject({
      id: 'broad-arrows',
      note: '',
      requirement: 'Broader Fletching (300 Slayer reward points)',
    });
  });

  it('keeps item footnotes apart from rate footnotes', () => {
    const [shaft, flighted] = buildProjectiles(pages, actions, unlocks, [
      table('Ogre', 'XP/arrow', true),
    ]);
    expect(shaft).toMatchObject({
      note: 'The amount given is random; between two and six will be made.',
      rateNote: 'Assumes 2,000 actions per hour.',
      requirement: 'Big Chompy Bird Hunting',
    });
    expect(flighted!.inputs.find((i) => i.item === 'Feather')!.quantity).toBe(24);
    expect(flighted!.rateNote).toBe('');
  });

  it('reads the tables on the Fletching page, without the rapid-succession rate', () => {
    const inline = (section: string, xpHeader: string, rate: boolean) => ({
      kind: 'other' as const,
      page: null,
      section,
      xpHeader,
      rate,
    });
    const rows = buildProjectiles(pages, actions, unlocks, [
      inline('Antler bolts', 'XP', false),
      inline('Spears', 'XP/spear', true),
    ]);
    expect(rows.map((r) => [r.id, r.xpPerSet, r.output.quantity, r.xpPerHour])).toEqual([
      ['moonlight-antler-bolts', 12.1, 12, null],
      ['hunters-spear', 9.5, 5, 19000],
    ]);
    expect(() =>
      buildProjectiles(pages, actions, unlocks, [inline('Spears', 'XP/spear', false)]),
    ).toThrow(/has appeared/);
  });

  it('reads ascension bolts from the training guide', () => {
    expect(parseAscension(ASCENSION, 'Ascension')).toEqual([
      {
        item: 'Ascension bolts',
        level: 86,
        xp: 140,
        materials: [{ item: 'Ascension shards', quantity: 1 }],
        xpPerHour: 365000,
        rateNote: 'Assumes ~2,600 actions per hour.',
        note: '',
      },
    ]);
  });

  it('checks what the guide says about The Tourist Trap', () => {
    const line =
      "[[The Tourist Trap]] quest is '''not''' required to fletch darts, only for smithing [[Dart tip|dart tips]].";
    expect(parseDartTipQuest(line)).toBe('The Tourist Trap');
    expect(() => parseDartTipQuest(line.replace("'''not''' ", ''))).toThrow(/has changed/);
  });

  it('has a valid snapshot', () => {
    const snapshot = loadFletchingProjectiles()!;
    expect(validateProjectiles(snapshot)).toEqual([]);
    expect(validateProjectiles({ ...snapshot, projectiles: [] })).toHaveLength(7);
  });
});

const VALE = `==Requirements==
* Completion of the [[Vale Totems (miniquest)|Vale Totems]] [[Miniquests|miniquest]].
* Level 20 [[Fletching]] is required for Vale Totems.

* Oak: [[File:Fletching icon.png|link=Fletching]] 20 Fletching
* Yew: [[File:Fletching icon.png|link=Fletching]] 65 Fletching

==Rewards==
{| class="wikitable"
|+
!Log
!Visits
!Base Offerings
!1 Decoration
!2 Decorations
!3 Decorations
!4 Decorations
!Total Offerings With 4 Decorations
|-
|{{Plink|Oak logs}}
|2
|2
|4
|6
|8
|10
|20
|-
|{{Plink|Yew logs}}
|5
|3
|5
|8
|10
|13
|65
|}
{{StoreTableHead|currency=points|hidege=yes|bucket=no|column1=Description}}
{{StoreLine|name=Bow string spool|stock=inf|restock=N/A|sell=250|buy=125|gemw=no|column1=A spool for holding many bow strings.}}
{{StoreLine|name=Ent branch|stock=inf|restock=N/A|sell=20|buy=N/A|gemw=no|column1=A branch from an ent.}}
{{StoreTableBottom}}

==Collection log==
{{PAGENAME}} has 2 [[collection log]] items.`;

const totem = (log: string, levels: number[], xp: number, build: number, each: number, n: number) =>
  `{{Recipe tabber
|tab1 = ${log} shortbow (u)
|tab2 = ${log} longbow (u)
|skill1 = Fletching
|tab1skill1lvl = ${levels[0]}
|tab2skill1lvl = ${levels[1]}
|skill1exp = ${xp}
|notes = 1×[[File:Construction icon.png]] Lvl per build, ${build}[[File:Fletching icon.png]] per build/carving, and ${each}[[File:Fletching icon.png]] per decoration.
|mat1 = ${log} logs
|mat2quantity = 4
|output1quantity = ${n}
|bucket = {{{bucket|no}}}
}}`;
const TOTEMS = `{{Tabber
|tab1content = ${totem('Oak', [20, 25], 254.8, 12.5, 51.2, 20)}
|tab2content = ${totem('Yew', [65, 70], 1635.2, 82.6, 326.2, 65)}
}}`;

const OFFERINGS = `Rummaging the offerings consumes 100 of them for one [[Vale Research Point]] and one roll of the loot table.
===Pre-roll===
{{DropsLineReward|name=Bow string spool|quantity=1|rarity=5/1000|gemw=no}}
===Resources===
{{DropsLineReward|name=Dirty arrowtips|quantity=26-32|rarity=80/399|gemw=no}}
{{DropsLineReward|name=Ent branch|quantity=1|rarity=65/399}}
===Roots===
{{DropsLineReward|name=Magic roots|quantity=2-3|rarity=7.2/399}} <!-- 24/399 * 3/10 -->`;

describe('Vale Totems', () => {
  const items = buildItemIndex([
    { id: 1521, name: 'Oak logs' },
    { id: 31032, name: 'Ent branch' },
  ]);
  const built = buildVale(
    parseVale(VALE),
    parseTotemRecipes(TOTEMS),
    parseOfferings(OFFERINGS),
    items,
  );

  it('joins levels, XP and offerings', () => {
    expect(built).toMatchObject({
      level: 20,
      miniquest: 'Vale Totems (miniquest)',
      offeringsPerRoll: 100,
      decorationsPerTotem: 4,
    });
    expect(built.tiers[0]).toEqual({
      id: 'oak',
      name: 'Oak',
      log: 'Oak logs',
      logItemId: 1521,
      level: 20,
      buildXp: 12.5,
      decorationXp: 51.2,
      xpPerTotem: 254.8,
      visits: 2,
      offerings: 20,
      decorations: [
        { item: 'Oak shortbow (u)', itemId: null, level: 20 },
        { item: 'Oak longbow (u)', itemId: null, level: 25 },
      ],
    });
  });

  it('gives rewards their odds and costs', () => {
    expect(built.rewards.map((r) => [r.id, r.unique, r.chance, r.cost, r.quantityHigh])).toEqual([
      ['bow-string-spool', true, 0.005, 250, 1],
      ['dirty-arrowtips', false, 0.200501, null, 32],
      ['ent-branch', false, 0.162907, 20, 1],
      ['magic-roots', false, 0.018045, null, 3],
    ]);
  });

  it('fails when the parts do not add up', () => {
    expect(() => parseTotemRecipes(TOTEMS.replace('254.8', '260'))).toThrow(/254.8 XP, not 260/);
    expect(() => parseVale(VALE.replace('|10\n|20\n', '|10\n|25\n'))).toThrow(/is not 25/);
    expect(() => parseVale(VALE.replace('has 2 [[', 'has 3 [['))).toThrow(/collection log has 3/);
    expect(() =>
      buildVale(
        parseVale(VALE),
        parseTotemRecipes(TOTEMS),
        parseOfferings(OFFERINGS.replace('name=Ent branch', 'name=Ent twig')),
        items,
      ),
    ).toThrow(/no odds for Ent branch/);
  });

  it('keeps the shipped tick ids', () => {
    const snapshot = loadFletchingValeTotems()!;
    expect(validateVale(snapshot)).toEqual([]);
    // Saved as `vale-totems-<id>` in players' browsers.
    expect(snapshot.rewards.filter((r) => r.unique).map((r) => r.id)).toEqual([
      'bow-string-spool',
      'fletching-knife',
      'greenman-mask',
    ]);
  });
});

describe('fletchingHub', () => {
  it('gives empty tabs before the first sync', async () => {
    expect(await fletchingHub(emptyLoaders())).toEqual({
      bows: { syncedAt: null, sources: [], bows: [] },
      projectiles: { syncedAt: null, sources: [], dartTipQuest: null, projectiles: [] },
      valeTotems: {
        syncedAt: null,
        sources: [],
        level: null,
        miniquest: null,
        offeringsPerRoll: null,
        decorationsPerTotem: null,
        tiers: [],
        rewards: [],
      },
    });
  });
});
