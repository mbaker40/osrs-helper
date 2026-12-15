import { MAX_XP } from '../../lib/xp';

/**
 * Combat XP ↔ Hitpoints XP. Every ratio comes from the synced styles; nothing here knows one.
 * Work is counted in points of damage, as that is what both kinds of XP are paid for.
 */

export const PLAN_SKILLS = ['attack', 'strength', 'defence', 'ranged', 'magic'] as const;
export type PlanSkill = (typeof PLAN_SKILLS)[number];

export interface CombatStyle {
  id: string;
  xpPerDamage: readonly { skill: string; xp: number }[];
  hitpointsXp: number;
  baseSpellXp: boolean;
}

/** What to train one skill by, and how far. Leave a skill out when its XP is unknown. */
export interface PlanPick<S extends CombatStyle = CombatStyle> {
  skill: PlanSkill;
  fromXp: number;
  goalXp: number;
  style: S;
}

export interface PlanResult {
  skill: PlanSkill;
  /** XP to the goal. */
  needed: number;
  /** XP the plan gives, never past 200 million. More than needed when styles overlap. */
  gained: number;
  endXp: number;
  /** Hitpoints XP that came with this skill's XP, before the 200 million cap. */
  hitpointsXp: number;
}

export const stylesFor = <S extends CombatStyle>(styles: readonly S[], skill: string): S[] =>
  styles.filter((s) => s.xpPerDamage.some((x) => x.skill === skill));

/**
 * XP per damage in one skill. `magicShare` (0 to 1) is the part of the Magic XP that comes from
 * damage: casting pays the rest, so each point of damage brings more Magic XP in all.
 */
export function xpPerDamage(style: CombatStyle, skill: string, magicShare: number): number {
  const xp = style.xpPerDamage.find((x) => x.skill === skill)?.xp ?? 0;
  return skill === 'magic' && style.baseSpellXp ? xp / magicShare : xp;
}

/**
 * Trains every pick to its goal. Skills on the same style share its damage, and what a style gives
 * a second skill counts towards that skill's goal, so styles that train several skills go first
 * and Defence, which most of them also train, goes after those.
 */
export function planCombat(picks: readonly PlanPick[], magicShare: number): PlanResult[] {
  const results = new Map<string, PlanResult>(
    picks.map((p) => [
      p.skill,
      {
        skill: p.skill,
        needed: Math.max(0, Math.min(MAX_XP, p.goalXp) - p.fromXp),
        gained: 0,
        endXp: p.fromXp,
        hitpointsXp: 0,
      },
    ]),
  );
  const rank = (p: PlanPick) =>
    p.skill === 'defence' ? 1 : p.style.xpPerDamage.length > 1 ? 0 : 2;
  const done = new Set<string>();

  for (const { style } of [...picks].sort((a, b) => rank(a) - rank(b))) {
    if (done.has(style.id)) continue;
    done.add(style.id);
    const damage = Math.max(
      ...picks
        .filter((p) => p.style.id === style.id)
        .map(({ skill }) => {
          const r = results.get(skill)!;
          const rate = xpPerDamage(style, skill, magicShare);
          // No share of damage means casts that never hit: XP without a point of damage.
          return Number.isFinite(rate) ? Math.max(0, r.needed - r.gained) / rate : 0;
        }),
    );
    // Hitpoints XP is split by each skill's part of the XP paid for damage. A skill that is not
    // in the plan has no row, so the others carry its part.
    const planned = style.xpPerDamage.filter((x) => results.has(x.skill));
    const total = planned.reduce((n, x) => n + x.xp, 0);
    for (const x of planned) {
      const r = results.get(x.skill)!;
      if (damage > 0) r.gained += damage * xpPerDamage(style, x.skill, magicShare);
      r.hitpointsXp += (damage * style.hitpointsXp * x.xp) / total;
    }
  }
  for (const p of picks) {
    const r = results.get(p.skill)!;
    // Magic trained without damage still reaches its goal.
    r.gained = Math.min(MAX_XP - p.fromXp, Math.max(r.gained, r.needed));
    r.endXp = p.fromXp + r.gained;
  }
  return [...results.values()];
}

export const totalHitpointsXp = (results: readonly PlanResult[]): number =>
  results.reduce((n, r) => n + r.hitpointsXp, 0);

export const capXp = (xp: number): number => Math.min(MAX_XP, Math.floor(xp));

export interface StyleNeed<S extends CombatStyle = CombatStyle> {
  style: S;
  /** Null when the style gives no Hitpoints XP. */
  damage: number | null;
  xp: { skill: string; xp: number }[];
  total: number | null;
}

/** Combat XP each style earns on the way to some Hitpoints XP. */
export function combatXpFor<S extends CombatStyle>(
  hitpointsXp: number,
  styles: readonly S[],
  magicShare: number,
): StyleNeed<S>[] {
  return styles.map((style) => {
    if (style.hitpointsXp <= 0) return { style, damage: null, xp: [], total: null };
    const damage = hitpointsXp / style.hitpointsXp;
    const xp = style.xpPerDamage.map(({ skill }) => ({
      skill,
      xp: damage * xpPerDamage(style, skill, magicShare),
    }));
    return { style, damage, xp, total: xp.reduce((n, x) => n + x.xp, 0) };
  });
}
