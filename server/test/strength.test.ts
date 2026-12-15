/**
 * Strength's Max hit tab: the parsers behind `pnpm sync:strength`. The wikitext is trimmed from
 * the Wiki's Maximum melee hit, Temporary skill boost/Strength and Prayer pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildMaxHit,
  groupBoosts,
  parseBoosts,
  parseMaxHit,
  parseStrengthPrayers,
  toFraction,
} from '../scripts/lib/strength.js';
import { strengthHub } from '../src/skills/strength/index.js';
import { emptyLoaders } from './helpers.js';

const MAX_HIT = String.raw`All damage players can deal is capped at 200 to soften the impact of potential exploits.
{|class="wikitable"
!Condition
!Bonus/Multiplier
|-
!colspan="2"|Potion (note: addition not multiplier)
|-
|[[Strength potion]]
|<math>\lfloor \text{Strength Level} \times 10% \rfloor + 3</math>
|-
|[[Black warlock]]
|<math>\lfloor \text{Strength Level} \times 15% \rfloor + 4</math>
|-
|[[Super strength potion]]
|<math>\lfloor \text{Strength Level} \times 15% \rfloor + 5</math>
|-
|[[Dragon battleaxe]] special attack
|<math>\big\lfloor (\lfloor \text{Attack} \times 10% \rfloor + \lfloor \text{Defence} \times 10% \rfloor + \lfloor \text{Magic} \times 10% \rfloor + \lfloor \text{Ranged} \times 10% \rfloor) \times 25% \big\rfloor + 10</math>{{Efn|This uses the player's visible levels, not the base levels|name="dba"}}
|-
!colspan="2"|Prayer
|-
|[[Burst of Strength]]
|1.05{{Efn|Always boost the player's Strength level by at least 1|name="burst"}}
|-
|[[Piety]]
|1.23
|-
!colspan="2"|Void
|-
|[[Void Knight equipment|Void melee armour]]
|1.1
|-
!colspan="2"|Style (note: addition not multiplier)
|-
|Aggressive
|3
|-
|Controlled
|1
|-
|Accurate/Defensive
|0
|}
{{Notelist}}
{|class="wikitable"
!Attack/Effect
!Multiplier
|-
!colspan="2"|[[Special attack]]s
|-
|[[Armadyl godsword]]
|1.375
|-
|[[Dragon dagger]]
|1.15 + 1.15
|-
|[[Dragon hasta]]
|1.0 + (0.5 x Special bar %)
|-
!colspan="2"|[[Passive effect]]s
|-
|[[Dharok the Wretched's equipment]]
|<math>1 + {\text{Max HP} - \text{Current HP} \over 100} \times {\text{Max HP} \over 100}</math>
|-
|[[Black mask]]/[[Slayer helm]] (slayer tasks)
|<math>1.1\overline{6}</math>(7/6)
|-
|[[Osmumten's fang]]
|0.85{{efn|Note that this does not decrease the average hit, as the minimum hit is 0.15x the "base" maximum hit.|name="fang"}}
|}`;

const BOOSTS = `{| class="wikitable align-center-1"
! colspan="2" |Boost
!Level<br/>increase
!Visibility
!Other info
|-
|{{plinkt|Abyssal potato}}
|1
|Visible
|
|-
|{{plinkt|Beer}}
|1-3
|Visible
|{{SCP|Hitpoints|link=yes}} 1<br/>{{SCP|Attack|link=yes}} - floor(Currentlevel * 0.06) - 1<br/>{{SCP|Strength|link=yes}} 1 + floor(StaticLevel * 0.02)
Available to [[free-to-play]] players.
|-
|{{plinkt|Strength potion}}
|3-12
|Visible
|{{SCP|Strength|link=yes}} 3 + floor(StaticLevel * 0.1)
|-
|{{plinkt|Combat potion}}
|3-12
|Visible
|{{SCP|Attack|link=yes}} 3 + floor(StaticLevel * 0.1)<br/>{{SCP|Strength|link=yes}} 3 + floor(StaticLevel * 0.1)<br/>Provides the boosts of a normal [[Attack potion|attack]] and [[strength potion]] in one potion.
|-
|{{plinkt|Elder potion}}
|5-17
|Visible
|{{SCP|Attack|link=yes}} 5 + floor(StaticLevel * 0.13)<br/>{{SCP|Strength|link=yes}} 5 + floor(StaticLevel * 0.13)<br/>''Only usable within the [[Chambers of Xeric]].''
|-
|{{plinkt|Black warlock (item)}}
|4-18
|Visible
|{{SCP|Strength|link=yes}} 4 + floor(StaticLevel * 0.15)<br/>Can be used on another player.
|-
|{{plinkt|Moonlight potion}}
|3-19
|Visible
|{{SCP|Strength|link=yes}}  3 + floor(StaticLevel * 0.1) if 12-54 {{SCP|Herblore|link=yes}}<br/>{{SCP|Strength|link=yes}} 5 + floor(StaticLevel * 0.15) if 55+ {{SCP|Herblore|link=yes}}
|-
|{{plinkt|Super strength}}
|5-19
|Visible
|{{SCP|Strength|link=yes}} 5 + floor(StaticLevel * 0.15)
|}`;

const PRAYER = `|-
|4
|{{plinkt|Burst of Strength}}
| +5% [[Strength]]
|1 point per 36 seconds
| 1
|{{Members|No}}
|No
|-
|70
|{{plinkt|Piety}}
| +20% [[Attack]], +23% [[Strength]], and +25% [[Defence]]
|1 point per 1.5 seconds
|24
|{{Members|Yes}}
|No
|-
|74 
|{{plinkt|Rigour}}
| +20% [[Ranged]] attack, +23% [[Ranged Strength]], and +25% [[Defence]]
|1 point per 1.5 seconds
|24
|{{Members|Yes}}
|No
|}`;

describe('parseMaxHit', () => {
  const p = parseMaxHit(MAX_HIT);

  it('reads the cap, potions, Void, styles and prayers', () => {
    expect(p).toMatchObject({
      damageCap: 200,
      voidPercent: 110,
      potions: [
        { name: 'Strength potion', flat: 3, percent: 10 },
        { name: 'Black warlock', flat: 4, percent: 15 },
        { name: 'Super strength potion', flat: 5, percent: 15 },
      ],
      prayers: [
        { name: 'Burst of Strength', percent: 105, minimumBoost: 1 },
        { name: 'Piety', percent: 123, minimumBoost: 0 },
      ],
      battleaxe: {
        flat: 10,
        drainPercent: 10,
        sharePercent: 25,
        drainSkills: ['attack', 'defence', 'magic', 'ranged'],
      },
    });
    expect(p.styles.map((s) => [s.id, s.bonus])).toEqual([
      ['aggressive', 3],
      ['controlled', 1],
      ['accurate-defensive', 0],
    ]);
  });

  it('keeps exact fractions, double hits, and apart the effects without a fixed multiplier', () => {
    expect(p.effects.map((e) => [e.name, e.kind, e.numerator, e.denominator, e.hits])).toEqual([
      ['Armadyl godsword', 'special', 11, 8, 1],
      ['Dragon dagger', 'special', 23, 20, 2],
      ['Black mask/Slayer helm (slayer tasks)', 'passive', 7, 6, 1],
      ["Osmumten's fang", 'passive', 17, 20, 1],
    ]);
    expect(p.variableEffects).toEqual(['Dragon hasta', "Dharok the Wretched's equipment"]);
  });

  it('reduces decimals to fractions', () => {
    expect(toFraction('1.025')).toEqual({ numerator: 41, denominator: 40 });
    expect(toFraction('1.5')).toEqual({ numerator: 3, denominator: 2 });
  });

  it('fails when a potion formula changes shape', () => {
    expect(() => parseMaxHit(MAX_HIT.replace(String.raw`10% \rfloor + 3`, 'lots'))).toThrow(
      'cannot read the boost of Strength potion',
    );
  });
});

describe('boosts and prayers', () => {
  const b = parseBoosts(BOOSTS);

  it('reads only boosts with one formula that agrees with the stated range', () => {
    expect(b.boosts.map((x) => [x.name, x.flat, x.percent, x.area])).toEqual([
      ['Strength potion', 3, 10, null],
      ['Combat potion', 3, 10, null],
      ['Elder potion', 5, 13, 'Chambers of Xeric'],
      ['Black warlock', 4, 15, null],
      ['Super strength', 5, 15, null],
    ]);
    expect(b.noFormula).toEqual(['Abyssal potato', 'Moonlight potion']);
    // 1 + floor(99 × 0.02) is 2, not the 3 in the table.
    expect(b.disagree).toEqual(['Beer']);
  });

  it('groups items with the same formula', () => {
    expect(groupBoosts(b.boosts).map((x) => [x.id, x.alsoFrom])).toEqual([
      ['strength-potion', ['Combat potion']],
      ['elder-potion', []],
      ['black-warlock-item', []],
      ['super-strength', []],
    ]);
  });

  it('reads prayer levels, and only for Strength', () => {
    expect([...parseStrengthPrayers(PRAYER)]).toEqual([
      ['Burst of Strength', { level: 4, plus: 5, members: false }],
      ['Piety', { level: 70, plus: 23, members: true }],
    ]);
  });

  it('joins the three pages and stops when they disagree', async () => {
    const prayers = parseStrengthPrayers(PRAYER);
    const built = buildMaxHit(parseMaxHit(MAX_HIT), b.boosts, prayers);
    expect(built.prayers.map((x) => [x.id, x.level])).toEqual([
      ['burst-of-strength', 4],
      ['piety', 70],
    ]);
    expect(() =>
      buildMaxHit(parseMaxHit(MAX_HIT.replace('1.23', '1.25')), b.boosts, prayers),
    ).toThrow('"Piety" is +23%');
    expect(() =>
      buildMaxHit(
        parseMaxHit(MAX_HIT.replace('15% \\rfloor + 5', '15% \\rfloor + 6')),
        b.boosts,
        prayers,
      ),
    ).toThrow('another formula');

    const hub = await strengthHub(
      emptyLoaders({
        loadStrengthMaxHit: () => ({
          skill: 'strength',
          syncedAt: '2026-12-15T00:00:00.000Z',
          sources: [],
          ...built,
        }),
      }),
    );
    expect(hub.maxHit.data?.prayers[1]).toMatchObject({
      wikiUrl: 'https://oldschool.runescape.wiki/w/Piety',
    });
    expect((await strengthHub(emptyLoaders())).maxHit.data).toBeNull();
  });
});
