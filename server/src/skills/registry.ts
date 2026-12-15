import { SKILL_IDS, type SkillId } from '../snapshots/types.js';

export type SkillCategory = 'COMBAT' | 'GATHERING' | 'ARTISAN' | 'SUPPORT';

export interface SkillDef {
  id: SkillId;
  name: string;
  category: SkillCategory;
  members: boolean;
  /** Self-hosted icon path under the client's public directory. */
  icon: string;
  /** Hub layout used until the generator writes a hub.json for the skill. */
  defaultVariant: 'standard' | 'combat';
}

const CATEGORY: Record<SkillId, SkillCategory> = {
  attack: 'COMBAT',
  strength: 'COMBAT',
  defence: 'COMBAT',
  ranged: 'COMBAT',
  prayer: 'COMBAT',
  magic: 'COMBAT',
  hitpoints: 'COMBAT',
  slayer: 'COMBAT',
  mining: 'GATHERING',
  fishing: 'GATHERING',
  woodcutting: 'GATHERING',
  farming: 'GATHERING',
  hunter: 'GATHERING',
  runecraft: 'ARTISAN',
  crafting: 'ARTISAN',
  smithing: 'ARTISAN',
  cooking: 'ARTISAN',
  firemaking: 'ARTISAN',
  herblore: 'ARTISAN',
  fletching: 'ARTISAN',
  construction: 'ARTISAN',
  agility: 'SUPPORT',
  thieving: 'SUPPORT',
  sailing: 'SUPPORT',
};

const F2P: ReadonlySet<SkillId> = new Set<SkillId>([
  'attack',
  'strength',
  'defence',
  'ranged',
  'prayer',
  'magic',
  'runecraft',
  'hitpoints',
  'crafting',
  'mining',
  'smithing',
  'fishing',
  'cooking',
  'firemaking',
  'woodcutting',
]);

/** Skills whose hub is a researched method table rather than actions and a calculator. */
const COMBAT_HUBS: ReadonlySet<SkillId> = new Set<SkillId>([
  'attack',
  'strength',
  'defence',
  'hitpoints',
  'ranged',
  'slayer',
]);

const title = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

/** The 24 skills in in-game skill-tab order. */
export const SKILLS: readonly SkillDef[] = SKILL_IDS.map((id) => ({
  id,
  name: title(id),
  category: CATEGORY[id],
  members: !F2P.has(id),
  icon: `/icons/skills/${id}.png`,
  defaultVariant: COMBAT_HUBS.has(id) ? 'combat' : 'standard',
}));

const BY_ID = new Map<string, SkillDef>(SKILLS.map((s) => [s.id, s]));

export const isSkillId = (id: string): id is SkillId => BY_ID.has(id);

/** Case-insensitive lookup; undefined for anything that is not one of the 24 skills. */
export const findSkill = (id: string): SkillDef | undefined => BY_ID.get(id.trim().toLowerCase());
