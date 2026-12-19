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
  /**
   * `tick` is optional and holds tick-manipulation methods (1t karambwan, 3t granite) kept out
   * of `fast`. Unlike the other tracks it may have gaps: only bands where a tick method is
   * sourced.
   */
  tracks: Record<TrackId, GuideStep[]> & { tick?: GuideStep[] };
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

/* ---------- Woodcutting unique tabs (written by `pnpm sync:woodcutting`, never by hand) ---------- */

export const AXE_GROUPS = ['standard', 'felling', 'other'] as const;
/** The Axe page's table the row is in: "Standard axes", "Felling axes" or "Other axes". */
export type AxeGroup = (typeof AXE_GROUPS)[number];

/** One row of an axe table on the Wiki's Axe page. */
export interface AxeRow {
  /** Stable slug of the item name: "rune-axe", "3rd-age-felling-axe". */
  id: string;
  /** Item name as the table links it. */
  name: string;
  group: AxeGroup;
  /** Woodcutting level to chop with the axe. */
  woodcuttingLevel: number;
  /** Attack level to wield it. Null when the cell is not a number. */
  attackLevel: number | null;
  /** The table's shop price in coins. Null for "Not sold" and for tables with no such column. */
  shopPrice: number | null;
  /** Grand Exchange item id, null when untradeable or unmatched. Prices are never stored. */
  itemId: number | null;
  wikiPage: string;
  /** The footnotes on the row's item cell (other requirements), as plain text. Empty when none. */
  note: string;
}

export interface WoodcuttingAxesSnapshot {
  skill: 'woodcutting';
  syncedAt: string;
  sources: SnapshotSource[];
  axes: AxeRow[];
}

/** One `{{StoreLine}}` of the Forestry Shop page. */
export interface ForestryRewardRow {
  /**
   * Stable slug of the line's `name` (the Wiki item name, never its `displayname`). The owned
   * tick saved in players' browsers is `forestry-<id>`.
   */
  id: string;
  /** The line's `displayname` when it has one ("Sawmill voucher (x10)"), else its `name`. */
  name: string;
  /** Anima-infused bark the shop charges (`sell`). */
  barkCost: number;
  /** The "Logs required" entries that are logs. */
  logs: ItemQty[];
  /** The "Logs required" entries that are not logs (the Lumberjack piece a Forestry piece upgrades). */
  items: ItemQty[];
  /** The "Materials needed to craft" entries that name an item and a quantity. */
  materials: ItemQty[];
  /** "Materials needed to craft" entries that are free text ("A high-tier herb (Avantoe or higher)"). */
  materialNotes: string[];
  skillReqs: { skill: SkillId; level: number }[];
  members: boolean;
  /** Grand Exchange item id of the reward, null when untradeable or unmatched. */
  itemId: number | null;
  /** The line's `name`. */
  wikiPage: string;
}

export interface WoodcuttingForestrySnapshot {
  skill: 'woodcutting';
  syncedAt: string;
  sources: SnapshotSource[];
  rewards: ForestryRewardRow[];
}

/** One distinct tree in the skill's actions.json: an action that gives XP and exactly one item. */
export interface TreeRow {
  /** The id of the action the row was taken from. */
  id: string;
  name: string;
  level: number;
  /** XP per item cut. */
  xp: number;
  members: boolean;
  /** The item one cut gives ("Yew logs"). */
  item: string;
  itemId: number | null;
  wikiPage: string;
}

export interface WoodcuttingTreesSnapshot {
  skill: 'woodcutting';
  syncedAt: string;
  sources: SnapshotSource[];
  trees: TreeRow[];
}

/* ---------- Hunter unique tabs (written by `pnpm sync:hunter`, never by hand) ---------- */

/** One tier of Hunters' Rumours. Its level cannot be boosted. */
export interface RumourTierRow {
  /** "novice", "adept", "expert" or "master". */
  id: string;
  name: string;
  level: number;
  /** Quest the tier also needs, from the table's footnote. Null when it has none. */
  quest: string | null;
}

export interface GuildHunterRow {
  /** Slug of the name: "guild-hunter-cervus". */
  id: string;
  name: string;
  /** Id of the tier the hunter gives rumours of. */
  tier: string;
  wikiPage: string;
}

/** One row of the rumour creature table. */
export interface RumourCreatureRow {
  id: string;
  name: string;
  /** Hunter level to catch it, as the rumour table gives it (moths: the barehanded level). */
  level: number;
  /** Footnote on the level: other requirements. Empty when none. */
  note: string;
  /** `note` is the location's own footnote, empty when none. */
  locations: { name: string; note: string }[];
  method: string;
  /** Row of `dropRates` for the method. */
  dropRateId: string;
  /** Ids of the guild hunters who assign it. */
  assignedBy: string[];
  wikiPage: string;
}

/**
 * Rare creature part rates for one hunting method. Every rate is "1 in N". The outfit is the
 * guild hunter outfit; adjusted rates include the pity threshold.
 */
export interface RumourDropRateRow {
  id: string;
  method: string;
  oneIn: number;
  pity: number;
  pityWithOutfit: number;
  adjustedOneIn: number;
  adjustedOneInWithOutfit: number;
}

export interface HunterRumoursSnapshot {
  skill: 'hunter';
  syncedAt: string;
  sources: SnapshotSource[];
  tiers: RumourTierRow[];
  hunters: GuildHunterRow[];
  creatures: RumourCreatureRow[];
  dropRates: RumourDropRateRow[];
}

/** One row of the bird house table. XP per hour is the Wiki's "effective" (active time) rate. */
export interface BirdhouseTierRow {
  /** Slug of the tier name: "regular", "oak". */
  id: string;
  name: string;
  /** Crafting level and XP to make one house. */
  craftingLevel: number;
  craftingXp: number;
  /** Hunter level to place one, and XP for emptying it. */
  hunterLevel: number;
  hunterXp: number;
  craftingXpPerRun: number;
  hunterXpPerRun: number;
  craftingXpPerHour: number;
  hunterXpPerHour: number;
  /**
   * The table's "# to goal": houses and runs until the next tier (99 for the last). The figures
   * match the Hunter XP between the tiers' Crafting levels (5 to 15), not their Hunter levels
   * (5 to 14), so the Bird houses tab works out its own runs instead of showing these.
   */
  housesToGoal: number;
  runsToGoal: number;
  /** The log one house is made from, from the house's own recipe. */
  log: string;
  logItemId: number | null;
  wikiPage: string;
}

export interface HunterBirdhousesSnapshot {
  skill: 'hunter';
  syncedAt: string;
  sources: SnapshotSource[];
  housesPerRun: number;
  /** Minutes a house takes to fill, so the shortest time between runs. */
  fillMinutes: number;
  /** Seconds of play per run the effective XP/hour assumes. Null when the footnote gives none. */
  runSeconds: number | null;
  /** The footnotes on the table's headers. */
  notes: {
    craftingLevel: string;
    hunterLevel: string;
    xpPerRun: string;
    effectiveXpPerHour: string;
    toGoal: string;
  };
  tiers: BirdhouseTierRow[];
}

/** One creature in one area of the Hunter page's "Hunter areas" table. */
export interface HunterAreaRow {
  /** Slug of guide, area and creature. */
  id: string;
  /** "Hunter guide's name": the in-game skill guide's section ("Jungle"). */
  guide: string;
  area: string;
  areaPage: string;
  level: number;
  creature: string;
  creaturePage: string;
}

export interface HunterAreasSnapshot {
  skill: 'hunter';
  syncedAt: string;
  sources: SnapshotSource[];
  rows: HunterAreaRow[];
}

/* ---------- Agility unique tabs (written by `pnpm sync:agility`, never by hand) ---------- */

/** One row of the "Marks of grace per hour" table for a course. */
export interface MarksRate {
  /** What the rate needs: "hard diary", "high-intensity". Null for the course's ordinary rate. */
  variant: string | null;
  low: number;
  high: number;
  /** True when the Wiki marks the figure "(approx.)". */
  approximate: boolean;
  /**
   * True when the row's footnote says the rate stays the same at every Agility level. The table
   * assumes every other rate is for a player less than 20 levels above the course's requirement.
   */
  constant: boolean;
  /** The row's other footnotes as plain text. Empty when none. */
  note: string;
}

/** One row of the "Full list" table on the Wiki's Agility page. */
export interface CourseRow {
  /** Slug of the course name, with the level added when two rows share a name. Not a saved tick. */
  id: string;
  name: string;
  level: number;
  /** "Rooftop Agility Course", "Regular Course", "Advanced Course" or "Special Course". */
  category: string;
  /** Highest possible XP per hour, assuming perfect laps. Equal when the Wiki gives one figure. */
  xpPerHourLow: number | null;
  xpPerHourHigh: number | null;
  /** Items the course gives ("Mark of Grace"). Empty for "None". */
  rewards: string[];
  rewardNote: string;
  note: string;
  /** Empty when the marks table has no row for the course. */
  marks: MarksRate[];
  wikiPage: string;
}

export interface AgilityCoursesSnapshot {
  skill: 'agility';
  syncedAt: string;
  sources: SnapshotSource[];
  courses: CourseRow[];
}

/** One way to use a shortcut: every skill level in `reqs` is needed. */
export interface ShortcutRequirement {
  /** "grapple" or "barehanded". Null when the shortcut has only one way. */
  label: string | null;
  reqs: { skill: SkillId; level: number }[];
}

/** One row of the Wiki's "List of shortcuts" table. */
export interface ShortcutRow {
  /** Slug of the page and lowest Agility level, numbered when both repeat. Not a saved tick. */
  id: string;
  name: string;
  location: string;
  note: string;
  /** Any one of these is enough. Never empty. */
  requirements: ShortcutRequirement[];
  /** XP for one success. Null when the Wiki gives none. */
  xp: number | null;
  /** XP on a failure, when the Wiki gives it. */
  xpOnFailure: number | null;
  /** The cell itself when `xp` is worked out from it ("5 × 2"). Empty otherwise. */
  xpText: string;
  wikiPage: string;
}

