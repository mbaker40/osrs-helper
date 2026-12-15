/**
 * Hitpoints unique tabs: the pure parsers behind `pnpm sync:hitpoints` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  boostFormula,
  buildHealing,
  buildRegenRates,
  buildRegenRows,
  bulletAmount,
  orderStyles,
  overhealDetail,
  parseBulletRows,
  parseCannon,
  parseCombatStyles,
  parseDreamRates,
  parseHitpointsXpPerDamage,
  parseLeech,
  parseOverheal,
  parseOverhealDecay,
  parsePoweredStaff,
  parseRegenRule,
  parseSlayerXpPerHitpoint,
  parseXpSentence,
  statedNeeds,
  validateHealing,
  validatePlanner,
} from '../scripts/lib/hitpoints.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { healingCost, hitpointsHub } from '../src/skills/hitpoints/index.js';
import { emptyLoaders } from './helpers.js';

const STAMP = {
  skill: 'hitpoints' as const,
  syncedAt: '2026-12-15T00:00:00.000Z',
  sources: [],
};

const melee = (name: string, gain: string) => `===${name}===
When using the '''${name.toLowerCase()}''' style, for every point of damage a player deals, they gain ${gain}. Using the style provides an invisible +3 boost.`;
const four = (skill: string) => `4 experience in [[${skill}]] and 1.33 experience in [[Hitpoints]]`;
const COMBAT_OPTIONS = `==Melee weapons==
===[[Attack types]]===
${melee('Accurate', four('Attack'))}
${melee('Aggressive', four('Strength'))}
${melee('Defensive', four('Defence'))}
${melee('Controlled', '1.33 experience each in [[Attack]], [[Strength]], [[Hitpoints]], and [[Defence]]')}
==Ranged weapons==
${melee('Accurate', four('Ranged'))}
${melee('Rapid', four('Ranged'))}
${melee('Longrange', '2 experience in [[Ranged]], 2 experience in [[Defence]], and 1.33 in [[Hitpoints]]')}
==Magic weapons==
===Powered staff===
Powered staves have three styles.
===Autocast===
====Standard====
If a player chooses the '''standard''' style for autocasting, they perform a normal magical attack and for each point of damage the spell deals, they gain 2 experience in [[Magic]] and 1.33 experience in [[Hitpoints]], in addition to the Magic experience from casting the spell.
====Defensive====
If a player chooses the '''defensive''' style for autocasting, they perform a normal magical attack and for each point of damage the spell deals, they gain 1.33 experience in [[Magic]], 1 experience in [[Defence]], and 1.33 experience in [[Hitpoints]]. The experience from casting the spell is still given entirely to Magic.
==Gallery==`;
const STAFF =
  'The built-in spells give no base experience and grants the player 2 [[Magic]] [[experience]] per damage dealt.';
const CANNON =
  'Damage with the cannon yields 2 [[Ranged]] experience per damage rather than the standard 4, and does not yield any [[Hitpoints]] experience.';

const HITPOINTS = `==Mechanics==
===Earning experience===
When fighting, a player will earn Hitpoints experience whenever damage is dealt. By default, for every point of damage dealt, 1.33 experience points are given to the player's Hitpoints. However, certain monsters may yield either increased or greatly reduced experience.
===Regeneration===
Players regenerate '''1 Hitpoint per minute'''. This can be boosted with the following effects:
*The [[Rapid Heal]] [[Prayer]] or the [[Hitpoints cape]] double the regeneration rate, healing an '''additional 1 Hitpoint per minute'''. ''These effects '''do not stack''' with each other''.
**The [[Regen bracelet]] also doubles the regeneration rate. This can stack with either of the above effects, resulting in a regeneration rate of '''4 Hitpoints per minute'''.
*The Lunar spell [[Dream]] will incapacitate the player, ending only once the caster reaches full health, and increase the regeneration rate to '''3 Hitpoints per minute'''.
===Overhealing===
Boosted hitpoints levels above a player's maximum Hitpoints level decay at a rate of one per minute, identically to other [[temporary boost]]s.`;

const DREAM = `==Effect==
{| class="wikitable"
|+Combination with other methods
!Effect
!Heals
|-
|{{Plink|Dream}}
|3
|-
|{{Plink|Dream}}
|rowspan=2|5
|-
|{{Plink|Regen bracelet}}
|-
|{{Plink|Dream}}
|rowspan=2|5
|-
|{{Plink|Rapid Heal}} or<br/>{{Plink|Hitpoints cape}}
|-
|{{Plink|Dream}}
|rowspan=3|7
|-
|{{Plink|Regen bracelet}}
|-
|{{Plink|Rapid Heal}} or<br/>{{Plink|Hitpoints cape}}
|}`;

const LEECH = `{| class="wikitable align-center-1"
!Item
!Name
!Type
!Leech %
!Method
|-
|{{plinkt|Guthan's warspear}}
|rowspan=2|Passive
|rowspan=2|25%
|rowspan=2|Equipping a full Guthan's set grants a 25% chance to heal for 100% of damage dealt.
|-
|{{plinkt|Guthan's helm}}
|-
|{{plinkt|Sanguinesti staff}}
|Passive
|~12.5%
|The built in spell has a 1/5 (~20%) chance to deal 8 additional damage and heal for 50% of damage dealt.
|-
|{{plinkt|Saradomin godsword}}
|Special
|''50%''
|Heals for 50% of damage dealt, always restoring a minimum of 10 Hitpoints. ''(Also restores 25% of damage as prayer points)''
|}`;

const OVERHEAL = `{| class="wikitable"
! colspan=2|Boost
!Level increase
!Visibility
!Other info
|-
|{{plinkp|Elidinis Statuette}}
|[[Elidinis Statuette]]
|7
|Visible
|Requires completion of [[Spirits of the Elid]].<br/>Any lost [[Hitpoints]] are restored prior to the boost.
|-
|{{plinkt|Blood ancient sceptre}}
|1-10
|Visible
|While wielding the [[blood ancient sceptre]], Blood spells are able to boost Hitpoints above the base level by floor(StaticLevel * 0.1).
|-
|{{plinkp|Smouldering pile of flesh}}
|[[Smouldering pile of flesh]]
|?-18
|Visible
|This stat boost scales at an unknown rate with level.
|-
|{{plinkp|Nectar (4)}}
|[[Nectar]]
|4-17
|Visible
|{{SCP|Hitpoints|link=yes}} 3 + floor(StaticLevel * 0.15)<br/>{{SCP|Attack|link=yes}} - floor(CurrentLevel * 0.05) - 5<br/>{{SCP|Defence|link=yes}} - floor(CurrentLevel * 0.05) - 5<br/>''Only usable within the [[Tombs of Amascut]]''
|}`;

describe('XP per damage', () => {
  it('reads every style under its own heading', () => {
    const styles = orderStyles([
      ...parseCombatStyles(COMBAT_OPTIONS),
      parseCannon(CANNON),
      parsePoweredStaff(STAFF, 1.33),
    ]);
    expect(styles.map((s) => s.id)).toEqual([
      'melee-accurate',
      'melee-aggressive',
      'melee-defensive',
      'melee-controlled',
      'ranged-accurate',
      'ranged-rapid',
      'ranged-longrange',
      'ranged-cannon',
      'magic-standard-casting',
      'magic-defensive-casting',
      'magic-powered-staff',
    ]);
    const by = Object.fromEntries(styles.map((s) => [s.id, s]));
    expect(by['melee-controlled']).toMatchObject({
      xpPerDamage: [
        { skill: 'attack', xp: 1.33 },
        { skill: 'strength', xp: 1.33 },
        { skill: 'defence', xp: 1.33 },
      ],
      hitpointsXp: 1.33,
      baseSpellXp: false,
    });
    expect(by['ranged-longrange']!.xpPerDamage).toEqual([
      { skill: 'ranged', xp: 2 },
      { skill: 'defence', xp: 2 },
    ]);
    expect(by['magic-defensive-casting']).toMatchObject({
      xpPerDamage: [
        { skill: 'magic', xp: 1.33 },
        { skill: 'defence', xp: 1 },
      ],
      baseSpellXp: true,
    });
    expect(by['magic-powered-staff']).toMatchObject({ baseSpellXp: false, hitpointsXp: 1.33 });
    expect(by['ranged-cannon']).toMatchObject({ hitpointsXp: 0 });
    const snapshot = { ...STAMP, hitpointsXpPerDamage: 1.33, slayerXpPerHitpoint: 1, styles };
    expect(validatePlanner(snapshot)).toEqual([]);
    expect(validatePlanner({ ...snapshot, hitpointsXpPerDamage: 1.5 })).toHaveLength(10);
  });

  it('fails when a sentence or a heading has gone', () => {
    expect(() => parseXpSentence('They gain XP.', 'x')).toThrow(/no sentence/);
    expect(() => parseCombatStyles(COMBAT_OPTIONS.replace('===Longrange===', ''))).toThrow(
      /Longrange/,
    );
    expect(() => parseCannon('The cannon is loud.')).toThrow(/changed/);
  });

  it('reads the default rate and the Slayer rule', () => {
    expect(parseHitpointsXpPerDamage(HITPOINTS)).toBe(1.33);
    const rule =
      "Slayer [[experience]] is awarded each time the player kills an assigned monster, and is equal to the monster's [[Hitpoints]] multiplied by its [[experience bonus]].";
    expect(parseSlayerXpPerHitpoint(rule)).toBe(1);
    expect(() => parseSlayerXpPerHitpoint('Slayer is a skill.')).toThrow(/changed/);
  });
});

describe('regeneration', () => {
  it('joins the rule and the Dream table into all eight combinations', () => {
    const rates = buildRegenRates(parseRegenRule(HITPOINTS), parseDreamRates(DREAM));
    const rate = (rapid: boolean, bracelet: boolean, dream: boolean) =>
      rates.find((r) => r.rapid === rapid && r.bracelet === bracelet && r.dream === dream)
        ?.perMinute;
    expect(rates).toHaveLength(8);
    expect([rate(false, false, false), rate(true, false, false)]).toEqual([1, 2]);
    expect([rate(false, true, false), rate(true, true, false)]).toEqual([2, 4]);
    expect([rate(false, false, true), rate(true, false, true)]).toEqual([3, 5]);
    expect([rate(false, true, true), rate(true, true, true)]).toEqual([5, 7]);
    expect(buildRegenRows(HITPOINTS, rates).map((r) => [r.name, r.amount])).toEqual([
      ['Rapid Heal', '2 a minute'],
      ['Hitpoints cape', '2 a minute'],
      ['Regen bracelet', '2 a minute'],
      ['Dream', '3 a minute'],
    ]);
  });

  it('fails when the rule changes or the pages disagree', () => {
    expect(() => parseRegenRule(HITPOINTS.replace('also doubles', 'also triples'))).toThrow(
      /regen bracelet/,
    );
    const rule = parseRegenRule(HITPOINTS);
    expect(() => buildRegenRates({ ...rule, dream: 4 }, parseDreamRates(DREAM))).toThrow(/Dream/);
    expect(parseOverhealDecay(HITPOINTS)).toBe(1);
  });
});

describe('ways to heal', () => {
  it('puts the amount of a bullet in short', () => {
    expect(bulletAmount("They heal 2 + 20% of the player's current Hitpoints")).toBe(
      '2 + 20% of current Hitpoints',
    );
    expect(
      bulletAmount("transfers up to 75% of the caster's current Hitpoints to the targeted player"),
    ).toBe("75% of the caster's current Hitpoints");
    expect(bulletAmount("restore the wearer's Hitpoints by 30% of their maximum")).toBe(
      '30% of maximum Hitpoints',
    );
    expect(bulletAmount("restores another player's Hitpoints by 15.")).toBe('15');
    expect(bulletAmount("restores all of a player's Hitpoints.")).toBe('All');
    expect(bulletAmount('heal some of the hitpoints in exchange for cut gems')).toBe('');
  });

  it('fails on a bullet it does not know, or one that has gone', () => {
    const page = (bullet: string) =>
      `===Restoration===\n*${bullet}\n===Healing from others===\n*[[Heal Other]] heals.`;
    expect(() => parseBulletRows(page('The [[New well]] heals.'))).toThrow(/does not know/);
    expect(() => parseBulletRows(page('[[Food]] heals.'))).toThrow(/no bullet about/);
  });

  it('makes one row of a set, and keeps the rest of the leech table', () => {
    const rows = parseLeech(LEECH);
    expect(rows.map((r) => [r.name, r.amount])).toEqual([
      ["Guthan's set", '25% of damage, passive'],
      ['Sanguinesti staff', '~12.5% of damage, passive'],
      ['Saradomin godsword', '50% of damage, special attack'],
    ]);
    expect(rows[0]).toMatchObject({
      page: "Guthan the Infested's equipment",
      items: ["Guthan's warspear", "Guthan's helm"],
    });
    expect(() => parseLeech(LEECH.replace('~12.5%', 'lots'))).toThrow(/cannot read/);
  });

  it('reads boosts, and a formula only when it matches the stated range', () => {
    const rows = parseOverheal(OVERHEAL);
    expect(rows.map((r) => [r.name, r.amount, r.byLevel])).toEqual([
      ['Elidinis Statuette', '+7', { flat: 7, percent: 0 }],
      ['Blood ancient sceptre', '+1 to +10', null],
      ['Smouldering pile of flesh', 'Up to +18', null],
      ['Nectar', '+4 to +17', { flat: 3, percent: 15 }],
    ]);
    expect(rows[0]!.quest).toBe('Spirits of the Elid');
    expect(rows[3]!.detail).toBe(
      'Attack, Defence: - floor(CurrentLevel × 0.05) - 5. Only usable within the Tombs of Amascut.',
    );
    expect(boostFormula('Hitpoints 2 + floor(StaticLevel * 0.25)', 26)).toEqual({
      flat: 2,
      percent: 25,
    });
    expect(overhealDetail('Found in [[Temple Trekking]]')).toBe('Found in Temple Trekking.');
  });

  it('reads levels and quests from the page of each thing', () => {
    expect(statedNeeds('{{Infobox Prayer\n|level = 22\n}}').skillReqs).toEqual([
      { skill: 'prayer', level: 22 },
    ]);
    expect(
      statedNeeds(
        '{{Infobox Spell\n|level = 92\n}}\nthe quest [[Desert Treasure I]] must be completed to cast this spell.',
      ),
    ).toEqual({ skillReqs: [{ skill: 'magic', level: 92 }], quest: 'Desert Treasure I' });
    expect(statedNeeds('It is a staff requiring 82 [[Magic]] to wield.').skillReqs).toEqual([
      { skill: 'magic', level: 82 },
    ]);
    expect(statedNeeds('They require a [[Ranged]] level of 61 to wield.').skillReqs).toEqual([
      { skill: 'ranged', level: 61 },
    ]);
    expect(statedNeeds('A necklace.\n==Changes==\nrequires 75 [[Attack]] to wield')).toEqual({
      skillReqs: [],
      quest: '',
    });
  });

  it('joins items by the name the Grand Exchange trades them under', () => {
    const items = buildItemIndex([
      { id: 22481, name: 'Sanguinesti staff (uncharged)' },
      { id: 4726, name: "Guthan's warspear" },
    ]);
    const box = { title: 'Sanguinesti staff', text: '{{Infobox Item\n|name = x\n}}' };
    const pages = new Map([
      ['Sanguinesti staff', box],
      ['Saradomin godsword', { title: 'Saradomin godsword', text: '' }],
      ["Guthan the Infested's equipment", { title: 'Guthan set', text: '' }],
    ]);
    const rows = buildHealing(parseLeech(LEECH), pages, items);
    expect(rows.map((r) => [r.id, r.items.map((i) => i.itemId), r.wikiPage])).toEqual([
      ['leech-guthans-set', [4726, null], 'Guthan set'],
      ['leech-sanguinesti-staff', [22481], 'Sanguinesti staff'],
      ['leech-saradomin-godsword', [], 'Saradomin godsword'],
    ]);
    expect(() => buildHealing(parseLeech(LEECH), new Map(), items)).toThrow(/not found/);
    expect(
      validateHealing({ ...STAMP, regenRates: [], overhealDecayPerMinute: 1, rows }),
    ).toContain('only 3 rows of kind leech, expected 8+');
  });
});

describe('hitpointsHub', () => {
  it('gives empty tabs before the first sync', async () => {
    expect(await hitpointsHub(emptyLoaders())).toEqual({
      planner: {
        syncedAt: null,
        sources: [],
        hitpointsXpPerDamage: null,
        slayerXpPerHitpoint: null,
        styles: [],
      },
      healing: {
        syncedAt: null,
        sources: [],
        regenRates: [],
        overhealDecayPerMinute: null,
        rows: [],
      },
    });
  });

  it('prices a set only when every piece has a price', () => {
    const book = {
      byId: (id: number) => (id === 1 ? { high: 100 } : id === 2 ? { high: 50 } : null),
    };
    const item = (itemId: number | null, quantity = 1) => ({ itemId, quantity });
    expect(healingCost([item(1), item(2, 2)], book)).toBe(200);
    expect(healingCost([item(1), item(3)], book)).toBeNull();
    expect(healingCost([item(1), item(null)], book)).toBeNull();
    expect(healingCost([], book)).toBeNull();
  });
});
