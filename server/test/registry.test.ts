import { describe, expect, it } from 'vitest';
import { findSkill, SKILLS } from '../src/skills/registry.js';
import { SKILL_IDS } from '../src/snapshots/types.js';

describe('skill registry', () => {
  it('lists the 24 skills in skill-tab order', () => {
    expect(SKILLS.map((s) => s.id)).toEqual([...SKILL_IDS]);
    expect(SKILLS).toHaveLength(24);
    expect(SKILLS[0]).toEqual({
      id: 'attack',
      name: 'Attack',
      category: 'COMBAT',
      members: false,
      icon: '/icons/skills/attack.png',
      defaultVariant: 'combat',
    });
  });

  it('categorises every skill', () => {
    const count = (c: string) => SKILLS.filter((s) => s.category === c).length;
    expect([count('COMBAT'), count('GATHERING'), count('ARTISAN'), count('SUPPORT')]).toEqual([
      8, 5, 8, 3,
    ]);
    expect(findSkill('runecraft')?.category).toBe('ARTISAN');
    expect(findSkill('sailing')?.category).toBe('SUPPORT');
  });

  it('knows the 15 free-to-play skills', () => {
    expect(SKILLS.filter((s) => !s.members)).toHaveLength(15);
    expect(findSkill('woodcutting')?.members).toBe(false);
    expect(findSkill('agility')?.members).toBe(true);
  });

  it('defaults six skills to the combat hub', () => {
    expect(SKILLS.filter((s) => s.defaultVariant === 'combat').map((s) => s.id)).toEqual([
      'attack',
      'strength',
      'defence',
      'ranged',
      'hitpoints',
      'slayer',
    ]);
    // Prayer and Magic are combat skills trained through actions.
    expect(findSkill('magic')?.defaultVariant).toBe('standard');
  });

  it('finds skills case-insensitively and rejects anything else', () => {
    expect(findSkill(' Mining ')?.id).toBe('mining');
    expect(findSkill('overall')).toBeUndefined();
    expect(findSkill('runecrafting')).toBeUndefined();
  });
});
