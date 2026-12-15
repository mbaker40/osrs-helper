import { describe, expect, it } from 'vitest';
import { MAX_XP } from '../../lib/xp';
import {
  capXp,
  combatXpFor,
  planCombat,
  stylesFor,
  totalHitpointsXp,
  type CombatStyle,
  type PlanPick,
  type PlanSkill,
} from './planner';

const style = (
  id: string,
  xp: Record<string, number>,
  more: Partial<CombatStyle> = {},
): CombatStyle => ({
  id,
  xpPerDamage: Object.entries(xp).map(([skill, n]) => ({ skill, xp: n })),
  hitpointsXp: 1.33,
  baseSpellXp: false,
  ...more,
});
const ACCURATE = style('accurate', { attack: 4 });
const AGGRESSIVE = style('aggressive', { strength: 4 });
const DEFENSIVE = style('defensive', { defence: 4 });
const CONTROLLED = style('controlled', { attack: 1.33, strength: 1.33, defence: 1.33 });
const RAPID = style('rapid', { ranged: 4 });
const LONGRANGE = style('longrange', { ranged: 2, defence: 2 });
const CANNON = style('cannon', { ranged: 2 }, { hitpointsXp: 0 });
const AUTOCAST = style('autocast', { magic: 2 }, { baseSpellXp: true });
const DEF_CAST = style('def-cast', { magic: 1.33, defence: 1 }, { baseSpellXp: true });
const STAFF = style('staff', { magic: 2 });

const pick = (skill: PlanSkill, s: CombatStyle, need: number, fromXp = 0): PlanPick => ({
  skill,
  fromXp,
  goalXp: fromXp + need,
  style: s,
});
const bySkill = (picks: PlanPick[], share = 1) =>
  Object.fromEntries(planCombat(picks, share).map((r) => [r.skill, r]));

describe('planCombat', () => {
  it('gives 1.33 Hitpoints XP for every 4 XP on a single-skill style', () => {
    const r = bySkill([pick('attack', ACCURATE, 4000), pick('strength', AGGRESSIVE, 8000)]);
    expect(r.attack).toMatchObject({ needed: 4000, gained: 4000, endXp: 4000 });
    expect(r.attack!.hitpointsXp).toBeCloseTo(1330);
    expect(r.strength!.hitpointsXp).toBeCloseTo(2660);
  });

  it('shares controlled damage between skills and takes it to the furthest goal', () => {
    const r = bySkill([
      pick('attack', CONTROLLED, 1330),
      pick('strength', CONTROLLED, 2660),
      pick('defence', DEFENSIVE, 4660),
    ]);
    // 2,000 damage for Strength; Defence then has 2,000 of its 4,660 XP left: 500 damage.
    expect(r.attack).toMatchObject({ needed: 1330 });
    expect(r.attack!.gained).toBeCloseTo(2660);
    expect(r.defence!.gained).toBeCloseTo(4660);
    expect(totalHitpointsXp(Object.values(r))).toBeCloseTo(2500 * 1.33);
  });

  it('counts the Defence XP of longrange, and lets Defence train Ranged', () => {
    const first = bySkill([pick('ranged', LONGRANGE, 2000), pick('defence', DEFENSIVE, 2000)]);
    expect(totalHitpointsXp(Object.values(first))).toBeCloseTo(1330);
    const second = bySkill([pick('ranged', RAPID, 6000), pick('defence', LONGRANGE, 2000)]);
    // 1,000 damage on longrange, then 4,000 Ranged XP left on rapid: 1,000 more.
    expect(totalHitpointsXp(Object.values(second))).toBeCloseTo(2660);
  });

  it('keeps all the Hitpoints XP when another skill of the style is not in the plan', () => {
    expect(bySkill([pick('ranged', LONGRANGE, 2000)]).ranged!.hitpointsXp).toBeCloseTo(1330);
  });

  it('gives no Hitpoints XP for a cannon', () => {
    const r = bySkill([pick('ranged', CANNON, 5000)]);
    expect(r.ranged).toMatchObject({ gained: 5000, hitpointsXp: 0 });
  });

  it('takes Hitpoints XP only from the share of Magic XP that damage gave', () => {
    const at = (share: number, s = AUTOCAST) => bySkill([pick('magic', s, 2000)], share).magic!;
    expect(at(1).hitpointsXp).toBeCloseTo(1330);
    expect(at(0.25).hitpointsXp).toBeCloseTo(332.5);
    expect(at(0)).toMatchObject({ gained: 2000, hitpointsXp: 0 });
    // A powered staff has no base XP, so the share does not apply.
    expect(at(0.25, STAFF).hitpointsXp).toBeCloseTo(1330);
  });

  it('counts the Defence XP of defensive casting', () => {
    const r = bySkill([pick('magic', DEF_CAST, 1330), pick('defence', DEFENSIVE, 1000)], 0.5);
    // 500 damage: 500 Defence XP, then 500 more on the defensive style.
    expect(r.magic!.gained).toBeCloseTo(1330);
    expect(r.defence!.gained).toBeCloseTo(1000);
    expect(totalHitpointsXp(Object.values(r))).toBeCloseTo(625 * 1.33);
  });

  it('needs nothing past a goal, and stops at 200 million', () => {
    const done = bySkill([{ skill: 'attack', fromXp: 5000, goalXp: 100, style: ACCURATE }]);
    expect(done.attack).toMatchObject({ needed: 0, gained: 0, endXp: 5000, hitpointsXp: 0 });
    const capped = bySkill([
      pick('attack', CONTROLLED, 10, MAX_XP - 10),
      pick('strength', CONTROLLED, 1000),
    ]);
    expect(capped.attack!.endXp).toBe(MAX_XP);
    expect(capXp(MAX_XP + 5)).toBe(MAX_XP);
  });
});

describe('stylesFor', () => {
  it('lists the styles that train a skill', () => {
    const all = [ACCURATE, DEFENSIVE, CONTROLLED, LONGRANGE, DEF_CAST];
    expect(stylesFor(all, 'defence').map((s) => s.id)).toEqual([
      'defensive',
      'controlled',
      'longrange',
      'def-cast',
    ]);
  });
});

describe('combatXpFor', () => {
  it('turns Hitpoints XP back into combat XP', () => {
    const [accurate, controlled, cannon, autocast] = combatXpFor(
      1330,
      [ACCURATE, CONTROLLED, CANNON, AUTOCAST],
      0.5,
    );
    expect(accurate!.damage).toBeCloseTo(1000);
    expect(accurate!.total).toBeCloseTo(4000);
    expect(controlled!.xp.map((x) => Math.round(x.xp))).toEqual([1330, 1330, 1330]);
    expect(cannon).toMatchObject({ damage: null, total: null });
    expect(autocast!.total).toBeCloseTo(4000);
  });
});