export interface AgilityShortcutsSnapshot {
  skill: 'agility';
  syncedAt: string;
  sources: SnapshotSource[];
  shortcuts: ShortcutRow[];
}

/** One row of the "Reward shop" table on the Wiki's Hallowed Sepulchre page. */
export interface SepulchreRewardRow {
  /**
   * Stable slug of the Wiki item name. The owned tick saved in players' browsers is
   * `sepulchre-<id>`.
   */
  id: string;
  name: string;
  /** Hallowed marks for one. */
  cost: number;
  description: string;
  /** Grand Exchange item id, null when untradeable or unmatched. Prices are never stored. */
  itemId: number | null;
  wikiPage: string;
}

export interface AgilitySepulchreSnapshot {
  skill: 'agility';
  syncedAt: string;
  sources: SnapshotSource[];
  rewards: SepulchreRewardRow[];
}

/* ---------- Smithing unique tabs (written by `pnpm sync:smithing`, never by hand) ---------- */

/** "2,900–3,400" on the Wiki: a steady pace and a fast one. */
export interface SmithingRange {
  low: number;
  high: number;
}

/** One bar the Blast Furnace makes, from its Blast Furnace recipe in actions.json. */
export interface SmithingFurnaceBarRow {
  /** Slug of the bar: "steel-bar". */
  id: string;
  name: string;
  itemId: number | null;
  level: number;
  xp: number;
  /** Ore and coal for one bar, at the furnace's halved coal. */
  inputs: ItemQty[];
  wikiPage: string;
}

/** One row of the Blast Furnace page's "Experience rates" table. */
export interface SmithingFurnaceRateRow {
  /** Slug of the row's name: "steel", "gold-gauntlets", "mithril-hybrid". */
  id: string;
  name: string;
  level: number;
  /** For a hybrid, the average over its bars, worked out from them. */
  xpPerBar: number;
  /** Item behind the row's XP: "Goldsmith gauntlets", "Smithing cape". Null when none. */
  needs: string | null;
  /** The row's footnotes. Empty when none. */
  note: string;
  coalBagHelps: boolean;
  /** Hybrids: there is no rate without a coal bag. */
  coalBagRequired: boolean;
  /** Bars made per hour. A hybrid has two entries. */
  products: {
    barId: string;
    perHour: SmithingRange | null;
    /** Equal to `perHour` when the coal bag makes no difference. */
    perHourCoalBag: SmithingRange;
  }[];
  xpPerHour: SmithingRange | null;
  xpPerHourCoalBag: SmithingRange;
}

export interface SmithingBlastFurnaceSnapshot {
  skill: 'smithing';
  syncedAt: string;
  sources: SnapshotSource[];
  fees: {
    /** Coins an hour into the coffer on a Blast Furnace world. */
    cofferPerHour: number;
    /** Paid to the foreman every `foremanMinutes`, until `foremanFreeLevel`. */
    foremanFee: number;
    /** The same with a Ring of Charos(a). */
    foremanFeeCharos: number;
    foremanMinutes: number;
    foremanFreeLevel: number;
  };
  bars: SmithingFurnaceBarRow[];
  rates: SmithingFurnaceRateRow[];
}

export type SmithingMouldType = 'Forte' | 'Blade' | 'Tip';

/** One mould from the Giants' Foundry page's default or purchasable table. */
export interface SmithingMouldRow {
  /** Slug of the name. A purchasable mould's tick is `foundry-<id>`. */
  id: string;
  name: string;
  type: SmithingMouldType;
  level: number;
  /** Foundry Reputation. Null for a default mould, which is free. */
  cost: number | null;
  /** Score for each commission word; 0 when the mould does not suit it. */
  broad: number;
  narrow: number;
  heavy: number;
  light: number;
  spiked: number;
  flat: number;
}

export interface SmithingFoundryRewardRow {
  /** Slug of the Wiki item name. The tick is `foundry-<id>`. */
  id: string;
  name: string;
  /** Foundry Reputation for one. */
  cost: number;
  /** The row's footnote. Empty when none. */
  note: string;
  itemId: number | null;
  wikiPage: string;
}

export interface SmithingFoundrySnapshot {
  skill: 'smithing';
  syncedAt: string;
  sources: SnapshotSource[];
  moulds: SmithingMouldRow[];
  rewards: SmithingFoundryRewardRow[];
}

/** One row of a metal's table on the Smithing page, joined to its recipe in actions.json. */
export interface SmithingItemRow {
  /** The action's id. */
  id: string;
  name: string;
  level: number;
  /** Bars for one go. */
  bars: number;
  xp: number;
  /** Items made in one go: 15 nails, 10 dart tips. */
  quantity: number;
  itemId: number | null;
  /** Bars and anything else used up, such as the log in a spear. */
  inputs: ItemQty[];
  /** "Anvil", "Barbarian anvil" or "Furnace". */
  facility: string;
  /** The row's footnote: a quest or miniquest it needs. Empty when none. */
  note: string;
  members: boolean;
  wikiPage: string;
}

export interface SmithingMetalRow {
  /** Slug of the page's heading: "adamant". */
  id: string;
  name: string;
  bar: string;
  barItemId: number | null;
  items: SmithingItemRow[];
}

export interface SmithingSmithablesSnapshot {
  skill: 'smithing';
  syncedAt: string;
  sources: SnapshotSource[];
  metals: SmithingMetalRow[];
}

/* ---------- Cooking unique tabs (written by `pnpm sync:cooking`, never by hand) ---------- */

/** A way to cook, as a column of the Wiki's burn level tables. */
export type BurnMethod =
  | 'fire'
  | 'range'
  /** The Lumbridge Castle range. */
  | 'lumbridge'
  /** The Hosidius Kitchen. */
  | 'hosidius_5'
  /** The Hosidius Kitchen with the elite Kourend & Kebos Diary. */
  | 'hosidius_10'
  /** Cooking gauntlets at a fire or normal range. */
  | 'gauntlets'
  | 'gauntlets_hosidius_5'
  | 'gauntlets_hosidius_10'
  /** The Ruins of Camdozaal's Preparation Table, without and with its buff. */
  | 'preparation'
  | 'preparation_buff';

export interface BurnPoint {
  method: BurnMethod;
  /**
   * `stops`: never burns from `level` on. `never`: can still burn at 99 (a dash on the Wiki).
   * `na`: N/A on the Wiki. `unknown`: "?" on the Wiki. A method the Wiki's table for the food
   * does not have is left out of `burn`.
   */
  status: 'stops' | 'never' | 'na' | 'unknown';
  /** Set only for `stops`. */
  level: number | null;
}

/** One food from the tables under "Food types" on the Wiki's Cooking/Burn level page. */
export interface BurnLevelRow {
  /** Slug of the Wiki page. Not a saved tick. */
  id: string;
  name: string;
  /** From actions.json. Null when no action makes the food, or its levels are ambiguous. */
  cookingLevel: number | null;
  members: boolean;
  burn: BurnPoint[];
  /** Set when two of the Wiki's tables give different levels. */
  note: string;
  wikiPage: string;
}

export interface CookingBurnLevelsSnapshot {
  skill: 'cooking';
  syncedAt: string;
  sources: SnapshotSource[];
  foods: BurnLevelRow[];
}

export type FoodGroup = 'popular' | 'blighted' | 'niche';

/** One row of the Wiki's Food page. */
export interface HealingFoodRow {
  /** Slug of the Wiki page. Not a saved tick. */
  id: string;
  name: string;
  group: FoodGroup;
  /** Total hitpoints for the whole item, every bite included. Null when only `healsText` is clear. */
  healsLow: number | null;
  healsHigh: number | null;
  /** The Wiki's own wording: "4 × 3", "9 + 8", "3 to 22". */
  healsText: string;
  /** True when the amount depends on the player's Hitpoints level. */
  healsScale: boolean;
  cookingLevel: number | null;
  /** Every level the Wiki lists, gathering skills included. */
  skillReqs: { skill: SkillId; level: number }[];
  /** The Wiki's wording when the requirement is not a plain list of levels. */
  requirementText: string;
  members: boolean;
  /** Grand Exchange item id, null when untradeable or unmatched. Prices are never stored. */
  itemId: number | null;
  wikiPage: string;
}

export interface CookingFoodSnapshot {
  skill: 'cooking';
  syncedAt: string;
  sources: SnapshotSource[];
  foods: HealingFoodRow[];
}

/* ---------- Fishing unique tabs (written by `pnpm sync:fishing`, never by hand) ---------- */

/** One thing a fishing spot gives. */
export interface FishingSpotCatch {
  name: string;
  /** The Wiki's qualifier: "net", "lure with stripy feathers". Empty when none. */
  note: string;
  /** False for boots, caskets and everything else that is not a fish. */
  fish: boolean;
  /** Every level it needs, Fishing first. Empty when the Wiki gives no level. */
  reqs: { skill: SkillId; level: number }[];
}

/** One row of a table on the Wiki's Fishing spots page. */
export interface FishingSpotRow {
  /** Slug of the spot's page. Not a saved tick. */
  id: string;
  /** The spot as the table words it: "Net (small)/Bait". */
  name: string;
  kind: 'land' | 'boat';
  /** True for the rows of the "Untradeable catch" table. */
  untradeable: boolean;
  /** One entry per way to fish the spot. */
  tools: string[];
  catches: FishingSpotCatch[];
  /** `members` is null for boat spots, whose table has no free-to-play marks. */
  locations: { name: string; members: boolean | null }[];
  /** Which boats can fish it. Empty for land spots. */
  boats: string[];
  /** Quests or miniquests named in the infobox of the spot's own page. */
  quests: string[];
  wikiPage: string;
}

export interface FishingSpotsSnapshot {
  skill: 'fishing';
  syncedAt: string;
  sources: SnapshotSource[];
  spots: FishingSpotRow[];
}

export type TemporossHarpoon = 'regular' | 'dragon' | 'infernal' | 'crystal';

/** One row of an "Experience rates" table. Null where the Wiki says the harpoon does not apply. */
export interface TemporossRateRow {
  cooking: boolean;
  level: number;
  xpPerHour: Record<TemporossHarpoon, number | null>;
  /** Footnotes on the row's figures. */
  note: string;
}

