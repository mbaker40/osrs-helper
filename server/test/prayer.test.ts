/**
 * Prayer unique tabs: the pure parsers behind `pnpm sync:prayer` and the hub model. Fixtures are
 * trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  addAshesXp,
  buildPrayers,
  buildRemains,
  evaluate,
  expandMaths,
  parseConflicts,
  parseDrainFormula,
  parseEnsouledHeads,
  parsePrayers,
  parseRemains,
  parseRunes,
  parseUnlocks,
  spellMismatches,
  validatePrayers,
  xpMismatches,
} from '../scripts/lib/prayer.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { costWith, extrasPerBone, prayerHub } from '../src/skills/prayer/index.js';
import { emptyLoaders } from './helpers.js';

const ITEMS = buildItemIndex([
  { id: 536, name: 'Dragon bones' },
  { id: 34679, name: 'Horn of Bran' },
]);

const dragonBones = (gilded = '{{#expr:{{#var:XPperBone}}*3.5}}') => `{{Infobox Item
|name = Dragon bones
|tradeable = Yes
|id = 536
}}
==Prayer info==
{{Prayer info
|name = Dragon bones
|level = 1
|shardQty = 58
|xp = 72
|type = bone
}}

{| class="wikitable"
! Method
! XP{{#vardefine:XPperBone|72}}{{#vardefine:ShardsPerBone|58}}
! Notes
|-
| [[Gilded altar]]
| ${gilded}
| With both burners lit.
|-
| [[Libation bowl]] ([[Jug of blessed wine|blessed wine]])
| {{#expr:{{#var:ShardsPerBone}}*5}}
| [[Blessed dragon bones|Blessed]] and broken down into [[blessed bone shards]].
|-
| [[Chaos Temple (church)|Chaos Temple]]
| {{#expr:{{#var:XPperBone}}*7}}
| On average. Gives {{#expr:{{#var:XPperBone}}*3.5}} XP and a 50% chance to save the bone per offering.
|}
`;

const FIENDISH = `{{Infobox Item
|name = Fiendish ashes
|tradeable = Yes
}}
==Prayer info==
{{Prayer info
|name = Fiendish ashes
|level = 1
|xp = 10
|type = ashes
}}
`;

describe('the bone pages’ sums', () => {
  it('evaluates what the pages use, and nothing else', () => {
    expect(evaluate('72*3.5')).toBe(252);
    expect(evaluate('(floor((4.5*3.5) * 10) / 10)*2')).toBe(31.4);
    expect(() => evaluate('72 round 2')).toThrow(/Cannot evaluate/);
    expect(() => evaluate('2*(3')).toThrow(/Cannot evaluate/);
  });

  it('refuses a variable the page never set', () => {
    expect(expandMaths('{{#vardefine:A|2}}{{#expr:{{#var:A}}*3}}')).toBe('6');
    expect(() => expandMaths('{{#expr:{{#var:B}}*3}}')).toThrow(/not set/);
  });
});

describe('parseRemains', () => {
  it('reads XP by method from the table’s own inputs', () => {
    expect(parseRemains('Dragon bones', dragonBones())).toEqual({
      id: 'dragon-bones',
      name: 'Dragon bones',
      kind: 'bones',
      level: 1,
      baseXp: 72,
      shards: 58,
      xp: [
        { method: 'bury', xp: 72 },
        { method: 'gilded-altar', xp: 252 },
        { method: 'libation-bowl', xp: 290 },
        { method: 'chaos-altar', xp: 504 },
      ],
      tradeable: true,
      wikiPage: 'Dragon bones',
    });
  });

  it('skips remains no method takes, and fails on a row it cannot read', () => {
    const shade = FIENDISH.replace('ashes\n}}', 'shade\n}}');
    expect(parseRemains('Loar remains', shade)).toBeNull();
    expect(() => parseRemains('Dragon bones', dragonBones('?'))).toThrow(/not a positive number/);
    expect(() =>
      parseRemains('Dragon bones', dragonBones().replace('[[Gilded altar]]', '[[New altar]]')),
    ).toThrow(/unknown method "New altar"/);
  });

  it('keeps a bone that is not sold without a GE id, in method order', () => {
    const row = parseRemains('Dragon bones', dragonBones())!;
    const [built] = buildRemains([{ ...row, tradeable: false }], ITEMS);
    expect(built!.itemId).toBeNull();
    expect(built!.xp.map((x) => x.method)).toEqual([
      'bury',
      'gilded-altar',
      'chaos-altar',
      'libation-bowl',
    ]);
    expect(buildRemains([row], ITEMS)[0]!.itemId).toBe(536);
  });

  it('reports an altar page that disagrees', () => {
    const row = parseRemains('Dragon bones', dragonBones())!;
    const table = (xp: number) => [
      { method: 'gilded-altar' as const, xp: new Map([['Dragon bones', xp]]) },
    ];
    expect(xpMismatches([row], table(252))).toEqual([]);
    expect(xpMismatches([row], table(260))).toHaveLength(1);
  });
});

describe('addAshesXp', () => {
  const demonic = `==Prayer experience==
{{#vardefine:CastPerHour|600}}
{| class="wikitable"
!rowspan="2" colspan="2"|Ashes
!colspan="2"|Without Spell
!colspan="2"|With Spell{{efn|Assumes that three ashes are consumed per spell cast.}}
!colspan="2"|Only Spell cost{{efn|Excluding the cost of the ashes.}}
!rowspan="2"|{{SCP|Prayer}}XP/hr{{efn|Assumes 600 casts per hour.}}
|-
!XP
!GP/XP
!XP
!GP/XP
!XP
!GP/XP
|-
|{{plinkt|Fiendish ashes}}
|10
|{{Coins|-{{GEP|Fiendish ashes}}/10}}
|30
|{{Coins|-({{GEP|Fiendish ashes}}+({{GEP|Soul rune}}+{{GEP|Wrath rune}})/3)/30}}
|30
|{{Coins|-(({{GEP|Soul rune}}+{{GEP|Wrath rune}})/3)/30}}
|{{formatnum:{{#expr:30*{{#var:CastPerHour}}*3}}}}
|}`;
  const burner =
    'Players may offer [[Remains#Bones|bones]] or [[Remains#Demonic ashes|demonic ashes]] at the burner for 300% [[Prayer]] [[experience]].';

  it('adds the spell and the burner', () => {
    const ashes = parseRemains('Fiendish ashes', FIENDISH)!;
    expect(addAshesXp([ashes], demonic, burner)[0]!.xp).toEqual([
      { method: 'bury', xp: 10 },
      { method: 'sacred-bone-burner', xp: 30 },
      { method: 'demonic-offering', xp: 30 },
    ]);
    expect(() => addAshesXp([{ ...ashes, baseXp: 11 }], demonic, burner)).toThrow(/base XP/);
  });
});

const prayerRow = (level: number, name: string, effect: string, seconds: string, drain: number) =>
  `|-
|${level}
|{{plinkt|${name}}}
| ${effect}
|1 point per ${seconds} seconds
| ${drain}
|{{Members|${level > 45 ? 'Yes' : 'No'}}}
|No`;

const PRAYER = `==<span class="anchor" id="Prayers"></span> Prayers list ==
Additionally, certain prayers have additional requirements to unlock:

* {{Plink|Piety}} require completion of the [[Knight Waves]]
* {{Plink|Zeal}} must be unlocked through the tradable [[Horn of Bran]] from the [[The Fractured Archive]], and will permanently override {{Plink|Piety}} when unlocked.

{| class="wikitable sortable align-center-1 align-center-2 align-center-6" style="width:850px"
! style="width:5%;" |{{SCP|Prayer}} Level
! colspan="2" style="width:20%;" |Prayer
! style="width:50%;" |Effect
! style="width:20%;" |Drain rate
! style="width:5%;" |Drain effect{{efn|See {{Section|Prayer drain mechanics}}}}
!Members
!Overhead
${prayerRow(1, 'Thick Skin', '+5% [[Defence]]', '36', 1)}
${prayerRow(4, 'Burst of Strength', '+5% [[Strength]]', '36', 1)}
${prayerRow(7, 'Clarity of Thought', '+5% [[Attack]]', '36', 1)}
${prayerRow(8, 'Sharp Eye', '+5% [[Ranged]] attack', '36', 1)}
${prayerRow(22, 'Rapid Heal', '2x Restore rate for [[Hitpoints]]', '18', 2)}
${prayerRow(70, 'Piety', '+20% Attack', '1.5', 24)}
${prayerRow(84, 'Zeal', '+25% Attack', '1.5', 24)}
|}

== Conflicting prayers ==
The only prayers without conflicting prayers, and thus can always be activated, are:

{{Plink|Rapid Heal}}.
{| class="wikitable defaultcenter"
|+
!colspan=4 |Conflicting prayers
|-
|Defence Boosting Prayers{{efn|A note}}
|colspan=2 |{{Plinkp|Thick Skin}}
|rowspan=3 |{{Plinkp|Piety}}{{Plinkp|Zeal}}<br \\>
|-
|rowspan=2 |Offence Boosting Prayers
|{{Plinkp|Burst of Strength}}
|rowspan=2 |{{Plinkp|Sharp Eye}}
|-
|{{Plinkp|Clarity of Thought}}
|-
|}

== Prayer drain mechanics ==
<math>\\mathrm{resistance} = 2 \\times \\mathit{bonus} + 60</math>
<math>\\mathit{seconds} = 0.6 \\times \\frac{a}{b}</math>
`;

describe('the Prayer page', () => {
  const titles = new Map([
    ['Knight Waves', { title: 'Knight Waves Training Ground' }],
    ['Horn of Bran', { title: 'Horn of Bran' }],
  ]);
  const build = () =>
    buildPrayers(parsePrayers(PRAYER), parseUnlocks(PRAYER), parseConflicts(PRAYER), titles, ITEMS);

  it('reads the list and the drain formula', () => {
    expect(parsePrayers(PRAYER)[0]).toEqual({
      id: 'thick-skin',
      name: 'Thick Skin',
      level: 1,
      effect: '+5% Defence',
      drainEffect: 1,
      secondsPerPoint: 36,
      members: false,
      overhead: false,
      wikiPage: 'Thick Skin',
    });
    expect(parseDrainFormula(PRAYER)).toEqual({ baseResistance: 60, resistancePerBonus: 2 });
  });

  it('joins unlocks, with the item, where it comes from and what it replaces', () => {
    const rows = build();
    expect(rows.find((p) => p.id === 'zeal')!.unlock).toEqual({
      name: 'Horn of Bran',
      itemId: 34679,
      from: 'The Fractured Archive',
      replaces: 'piety',
      wikiPage: 'Horn of Bran',
    });
    expect(rows.find((p) => p.id === 'piety')!.unlock).toMatchObject({
      name: 'Knight Waves',
      itemId: null,
      from: null,
      wikiPage: 'Knight Waves Training Ground',
    });
    expect(rows.find((p) => p.id === 'thick-skin')!.unlock).toBeNull();
  });

  it('makes cells on one table row conflict, so strength and attack stay compatible', () => {
    const of = (id: string) => build().find((p) => p.id === id)!;
    expect(of('burst-of-strength').conflictsWith).toEqual(['sharp-eye', 'piety', 'zeal']);
    expect(of('sharp-eye').conflictsWith).toEqual([
      'burst-of-strength',
      'clarity-of-thought',
      'piety',
      'zeal',
    ]);
    expect(of('thick-skin').conflictsWith).toEqual(['piety', 'zeal']);
    expect(of('piety').group).toBe('combined');
    expect(of('rapid-heal')).toMatchObject({ group: 'none', conflictsWith: [] });
  });

  it('checks the table’s rate against the formula', () => {
    const stamp = { skill: 'prayer' as const, syncedAt: '', sources: [] };
    const snapshot = { ...stamp, ...parseDrainFormula(PRAYER), prayers: build() };
    // Only the row count is short in this excerpt.
    expect(validatePrayers(snapshot)).toEqual(['only 7 prayers; the page lists 32']);
    snapshot.prayers[0]!.secondsPerPoint = 30;
    expect(validatePrayers(snapshot)).toHaveLength(2);
  });

  it('fails on an unlock bullet it cannot read', () => {
    expect(() =>
      parseUnlocks(PRAYER.replace('require completion of the', 'come from doing')),
    ).toThrow(/cannot read/);
  });
});

const ENSOULED = `==Ensouled heads==
{| class="wikitable sortable align-center-1" style="text-align:right;"
! rowspan="2" colspan="2" |Ensouled head
! rowspan="2" |Reanimated Monster
! rowspan="2" |Counts toward<br/>{{SCP|Slayer}} Slayer task
! rowspan="2" colspan="2" |Spell
! colspan="2" |{{SCP|Magic|link=yes}}
! colspan="2" |{{SCP|Prayer|link=yes}}
! rowspan="2" |Runes for spell
! colspan="2" |Costs
|-
!Lvl!!Exp
!Lvl!!Exp
!per Reanimation
!per {{SCP|Prayer}} Exp
|-
|{{plinkt|Ensouled bear head|txt=Bear}}
|[[Reanimated bear]]||{{Yes}}||{{plinkt|Basic Reanimation}}
|16||32||1||480
||{{RuneReq|Body=4|Nature=2}}
|{{Coins|(-{{GEP|Body rune|4}}-{{GEP|Nature rune|2}}-{{GEP|Ensouled bear head}})}}
|{{Coins|(-{{GEP|Body rune|4}}-{{GEP|Nature rune|2}}-{{GEP|Ensouled bear head}})/480}}
|}`;

const spells = (runes = '{{RuneReq|Body=4|Nature=2}}') => `==List of reanimation spells==
{| class="wikitable"
!Icon
!Mobile
!Spell
!Level
!Runes
!Experience
!Compatible [[ensouled head]]s
|-
|[[File:Basic Reanimation.png]]
|[[File:Basic Reanimation icon (mobile).png]]
|[[Basic Reanimation]]
|{{SCP|Magic|16}}
|${runes}
|32
|[[Ensouled bear head|bear]]
|}`;

describe('ensouled heads', () => {
  it('reads a row that mixes || and new lines', () => {
    expect(parseEnsouledHeads(ENSOULED)).toEqual([
      {
        id: 'ensouled-bear-head',
        name: 'Ensouled bear head',
        creature: 'Reanimated bear',
        slayerTask: 'yes',
        slayerNote: '',
        spell: 'Basic Reanimation',
        magicLevel: 16,
        magicXp: 32,
        prayerXp: 480,
        runes: [
          { item: 'Body rune', quantity: 4 },
          { item: 'Nature rune', quantity: 2 },
        ],
        wikiPage: 'Ensouled bear head',
      },
    ]);
  });

  it('checks the spell against the spell page', () => {
    const heads = parseEnsouledHeads(ENSOULED);
    expect(spellMismatches(heads, spells())).toEqual([]);
    expect(spellMismatches(heads, spells('{{RuneReq|Body=5|Nature=2}}'))).toHaveLength(1);
    expect(() => parseRunes('4 body runes', 'x')).toThrow(/no runes/);
  });
});

describe('the hub model', () => {
  it('shares a batch’s inputs between its bones or shards', () => {
    const wine = [{ item: 'Jug of wine', itemId: 1993, quantity: 1 }];
    expect(
      extrasPerBone({ inputs: wine, batchSize: 400, batchUnit: 'shard' }, 100)[0]!.quantity,
    ).toBe(0.25);
    expect(
      extrasPerBone({ inputs: wine, batchSize: 4, batchUnit: 'bone' }, null)[0]!.quantity,
    ).toBe(0.25);
  });

  it('has no cost when any price is missing', () => {
    const rune = [{ item: 'Wrath rune', itemId: 21880, quantity: 0.5 }];
    expect(costWith({ high: 100 }, rune, () => ({ high: 300 }))).toBe(250);
    expect(costWith({ high: 100 }, rune, () => null)).toBeNull();
    expect(costWith(null, [], () => null)).toBeNull();
  });

  it('is empty, not an error, before the first sync', async () => {
    const hub = await prayerHub(emptyLoaders());
    expect(hub.bones).toEqual({ syncedAt: null, sources: [], methods: [], remains: [] });
    expect(hub.prayers.prayers).toEqual([]);
    expect(hub.ensouled).toMatchObject({ headsPerHour: null, heads: [] });
  });
});
