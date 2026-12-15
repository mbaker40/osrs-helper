/**
 * The 24 skills in in-game skill-tab order. The server's `skills` query is the source of truth
 * for categories, icons and whether a hub exists; this static list only exists so the store can
 * build an empty profile and the command palette works before (or without) the server.
 */
export const SKILLS = [
  { id: 'attack', name: 'Attack' },
  { id: 'hitpoints', name: 'Hitpoints' },
  { id: 'mining', name: 'Mining' },
  { id: 'strength', name: 'Strength' },
  { id: 'agility', name: 'Agility' },
  { id: 'smithing', name: 'Smithing' },
  { id: 'defence', name: 'Defence' },
  { id: 'herblore', name: 'Herblore' },
  { id: 'fishing', name: 'Fishing' },
  { id: 'ranged', name: 'Ranged' },
  { id: 'thieving', name: 'Thieving' },
  { id: 'cooking', name: 'Cooking' },
  { id: 'prayer', name: 'Prayer' },
  { id: 'crafting', name: 'Crafting' },
  { id: 'firemaking', name: 'Firemaking' },
  { id: 'magic', name: 'Magic' },
  { id: 'fletching', name: 'Fletching' },
  { id: 'woodcutting', name: 'Woodcutting' },
  { id: 'runecraft', name: 'Runecraft' },
  { id: 'slayer', name: 'Slayer' },
  { id: 'farming', name: 'Farming' },
  { id: 'construction', name: 'Construction' },
  { id: 'hunter', name: 'Hunter' },
  { id: 'sailing', name: 'Sailing' },
] as const;

export type SkillId = (typeof SKILLS)[number]['id'];

export const SKILL_IDS: readonly string[] = SKILLS.map((s) => s.id);

export const skillName = (id: string): string =>
  SKILLS.find((s) => s.id === id)?.name ?? id.charAt(0).toUpperCase() + id.slice(1);

export const ACCOUNT_TYPE_LABEL = {
  MAIN: 'Main',
  IRONMAN: 'Ironman',
  HARDCORE_IRONMAN: 'Hardcore ironman',
  ULTIMATE_IRONMAN: 'Ultimate ironman',
} as const;