export interface TemporossRewardRow {
  /** Stable slug of the Wiki item name. The owned tick is `tempoross-<id>`. */
  id: string;
  name: string;
  quantityMin: number;
  quantityMax: number;
  rarity: DropRate;
  /** True for one-off rewards that are worth ticking; false for stackable loot and caskets. */
  collectable: boolean;
  notes: string[];
  itemId: number | null;
  wikiPage: string;
}

export interface FishingTemporossSnapshot {
  skill: 'fishing';
  syncedAt: string;
  sources: SnapshotSource[];
  /** Reward points per activity. `per` is "raw fish" in "20 per raw fish", empty for a flat award. */
  points: { activity: string; skill: SkillId | null; points: number; per: string }[];
  /** XP for one action at every level the Wiki's formulas cover, worked out by the sync. */
  xpPerAction: { level: number; catching: number; loading: number; spiritPool: number }[];
  rates: TemporossRateRow[];
  /** One permit at `firstPoints`, then one more for every `stepPoints`, up to `maxPoints` a game. */
  permits: { firstPoints: number; stepPoints: number; maxPoints: number };
  rewards: TemporossRewardRow[];
}

/** One row of the table on the Wiki's Fish page. */
export interface FishRow {
  /** Slug of the raw item's page. Not a saved tick. */
  id: string;
  name: string;
  level: number;
  /** Null when the XP varies. */
  xp: number | null;
  /** Level to cook, cut or prepare it. Null when nothing is made from it. */
  cookingLevel: number | null;
  /** The Wiki's word for the step: "cooked", "cut", "prepared", "smashed". Null when none. */
  process: string | null;
  /** What it turns into: "Shrimps". Null when none. */
  product: string | null;
  caughtWith: string[];
  members: boolean;
  itemId: number | null;
  /** Grand Exchange id of the cooked fish. Null unless `process` is "cooked". */
  cookedItemId: number | null;
  wikiPage: string;
}

export interface FishingFishSnapshot {
  skill: 'fishing';
  syncedAt: string;
  sources: SnapshotSource[];
  fish: FishRow[];
}

/* ---------- Firemaking unique tabs (written by `pnpm sync:firemaking`, never by hand) ---------- */

export type WintertodtActionId =
  | 'light-brazier'
  | 'cut-root'
  | 'feed-root'
  | 'fletch-root'
  | 'feed-kindling'
  | 'fix-brazier'
  | 'make-potion'
  | 'heal-pyromancer'
  | 'win';

/** One thing a player does at the Wintertodt, joined from the page's points and XP tables. */
export interface WintertodtActionRow {
  id: WintertodtActionId;
  name: string;
  /** Skill that gains XP. Null when the XP table has no row for the action. */
  skill: SkillId | null;
  /** XP is this times the player's level in `skill`. */
  multiplier: number | null;
  /** Null when the points table has no row for the action. */
  points: number | null;
}

/** A unique item from the reward cart that a player keeps. */
export interface WintertodtUniqueRow {
  /** Stable slug of the Wiki item name. The owned tick in players' browsers is `wintertodt-<id>`. */
  id: string;
  name: string;
  /** Chance per search is 1 in this, counting the earlier rolls that must fail first. */
  oneIn: number;
  /** The roll's name when several items share it ("Pyromancer outfit"). */
  sharedRoll: string | null;
  wikiPage: string;
}

export interface FiremakingWintertodtSnapshot {
  skill: 'firemaking';
  syncedAt: string;
  sources: SnapshotSource[];
  /** Firemaking level needed to take part. */
  level: number;
  /** Points that give certain reward rolls, lowest first. The first is the least for any reward. */
  thresholds: { points: number; rolls: number }[];
  actions: WintertodtActionRow[];
  uniques: WintertodtUniqueRow[];
}

/** One row of the "Creating pyre logs" table. */
export interface PyreLogRow {
  /** Slug of the Wiki item name, e.g. "oak-pyre-logs". Not a saved tick. */
  id: string;
  name: string;
  /** Firemaking level to burn it. */
  level: number;
  /** Firemaking XP for one cremation. */
  xp: number;
  /** The page's own figure with the Elite Morytania Diary. Not always exactly 1.5 times `xp`. */
  xpWithDiary: number;
  oilDoses: number;
  itemId: number | null;
  /** The plain log and the sacred oil vial it is made from. */
  log: string;
  logItemId: number | null;
  oil: string;
  oilItemId: number | null;
  wikiPage: string;
}

export interface ShadeKeyRow {
  /** "Bronze". */
  metal: string;
  /** Trim colours, worst loot first: "Red", "Brown". */
  colours: string[];
  /** Percent chance of a key of this metal from one cremation. */
  chance: number;
}

export interface ShadeRemainsRow {
  /** Slug of the Wiki item name, e.g. "loar-remains". Not a saved tick. */
  id: string;
  name: string;
  itemId: number | null;
  shade: string;
  combatLevel: number;
  /** Key that opens the shade's part of the catacombs. Null when none is needed. */
  keyNeeded: string | null;
  coinsLow: number;
  coinsHigh: number;
  keys: ShadeKeyRow[];
  wikiPage: string;
}

/** Prayer XP for one allowed pair of pyre log and remains. */
export interface CremationRow {
  logId: string;
  remainsId: string;
  prayerXp: number;
  /** With the Hard Morytania Diary. */
  prayerXpWithDiary: number;
}

export interface FiremakingShadesSnapshot {
  skill: 'firemaking';
  syncedAt: string;
  sources: SnapshotSource[];
  quest: string;
  /** Percent chance of coins instead of a key. */
  coinChance: number;
  logs: PyreLogRow[];
  /** Lowest tier first. */
  remains: ShadeRemainsRow[];
  cremations: CremationRow[];
}

/** One row of the Firemaking page's "List of combustible logs". */
export interface BurnableLogRow {
  /** Slug of the Wiki item name. Not a saved tick. */
  id: string;
  name: string;
  level: number;
  xp: number;
  itemId: number | null;
  /** XP/hr on a Forester's Campfire. Null when its table has no row for the log. */
  campfireXpPerHourLow: number | null;
  campfireXpPerHourHigh: number | null;
  wikiPage: string;
}

export interface FiremakingLogsSnapshot {
  skill: 'firemaking';
  syncedAt: string;
  sources: SnapshotSource[];
  /** Logs an hour on a campfire: with little effort, and tended at once each time. */
  campfireLogsPerHourLow: number;
  campfireLogsPerHourHigh: number;
  logs: BurnableLogRow[];
}

/* ---------- Construction unique tabs (written by `pnpm sync:construction`, never by hand) ---------- */

/** One Mahogany Homes contract tier. Quantities and XP are the Wiki's averages per contract. */
export interface ConstructionContractTierRow {
  /** "beginner", "novice", "adept" or "expert". */
  id: string;
  name: string;
  level: number;
  /** Carpenter points for one contract. */
  points: number;
  /** XP given on completion, before the XP for building and repairing. */
  completionXp: number;
  plank: string;
  plankItemId: number | null;
  avgPlanks: number;
  avgBars: number;
  /** All the XP from an average contract, completion included. */
  avgXp: number;
  avgXpWithOutfit: number;
  xpPerHourLow: number;
  xpPerHourHigh: number;
  sackXpPerHourLow: number;
  sackXpPerHourHigh: number;
}

/** One `{{StoreLine}}` of the Mahogany Homes "Stock" table. */
export interface ConstructionContractRewardRow {
  /**
   * Stable slug of the Wiki item name. The owned tick saved in players' browsers is
   * `mahogany-homes-<id>`.
   */
  id: string;
  name: string;
  /** Carpenter points for one. */
  cost: number;
  description: string;
  wikiPage: string;
}

export interface ConstructionHomesSnapshot {
  skill: 'construction';
  syncedAt: string;
  sources: SnapshotSource[];
  /** The bar that repairs use. */
  bar: string;
  barItemId: number | null;
  tiers: ConstructionContractTierRow[];
  rewards: ConstructionContractRewardRow[];
}

/** One row of a "Notable milestones" table on the Wiki's Construction page. */
export interface ConstructionMilestoneRow {
  /**
   * Stable slug of the canonical Wiki page name; a name that an earlier section already has
   * gets its own section added. The built tick saved in players' browsers is `milestones-<id>`.
   */
  id: string;
  name: string;
  level: number;
  /** Lowest Construction level the Wiki says boosts can start from. Null when it gives none. */
  boostedLevel: number | null;
  /** Which boosts that takes, in the Wiki's words. */
  boostNote: string;
  /** Other skill levels needed. */
  otherReqs: { skill: SkillId; level: number }[];
  /** "Superior garden (Teleport space)". Null for a room itself and for boat parts. */
  room: string | null;
  /** XP for building it, when the table has that column. */
  xp: number | null;
  /** What it gives, one entry per bullet. Never empty. */
  gives: string[];
  /** Materials, or a room's cost in coins. Empty when the table lists none. */
  materials: string[];
  wikiPage: string;
}

export interface ConstructionMilestoneSection {
  /** Slug of the heading: "rooms", "teleports", "pool", "spellbook-altar", "shipbuilding". */
  id: string;
  name: string;
  /** The Wiki's heading for the `gives` column: "Uses", "Restores". */
  givesLabel: string;
  rows: ConstructionMilestoneRow[];
}

export interface ConstructionMilestonesSnapshot {
  skill: 'construction';
  syncedAt: string;
  sources: SnapshotSource[];
  sections: ConstructionMilestoneSection[];
}

/** One plank and what a sawmill and the Plank Make spell charge for it. */
export interface ConstructionPlankRow {
  id: string;
  name: string;
  itemId: number | null;
  log: string;
  logItemId: number | null;
  /** Coins per plank at a sawmill. */
  sawmillFee: number;
  /** Coins per plank taken by the spell, before runes. */
  plankMakeFee: number;
  wikiPage: string;
}

export interface ConstructionPlankMake {
  magicLevel: number;
  quest: string;
  /** Runes for one cast, which makes one plank. */
  runes: ItemQty[];
}

