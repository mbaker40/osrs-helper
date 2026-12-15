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

/* ---------- Defence unique tabs (written by `pnpm sync:defence`, never by hand) ---------- */

export const ARMOUR_SLOTS = ['head', 'body', 'legs', 'feet', 'hands', 'shield'] as const;
export type ArmourSlot = (typeof ARMOUR_SLOTS)[number];
export const ARMOUR_CLASSES = ['melee', 'ranged', 'magic'] as const;
export type ArmourClass = (typeof ARMOUR_CLASSES)[number];

/** One wearable piece that the wiki's Defence level-up table gates behind a Defence level. */
export interface ArmourPiece {
  /** Stable slug of the wiki page name. */
  id: string;
  /** Wiki page name, which is also the item name. */
  name: string;
  /** Grand Exchange item id, null when untradeable or unmatched. Prices are never stored. */
  itemId: number | null;
  /** Infobox version the bonuses were read from ("Undamaged", "Active"), when the page has several. */
  version: string | null;
  slot: ArmourSlot;
  /** From the wiki's Melee/Ranged/Magic armour categories, else derived from the item's bonuses. */
  classes: ArmourClass[];
  classSource: 'category' | 'bonuses';
  defenceLevel: number;
  /**
   * `level-table`: the level the level-up table lists the piece or its set under.
   * `item-page`: the piece's own page states a different level from its set's, and wins.
   */
  levelSource: 'level-table' | 'item-page';
  members: boolean;
  /** Level-up table entry the piece came from, e.g. "Rune armour". Null for single items. */
  set: string | null;
  setWikiPage: string | null;
  /** The level-up table's other requirements for the entry, as plain text. Empty when none. */
  requirements: string;
  stab: number;
  slash: number;
  crush: number;
  ranged: number;
  magic: number;
  prayer: number;
}

export interface DefenceArmourSnapshot {
  skill: 'defence';
  syncedAt: string;
  sources: SnapshotSource[];
  pieces: ArmourPiece[];
}

/** A non-armour line of the Defence level-up table: a prayer or another content gate. */
export interface DefenceMilestoneRow {
  /** Stable slug, e.g. "prayer-piety". */
  id: string;
  level: number;
  kind: 'prayer' | 'other';
  title: string;
  /** Other requirements, as plain text. Empty when none. */
  detail: string;
  members: boolean;
  wikiPage: string | null;
}

export interface DefenceMilestonesSnapshot {
  skill: 'defence';
  syncedAt: string;
  sources: SnapshotSource[];
  milestones: DefenceMilestoneRow[];
}

/* ---------- Runecraft unique tabs (written by `pnpm sync:runecraft`, never by hand) ---------- */

/** One row of the Runecraft page's "Crafting runes" table. */
export interface RuneRow {
  /** Stable slug: "air-rune", "blood-rune-kourend". */
  id: string;
  /** Item name, which is also the wiki page ("Blood rune"). */
  name: string;
  /** The table's qualifier for a second row of the same rune ("Kourend"), else null. */
  variant: string | null;
  /** Grand Exchange item id. Prices are never stored. */
  itemId: number | null;
  /** Level to craft one rune per essence. */
  level: number;
  /** XP per essence. Combination runes give the lower figure at one altar, the higher at the other. */
  xpLow: number;
  xpHigh: number;
  /** The table's "Members? Craft" column. */
  members: boolean;
  /** Essence the table accepts, as linked item pages ("Rune essence", "Pure essence", "Dark essence block"). */
  essence: string[];
  /** Altars from actions.json (the recipe bucket's facilities) for this rune. */
  altars: string[];
  /**
   * Levels from the "Multiple runes" table: entry i is the level for i + 1 runes per essence, so
   * entry 0 equals `level`. A rune the table does not list has only that one entry. A level
   * above 99 is kept as written (earth runes: 104, reachable only with a boost).
   */
  multipleLevels: number[];
  /** Other items one craft consumes besides essence, from actions.json. Not netted from GP figures. */
  alsoUses: string[];
  /** The tables' footnotes for the row, as plain text. Empty when none. */
  note: string;
}

export interface RunecraftRunesSnapshot {
  skill: 'runecraft';
  syncedAt: string;
  sources: SnapshotSource[];
  /** Every essence a row names, with its Grand Exchange id (null when untradeable). */
  essences: { name: string; itemId: number | null }[];
  runes: RuneRow[];
}

/** One row of the Runecraft page's "Essence pouches" table. */
export interface EssencePouchRow {
  /** Stable tick id: "pouch-small". Saved in players' browsers. */
  id: string;
  name: string;
  /** Level to use the pouch at all. */
  level: number;
  /** Upper end of a level range in the table (colossal: 85), else null. */
  levelMax: number | null;
  /** The table's capacity: the most the pouch holds. */
  capacity: number;
  /** The table's cumulative capacity. */
  cumulativeCapacity: number;
  /**
   * Capacity steps in ascending level order; the pouch holds the last step at or below the
   * player's level. One step for a fixed pouch. For a pouch with a level range, the steps come
   * from the "Capacity" table on the pouch's own page.
   */
  capacityByLevel: { level: number; capacity: number }[];
  /**
   * True when the table's cumulative capacity equals the pouch's own capacity although earlier
   * rows exist: it is carried instead of the pouches above it, not with them (colossal).
   */
  replacesPrevious: boolean;
  /** The table's "Uses before decay", as written ("No decay", "45"). */
  usesBeforeDecay: string;
  /** The table's "Dropped or Obtained by", as plain text. */
  obtainedBy: string;
  /** The row's footnote, as plain text. Empty when none. */
  note: string;
}

export interface RunecraftPouchesSnapshot {
  skill: 'runecraft';
  syncedAt: string;
  sources: SnapshotSource[];
  pouches: EssencePouchRow[];
}

/** A drop rate as the wiki writes it: `num`/`den` per search. */
export interface DropRate {
  num: number;
  den: number;
}

/** One `{{DropsLineReward}}` line of the Rewards Guardian page. */
export interface RiftRewardRow {
  /** Stable tick id: "rift-abyssal-needle". Saved in players' browsers. */
  id: string;
  name: string;
  itemId: number | null;
  /** The `===heading===` the line sits under. */
  section: string;
  /** True when the line's section is one of the page's unique-reward sections. */
  unique: boolean;
  quantityMin: number;
  quantityMax: number;
  /** True when the quantity says "(noted)". */
  noted: boolean;
  rarity: DropRate;
  /** The line's `altrarity` (the rate once the player owns every pouch), else null. */
  altRarity: DropRate | null;
  /** The line's footnotes, as plain text. */
  notes: string[];
  /**
   * Set when a footnote states one combined rate for several lines and their rates add up to
   * it (the three dyes: "1/400 chance of receiving a dye"): at most one of the group drops per
   * search. The value is the footnote's name.
   */
  exclusiveGroup: string | null;
}

export interface RiftSection {
  name: string;
  /** The italic line under the heading, as plain text. Empty when none. */
  note: string;
  unique: boolean;
}

export interface RunecraftRiftSnapshot {
  skill: 'runecraft';
  syncedAt: string;
  sources: SnapshotSource[];
  sections: RiftSection[];
  rewards: RiftRewardRow[];
}
