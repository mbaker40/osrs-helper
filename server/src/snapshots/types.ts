/**
 * Shapes of the committed JSON snapshots under server/data/. The sync scripts write these and
 * the server reads them; nothing else may invent fields. Snapshots are derived from the OSRS
 * Wiki (CC BY-NC-SA 3.0) except guide.json and methods.json, which are researched editorial
 * data and are never overwritten by a sync.
 */

export const SKILL_IDS = [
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
  'agility',
  'herblore',
  'thieving',
  'fletching',
  'slayer',
  'farming',
  'construction',
  'hunter',
  'sailing',
] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export interface SnapshotSource {
  /** What was fetched, e.g. "recipe bucket" or "Module:Skill calc/Mining". */
  label: string;
  url: string;
}

export interface ItemQty {
  item: string;
  /** Grand Exchange item id, null when the item is untradeable or unmatched. */
  itemId: number | null;
  quantity: number;
}

export interface SkillReq {
  skill: SkillId;
  level: number;
  /** XP granted in this skill by the action (0 when it is only a requirement). */
  xp: number;
}

/** One trainable action: a recipe, a gathering node, a course lap, an activity. */
export interface SkillAction {
  /** Stable slug, unique within the skill. Used as a React key and in saved state. */
  id: string;
  name: string;
  /** Grouping from the wiki (calc `type`, or the recipe's facility/tool), e.g. "Rocks". */
  category: string;
  level: number;
  /** XP per action in this skill. Null when the wiki says it varies. */
  xp: number | null;
  members: boolean;
  /** Game ticks per action when the wiki records it. */
  ticks: number | null;
  inputs: ItemQty[];
  outputs: ItemQty[];
  tools: string[];
  facilities: string[];
  /** Requirements and XP in other skills. */
  otherSkills: SkillReq[];
  source: 'recipe' | 'calc';
  wikiPage: string;
}

export interface ActionsSnapshot {
  skill: SkillId;
  syncedAt: string;
  sources: SnapshotSource[];
  actions: SkillAction[];
}

export type TrackId = 'fast' | 'afk' | 'profit';

/** One level band of a training track. Short by design: one line of method, one of notes. */
export interface GuideStep {
  fromLevel: number;
  toLevel: number;
  method: string;
  requirements: string[];
  xpPerHourLow: number | null;
  xpPerHourHigh: number | null;
  /** Profit (positive) or cost (negative) per hour, when a source states it. */
  gpPerHour: number | null;
  /** At most one sentence. */
  notes: string;
  /** True unless the figure is quoted directly from the source. */
  estimated: boolean;
  sourceUrl: string;
}

export interface GuideSnapshot {
  skill: SkillId;
  writtenAt: string;
  tracks: Record<TrackId, GuideStep[]>;
}

/** Combat hubs: one row per training method, including cross-style ones. */
export interface CombatMethod {
  id: string;
  name: string;
  /** How the XP is earned, e.g. "Burst (defensive)", "Chinchompas (long range)". */
  style: string;
  /** Skills that gain XP, the hub's skill first. */
  trains: SkillId[];
  fromLevel: number;
  requirements: string[];
  xpPerHourLow: number | null;
  xpPerHourHigh: number | null;
  gpPerHour: number | null;
  attention: 'afk' | 'low' | 'medium' | 'high';
  notes: string;
  estimated: boolean;
  sourceUrl: string;
}

export interface MethodsSnapshot {
  skill: SkillId;
  writtenAt: string;
  methods: CombatMethod[];
}

/** Per-hub config written by the generator. */
export interface HubConfig {
  skill: SkillId;
  /** "combat" hubs show the researched method table instead of actions and calculator. */
  variant: 'standard' | 'combat';
  /** Unique tabs registered for this skill in client/src/hubs/registry.ts. */
  uniqueTabs: { id: string; label: string }[];
  wikiTrainingPage: string;
}

export interface QuestReqSkill {
  skill: SkillId;
  level: number;
  boostable: boolean;
  ironmanOnly: boolean;
}

export interface QuestSnapshotRow {
  name: string;
  wikiPage: string;
  difficulty: string | null;
  length: string | null;
  members: boolean;
  questPoints: number | null;
  skillReqs: QuestReqSkill[];
  questReqs: string[];
  xpRewards: { skill: SkillId; xp: number }[];
}

export interface QuestsSnapshot {
  syncedAt: string;
  sources: SnapshotSource[];
  quests: QuestSnapshotRow[];
}

export interface DiaryTierRow {
  /** e.g. "Ardougne". */
  area: string;
  tier: 'Easy' | 'Medium' | 'Hard' | 'Elite';
  wikiPage: string;
  skillReqs: { skill: SkillId; level: number }[];
  questReqs: string[];
}

export interface DiariesSnapshot {
  syncedAt: string;
  sources: SnapshotSource[];
  tiers: DiaryTierRow[];
}

export interface MoneyMakerRow {
  name: string;
  wikiPage: string;
  category: string | null;
  intensity: string | null;
  members: boolean;
  /** Skills the wiki files this guide under (its `skillcategory`). Empty for combat, collecting and the like. */
  skills: SkillId[];
  skillReqs: { skill: SkillId; level: number }[];
  /** Quantities per hour; GP/hr is recomputed from live prices, never stored. */
  inputs: ItemQty[];
  outputs: ItemQty[];
  /** The wiki's own GP/hr at sync time, shown only when live prices are unavailable. */
  wikiGpPerHour: number | null;
}

export interface MoneyMakersSnapshot {
  syncedAt: string;
  sources: SnapshotSource[];
  guides: MoneyMakerRow[];
}