/** One row of the "Types of servants" table. Costs per trip are worked out from `wage`. */
export interface ConstructionServantRow {
  id: string;
  name: string;
  level: number;
  /** Coins for each payment, which covers `tripsPerPayment` trips. */
  wage: number;
  food: string;
  /** Takes logs to the sawmill. */
  sawmill: boolean;
  /** Items per trip. */
  capacity: number;
  tripTicks: number;
  tripSeconds: number;
  wikiPage: string;
}

export interface ConstructionPlanksSnapshot {
  skill: 'construction';
  syncedAt: string;
  sources: SnapshotSource[];
  planks: ConstructionPlankRow[];
  plankMake: ConstructionPlankMake;
  tripsPerPayment: number;
  servants: ConstructionServantRow[];
}

/* ---------- Shared gear tab (written by `pnpm sync:gear`, never by hand) ---------- */

/** Skills whose hub shows the gear tab. */
export const GEAR_SKILLS = ['strength', 'ranged', 'magic'] as const;
export type GearSkill = (typeof GEAR_SKILLS)[number];

/** Equipment slots as the Wiki names them. `2h` fills the weapon and shield slots. */
export const GEAR_SLOTS = [
  'weapon',
  '2h',
  'shield',
  'ammo',
  'head',
  'neck',
  'cape',
  'body',
  'legs',
  'hands',
  'feet',
  'ring',
] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];

export interface GearBonuses {
  stab: number;
  slash: number;
  crush: number;
  ranged: number;
  magic: number;
  strength: number;
  rangedStrength: number;
  /** Magic damage in percent. Can be a fraction (seers ring (i): 0.5). */
  magicDamage: number;
}

/** What the Wiki's level-up tables say an item needs to be worn. */
export interface GearRequirements {
  skills: { skill: SkillId; level: number }[];
  /** Quest names as in shared/quests.json, with " (partial)" when only part is needed. */
  quests: string[];
  /** Anything else, as plain text ("Combat level 40"). */
  other: string[];
}

export interface GearItem extends GearBonuses {
  /** Slug of the Wiki page name. Not a saved tick. */
  id: string;
  name: string;
  wikiPage: string;
  /** Infobox version the bonuses belong to. Null when every usable version has the same ones. */
  version: string | null;
  slot: GearSlot;
  /** Hubs that list the item. */
  skills: GearSkill[];
  members: boolean;
  /** Ticks between attacks. Null for anything but weapons, and when the Wiki has no figure. */
  speed: number | null;
  /** Null when no level-up table lists the item: unknown, not "no requirements". */
  requirements: GearRequirements | null;
  /** GE id and name of the item or of its tradeable version. Null when none is on the GE. */
  itemId: number | null;
  itemName: string | null;
  /** Other items with the same bonuses whose names extend this one ("Dragon boots (g)"). */
  variants: string[];
}

export interface GearSnapshot {
  syncedAt: string;
  sources: SnapshotSource[];
  /** Items kept per hub, slot, level tier and bonus. */
  perTier: number;
  /** The same for items whose requirements are unknown, which form one tier. */
  perUnknownTier: number;
  items: GearItem[];
}

/* ---------- Strength unique tab (written by `pnpm sync:strength`, never by hand) ---------- */

/** A temporary Strength boost: flat + floor(level × percent / 100), from the unboosted level. */
export interface StrengthBoostRow {
  id: string;
  name: string;
  wikiPage: string;
  flat: number;
  percent: number;
  /** Minigame or raid the boost is limited to. */
  area: string | null;
  /** Other items with the same formula and area. */
  alsoFrom: string[];
}

export interface StrengthPrayerRow {
  id: string;
  name: string;
  wikiPage: string;
  /** Prayer level. */
  level: number;
  /** Multiplier in percent: 123 for ×1.23. */
  percent: number;
  /** Least levels the prayer adds. Only Burst of Strength has one. */
  minimumBoost: number;
  members: boolean;
}

export interface StrengthStyleRow {
  id: string;
  name: string;
  bonus: number;
}

/** A multiplier applied to the floored base hit. A fraction, because 7/6 has no exact decimal. */
export interface StrengthEffectRow {
  id: string;
  name: string;
  kind: 'special' | 'passive';
  numerator: number;
  denominator: number;
  /** Hits the attack makes, each with this maximum. */
  hits: number;
}

/** skills/strength/max-hit.json */
export interface StrengthMaxHitSnapshot {
  skill: 'strength';
  syncedAt: string;
  sources: SnapshotSource[];
  /** Most damage one hit can do. */
  damageCap: number;
  /** Void melee armour's multiplier in percent: 110. */
  voidPercent: number;
  boosts: StrengthBoostRow[];
  /**
   * Dragon battleaxe special: `flat` + floor(sum of floor(level × drainPercent / 100) over
   * `drainSkills` × `sharePercent` / 100).
   */
  battleaxe: { flat: number; drainPercent: number; sharePercent: number; drainSkills: SkillId[] };
  prayers: StrengthPrayerRow[];
  styles: StrengthStyleRow[];
  effects: StrengthEffectRow[];
  /** Effects on the page whose multiplier depends on something else, so they are not offered. */
  variableEffects: string[];
}

/* ---------- Ranged unique tabs (written by `pnpm sync:ranged`, never by hand) ---------- */

export const RANGED_AMMO_KINDS = ['arrow', 'bolt', 'dart', 'javelin', 'tar', 'cannonball'] as const;
export type RangedAmmoKind = (typeof RANGED_AMMO_KINDS)[number];

/** One row of the Wiki's Ammunition page. */
export interface RangedAmmoRow {
  /** Slug of the item name. Not a saved tick. */
  id: string;
  name: string;
  kind: RangedAmmoKind;
  /** The Ranged level of the weapon it needs. Null when the Wiki gives none. */
  level: number | null;
  /** Other levels it needs, e.g. Slayer 55 for broad bolts. */
  skillReqs: { skill: SkillId; level: number }[];
  /** Ranged strength from the item's own bonuses. Null for cannonballs and fire arrows. */
  rangedStrength: number | null;
  /** Ranged attack from the item's own bonuses; null when it has none listed. */
  rangedAttack: number | null;
  /** Cannonballs only: they have a fixed max hit instead of Ranged strength. */
  maxHit: number | null;
  /** Can be thrown by hand. */
  thrown: boolean;
  /** Weapons that fire it, by level. Empty when the Wiki's tables name none. */
  weapons: string[];
  /** True when Ava's devices recover it, false when the Wiki says it is lost, else null. */
  recoverable: boolean | null;
  /** The Wiki's own note, e.g. the one weapon or place it works in. */
  note: string;
  itemId: number | null;
  wikiPage: string;
}

/** A weapon that fires at least one row of the ammunition table. */
export interface RangedWeaponRow {
  name: string;
  /** The Wiki page whose table lists it. Ballistae are on the crossbow page. */
  type: 'bow' | 'crossbow' | 'blowpipe' | 'salamander';
  level: number;
  wikiPage: string;
}

/** An enchanted bolt effect. A chance is a percentage, or null when the Wiki says N/A. */
export interface RangedBoltEffectRow {
  /** Slug of the effect name. Not a saved tick. */
  id: string;
  effect: string;
  description: string;
  /** Magic level to enchant the bolts. */
  magicLevel: number;
  chancePvm: number | null;
  chancePvp: number | null;
  /** With the hard Kandarin Diary. */
  chancePvmDiary: number | null;
  chancePvpDiary: number | null;
  /** True when the effect is rolled before accuracy, so it always hits. */
  bypassesAccuracy: boolean;
  bolts: { name: string; rangedStrength: number; itemId: number | null; wikiPage: string }[];
}

/** One of Ava's devices. */
export interface RangedRecoveryRow {
  name: string;
  level: number;
  /** Percentage of fired ammunition it brings back. */
  recoveryRate: number;
  /** Average uses of one piece of ammunition. */
  uses: number;
  wikiPage: string;
}

export interface RangedAmmunitionSnapshot {
  skill: 'ranged';
  syncedAt: string;
  sources: SnapshotSource[];
  ammunition: RangedAmmoRow[];
  weapons: RangedWeaponRow[];
  enchantedBolts: RangedBoltEffectRow[];
  recovery: RangedRecoveryRow[];
}

/* ---------- Prayer unique tabs (written by `pnpm sync:prayer`, never by hand) ---------- */

export type PrayerMethodId =
  | 'bury'
  | 'gilded-altar'
  | 'chaos-altar'
  | 'libation-bowl'
  | 'libation-bowl-sunfire'
  | 'ectofuntus'
  | 'sacred-bone-burner'
  | 'sinister-offering'
  | 'demonic-offering';

/** One way of turning bones or ashes into Prayer XP. */
export interface PrayerMethodRow {
  id: PrayerMethodId;
  name: string;
  /** Prayer level the place itself needs. A bone can need more (superior dragon bones). */
  prayerLevel: number;
  /** For the two spells. */
  magicLevel: number | null;
  quest: string | null;
  /** Bones used up in an hour by the Wiki's rate. Null when no page gives one. */
  bonesPerHour: number | null;
  /** Coins to unnote one bone beside the altar. Null where the Wiki names nobody who does. */
  unnoteFee: number | null;
  unnoteNpc: string | null;
  /** Things used up with the bones: `quantity` of each for every `batchSize` bones or shards. */
  inputs: ItemQty[];
  batchSize: number;
  batchUnit: 'bone' | 'shard';
  /** Wilderness level of the place, when it is in the Wilderness. */
  wildernessLevel: number | null;
  wikiPage: string;
}

/** One kind of bones or demonic ashes. */
export interface PrayerRemainsRow {
  /** Stable slug of the Wiki page name. */
  id: string;
  name: string;
  /** Null when it cannot be bought on the Grand Exchange. */
  itemId: number | null;
  kind: 'bones' | 'ashes';
  /** Prayer level needed to use it at all. */
  level: number;
  /** XP for burying or scattering one. */
  baseXp: number;
  /** Blessed bone shards from one. Null when it cannot be blessed. */
  shards: number | null;
  /** XP for one by each method that takes it. The Chaos altar's is the Wiki's average per bone. */
  xp: { method: PrayerMethodId; xp: number }[];
  wikiPage: string;
}

