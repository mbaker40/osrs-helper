/**
 * Ranged's Ammunition tab: the pure parsers behind `pnpm sync:ranged` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import {
  buildAmmunition,
  completeAmmo,
  parseAlsoRequires,
  parseAmmunition,
  parseBonuses,
  parseBrutalArrows,
  parseEnchantedBolts,
  parseRecoveredKinds,
  parseRecovery,
  parseWeapons,
  saysLost,
  slayerLevelOf,
  validateAmmunition,
  weaponsFor,
  type BuildInput,
} from '../scripts/lib/ranged.js';
import { gpPerStrength, rangedHub } from '../src/skills/ranged/index.js';
import { emptyLoaders } from './helpers.js';

const HEAD = `{| class="wikitable sortable align-center-1 align-right-5" style="padding:0"
! colspan="2" |Item
!{{SCP|Ranged}} Level
![[File:Ranged Strength icon.png]] Strength
![[GE]] Price`;

// "Ammunition", each table trimmed to a few rows.
const AMMO = `==Arrows==
[[Arrow]]s are fired from [[bow]]s and deal standard-type ranged damage.
${HEAD}
|-
|{{plinkt|Iron arrow|txt=Iron}}||1||+10||{{Coins|{{GEP|Iron arrow}}}}
|-
|{{plinkt|Steel arrow|txt=Steel}}||5||+16||{{Coins|{{GEP|Steel arrow}}}}
|}
${HEAD}
!Notes
|-
|{{plinkt|Ogre arrow|txt=Ogre}}||30||+22||{{Coins|{{GEP|Ogre arrow}}}}
|Can only be fired with an [[Ogre bow]] or [[Composite ogre bow]].
|-
|{{plinkt|Broad arrows|txt=Broad}}||50||+28||{{NA}}
|Purchased from [[Slayer Equipment (shop)| any Slayer Master]] for {{Coins|60}} or fletched with {{SCP|Fletching|52|link=yes}} and [[Slayer reward point#Unlock|Broader fletching]].
|-
|{{plinkt|Brutal arrows|pic=Bronze brutal 5|txt=Brutal}}||Varies||Varies||{{NA}}
|Can only be fired with a [[Composite ogre bow]].
|}

==Bolts==
[[Bolt]]s are fired from [[Crossbow (weapon)|crossbows]], dealing heavy-type ranged damage.
${HEAD}
|-
|{{plinkt|Bronze bolts|txt=Bronze}}||1||+10||{{Coins|{{GEP|Bronze bolts}}}}
|-
|{{plinkt|Opal bolts (e)|txt=Opal (e)}}||1||+14||{{Coins|{{GEP|Opal bolts (e)}}}}
|-
|{{plinkt|Blurite bolts|txt=Blurite}}||16||+28||{{NA}}
|-
|{{plinkt|Silver bolts|txt=Silver}}{{Refn|group=n|Silver bolts are the only ranged ammunition that can be used effectively against [[vampyres]].}}||26||+36||{{Coins|{{GEP|Silver bolts}}}}
|-
|{{plinkt|Iron bolts|txt=Iron}}||26||+46||{{Coins|{{GEP|Iron bolts}}}}
|-
|{{plinkt|Kebbit bolts|txt=Kebbit}}<ref name="hc" group="n">Only able to be fired by the [[hunters' crossbow]]</ref>||50||+28||{{Coins|{{GEP|Kebbit bolts}}}}
|-
|{{plinkt|Broad bolts|txt=Broad}}||61<ref group="n">Also requires {{SCP|Slayer|55}}</ref>||+100||{{Coins|{{GEP|Broad bolts}}}}
|-
|{{plinkt|Bolt rack|txt=Bolt rack}}<ref group="n">Only able to be fired by [[Karil's crossbow]]</ref>||70||+55||{{Coins|{{GEP|Bolt rack}}}}
|}

==Darts==
[[Dart]]s may be thrown by hand or fired from a [[blowpipe]]. They deal light-type ranged damage.
${HEAD}
|-
|{{plinkt|Mithril dart|txt=Mithril}}||20||+9||{{Coins|{{GEP|Mithril dart}}}}
|}
Atlatl darts cannot be thrown by hand and are used exclusively by the [[eclipse atlatl]].  Unlike other darts, they deal standard-type ranged damage.
${HEAD}
|-
|{{plinkt|Atlatl dart}}||75<ref group="n">Also requires {{SCP|Attack|50}} and {{SCP|Strength|50}}</ref>||+0||{{Coins|{{GEP|Atlatl dart}}}}
|}

==Javelins==
[[Javelin]]s are ammunition fired by a [[light ballista]] or [[heavy ballista]]. They deal heavy-type ranged damage.
${HEAD}
|-
|{{plinkt|Adamant javelin|txt=Adamant}}||65||+107||{{Coins|{{GEP|Adamant javelin}}}}
|}

==Herb Tar==
[[Herb tar]] is "ammunition" used by [[salamanders]].
{| class="wikitable sortable align-center-1 align-right-5" style="padding:0"
! colspan="2" |Item
!{{SCP|Ranged}}{{SCP|Attack}}{{SCP|Magic}}<br> Level
![[File:Ranged Strength icon.png]] Strength
![[GE]] Price
!Notes
|-
|{{plinkt|Guam tar|txt=Guam}}||30||+16||{{Coins|{{GEP|Guam tar}}}}
|Can only be "fired" with [[Swamp lizards]].
|}

==Other==
[[Cannonball (disambiguation)|Cannonballs]] are fired from a [[Dwarf multicannon]] or ship cannon.
{| class="wikitable sortable align-center-1 align-right-5" style="padding:0"
! colspan="2" |Item
!{{SCP|Slayer}}Level
![[File:Ranged Strength icon.png]] Max Hit
![[GE]] Price
!Notes
|-
|{{plinkt|Steel cannonball|txt=Steel cannonball}}||{{NA}}||30||{{Coins|{{GEP|Steel cannonball}}}}
|Useful for drawing aggression in [[multicombat]] areas.
|-
|{{plinkt|Granite cannonball|txt=Granite}}||75||35||{{NA}}
|Must defeat the [[Grotesque Guardians]] or the [[Mad Angel]] to obtain untradeable [[granite dust]].
|}

{| class="wikitable align-center-4 align-center-5 align-center-6"
! colspan="2" | Item
!Level
![[File:Ranged icon.png]] Heavy Ranged </br>Accuracy
![[File:Ranged Strength icon.png]] Base Ranged </br>Strength
![[File:Ranged Strength icon.png]] Ranged Strength </br>w/ Player
![[GE]] price
|-
|{{plinkt|Bronze cannonball}}
|{{SCP|Smithing|5}}
|12
|43
|58
|{{Coins|{{GEP|Bronze cannonball}}}}
|}`;

const BOWS = `==List of bows==
{| class="wikitable sortable align-left-3 align-left-5" style="text-align:center;"
!{{SCP|Ranged}} Level
! colspan=2 |Bow
!Accuracy<br/>bonus
!Ammo
!Members
|-
|1
|{{plinkt|Shortbow}}
| +8
|Up to [[iron arrow]]s
|{{members|no}}
|-
|1
|{{plinkt|Starter bow}}
| +20
|Uses charges
|{{members|no}}
|-
|5
|{{plinkt|Oak shortbow}}
| +14
|Up to [[steel arrow]]s
|{{members|no}}
|-
|30
|{{plinkt|Ogre bow}}
| +38
|[[Ogre arrow]]s, [[brutal arrows]] up to [[Mithril brutal|mithril]]
|{{members|yes}}
|-
|30
|{{plinkt|Comp ogre bow}}
| +38
|[[Ogre arrow]]s, [[brutal arrows]] up to [[Rune brutal|rune]]
|{{members|yes}}
|}`;

const CROSSBOWS = `==Ammunition table==
{| class="wikitable sortable align-left-3 align-left-5" style="text-align:center;"
!{{SCP|Ranged}} Level
! colspan=2 |Crossbow
!Accuracy<br/>bonus
!Ammo
|-
|1
|{{plinkt|Crossbow}}
| +6
|[[Bronze bolt]]s
|-
|16{{efn|Also requires completion of [[The Knight's Sword]].}}
|{{plinkt|Blurite crossbow}}
| +30
|Up to [[blurite bolt]]s
|-
|28
|{{plinkt|Dorgeshuun crossbow}}
| +42
|Up to [[iron bolt]]s (except [[silver bolts|silver]]){{efn|Also cannot fire tipped bolts except for [[barbed bolts]].}}<br>[[Bone bolt]]s
|-
|65
|{{plinkt|Light ballista}}
| +110
|[[Javelin]]s
|-
|70
|{{plinkt|Karil's crossbow}}
| +84
|[[Bolt rack]]s
|}
{{Notelist}}`;

const SALAMANDERS = `==Salamanders and fuel==
{| class="wikitable align-left-4 align-left-6" style="text-align:center;"
!
{{SCP|Attack}}
{{SCP|Ranged}}
{{SCP|Magic}}
!{{SCP|Hunter}}
!colspan=2|Salamander
!colspan=2|Ammunition
|-
|30
|29
|{{plinkt|Swamp lizard}} <sup>([[Swamp lizard (Hunter)|Hunter]])</sup>
|{{plinkt|Guam tar}}
|}`;

const BRUTAL = `==Brutal arrows==
{| class="wikitable sortable align-center-1 align-center-3 align-right-4"
! colspan="2" | Arrow
! {{plinkp|Ranged Strength|pic=Ranged Strength icon}}
! [[GE]] Price
! GP/Str
|-
| {{plinkt|Ogre arrow}}
| 22
| {{Coins|{{GEP|Ogre arrow}}}}
| {{Coins|{{GEP|Ogre arrow}}/19}}
|-
| {{plinkt|Mithril brutal}}
| 34
| {{Coins|{{GEP|Mithril brutal}}}}
| {{Coins|{{GEP|Mithril brutal}}/34}}
|-
| {{plinkt|Rune brutal}}
| 60
| {{Coins|{{GEP|Rune brutal}}}}
| {{Coins|{{GEP|Rune brutal}}/60}}
|}`;

const AVAS = `All the devices are able to recover [[arrows]], [[bolts]], [[dart]]s, [[javelin]]s, [[throwing knife|throwing knives]], [[thrownaxe]]s, and [[toktz-xil-ul]]. However, they '''cannot''' recover the following:
*{{plink|Ava's attractor}}, requiring level 30 Ranged
*{{plink|Ava's assembler}}, requiring level 70 Ranged and a [[Vorkath's head]] (obtainable after the quest [[Dragon Slayer II]])

==Effectiveness==
{| class="wikitable align-center-1 align-left-2" style="text-align:right"
|+ Comparison of Recovery Rates
! colspan="2"|Device
! Recovery Rate<ref group="n">The percentage of fired ammunition that is retrieved automatically.</ref>
! Fail Rate<ref group="n">The percentage of ammunition that is dropped to the ground.</ref>
! Effectiveness<ref group="n">The amount of times a given piece of ammunition can be used.</ref>
|-
| {{plinkt|Ava's attractor}}
| 60%
| 20%
| 2.5
|-
| {{plinkt|Ava's assembler}}
| 80%
| 0%
| 5
|}`;

const ammo = parseAmmunition(AMMO);
const brutal = parseBrutalArrows(BRUTAL);
const weapons = [
  ...parseWeapons(BOWS, 'Bow'),
  ...parseWeapons(CROSSBOWS, 'Crossbow (weapon)'),
  ...parseWeapons(SALAMANDERS, 'Salamander'),
];
const all = completeAmmo(ammo, brutal, weapons);
const row = (name: string) => all.find((a) => a.page === name)!;
const firedBy = (name: string) => weaponsFor(row(name), all, weapons).map((w) => w.name);

describe('the Ammunition page', () => {
  it('reads levels, strength, other levels and notes', () => {
    expect(ammo.find((a) => a.page === 'Steel arrow')).toMatchObject({
      kind: 'arrow',
      level: 5,
      strength: 16,
      note: '',
    });
    expect(ammo.find((a) => a.page === 'Broad bolts')).toMatchObject({
      level: 61,
      skillReqs: [{ skill: 'slayer', level: 55 }],
      note: '',
    });
    expect(ammo.find((a) => a.page === 'Atlatl dart')?.skillReqs).toEqual([
      { skill: 'attack', level: 50 },
      { skill: 'strength', level: 50 },
    ]);
    expect(ammo.find((a) => a.page === 'Broad arrows')?.note).toBe(
      'Purchased from any Slayer Master for 60 coins or fletched with Fletching 52 and Broader fletching.',
    );
  });

  it('gives cannonballs a max hit and a Slayer level, and leaves ship cannonballs out', () => {
    const balls = ammo.filter((a) => a.kind === 'cannonball');
    expect(balls.map((b) => [b.page, b.level, b.strength, b.maxHit, b.skillReqs])).toEqual([
      ['Steel cannonball', null, null, 30, []],
      ['Granite cannonball', null, null, 35, [{ skill: 'slayer', level: 75 }]],
    ]);
  });

  it('fails on a requirement or a cell it cannot read', () => {
    expect(parseAlsoRequires('Silver bolts are the only ammunition', 'x')).toBeNull();
    expect(() => parseAlsoRequires('Also requires a blessing', 'x')).toThrow(/requirement/);
    expect(() => parseAmmunition(AMMO.replace('||+46||', '||soon||'))).toThrow(/Iron bolts/);
  });
});

describe('weapons', () => {
  it('leaves out weapons that use charges', () => {
    expect(weapons.some((w) => w.name === 'Starter bow')).toBe(false);
  });

  it('matches "up to" by level and kind', () => {
    expect(firedBy('Iron arrow')).toEqual(['Shortbow', 'Oak shortbow']);
    expect(firedBy('Steel arrow')).toEqual(['Oak shortbow']);
    expect(firedBy('Bronze bolts')).toEqual([
      'Crossbow',
      'Blurite crossbow',
      'Dorgeshuun crossbow',
    ]);
  });

  it('respects exceptions, tipped bolts and ammunition tied to one weapon', () => {
    expect(firedBy('Silver bolts')).toEqual([]);
    expect(firedBy('Iron bolts')).toEqual(['Dorgeshuun crossbow']);
    expect(firedBy('Opal bolts (e)')).toEqual(['Blurite crossbow']);
    expect(firedBy('Bolt rack')).toEqual(["Karil's crossbow"]);
    expect(firedBy('Ogre arrow')).toEqual(['Ogre bow', 'Comp ogre bow']);
    expect(firedBy('Adamant javelin')).toEqual(['Light ballista']);
    expect(firedBy('Guam tar')).toEqual(['Swamp lizard']);
  });

  it('expands brutal arrows and adds ammunition only a weapon table names', () => {
    expect(all.some((a) => a.page === 'Brutal arrows')).toBe(false);
    expect(row('Mithril brutal')).toMatchObject({ level: 30, strength: 34 });
    expect(firedBy('Mithril brutal')).toEqual(['Ogre bow', 'Comp ogre bow']);
    expect(firedBy('Rune brutal')).toEqual(['Comp ogre bow']);
    expect(row('Bone bolts')).toMatchObject({ kind: 'bolt', level: 28, strength: null });
    expect(firedBy('Bone bolts')).toEqual(['Dorgeshuun crossbow']);
  });
});

describe('recovery', () => {
  it("reads what Ava's devices recover and how often", () => {
    expect([...parseRecoveredKinds(AVAS)]).toEqual(['arrow', 'bolt', 'dart', 'javelin']);
    expect(parseRecovery(AVAS)).toEqual([
      {
        name: "Ava's attractor",
        level: 30,
        recoveryRate: 60,
        uses: 2.5,
        wikiPage: "Ava's attractor",
      },
      {
        name: "Ava's assembler",
        level: 70,
        recoveryRate: 80,
        uses: 5,
        wikiPage: "Ava's assembler",
      },
    ]);
  });

  it('believes an item page that says it is lost', () => {
    expect(
      saysLost(
        "Unlike other bolts, they always disappear after being fired and '''cannot''' be retrieved by [[Ava's device]]s.\n\n==Combat stats==",
      ),
    ).toBe(true);
    expect(saysLost("Atlatl darts are compatible with [[Ava's device]]s.")).toBe(false);
  });

  it('reads a Slayer level to equip, not one for Ironmen to gather materials', () => {
    expect(
      slayerLevelOf('They require a [[Slayer]] level of at least 65 and a [[Ranged]] level of 61.'),
    ).toBe(65);
    expect(slayerLevelOf('Broad bolts require 55 [[Slayer]] and 61 [[Ranged]] to equip.')).toBe(55);
    expect(
      slayerLevelOf(
        'Ironmen additionally require 54 [[Slayer]] in order to obtain [[broken antler]]s.',
      ),
    ).toBeNull();
  });
});

describe('buildAmmunition', () => {
  const strengths: Record<string, number> = { 'Adamant javelin': 102, 'Bone bolts': 49 };
  const input = (over: Partial<BuildInput> = {}): BuildInput => ({
    ammo,
    brutal,
    weapons,
    bonuses: new Map(
      all.map((a) => [a.page, { strength: strengths[a.page] ?? a.strength ?? 0, attack: 0 }]),
    ),
    pages: new Map(
      all.map((a) => [
        a.page,
        { title: a.page, text: a.page === 'Bolt rack' ? "They '''cannot''' be retrieved." : '' },
      ]),
    ),
    recovered: parseRecoveredKinds(AVAS),
    items: buildItemIndex([{ id: 886, name: 'Steel arrow' }]),
    ...over,
  });

  it('joins strength, weapons, recovery and the GE id', () => {
    const built = buildAmmunition(input());
    const find = (id: string) => built.ammunition.find((a) => a.id === id);
    expect(find('steel-arrow')).toMatchObject({
      rangedStrength: 16,
      weapons: ['Oak shortbow'],
      recoverable: true,
      thrown: false,
      itemId: 886,
    });
    expect(find('bolt-rack')?.recoverable).toBe(false);
    expect(find('guam-tar')?.recoverable).toBeNull();
    expect(find('mithril-dart')?.thrown).toBe(true);
    expect(find('atlatl-dart')?.thrown).toBe(false);
    expect(find('steel-cannonball')).toMatchObject({
      rangedStrength: null,
      maxHit: 30,
      weapons: ['Dwarf multicannon'],
    });
    expect(built.weapons.map((w) => w.name)).not.toContain('Starter bow');
  });

  it("uses the item's own strength for the one known difference and fails on any other", () => {
    const built = buildAmmunition(input());
    expect(built.differences).toEqual(['Adamant javelin 102, not 107']);
    expect(built.ammunition.find((a) => a.id === 'adamant-javelin')?.rangedStrength).toBe(102);
    const bonuses = new Map(input().bonuses).set('Steel arrow', { strength: 17, attack: 0 });
    expect(() => buildAmmunition(input({ bonuses }))).toThrow(/Steel arrow: Ranged strength is 16/);
  });

  it('refuses a snapshot that is too small', () => {
    const { ammunition, weapons: used } = buildAmmunition(input());
    const errors = validateAmmunition({
      skill: 'ranged',
      syncedAt: '',
      sources: [],
      ammunition,
      weapons: used,
      enchantedBolts: [],
      recovery: [],
    });
    expect(errors.join('\n')).toMatch(/expected 75\+[\s\S]*enchanted bolt effects, expected 10/);
  });
});

describe('bonuses', () => {
  it('joins versions that agree and flags versions that do not', () => {
    const bonuses = parseBonuses([
      { page_name: 'Iron dart', ranged_strength_bonus: 2, range_attack_bonus: 0 },
      { page_name: 'Iron dart', ranged_strength_bonus: 2, range_attack_bonus: 0 },
      { page_name: 'Odd dart', ranged_strength_bonus: 2, range_attack_bonus: 0 },
      { page_name: 'Odd dart', ranged_strength_bonus: 3, range_attack_bonus: 0 },
    ]);
    expect(bonuses.get('Iron dart')).toEqual({ strength: 2, attack: 0 });
    expect(bonuses.get('Odd dart')).toBeNull();
  });
});

describe('enchanted bolts', () => {
  const EFFECTS = `==Enchanted bolt effects==
{| class="wikitable align-left-2" style="text-align:center; width:85%;"
! colspan="2" | Bolt type
! Name
! Description
! Animation
|-
|{{plinkt|Jade bolts (e)}}
|rowspan="2"|Earth's Fury
|rowspan="2"|A rock slide tumbles down on the target, preventing it from moving for five seconds.

Targets with higher [[Agility]] levels are less likely to be affected.
|rowspan="2"|[[File:Jade bolts special.gif|200px]] {{Listen|align = center|filename = Jade bolts (e).ogg|title=Earth's Fury}}
|-
|{{plinkt|Jade dragon bolts (e)}}
|}

==Chances of special effects occurring==
{| class="wikitable sortable align-left-2 align-left-3 align-right-4 align-left-5" style="text-align:center;"
! rowspan=3 colspan=2 | Bolt
! rowspan=3 | {{plinkp|Ranged Strength|pic=Ranged Strength icon}}
! rowspan=3 data-sort-type="number" | [[Grand Exchange|GE]] Price
! rowspan=3 | Effect
! colspan=4 | Proc chance
! rowspan=3 | Proc bypasses<br/>accuracy roll
|-
! colspan=2 | Default
! colspan=2 | Diary
|-
! PvP !! PvM !! PvP !! PvM
|-
|{{plinkt|Jade bolts (e)}}
| +30
|{{NA}}
| rowspan=2 | Earth's Fury
| rowspan=2 |6.0%|| rowspan=2 |{{NA}}|| rowspan=2 |6.6%|| rowspan=2 |{{NA}}
| {{yes|rowspan=2}}
|-
|{{plinkt|Jade dragon bolts (e)}}
| +122
|{{Coins|{{GEP|Jade dragon bolts (e)}}}}
|}`;
  const RANGED = `==Enchanted crossbow bolts==
{| class="wikitable align-left-2 align-left-6 align-left-7" style="text-align:center;"
! colspan=2 |Bolt type
!{{SCP|Fletching}} Level
!{{SCP|Magic}} Level
!Runes required
! colspan=2 |Effect
|-
|{{plinkt|Jade bolts (e)}}
|26
|14
|{{RuneReq|Cosmic=1|Earth=2}}
|'''Earth's Fury'''||Opponent knockdown.
|}`;
  const bonuses = new Map([
    ['Jade bolts (e)', { strength: 30, attack: 0 }],
    ['Jade dragon bolts (e)', { strength: 122, attack: 0 }],
  ]);
  const items = buildItemIndex([{ id: 21934, name: 'Jade dragon bolts (e)' }]);

  it('joins the effect, its chances and the Magic level', () => {
    const [jade, ...rest] = parseEnchantedBolts(EFFECTS, RANGED, items, bonuses);
    expect(rest).toEqual([]);
    expect(jade).toMatchObject({
      id: 'earths-fury',
      effect: "Earth's Fury",
      magicLevel: 14,
      chancePvp: 6,
      chancePvm: null,
      chancePvpDiary: 6.6,
      chancePvmDiary: null,
      bypassesAccuracy: true,
    });
    expect(jade!.description).toMatch(/five seconds\. Targets with higher Agility levels/);
    expect(jade!.bolts.map((b) => [b.name, b.rangedStrength, b.itemId])).toEqual([
      ['Jade bolts (e)', 30, null],
      ['Jade dragon bolts (e)', 122, 21934],
    ]);
  });

  it('fails when two tables disagree', () => {
    expect(() =>
      parseEnchantedBolts(EFFECTS, RANGED.replace("Earth's Fury", 'Sea Curse'), items, bonuses),
    ).toThrow(/Sea Curse/);
    const wrong = new Map(bonuses).set('Jade bolts (e)', { strength: 31, attack: 0 });
    expect(() => parseEnchantedBolts(EFFECTS, RANGED, items, wrong)).toThrow(/30, 31/);
  });
});

describe('hub model', () => {
  it('gives empty lists before the first sync', async () => {
    expect((await rangedHub(emptyLoaders())).ammunition).toEqual({
      syncedAt: null,
      sources: [],
      ammunition: [],
      weapons: [],
      enchantedBolts: [],
      recovery: [],
    });
  });

  it('prices a point of Ranged strength, or nothing', () => {
    expect(gpPerStrength({ high: 98 }, 49)).toBe(2);
    expect(gpPerStrength({ high: 98 }, 0)).toBeNull();
    expect(gpPerStrength({ high: 98 }, null)).toBeNull();
    expect(gpPerStrength({ high: null }, 49)).toBeNull();
    expect(gpPerStrength(null, 49)).toBeNull();
  });
});