export interface PrayerBonesSnapshot {
  skill: 'prayer';
  syncedAt: string;
  sources: SnapshotSource[];
  methods: PrayerMethodRow[];
  remains: PrayerRemainsRow[];
}

/** What has to be done or used before a prayer works, besides the level. */
export interface PrayerUnlockRow {
  /** The scroll or horn, or the activity to complete. */
  name: string;
  /** Null for an activity and for an untradeable item. */
  itemId: number | null;
  /** Where the item comes from. Null for an activity. */
  from: string | null;
  /** Id of the prayer it replaces for good. */
  replaces: string | null;
  wikiPage: string;
}

/** One row of the "Prayers list" table. */
export interface PrayerBookRow {
  /** Stable slug of the prayer. The unlocked tick saved in players' browsers is `prayers-<id>`. */
  id: string;
  name: string;
  level: number;
  effect: string;
  /** Drain effect: what it adds to the drain counter each tick. */
  drainEffect: number;
  /** The Wiki's "1 point per n seconds", at no prayer bonus. */
  secondsPerPoint: number;
  members: boolean;
  overhead: boolean;
  /** From the "Conflicting prayers" table's row headings. */
  group: 'defence' | 'offence' | 'combined' | 'overhead' | 'none';
  /** Ids of every prayer that turns off when this one is turned on. */
  conflictsWith: string[];
  unlock: PrayerUnlockRow | null;
  wikiPage: string;
}

export interface PrayerPrayersSnapshot {
  skill: 'prayer';
  syncedAt: string;
  sources: SnapshotSource[];
  /** Drain resistance = baseResistance + resistancePerBonus × prayer bonus. */
  baseResistance: number;
  resistancePerBonus: number;
  prayers: PrayerBookRow[];
}

/** One row of the "Ensouled heads" table. */
export interface PrayerEnsouledHeadRow {
  id: string;
  name: string;
  itemId: number | null;
  /** The reanimated creature. */
  creature: string;
  /** Whether killing it counts towards a Slayer task. */
  slayerTask: 'yes' | 'partial' | 'no';
  slayerNote: string;
  spell: string;
  magicLevel: number;
  magicXp: number;
  prayerXp: number;
  /** Runes for one cast, which reanimates one head. */
  runes: ItemQty[];
  wikiPage: string;
}

export interface PrayerEnsouledSnapshot {
  skill: 'prayer';
  syncedAt: string;
  sources: SnapshotSource[];
  /** The training guide's most heads an hour, with high combat stats. */
  headsPerHour: number;
  heads: PrayerEnsouledHeadRow[];
}

export type MagicSpellbook = 'standard' | 'ancient' | 'lunar' | 'arceuus' | 'all';
export type MagicSpellType = 'combat' | 'teleport' | 'utility';

/** Something besides runes that a cast needs or uses up: a staff, an unpowered orb, bolts. */
export interface MagicSpellItem {
  item: string;
  /** Null when the Wiki gives no amount (a worn staff, or coins that vary). */
  quantity: number | null;
}

/** Another Wiki page giving a different figure from the spell's own page, which is the one used. */
export interface MagicSpellConflict {
  page: string;
  field: 'xp' | 'runes' | 'maxHit';
  /** What that page says: "30", "1 cosmic, 5 body, 2 astral". */
  says: string;
}

export interface MagicSpellRow {
  id: string;
  name: string;
  spellbook: MagicSpellbook;
  type: MagicSpellType;
  level: number;
  slayerLevel: number | null;
  /** XP for a successful cast, before any XP for damage. */
  xp: number;
  members: boolean;
  runes: ItemQty[];
  alsoNeeds: MagicSpellItem[];
  /** Base max hit when the spell is first unlocked. Null for a spell that deals none. */
  maxHit: number | null;
  /** Base max hit once every stronger spell of its group is unlocked; otherwise equal to `maxHit`. */
  maxHitTop: number | null;
  /** The rest of the Wiki's max hit, when it is a formula or has a second case. */
  maxHitNote: string | null;
  /** Quest names exactly as in shared/quests.json. */
  quests: string[];
  conflicts: MagicSpellConflict[];
  wikiPage: string;
}

export interface MagicSpellsSnapshot {
  skill: 'magic';
  syncedAt: string;
  sources: SnapshotSource[];
  spells: MagicSpellRow[];
}

/** The facts about High Level Alchemy that are not live. Items and prices are joined per request. */
export interface MagicAlchemySnapshot {
  skill: 'magic';
  syncedAt: string;
  sources: SnapshotSource[];
  level: number;
  xp: number;
  castsPerHour: number;
  runes: ItemQty[];
  wikiPage: string;
}

/* ---------- Hitpoints unique tabs (written by `pnpm sync:hitpoints`, never by hand) ---------- */

export type HitpointsStyleGroup = 'melee' | 'ranged' | 'magic';

/** One way of fighting and the XP it gives for each point of damage dealt. */
export interface HitpointsStyleRow {
  /** "melee-accurate", "ranged-longrange", "magic-defensive-autocast", ... */
  id: string;
  name: string;
  group: HitpointsStyleGroup;
  /** XP per damage in the skills trained, Hitpoints left out. Never empty. */
  xpPerDamage: { skill: SkillId; xp: number }[];
  /** Hitpoints XP per damage. 0 for a cannon, which the Wiki says gives none. */
  hitpointsXp: number;
  /** True when casting also gives Magic XP that does not come from damage. */
  baseSpellXp: boolean;
  wikiPage: string;
}

export interface HitpointsPlannerSnapshot {
  skill: 'hitpoints';
  syncedAt: string;
  sources: SnapshotSource[];
  /** The Hitpoints page's default XP for a point of damage, whatever the style. */
  hitpointsXpPerDamage: number;
  /** Slayer XP for each hitpoint of a monster killed on a task, before any experience bonus. */
  slayerXpPerHitpoint: number;
  styles: HitpointsStyleRow[];
}

export type HitpointsHealingKind =
  'regeneration' | 'place' | 'item' | 'others' | 'leech' | 'overheal';

/** One way to heal that is not food. */
export interface HitpointsHealingRow {
  /** `<kind>-<slug of the Wiki page>`: one thing can be in two kinds. */
  id: string;
  name: string;
  kind: HitpointsHealingKind;
  /** The amount in the Wiki's terms: "2 + 20% of current Hitpoints", "25%", "4-17". */
  amount: string;
  /**
   * Hitpoints at a given Hitpoints level: `flat + floor(level * percent / 100)`. Null when the
   * amount depends on something else, or the Wiki gives no formula.
   */
  byLevel: { flat: number; percent: number } | null;
  detail: string;
  /** Levels the Wiki page states. Empty when it states none. */
  skillReqs: { skill: SkillId; level: number }[];
  /** Quest needed, or empty. */
  quest: string;
  /** What to buy. More than one when a whole set is needed. Empty for spells, prayers and places. */
  items: ItemQty[];
  wikiPage: string;
}

/** Hitpoints regenerated each minute with one combination of effects. */
export interface HitpointsRegenRate {
  /** Rapid Heal or the Hitpoints cape: the two do not stack. */
  rapid: boolean;
  bracelet: boolean;
  dream: boolean;
  perMinute: number;
}

export interface HitpointsHealingSnapshot {
  skill: 'hitpoints';
  syncedAt: string;
  sources: SnapshotSource[];
  /** All eight combinations. */
  regenRates: HitpointsRegenRate[];
  /** Hitpoints above the maximum lost each minute. */
  overhealDecayPerMinute: number;
  rows: HitpointsHealingRow[];
}

/* ---------- Slayer unique tabs (written by `pnpm sync:slayer`, never by hand) ---------- */

export interface SlayerLevelReq {
  skill: SkillId;
  level: number;
}

/** One quest requirement: any one of `anyOf` meets it. */
export interface SlayerQuestReq {
  anyOf: string[];
  /** Only part of the quest is needed. Ticked quests cannot show that. */
  partial: boolean;
}

/** One row of a Slayer Master's "Tasks" table. */
export interface SlayerTaskRow {
  /** Stable slug of the task's name in the Wiki's list of assignments. */
  id: string;
  name: string;
  weight: number;
  /** The weight with the `raisedBy` reward, e.g. Chance of Heavy Frost. */
  raisedWeight: number | null;
  raisedBy: string | null;
  amountLow: number;
  amountHigh: number;
  /** The amount with the `extendedBy` reward. Null when the task cannot be extended. */
  extendedLow: number | null;
  extendedHigh: number | null;
  slayerLevel: number | null;
  combatLevel: number | null;
  /** Levels in other skills. Each entry is met by any one of its levels. */
  levelReqs: SlayerLevelReq[][];
  questReqs: SlayerQuestReq[];
  /** Ids of rewards: the one that turns the task on, extends it, or takes it off the list. */
  unlockedBy: string | null;
  extendedBy: string | null;
  removedBy: string | null;
  /** Where the task has to be done. Only Konar and Krystilia name places. */
  locations: string[];
  wikiPage: string;
}

export interface SlayerMasterRow {
  /** Stable slug of the first name, e.g. "turael" for Turael/Aya. */
  id: string;
  name: string;
  location: string;
  combatLevel: number | null;
  slayerLevel: number | null;
  questReqs: SlayerQuestReq[];
  /** Krystilia assigns tasks whatever the player's combat level. */
  ignoresCombatLevel: boolean;
  /** Points to block one task. */
  blockCost: number;
  /** The most tasks that can be blocked. */
  blockSlots: number;
  tasks: SlayerTaskRow[];
  wikiPage: string;
}

export interface SlayerMastersSnapshot {
  skill: 'slayer';
  syncedAt: string;
  sources: SnapshotSource[];
  masters: SlayerMasterRow[];
}

export type SlayerRewardSection = 'unlock' | 'extend' | 'buy' | 'tasks' | 'cosmetics';

/** A task a reward changes. */
export interface SlayerRewardTask {
  taskId: string;
  taskName: string;
  effect: 'unlock' | 'extend' | 'weight' | 'remove';
  /** Ids of the masters whose list has the task. */
  masters: string[];
}

/** One line of the Slayer Rewards shop. */
export interface SlayerRewardRow {
  /** Stable slug of the Wiki name. The saved tick is `rewards-<id>`. */
  id: string;
  section: SlayerRewardSection;
  name: string;
  points: number;
  /** Above `points` when the cost depends on the master. */
  pointsHigh: number;
  /** permanent; free to turn on and off; paid again after turning off; null when not an unlock. */
  toggle: 'permanent' | 'free' | 'paid' | null;
  effect: string;
  tasks: SlayerRewardTask[];
}

export interface SlayerRewardsSnapshot {
  skill: 'slayer';
  syncedAt: string;
  sources: SnapshotSource[];
  rewards: SlayerRewardRow[];
}

/** Every `every`th task in a row gives `multiplier` times the master's points. */
export interface SlayerPointMilestone {
  every: number;
  multiplier: number;
}

export interface SlayerPointMasterRow {
  id: string;
  name: string;
  /** Points per task. 0 for Mortimer, whose points come only from a task modifier. */
  points: number;
  /** The most one task can give through a modifier (Mortimer). */
  modifierMax: number | null;
  /** Points per task once `diary` is done. */
  diaryPoints: number | null;
  diary: { area: string; tier: string } | null;
  /** shared with the other masters, the master's own (Krystilia), or none (Mortimer). */
  streak: 'shared' | 'own' | 'none';
}

export interface SlayerPointsSnapshot {
  skill: 'slayer';
  syncedAt: string;
  sources: SnapshotSource[];
  /** Tasks at the start of a streak that give no points. */
  tasksWithoutPoints: number;
  milestones: SlayerPointMilestone[];
  masters: SlayerPointMasterRow[];
}

/* ---------- Crafting unique tabs (pnpm sync:crafting) ---------- */

export type CraftingJewelleryType =
  'ring' | 'necklace' | 'bracelet' | 'amulet' | 'symbol' | 'tiara';

/** What one enchanting spell does to a piece of jewellery. */
export interface CraftingEnchant {
  spell: string;
  magicLevel: number;
  magicXp: number;
  /** Runes for one cast, which enchants one item. */
  runes: ItemQty[];
  /** The enchanted item, in the Grand Exchange's spelling when it is sold there. */
  item: string;
  itemId: number | null;
  /** The Wiki's footnote, e.g. a quest the enchanted item needs. */
  note: string | null;
  wikiPage: string;
}

export interface CraftingJewelleryRow {
  id: string;
  name: string;
  metal: 'Gold' | 'Silver';
  gem: string | null;
  type: CraftingJewelleryType;
  level: number;
  /** Every Crafting step: a strung amulet includes the XP for stringing it. */
  xp: number;
  members: boolean;
  /** Bars, gem and string for one item. */
  inputs: ItemQty[];
  itemId: number | null;
  enchant: CraftingEnchant | null;
  wikiPage: string;
}

export interface CraftingJewellerySnapshot {
  skill: 'crafting';
  syncedAt: string;
  sources: SnapshotSource[];
  items: CraftingJewelleryRow[];
}

/** Tanners who charge the same. */
export interface CraftingTannerGroup {
  id: string;
  name: string;
  tanners: {
    name: string;
    location: string;
    /** What it takes to use this tanner, e.g. "Crafting 40". Null when anyone can. */
    requirement: string | null;
    wikiPage: string;
  }[];
}

/** One hide that can be turned into a leather. */
export interface CraftingHideSource {
  hide: string;
  hideItemId: number | null;
  wikiPage: string;
  /** Coins per hide. The range is Eodan's price with every diary tier done, and with none. */
  fees: { groupId: string; coinsLow: number; coinsHigh: number }[];
  /** Tan Leather works on it. */
  spell: boolean;
}

export interface CraftingLeatherRow {
  id: string;
  name: string;
  itemId: number | null;
  /** Empty for a hide that is used as it is. */
  hides: CraftingHideSource[];
  wikiPage: string;
}

export interface CraftingTanSpell {
  name: string;
  magicLevel: number;
  magicXp: number;
  hidesPerCast: number;
  requirement: string;
  runes: ItemQty[];
  wikiPage: string;
}

export interface CraftingHideItemRow {
  id: string;
  name: string;
  category: string;
  level: number;
  xp: number;
  members: boolean;
  leatherId: string;
  leatherQuantity: number;
  /** Everything else: thread, or a wooden shield and nails. */
  otherInputs: ItemQty[];
  itemId: number | null;
  wikiPage: string;
}

export interface CraftingHidesSnapshot {
  skill: 'crafting';
  syncedAt: string;
  sources: SnapshotSource[];
  tannerGroups: CraftingTannerGroup[];
  spell: CraftingTanSpell;
  leathers: CraftingLeatherRow[];
  items: CraftingHideItemRow[];
}

export interface CraftingGemRow {
  id: string;
  name: string;
  itemId: number | null;
  uncut: string;
  uncutItemId: number | null;
  level: number;
  xp: number;
  members: boolean;
  /**
   * Only gems that can be crushed. `low` and `high` are the Wiki's success-chart values at levels
   * 1 and 99, out of 256.
   */
  crush: { xp: number; low: number; high: number } | null;
  /** Bolt tips from one cut gem. Null when the gem makes none. */
  boltTips: {
    item: string;
    itemId: number | null;
    quantity: number;
    fletchingLevel: number;
  } | null;
  wikiPage: string;
}

export interface CraftingGemsSnapshot {
  skill: 'crafting';
  syncedAt: string;
  sources: SnapshotSource[];
  gems: CraftingGemRow[];
}

/* ---------- Fletching unique tabs (written by `pnpm sync:fletching`, never by hand) ---------- */

export type FletchingStepKind = 'cut' | 'limbs' | 'string';

/** One stage of making a bow, crossbow or shield. Each makes one item. */
export interface FletchingStepRow {
  kind: FletchingStepKind;
  xp: number;
  inputs: ItemQty[];
  output: ItemQty;
}

export type FletchingBowKind = 'shortbow' | 'longbow' | 'ogre_bow' | 'crossbow' | 'shield';

export interface FletchingBowRow {
  /** Stable slug of the finished item's Wiki name. */
  id: string;
  name: string;
  kind: FletchingBowKind;
  level: number;
  log: string;
  /** Cut first, string last. A shield has only the cut. */
  steps: FletchingStepRow[];
  /** Quest or unlock the Wiki asks for. Null when it names none. */
  requirement: string | null;
  wikiPage: string;
}

export interface FletchingBowsSnapshot {
  skill: 'fletching';
  syncedAt: string;
  sources: SnapshotSource[];
  bows: FletchingBowRow[];
}

export type FletchingProjectileKind =
  'arrow' | 'ogre_arrow' | 'bolt' | 'tipped_bolt' | 'dart' | 'javelin' | 'other';

export interface FletchingProjectileRow {
  /** Stable slug of the Wiki item name. */
  id: string;
  name: string;
  kind: FletchingProjectileKind;
  level: number;
  /** XP for one set. */
  xpPerSet: number;
  /** Materials for one set. */
  inputs: ItemQty[];
  /** The finished items; `quantity` is the set size. */
  output: ItemQty;
  /** The table's XP/h column. Null when the table has none. */
  xpPerHour: number | null;
  /** What that rate assumes, in the Wiki's words. Empty when it does not say. */
  rateNote: string;
  /** Other footnotes on the row. */
  note: string;
  requirement: string | null;
  wikiPage: string;
}

export interface FletchingProjectilesSnapshot {
  skill: 'fletching';
  syncedAt: string;
  sources: SnapshotSource[];
  /** The quest needed to smith dart tips, which fletching darts does not need. */
  dartTipQuest: string;
  projectiles: FletchingProjectileRow[];
}

/** One wood a vale totem can be made of. A totem takes one log and four decorations. */
export interface ValeTotemTierRow {
  id: string;
  name: string;
  log: string;
  logItemId: number | null;
  level: number;
  /** XP for the build and for each of the three carvings. */
  buildXp: number;
  /** XP for each of the four decorations. */
  decorationXp: number;
  xpPerTotem: number;
  /** Ent visits before the totem has to be rebuilt. */
  visits: number;
  /** Offerings over all visits with four decorations. */
  offerings: number;
  decorations: { item: string; itemId: number | null; level: number }[];
}

export interface ValeTotemRewardRow {
  /** Stable slug of the Wiki item name. The owned tick of a unique is `vale-totems-<id>`. */
  id: string;
  name: string;
  itemId: number | null;
  /** Chance from one rummage, e.g. 0.005. */
  chance: number;
  /** Vale Research Points. Null when the shop does not sell it. */
  cost: number | null;
  quantityLow: number;
  quantityHigh: number;
  /** On the unique roll, not the loot table. */
  unique: boolean;
  description: string;
  wikiPage: string;
}

export interface FletchingValeTotemsSnapshot {
  skill: 'fletching';
  syncedAt: string;
  sources: SnapshotSource[];
  level: number;
  miniquest: string;
  /** Offerings used by one rummage, which also gives one research point. */
  offeringsPerRoll: number;
  decorationsPerTotem: number;
  tiers: ValeTotemTierRow[];
  rewards: ValeTotemRewardRow[];
}

/* ---------- Thieving unique tabs (written by `pnpm sync:thieving`, never by hand) ---------- */

/** One thieving `{{DropsLineSkill}}` line of a target's, stall's or chest's page. */
export interface ThievingLootRow {
  name: string;
  itemId: number | null;
  quantityMin: number;
  quantityMax: number;
  noted: boolean;
  /** As the Wiki writes it: "105/128", "Always", "Varies". */
  rarity: string;
  /** The second rate of a line that has two (Master Farmer seeds scale with Farming). */
  altRarity: string | null;
  /** The rate as one in N. Null when the Wiki gives no figure. */
  oneIn: number | null;
  /** Which version of the page's loot it belongs to, e.g. "Hard Wilderness Diary". Often empty. */
  version: string;
}

/** What the Wiki's success charts compare. `cape-diary` needs the Thieving cape (level 99). */
export type ThievingBonus = 'none' | 'gloves' | 'diary' | 'cape-diary';

/** One line of a page's pickpocket success chart: the chance out of 256 at levels 1 and 99. */
export interface ThievingSuccessCurve {
  bonus: ThievingBonus;
  low: number;
  high: number;
}

/** One NPC of the "Thievable NPCs" table; NPCs sharing a row get one entry each. */
export interface ThievingTargetRow {
  id: string;
  name: string;
  wikiPage: string;
  level: number;
  xp: number;
  damageMin: number;
  damageMax: number;
  /** Null when the NPC's page gives no stun time. */
  stunSeconds: number | null;
  /**
   * The table's "100% success lvl", which counts the Ardougne Diary bonus: `level` with a
   * level, `always-can-fail` for N/A, `unknown` when the Wiki says so.
   */
  neverFails: 'level' | 'always-can-fail' | 'unknown';
  neverFailsLevel: number | null;
  /** Empty when the page has no pickpocket chart. */
  curves: ThievingSuccessCurve[];
  /** Coins from one pickpocket, only when coins are all it ever gives. */
  coins: number | null;
  loot: ThievingLootRow[];
  locations: string[];
  /** Quests and items the table's notes call for. */
  requirements: string[];
  /** Found only in the Wilderness. */
  wilderness: boolean;
  note: string;
}

/** Equipment, a spell or a diary that helps with pickpocketing. */
export interface ThievingHelpRow {
  id: string;
  name: string;
  wikiPage: string;
  /** Added chance of success, in percent. */
  successPercent: number | null;
  /** Chance to avoid the stun and damage after a failure, in percent. */
  avoidStunPercent: number | null;
  doubleLoot: boolean;
  needs: string;
}

export interface ThievingPickpocketingSnapshot {
  skill: 'thieving';
  syncedAt: string;
  sources: SnapshotSource[];
  targets: ThievingTargetRow[];
  help: ThievingHelpRow[];
}

export type ThievingStealKind = 'stall' | 'chest' | 'door';

/** One row of the "Thievable stalls", "Thievable chests" or "Pickable doors" table. */
export interface ThievingStealRow {
  id: string;
  kind: ThievingStealKind;
  name: string;
  wikiPage: string;
  level: number;
  xp: number;
  /** Null for doors, and for a chest whose respawn the Wiki does not know. */
  respawnSeconds: number | null;
  respawnNote: string;
  /** Stalls only: the Wiki's calculated rate. */
  xpPerHour: number | null;
  xpPerHourNote: string;
  locations: string[];
  /** Quests, levels and tools. */
  requirements: string[];
  /** Whether all, some or none of the places are in the Wilderness. */
  wilderness: 'all' | 'some' | 'none';
  loot: ThievingLootRow[];
}

export interface ThievingStallsSnapshot {
  skill: 'thieving';
  syncedAt: string;
  sources: SnapshotSource[];
  rows: ThievingStealRow[];
}

export interface ThievingPlunderRoom {
  room: number;
  level: number;
  urns: number;
  urnXp: number;
  /** No XP when a scarab swarm appears. */
  chestXp: number;
  /** Null in the last room. Halved with a lockpick. */
  doorXp: number | null;
  /** Strength XP, not Thieving. */
  sarcophagusStrengthXp: number;
  /** One in N, the same for the chest and the sarcophagus. */
  sceptreOneIn: number;
}

/** Sceptre odds for a whole run at a level range, as one in N. */
export interface ThievingSceptreRun {
  levelFrom: number;
  levelTo: number;
  everything: number;
  /** Every chest, and sarcophagi from room 4 on. */
  skipEarlySarcophagi: number;
  chestsOnly: number;
}

export interface ThievingArtefactRow {
  id: string;
  name: string;
  itemId: number | null;
  wikiPage: string;
  roomFrom: number;
  roomTo: number;
  /** Coins Simon Templeton pays. */
  templetonPrice: number;
}

export interface ThievingPlunderSnapshot {
  skill: 'thieving';
  syncedAt: string;
  sources: SnapshotSource[];
  minutesPerRun: number;
  spearTrapXp: number;
  /** For XP, the Wiki loots golden chests from this room on. */
  chestsFromRoom: number;
  /** Seconds the Wiki says to keep for the last room. */
  lastRoomSeconds: number;
  /** "up to" rates the page states, by level. */
  rates: { level: number; xpPerHour: number }[];
  rooms: ThievingPlunderRoom[];
  sceptreRuns: ThievingSceptreRun[];
  artefacts: ThievingArtefactRow[];
  /** The collection log item. The tick saved in players' browsers is `pyramid-plunder-<id>`. */
  unique: { id: string; name: string; itemId: number | null; wikiPage: string };
}

/* ---------- Farming unique tabs (written by `pnpm sync:farming`, never by hand) ---------- */

/** Which "Seeds" table of the Wiki a crop is listed in. */
export type FarmingCropType =
  | 'allotment'
  | 'flower'
  | 'herb'
  | 'hops'
  | 'bush'
  | 'tree'
  | 'fruit-tree'
  | 'hardwood'
  | 'special-tree'
  | 'cactus'
  | 'special'
  | 'coral'
  | 'anima';

/** One crop from a `<type> patch/Seeds` table. */
export interface FarmingCropRow {
  id: string;
  name: string;
  type: FarmingCropType;
  level: number;
  seed: string;
  seedItemId: number | null;
  /** Seeds for one patch. Null when no source gives it. */
  seedsPerPatch: number | null;
  /** What is planted instead of the seed, for trees. */
  sapling: string | null;
  saplingItemId: number | null;
  /** What the gardener takes to protect one patch. Empty when nobody protects it. */
  payment: ItemQty[];
  /** The Wiki's words when there is no payment, e.g. "Immune to disease". */
  protectionNote: string;
  /** Flowers (or a scarecrow) that protect an allotment crop. */
  protectedBy: string[];
  plantXp: number;
  /** XP for checking the health of a tree, bush or cactus. */
  checkXp: number | null;
  /** XP for each item harvested. */
  harvestXp: number | null;
  /** Items the Wiki's own totals assume are harvested. Null when it gives no figure. */
  harvestCount: number | null;
  growthStages: number;
  stageMinutes: number;
  produce: string | null;
  produceItemId: number | null;
  wikiPage: string;
}

export interface FarmingCropsSnapshot {
  skill: 'farming';
  syncedAt: string;
  sources: SnapshotSource[];
  crops: FarmingCropRow[];
}

/** Everything in a set is needed. */
export interface FarmingRequirements {
  skills: { skill: SkillId; level: number }[];
  /** `partial`: the quest only has to be started or part done. */
  quests: { name: string; partial: boolean }[];
  /** Diary tier ids, e.g. "morytania-elite". */
  diaries: string[];
  /** Things the app cannot check, in the Wiki's words. */
  other: string[];
}

/**
 * One "Closest teleport" bullet. It takes every network listed and, when there are items or a
 * spell, any one of those.
 */
export interface FarmingTransportRow {
  text: string;
  /** Items that make the trip; any one is enough. */
  items: string[];
  /** A teleport spell, listed in the snapshot's `spells`. */
  spell: string | null;
  /** Transport networks it uses, e.g. "Fairy ring". */
  networks: string[];
  requirements: FarmingRequirements;
}

export interface FarmingPatchBonus {
  text: string;
  diseaseFree: boolean;
  requirements: FarmingRequirements;
}

export interface FarmingPatchRow {
  id: string;
  /** Patch type slug, e.g. "fruit-tree". */
  type: string;
  typeName: string;
  location: string;
  /** Patches of this type at the location. */
  count: number;
  gardener: string | null;
  /** The lowest Farming level of any crop for this patch. */
  plantLevel: number;
  requirements: FarmingRequirements;
  transport: FarmingTransportRow[];
  bonuses: FarmingPatchBonus[];
  wikiPage: string;
}

export interface FarmingSpellRow {
  name: string;
  magicLevel: number;
  spellbook: string;
  runes: { item: string; quantity: number }[];
  /** Quests that unlock the spell. */
  quests: string[];
  /** The tablet that does the same teleport, when the Wiki has a page for one. */
  tablet: string | null;
}

/** A teleport item named in the patch tables. */
export interface FarmingCarriedRow {
  name: string;
  tradeable: boolean;
  /** One slot however many are brought: tablets, scrolls and basalts. */
  stackable: boolean;
  /** For an untradeable item: the diary, quest or level that gives it, when its page says. */
  requirements: FarmingRequirements;
}

export interface FarmingPatchesSnapshot {
  skill: 'farming';
  syncedAt: string;
  sources: SnapshotSource[];
  patches: FarmingPatchRow[];
  spells: FarmingSpellRow[];
  carried: FarmingCarriedRow[];
}

export type FarmingRunId = 'tree' | 'fruit-tree' | 'herb';

export interface FarmingRunRow {
  id: FarmingRunId;
  name: string;
  /** Items and networks the Wiki's guide to this run uses, to choose a default teleport. */
  kit: string[];
  tools: string[];
  gear: { item: string; effect: string; wikiPage: string }[];
}

export interface FarmingRunSetupSnapshot {
  skill: 'farming';
  syncedAt: string;
  sources: SnapshotSource[];
  runs: FarmingRunRow[];
  /** The Wiki's inventories carry gardeners' payments as bank notes. */
  notedPayments: boolean;
  /** Coins a gardener takes to clear one tree or fruit tree. */
  clearCost: number;
  /** Tools and compost the Tool Leprechaun stores. */
  leprechaunStores: string[];
  compost: { item: string; itemId: number | null; bucket: string; usesPerBucket: number };
  /** Farmer's outfit bonus, in percent. */
  outfitBonus: number;
  /** Herbs per patch: what the Wiki's XP totals assume, and what its profit figures assume. */
  herbsForXp: number;
  herbsForProfit: number;
  /** What the fairy rings need in hand. */
  fairyRingStaff: string;
  /** The diary tier id that does away with the staff. */
  noStaffDiary: string;
  /** What has to be done before a network, or an item without its own page, can be used. */
  unlocks: { name: string; requirements: FarmingRequirements }[];
}

export interface FarmingTithePlantRow {
  id: string;
  name: string;
  level: number;
  harvestXp: number;
  /** Bonus XP for the 75th fruit put in a sack. */
  bonusXp: number;
  /** The combo method's rates, without and with the farmer's outfit. */
  xpPerHour: number;
  xpPerHourWithOutfit: number;
}

export interface FarmingTitheRewardRow {
  id: string;
  name: string;
  cost: number;
  /** A one-off unlock, not something bought again and again. */
  permanent: boolean;
  description: string;
  wikiPage: string;
}

export interface FarmingContractTierRow {
  id: string;
  name: string;
  level: number;
  tasks: { name: string; level: number; patchType: string; packTier: number }[];
}

export interface FarmingSeedPackRow {
  tier: number;
  low: string;
  medium: string;
  high: string;
  total: string;
}

export interface FarmingRewardsSnapshot {
  skill: 'farming';
  syncedAt: string;
  sources: SnapshotSource[];
  plants: FarmingTithePlantRow[];
  rewards: FarmingTitheRewardRow[];
  /** One sack: fruit it holds and the points for filling it. */
  sackFruit: number;
  sackPoints: number;
  pointsPerHour: number;
  contracts: FarmingContractTierRow[];
  seedPacks: FarmingSeedPackRow[];
}

/* ---------- Grand Exchange: NPC drops (written by `pnpm sync:drops`, never by hand) ---------- */

/** An NPC page on the wiki with at least one tradeable combat drop in the snapshot. */
export interface DropNpc {
  /** Wiki page name, also shown as the NPC's name. */
  wikiPage: string;
  /** Lowest combat level across the page's versions. Null when no infobox gives one. */
  combatLevel: number | null;
  /** False when any version is free-to-play. Null when the page has no monster infobox. */
  members: boolean | null;
  /** Lowest Slayer level needed across the page's versions. Null when none is needed. */
  slayerLevel: number | null;
}

/** One tradeable item an NPC drops in combat, from the wiki's drops tables. */
export interface NpcDrop {
  /** `DropNpc.wikiPage`. */
  npc: string;
  itemId: number;
  /** The wiki's rarity as written, e.g. "Always", "3/128", "1/5,461.33". */
  rarity: string;
  /**
   * Chance per kill, from the rarity and the number of rolls. Null when the wiki gives words
   * ("Common", "Varies"). When a page lists the item more than once, the best chance is kept.
   */
  chance: number | null;
  /** The wiki's quantity as written, e.g. "1", "5–15", "100 (noted)". */
  quantity: string;
}

export interface NpcDropsSnapshot {
  syncedAt: string;
  sources: SnapshotSource[];
  npcs: DropNpc[];
  drops: NpcDrop[];
}

/* ---------- Grand Exchange: skilling sources (written by `pnpm sync:drops`, never by hand) ---------- */

/** The skills whose products the Bot watch's Skilling tab tracks. */
export const GATHERING_SKILLS = [
  'hunter',
  'fishing',
  'mining',
  'woodcutting',
  'thieving',
  'farming',
] as const satisfies readonly SkillId[];
export type GatheringSkill = (typeof GATHERING_SKILLS)[number];

/** Something a gathering skill trains on: a creature, rock, tree, fishing spot, target or patch. */
export interface SkillingActivity {
  /** Wiki page of the activity. Unique. */
  wikiPage: string;
  name: string;
  skill: GatheringSkill;
  /** Level needed, lowest across the wiki's rows. Null when it gives none. */
  level: number | null;
  /** `drops`: the wiki's drop tables. `actions`: the skill's actions snapshot. */
  origin: 'drops' | 'actions';
}

/** One tradeable item an activity produces. Same fields as `NpcDrop`. */
export interface SkillingProduct {
  /** `SkillingActivity.wikiPage`. */
  activity: string;
  itemId: number;
  /** The wiki's rarity as written, or "Per action" for an actions-snapshot product. */
  rarity: string;
  chance: number | null;
  quantity: string;
  /** Level needed for this product (a spot's sharks need more than its mackerel). */
  level: number | null;
}

export interface SkillingSnapshot {
  syncedAt: string;
  sources: SnapshotSource[];
  activities: SkillingActivity[];
  products: SkillingProduct[];
}

/* ---------- Grand Exchange: botted NPCs (editorial; researched, never touched by a sync) ---------- */

/** An NPC a source says is farmed by bots. Read by the Bot watch page as a confirmed signal. */
export interface BottedNpc {
  /** Wiki page name of the NPC, matching `NpcDrop.npc`. */
  wikiPage: string;
  /** What the source says, in one sentence. */
  evidence: string;
  sourceUrl: string;
  /** Publication date of the source (YYYY-MM-DD). Null when the source carries none. */
  sourceDate: string | null;
  /** True when the claim rests on community reports rather than a Jagex statement. */
  estimated: boolean;
}

export interface BottedNpcsSnapshot {
  /** When the list was last researched (YYYY-MM-DD). */
  writtenAt: string;
  npcs: BottedNpc[];
}

/** A gathering activity a source says is botted. Read by the Bot watch's Skilling tab. */
export interface BottedActivity {
  /** Short name, e.g. "Black chinchompa hunting". */
  name: string;
  skill: GatheringSkill;
  /**
   * `SkillingActivity.wikiPage` the claim is about. Null when the source names products rather
   * than one place (Mod Ash's F2P list), in which case `itemIds` alone confirm.
   */
  wikiPage: string | null;
  /** GE items the source says are botted; each must be a product in shared/skilling.json. */
  itemIds: number[];
  evidence: string;
  sourceUrl: string;
  sourceDate: string | null;
  /** True when the claim rests on community reports rather than a Jagex statement. */
  estimated: boolean;
}

export interface BottedActivitiesSnapshot {
  writtenAt: string;
  activities: BottedActivity[];
}

/** A dated, sourced ban wave or anti-bot change, drawn as a marker on Bot watch charts. */
export interface BanWave {
  /** YYYY-MM-DD: the day the source gives for the bans or change. */
  date: string;
  /** Short label for the chart, e.g. "6.2 million bots banned". */
  title: string;
  sourceUrl: string;
  /** True when the claim rests on community reports rather than a Jagex statement. */
  estimated: boolean;
}

/** A documented price move after bot bans, for the Bot watch's case-studies panel. */
export interface BotCaseStudy {
  title: string;
  /** YYYY-MM-DD, or YYYY-MM when the source gives only a month. */
  date: string;
  /** GE item names involved. */
  items: string[];
  /** The NPC or activity the bots farmed, if the source names one. */
  activity: string | null;
  /** What happened to prices, in one or two sentences. */
  whatHappened: string;
  sourceUrl: string;
  /** reddit, news, jagex, wiki or forum. */
  sourceKind: string;
  /** True when the claim rests on community reports rather than a Jagex statement or price data. */
  estimated: boolean;
}

export interface BotMarketHistorySnapshot {
  writtenAt: string;
  banWaves: BanWave[];
  caseStudies: BotCaseStudy[];
  /** Patterns drawn from the case studies, one sentence each. */
  patterns: string[];
}

/* ---------- Grand Exchange: shop buy prices (written by `pnpm sync:drops`, never by hand) ---------- */

/** The best price a shop pays players for one tradeable item, at the shop's normal stock. */
export interface ShopFloor {
  itemId: number;
  shop: string;
  /** Coins the shop pays per item at normal stock. */
  buyPrice: number;
  /**
   * True when the shop's price does not drop as it fills up (e.g. Ali Morrisane's runes): a hard
   * floor anyone can sell into without limit. False for the usual shop, whose price falls per item.
   */
  flat: boolean;
}

export interface ShopFloorsSnapshot {
  syncedAt: string;
  sources: SnapshotSource[];
  /** At most two rows per item: the best flat shop and the best shop overall, if different. */
  floors: ShopFloor[];
}

/* ---------- Grand Exchange: long-run price history (written by `pnpm sync:history`, never by hand) ---------- */

/**
 * A calendar window in which an item has moved the same way against the market in almost every
 * past year. Only windows that pass the thresholds in PriceHistorySnapshot are stored.
 */
export interface SeasonalWindow {
  /** First day of the window, "MM-DD". Windows start on the 1st and the 16th of each month. */
  start: string;
  /** Mean log move against the market's median move over the window, per year (0.1 is about 10%). */
  meanExcess: number;
  /** Years the item moved the same way as meanExcess. */
  agreeing: number;
  /** Years with prices across the whole window. */
  years: number;
  /** Excess move per year, oldest first. */
  perYear: { year: number; excess: number }[];
}

/** One item's long-run price summary. */
export interface PriceHistoryItem {
  itemId: number;
  name: string;
  /** First day (YYYY-MM-DD) of Jagex's guide price for the item. */
  firstDate: string;
  /**
   * Guide price quantiles over the last three years: 0%, 5%, ..., 100% (21 values). Null when the
   * history is shorter than two years.
   */
  quantiles: number[] | null;
  /**
   * The same over the market index (the typical item's price against its own three-year median,
   * each day): where the item sits once the whole market's drift is taken out. Null without
   * quantiles.
   */
  relativeQuantiles: number[] | null;
  /** Median units traded a day over the year before the sync, from the Wiki's daily series. */
  medianDailyVolume: number | null;
  seasons: SeasonalWindow[];
}

export interface PriceHistorySnapshot {
  syncedAt: string;
  sources: SnapshotSource[];
  /** Days in every seasonal window. */
  seasonDays: number;
  /** Seasonal windows kept: at least this many years of prices... */
  seasonMinYears: number;
  /** ...all but at most this many moving the same way... */
  seasonMaxAgainst: number;
  /** ...the most recent three of them included... */
  seasonRecentYears: number;
  /** ...by at least this much on average. */
  seasonMinMove: number;
  items: PriceHistoryItem[];
}
