import type { GraphQLResolveInfo } from 'graphql';
import type { MoneyMakerModel, SkillActionModel } from '../hub/hub.js';
import type { BirdhouseTierModel } from '../skills/hunter/index.js';
import type { ContractTierModel } from '../skills/construction/index.js';
import type { RangedAmmoModel, RangedEnchantedBoltModel } from '../skills/ranged/index.js';
import type { RemainsXpModel } from '../skills/prayer/index.js';
import type { FletchingItemModel, ValeTotemModel } from '../skills/fletching/index.js';
import type { Context } from '../context.js';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Omit<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

/** Quests, a diary and a minigame count that decide which crewmates can be recruited. */
export type AccountInput = {
  dragonSlayerI?: InputMaybe<Scalars['Boolean']['input']>;
  hardFremennikDiary?: InputMaybe<Scalars['Boolean']['input']>;
  inAidOfTheMyreque?: InputMaybe<Scalars['Boolean']['input']>;
  restlessGhost?: InputMaybe<Scalars['Boolean']['input']>;
  royalTrouble?: InputMaybe<Scalars['Boolean']['input']>;
  temporossSubdues?: InputMaybe<Scalars['Int']['input']>;
  touristTrap?: InputMaybe<Scalars['Boolean']['input']>;
};

export type AccountType =
  | 'HARDCORE_IRONMAN'
  | 'IRONMAN'
  | 'MAIN'
  | 'ULTIMATE_IRONMAN';

export type Activity = {
  __typename?: 'Activity';
  name: Scalars['String']['output'];
  rank?: Maybe<Scalars['Int']['output']>;
  /** Null when unranked. */
  score?: Maybe<Scalars['Int']['output']>;
};

/** One row of the Wiki's full list of Agility courses. */
export type AgilityCourse = {
  __typename?: 'AgilityCourse';
  /** The Wiki's category, e.g. Rooftop Agility Course. */
  category: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  /** Marks of grace per hour. Empty when the Wiki lists no rate for the course. */
  marks: Array<MarksRate>;
  /** Two rows can share a name (the Colossal Wyrm's basic and advanced routes). */
  name: Scalars['String']['output'];
  note: Scalars['String']['output'];
  rewardNote: Scalars['String']['output'];
  /** Items the course gives. */
  rewards: Array<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
  xpPerHourHigh?: Maybe<Scalars['Float']['output']>;
  /** Highest possible XP per hour, assuming perfect laps. Low and high are equal for a single figure. */
  xpPerHourLow?: Maybe<Scalars['Float']['output']>;
};

export type AgilityCourses = {
  __typename?: 'AgilityCourses';
  /** In the Wiki's order, lowest level first. */
  courses: Array<AgilityCourse>;
  sources: Array<DataSource>;
  /** When the course snapshot was synced. Null until `pnpm sync:agility` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type AgilityHub = {
  __typename?: 'AgilityHub';
  courses: AgilityCourses;
  sepulchre: AgilitySepulchre;
  shortcuts: AgilityShortcuts;
};

export type AgilitySepulchre = {
  __typename?: 'AgilitySepulchre';
  /** The reward shop's stock, in the Wiki's order. */
  rewards: Array<SepulchreReward>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type AgilityShortcut = {
  __typename?: 'AgilityShortcut';
  id: Scalars['ID']['output'];
  location: Scalars['String']['output'];
  name: Scalars['String']['output'];
  note: Scalars['String']['output'];
  /** Ways to use the shortcut. Any one is enough. */
  requirements: Array<ShortcutRequirement>;
  wikiUrl: Scalars['String']['output'];
  /** XP for one success. */
  xp?: Maybe<Scalars['Float']['output']>;
  /** XP on a failure, when the Wiki gives it. */
  xpOnFailure?: Maybe<Scalars['Float']['output']>;
  /** The Wiki's own wording when the XP is worked out from it, e.g. 5 × 2. Empty otherwise. */
  xpText: Scalars['String']['output'];
};

export type AgilityShortcuts = {
  __typename?: 'AgilityShortcuts';
  /** In the Wiki's order, lowest level first. */
  shortcuts: Array<AgilityShortcut>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type ArmourClass =
  | 'MAGIC'
  | 'MELEE'
  | 'RANGED';

/** One wearable piece that the wiki's Defence level-up table gates behind a Defence level. */
export type ArmourPiece = {
  __typename?: 'ArmourPiece';
  /** True when the wiki files the piece under no armour category and the class is read from its bonuses. */
  classFromBonuses: Scalars['Boolean']['output'];
  /** More than one when the piece suits several styles or leans to none. */
  classes: Array<ArmourClass>;
  crush: Scalars['Int']['output'];
  defenceLevel: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  /** True when the piece's own page states a different level from its set, and that level is used. */
  levelFromItemPage: Scalars['Boolean']['output'];
  magic: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  prayer: Scalars['Int']['output'];
  /** Latest Grand Exchange price. Null when untradeable. */
  price?: Maybe<ItemPrice>;
  ranged: Scalars['Int']['output'];
  /** The level-up table's other requirements for the entry, as plain text. Empty when none. */
  requirements: Scalars['String']['output'];
  /** The level-up table entry the piece belongs to, e.g. Rune armour. Null for single items. */
  set?: Maybe<Scalars['String']['output']>;
  setWikiUrl?: Maybe<Scalars['String']['output']>;
  slash: Scalars['Int']['output'];
  slot: ArmourSlot;
  /** Defence bonuses. */
  stab: Scalars['Int']['output'];
  /** Infobox version the bonuses are for (Undamaged, Active), when versions differ. */
  version?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
};

export type ArmourSlot =
  | 'BODY'
  | 'FEET'
  | 'HANDS'
  | 'HEAD'
  | 'LEGS'
  | 'SHIELD';

export type Attention =
  | 'AFK'
  | 'HIGH'
  | 'LOW'
  | 'MEDIUM';

/** One row of an axe table on the Wiki's Axe page. */
export type Axe = {
  __typename?: 'Axe';
  /** Attack level to wield it. Chopping from the inventory does not need it. */
  attackLevel?: Maybe<Scalars['Int']['output']>;
  group: AxeGroup;
  /** Stable id, e.g. rune-axe. */
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  /** The Wiki's footnote on the axe (other requirements). Empty when none. */
  note: Scalars['String']['output'];
  /** Latest Grand Exchange price. Null when untradeable. */
  price?: Maybe<ItemPrice>;
  /** The Wiki's shop price in coins. Null when not sold, and for felling axes (their table has no shop column). */
  shopPrice?: Maybe<Scalars['Float']['output']>;
  wikiUrl: Scalars['String']['output'];
  /** Woodcutting level to chop with the axe. */
  woodcuttingLevel: Scalars['Int']['output'];
};

/** Which table of the Wiki's Axe page a row is in. */
export type AxeGroup =
  | 'FELLING'
  | 'OTHER'
  | 'STANDARD';

/** A dated, sourced ban wave or anti-bot change (researched editorial data). */
export type BanWave = {
  __typename?: 'BanWave';
  /** YYYY-MM-DD. */
  date: Scalars['String']['output'];
  /** True when the claim rests on community reports rather than a Jagex statement. */
  estimated: Scalars['Boolean']['output'];
  sourceUrl: Scalars['String']['output'];
  title: Scalars['String']['output'];
};

export type BirdhouseTier = {
  __typename?: 'BirdhouseTier';
  /** Crafting level to make the bird house. */
  craftingLevel: Scalars['Int']['output'];
  craftingXp: Scalars['Float']['output'];
  /** Effective XP/hour: counts only the time spent doing runs, not the wait between them. */
  craftingXpPerHour: Scalars['Float']['output'];
  craftingXpPerRun: Scalars['Float']['output'];
  /** The Wiki's "# to goal": houses until the next tier, or 99 for the last. It counts between the tiers' Crafting levels, not their Hunter levels, so it is not a plan for a player. */
  housesToGoal: Scalars['Float']['output'];
  /** Hunter level to place it. It can be boosted. */
  hunterLevel: Scalars['Int']['output'];
  hunterXp: Scalars['Float']['output'];
  hunterXpPerHour: Scalars['Float']['output'];
  hunterXpPerRun: Scalars['Float']['output'];
  id: Scalars['ID']['output'];
  /** The log one bird house is made from. */
  log: Scalars['String']['output'];
  /** Instant-buy price of one run's logs. Null without a price. */
  logCostPerRun?: Maybe<Scalars['Float']['output']>;
  logItemId?: Maybe<Scalars['Int']['output']>;
  /** Latest Grand Exchange price of one log. */
  logPrice?: Maybe<ItemPrice>;
  name: Scalars['String']['output'];
  runsToGoal: Scalars['Float']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type Boat = {
  __typename?: 'Boat';
  cost: Scalars['Int']['output'];
  id: Scalars['String']['output'];
  name: Scalars['String']['output'];
  parts: Array<BoatPart>;
  role: Scalars['String']['output'];
  type: Scalars['String']['output'];
};

export type BoatPart = {
  __typename?: 'BoatPart';
  /** Best tier your Sailing and Construction levels allow. */
  best?: Maybe<Tier>;
  /** Built tier, from your ticks. Null if nothing ticked. */
  built?: Maybe<Tier>;
  /** Ids to tick, one per tier at or below `best`. */
  checkIds: Array<Scalars['String']['output']>;
  /** A tier your Sailing level allows but your Construction level doesn't. */
  constructionBlocked?: Maybe<Tier>;
  count: Scalars['Int']['output'];
  /** Facility (single-tier) rather than a tiered part. */
  facility: Scalars['Boolean']['output'];
  info: Scalars['String']['output'];
  key: Scalars['String']['output'];
  label: Scalars['String']['output'];
  /** The next tier above `best`. */
  next?: Maybe<Tier>;
  /** Where the levels and materials came from: wiki or curated. */
  source: Scalars['String']['output'];
  /** True when `built` is below `best`. */
  upgradeAvailable: Scalars['Boolean']['output'];
};

/** A documented price move after bot bans (researched editorial data). */
export type BotCaseStudy = {
  __typename?: 'BotCaseStudy';
  /** The NPC or activity the bots farmed, if the source names one. */
  activity?: Maybe<Scalars['String']['output']>;
  /** YYYY-MM-DD, or YYYY-MM when the source gives only a month. */
  date: Scalars['String']['output'];
  /** True when the claim rests on community reports rather than a Jagex statement or price data. */
  estimated: Scalars['Boolean']['output'];
  /** Grand Exchange item names involved. */
  items: Array<Scalars['String']['output']>;
  /** reddit, news, jagex, wiki or forum. */
  sourceKind: Scalars['String']['output'];
  sourceUrl: Scalars['String']['output'];
  title: Scalars['String']['output'];
  whatHappened: Scalars['String']['output'];
};

/** A source saying an NPC or activity is farmed by bots (researched editorial data). */
export type BotEvidence = {
  __typename?: 'BotEvidence';
  /** True when the claim rests on community reports rather than a Jagex statement. */
  estimated: Scalars['Boolean']['output'];
  /** What the source says, in one sentence. */
  evidence: Scalars['String']['output'];
  /** Items on the current Bot watch (after filters) this claim confirms. */
  fallingItems: Scalars['Int']['output'];
  /** Older than three years or undated: listed for context, but it confirms nothing. */
  historical: Scalars['Boolean']['output'];
  /** Items an activity claim names. Empty for NPC claims, which cover every common drop. */
  itemNames: Array<Scalars['String']['output']>;
  /** The gathering skill (lowercase id) for an activity claim. */
  skill?: Maybe<Scalars['String']['output']>;
  /** Publication date of the source (YYYY-MM-DD). */
  sourceDate?: Maybe<Scalars['String']['output']>;
  sourceUrl: Scalars['String']['output'];
  /** The named NPCs or activity that are in the snapshot, for links. */
  sources: Array<BotWatchSourceRef>;
  /** The NPCs or activity named. */
  title: Scalars['String']['output'];
};

/** Long-run signals for one item, from its own price and volume history. */
export type BotHistorySignals = {
  __typename?: 'BotHistorySignals';
  /** Highest guide price in the last three years, in gp. */
  high?: Maybe<Scalars['Float']['output']>;
  itemId: Scalars['Int']['output'];
  /** Lowest guide price in the last three years, in gp. */
  low?: Maybe<Scalars['Float']['output']>;
  /** Share of the last three years' guide prices at or below the latest one (0-1). Null with under two years of history. */
  percentile?: Maybe<Scalars['Float']['output']>;
  /** Only MULTI_YEAR_LOW, VOLUME_GLUT and SUPPLY_GONE. */
  signals: Array<BotSignal>;
  /** This week's average price against the week a month earlier (negative: falling). */
  trend?: Maybe<Scalars['Float']['output']>;
  /** This week's average daily volume / the median daily volume over the year before (Wiki data). */
  volumeRatio?: Maybe<Scalars['Float']['output']>;
};

export type BotMarketHistory = {
  __typename?: 'BotMarketHistory';
  /** Oldest first. */
  banWaves: Array<BanWave>;
  /** Newest first. */
  caseStudies: Array<BotCaseStudy>;
  patterns: Array<Scalars['String']['output']>;
  /** When the list was last researched. Null when there is none. */
  writtenAt?: Maybe<Scalars['String']['output']>;
};

/** Why an item is on the Bot watch. Signals are hints, not proof. */
export type BotSignal =
  /** A source on the researched botted list gives it at 1/1,000 or better. */
  | 'CONFIRMED_BOTTED_SOURCE'
  /** Combat only: an NPC below combat level 100, with no Slayer requirement, drops it at 1/128 or better. */
  | 'EASY_SOURCE'
  /** Jagex's guide price is in the lowest 10% of its last three years (needs two years of history). */
  | 'MULTI_YEAR_LOW'
  /** The price is within 10% of high alchemy minus a nature rune, which limits further falls. */
  | 'NEAR_ALCH_FLOOR'
  /** The price is within 10% of what a shop pays for it: a flat-price shop (hard floor) or any shop's 10%-of-value minimum (soft floor). */
  | 'NEAR_SHOP_FLOOR'
  /** This week's daily volume is at most half its one-year median while the price rises: supply has dried up, as after a ban wave. */
  | 'SUPPLY_GONE'
  /** Average daily volume is up at least 25% on the baseline week while the price fell. */
  | 'SUPPLY_RISING'
  /** This week's daily volume is at least twice its one-year median while the price falls: a flood of supply. */
  | 'VOLUME_GLUT';

export type BotWatch = {
  __typename?: 'BotWatch';
  /** First day (YYYY-MM-DD, UTC) of the baseline window. */
  baselineFrom: Scalars['String']['output'];
  /** The researched botted list for this tab, one entry per source and claim. */
  evidence: Array<BotEvidence>;
  /** When the botted list was last researched. Null when there is no list. */
  evidenceWrittenAt?: Maybe<Scalars['String']['output']>;
  kind: BotWatchKind;
  lookback: TrendLookback;
  /** First day (YYYY-MM-DD, UTC) of this week's window. */
  recentFrom: Scalars['String']['output'];
  /** Bot signals first, then the steepest fall. */
  rows: Array<BotWatchRow>;
  sources: Array<DataSource>;
  /** When the sources snapshot was synced. Null before the first sync:drops. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

/** Which Bot watch tab: NPC drops or gathering-skill products. */
export type BotWatchKind =
  | 'COMBAT'
  | 'SKILLING';

export type BotWatchRow = {
  __typename?: 'BotWatchRow';
  /** High alchemy value minus a nature rune, in gp. Null when the item has no high alchemy value. */
  alchFloor?: Maybe<Scalars['Float']['output']>;
  /** The same for the baseline week, in gp. */
  baselinePrice: Scalars['Float']['output'];
  /** price / baselinePrice - 1 (negative: falling). */
  change: Scalars['Float']['output'];
  /** Average units traded per day this week. */
  dailyVolume: Scalars['Float']['output'];
  /** price / alchFloor - 1. Null without an alch floor. */
  floorGap?: Maybe<Scalars['Float']['output']>;
  itemId: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Volume-weighted average price this week, in gp. */
  price: Scalars['Float']['output'];
  /** The most a shop reliably pays, in gp: a flat-price shop, or any shop's 10%-of-value minimum. Null without a shop value. */
  shopFloor?: Maybe<Scalars['Float']['output']>;
  /** price / shopFloor - 1. */
  shopFloorGap?: Maybe<Scalars['Float']['output']>;
  /** True when shopFloor is a flat-price shop (sell any amount at that price). */
  shopFloorHard: Scalars['Boolean']['output'];
  /** The flat-price shop behind shopFloor; null when it is the any-shop minimum. */
  shopFloorShop?: Maybe<Scalars['String']['output']>;
  signals: Array<BotSignal>;
  /** Every source of this tab's kind that gives it. */
  sourceCount: Scalars['Int']['output'];
  /** Up to five sources: botted ones that confirm it first, then the most frequent. */
  sources: Array<BotWatchSource>;
  /** Average daily volume against the baseline week (0.5 is 50% more). Null when the baseline week averaged under one trade a day. */
  volumeChange?: Maybe<Scalars['Float']['output']>;
};

export type BotWatchSource = {
  __typename?: 'BotWatchSource';
  /** On the researched botted list for this item. */
  botted: Scalars['Boolean']['output'];
  id: Scalars['String']['output'];
  kind: SourceKind;
  /** Combat level for an NPC; the skill level needed for this item from an activity. */
  level?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  /** The wiki's quantity as written, e.g. 5–15. */
  quantity: Scalars['String']['output'];
  /** The wiki's rarity as written, e.g. 3/128, or Per action. */
  rarity: Scalars['String']['output'];
  skill?: Maybe<Scalars['String']['output']>;
  slayerLevel?: Maybe<Scalars['Int']['output']>;
  wikiUrl: Scalars['String']['output'];
};

/** One NPC or gathering activity and everything tradeable it gives. */
export type BotWatchSourceDetail = {
  __typename?: 'BotWatchSourceDetail';
  baselineFrom: Scalars['String']['output'];
  /** Researched claims that this source is botted. */
  evidence: Array<BotEvidence>;
  id: Scalars['String']['output'];
  /** Most gp per kill or action first; items without a known rate last. */
  items: Array<BotWatchSourceItem>;
  kind: SourceKind;
  level?: Maybe<Scalars['Int']['output']>;
  lookback: TrendLookback;
  members?: Maybe<Scalars['Boolean']['output']>;
  name: Scalars['String']['output'];
  recentFrom: Scalars['String']['output'];
  skill?: Maybe<Scalars['String']['output']>;
  slayerLevel?: Maybe<Scalars['Int']['output']>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
};

/** One item an NPC drops or an activity produces, with its rates and this week's metrics. */
export type BotWatchSourceItem = {
  __typename?: 'BotWatchSourceItem';
  alchFloor?: Maybe<Scalars['Float']['output']>;
  baselinePrice?: Maybe<Scalars['Float']['output']>;
  /** This source confirms the item (it is on the researched botted list for it). */
  botted: Scalars['Boolean']['output'];
  /** Chance per kill or action (0-1). Null for word rarities such as Common. */
  chance?: Maybe<Scalars['Float']['output']>;
  change?: Maybe<Scalars['Float']['output']>;
  dailyVolume: Scalars['Float']['output'];
  floorGap?: Maybe<Scalars['Float']['output']>;
  /** perAction x this week's price, in gp. */
  gpPerAction?: Maybe<Scalars['Float']['output']>;
  itemId: Scalars['Int']['output'];
  /** Level needed for this item from this activity. */
  level?: Maybe<Scalars['Int']['output']>;
  /** Grand Exchange buy limit per 4 hours. */
  limit?: Maybe<Scalars['Int']['output']>;
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Average units per kill or action: chance x average quantity. */
  perAction?: Maybe<Scalars['Float']['output']>;
  /** This week's volume-weighted price, in gp. Null when untraded. */
  price?: Maybe<Scalars['Float']['output']>;
  quantity: Scalars['String']['output'];
  rarity: Scalars['String']['output'];
  shopFloor?: Maybe<Scalars['Float']['output']>;
  shopFloorGap?: Maybe<Scalars['Float']['output']>;
  shopFloorHard: Scalars['Boolean']['output'];
  shopFloorShop?: Maybe<Scalars['String']['output']>;
  signals: Array<BotSignal>;
  /** NPCs or activities (of this kind) that give the item, this one included. */
  sourceCount: Scalars['Int']['output'];
  volumeChange?: Maybe<Scalars['Float']['output']>;
};

/** An NPC or gathering activity, as a link target. */
export type BotWatchSourceRef = {
  __typename?: 'BotWatchSourceRef';
  /** Wiki page name; the id in Bot watch detail URLs. */
  id: Scalars['String']['output'];
  kind: SourceKind;
  /** Combat level for an NPC; the skill level needed for an activity. */
  level?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  /** The gathering skill (lowercase id) for an activity; null for an NPC. */
  skill?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
};

export type CombatMethod = {
  __typename?: 'CombatMethod';
  attention: Attention;
  estimated: Scalars['Boolean']['output'];
  fromLevel: Scalars['Int']['output'];
  gpPerHour?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  notes: Scalars['String']['output'];
  requirements: Array<Scalars['String']['output']>;
  sourceUrl: Scalars['String']['output'];
  style: Scalars['String']['output'];
  trains: Array<Scalars['ID']['output']>;
  xpPerHourHigh?: Maybe<Scalars['Int']['output']>;
  xpPerHourLow?: Maybe<Scalars['Int']['output']>;
};

export type ConstructionContractReward = {
  __typename?: 'ConstructionContractReward';
  /** Carpenter points for one. */
  cost: Scalars['Int']['output'];
  description: Scalars['String']['output'];
  /** Stable id from the Wiki item name. The owned tick is mahogany-homes-<id>. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

/** One contract tier. Planks, bars and XP are the Wiki's averages per contract. */
export type ConstructionContractTier = {
  __typename?: 'ConstructionContractTier';
  avgBars: Scalars['Float']['output'];
  avgPlanks: Scalars['Float']['output'];
  avgXp: Scalars['Float']['output'];
  /** With the full carpenter's outfit. */
  avgXpWithOutfit: Scalars['Float']['output'];
  /** XP for completing the contract, which is part of avgXp. */
  completionXp: Scalars['Float']['output'];
  /** Average planks and steel bars at the latest buy prices. Null when either has no price. */
  costPerContract?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  plank: Scalars['String']['output'];
  plankPrice?: Maybe<ItemPrice>;
  /** Carpenter points for one contract. */
  points: Scalars['Int']['output'];
  sackXpPerHourHigh: Scalars['Float']['output'];
  /** With a plank sack. */
  sackXpPerHourLow: Scalars['Float']['output'];
  xpPerHourHigh: Scalars['Float']['output'];
  xpPerHourLow: Scalars['Float']['output'];
};

export type ConstructionHub = {
  __typename?: 'ConstructionHub';
  mahoganyHomes: ConstructionMahoganyHomes;
  milestones: ConstructionMilestones;
  planks: ConstructionPlanks;
};

export type ConstructionMahoganyHomes = {
  __typename?: 'ConstructionMahoganyHomes';
  /** The reward shop's stock, in the Wiki's order. */
  rewards: Array<ConstructionContractReward>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:construction` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** Contract tiers, lowest level first. */
  tiers: Array<ConstructionContractTier>;
};

export type ConstructionMilestone = {
  __typename?: 'ConstructionMilestone';
  boostNote: Scalars['String']['output'];
  /** The level it can be built from with boosts. Null when the Wiki gives none. */
  boostedLevel?: Maybe<Scalars['Int']['output']>;
  gives: Array<Scalars['String']['output']>;
  /** Stable id from the Wiki page name. The built tick is milestones-<id>. */
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  /** Materials, or a room's cost in coins. */
  materials: Array<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  /** Levels needed in other skills. */
  otherReqs: Array<LevelReq>;
  /** The room and hotspot. Null for a room itself and for boat parts. */
  room?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
  /** XP for building it. */
  xp?: Maybe<Scalars['Float']['output']>;
};

/** One subsection of the Wiki's notable milestones, e.g. Teleports. */
export type ConstructionMilestoneSection = {
  __typename?: 'ConstructionMilestoneSection';
  /** What the `gives` column is called on the Wiki, e.g. Restores. */
  givesLabel: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  rows: Array<ConstructionMilestone>;
};

export type ConstructionMilestones = {
  __typename?: 'ConstructionMilestones';
  sections: Array<ConstructionMilestoneSection>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type ConstructionPlank = {
  __typename?: 'ConstructionPlank';
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  log: Scalars['String']['output'];
  logItemId?: Maybe<Scalars['Int']['output']>;
  logPrice?: Maybe<ItemPrice>;
  name: Scalars['String']['output'];
  /** Coins per plank taken by Plank Make, before runes. */
  plankMakeFee: Scalars['Int']['output'];
  price?: Maybe<ItemPrice>;
  /** Coins per plank at a sawmill. */
  sawmillFee: Scalars['Int']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type ConstructionPlankMake = {
  __typename?: 'ConstructionPlankMake';
  magicLevel: Scalars['Int']['output'];
  quest: Scalars['String']['output'];
  /** Runes for one cast, which makes one plank. */
  runes: Array<ConstructionSpellRune>;
};

export type ConstructionPlanks = {
  __typename?: 'ConstructionPlanks';
  /** Null until the snapshot has been synced. */
  plankMake?: Maybe<ConstructionPlankMake>;
  planks: Array<ConstructionPlank>;
  servants: Array<ConstructionServant>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** Trips a servant makes for each wage. */
  tripsPerPayment?: Maybe<Scalars['Int']['output']>;
};

export type ConstructionServant = {
  __typename?: 'ConstructionServant';
  /** Items per trip. */
  capacity: Scalars['Int']['output'];
  food: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Takes logs to the sawmill. */
  sawmill: Scalars['Boolean']['output'];
  tripSeconds: Scalars['Float']['output'];
  tripTicks: Scalars['Int']['output'];
  /** Coins for each payment, which covers tripsPerPayment trips. */
  wage: Scalars['Int']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type ConstructionSpellRune = {
  __typename?: 'ConstructionSpellRune';
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  price?: Maybe<ItemPrice>;
  quantity: Scalars['Float']['output'];
};

export type CookingBurnFood = {
  __typename?: 'CookingBurnFood';
  /** Methods the Wiki's tables do not list for this food are left out. */
  burn: Array<CookingBurnPoint>;
  /** Level to cook it. Null when the Cooking actions do not settle it. */
  cookingLevel?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Set when two of the Wiki's tables give different levels. */
  note: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type CookingBurnLevels = {
  __typename?: 'CookingBurnLevels';
  /** In the Wiki's order. A food in two of its tables is one row. */
  foods: Array<CookingBurnFood>;
  sources: Array<DataSource>;
  /** When the burn level snapshot was synced. Null until `pnpm sync:cooking` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type CookingBurnPoint = {
  __typename?: 'CookingBurnPoint';
  /** Set only when status is STOPS. */
  level?: Maybe<Scalars['Int']['output']>;
  method: CookingMethod;
  status: CookingBurnStatus;
};

export type CookingBurnStatus =
  /** N/A on the Wiki: the method does not apply or changes nothing. */
  | 'NA'
  /** Can still burn at level 99. */
  | 'NEVER'
  /** Never burns from the point's level on. */
  | 'STOPS'
  /** The Wiki does not know the level. */
  | 'UNKNOWN';

export type CookingFood = {
  __typename?: 'CookingFood';
  /** In the Wiki's order: popular, then blighted, then niche. */
  foods: Array<CookingHealingFood>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type CookingFoodGroup =
  /** Can only be eaten in the Wilderness and other PvP places. */
  | 'BLIGHTED'
  | 'NICHE'
  | 'POPULAR';

export type CookingHealingFood = {
  __typename?: 'CookingHealingFood';
  /** Null when it is not made with Cooking. */
  cookingLevel?: Maybe<Scalars['Int']['output']>;
  /** Instant-buy price over the fewest hitpoints it can heal. */
  gpPerHitpointHigh?: Maybe<Scalars['Float']['output']>;
  /** Instant-buy price over the most hitpoints it can heal. Null without a price or a number. */
  gpPerHitpointLow?: Maybe<Scalars['Float']['output']>;
  group: CookingFoodGroup;
  healsHigh?: Maybe<Scalars['Int']['output']>;
  /** Total hitpoints for the whole item, every bite included. Null when only healsText is clear. */
  healsLow?: Maybe<Scalars['Int']['output']>;
  /** True when the amount depends on the player's Hitpoints level. */
  healsScale: Scalars['Boolean']['output'];
  /** The Wiki's own wording, e.g. 4 × 3 or 9 + 8. */
  healsText: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Latest Grand Exchange price. Null when untradeable. */
  price?: Maybe<ItemPrice>;
  /** The Wiki's wording when the requirement is not a plain list of levels. */
  requirementText: Scalars['String']['output'];
  /** Every level the Wiki lists, gathering skills included. */
  skillReqs: Array<LevelReq>;
  wikiUrl: Scalars['String']['output'];
};

export type CookingHub = {
  __typename?: 'CookingHub';
  burnLevels: CookingBurnLevels;
  food: CookingFood;
};

/** A way to cook, as the Wiki's burn level tables name it. */
export type CookingMethod =
  | 'FIRE'
  /** Cooking gauntlets at a fire or normal range. */
  | 'GAUNTLETS'
  | 'GAUNTLETS_HOSIDIUS_5'
  | 'GAUNTLETS_HOSIDIUS_10'
  /** The Hosidius Kitchen. */
  | 'HOSIDIUS_5'
  /** The Hosidius Kitchen with the elite Kourend & Kebos Diary. */
  | 'HOSIDIUS_10'
  /** The Lumbridge Castle range. */
  | 'LUMBRIDGE'
  /** The Ruins of Camdozaal's Preparation Table. */
  | 'PREPARATION'
  | 'PREPARATION_BUFF'
  | 'RANGE';

export type CraftingBoltTips = {
  __typename?: 'CraftingBoltTips';
  fletchingLevel: Scalars['Int']['output'];
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  price?: Maybe<ItemPrice>;
  /** Tips from one cut gem. */
  quantity: Scalars['Int']['output'];
};

/** What the matching enchanting spell makes. */
export type CraftingEnchant = {
  __typename?: 'CraftingEnchant';
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  magicLevel: Scalars['Int']['output'];
  magicXp: Scalars['Float']['output'];
  /** What else the enchanted item needs, from the Wiki's footnote. */
  note?: Maybe<Scalars['String']['output']>;
  price?: Maybe<ItemPrice>;
  /** Runes at the instant-buy price. Null when any has no price. */
  runeCost?: Maybe<Scalars['Float']['output']>;
  /** Runes for one cast, which enchants one item. */
  runes: Array<ItemQty>;
  spell: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type CraftingGem = {
  __typename?: 'CraftingGem';
  /** Null when the gem makes no bolt tips. */
  boltTips?: Maybe<CraftingBoltTips>;
  /** Only gems that can be crushed. */
  crush?: Maybe<CraftingGemCrush>;
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  level: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  uncut: Scalars['String']['output'];
  uncutItemId?: Maybe<Scalars['Int']['output']>;
  uncutPrice?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
  xp: Scalars['Float']['output'];
};

/** Success-chart values at levels 1 and 99, out of 256. */
export type CraftingGemCrush = {
  __typename?: 'CraftingGemCrush';
  high: Scalars['Int']['output'];
  low: Scalars['Int']['output'];
  /** XP for a gem that is crushed. */
  xp: Scalars['Float']['output'];
};

export type CraftingGems = {
  __typename?: 'CraftingGems';
  /** Lowest level first. */
  gems: Array<CraftingGem>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type CraftingHideItem = {
  __typename?: 'CraftingHideItem';
  category: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  leatherId: Scalars['ID']['output'];
  leatherQuantity: Scalars['Int']['output'];
  level: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Other inputs at the instant-buy price. Null when any has no price. */
  otherCost?: Maybe<Scalars['Float']['output']>;
  /** Thread, or a wooden shield and nails. */
  otherInputs: Array<ItemQty>;
  price?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
  xp: Scalars['Float']['output'];
};

export type CraftingHideSource = {
  __typename?: 'CraftingHideSource';
  fees: Array<CraftingTanFee>;
  hide: Scalars['String']['output'];
  hideItemId?: Maybe<Scalars['Int']['output']>;
  price?: Maybe<ItemPrice>;
  /** Whether Tan Leather works on it. */
  spell: Scalars['Boolean']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type CraftingHides = {
  __typename?: 'CraftingHides';
  items: Array<CraftingHideItem>;
  leathers: Array<CraftingLeather>;
  sources: Array<DataSource>;
  /** The Tan Leather spell. Null until synced. */
  spell?: Maybe<CraftingTanSpell>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  tannerGroups: Array<CraftingTannerGroup>;
};

export type CraftingHub = {
  __typename?: 'CraftingHub';
  gems: CraftingGems;
  hides: CraftingHides;
  jewellery: CraftingJewellery;
};

export type CraftingJewellery = {
  __typename?: 'CraftingJewellery';
  /** Grouped by gem, plain gold first, in the Wiki's order. */
  items: Array<CraftingJewelleryItem>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:crafting` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type CraftingJewelleryItem = {
  __typename?: 'CraftingJewelleryItem';
  enchant?: Maybe<CraftingEnchant>;
  gem?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  /** Bar, gem and string for one item. */
  inputs: Array<ItemQty>;
  itemId?: Maybe<Scalars['Int']['output']>;
  level: Scalars['Int']['output'];
  /** Inputs at the instant-buy price. Null when any has no price. */
  materialCost?: Maybe<Scalars['Float']['output']>;
  members: Scalars['Boolean']['output'];
  /** Gold or Silver. */
  metal: Scalars['String']['output'];
  name: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  /** ring, necklace, bracelet, amulet, symbol or tiara. */
  type: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
  /** Crafting XP for every step, stringing included. */
  xp: Scalars['Float']['output'];
};

export type CraftingLeather = {
  __typename?: 'CraftingLeather';
  /** Hides that become this leather. Empty for a hide used as it is. */
  hides: Array<CraftingHideSource>;
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
};

/** Coins per hide. A range is the price with every diary tier done, and with none. */
export type CraftingTanFee = {
  __typename?: 'CraftingTanFee';
  coinsHigh: Scalars['Int']['output'];
  coinsLow: Scalars['Int']['output'];
  groupId: Scalars['ID']['output'];
};

export type CraftingTanSpell = {
  __typename?: 'CraftingTanSpell';
  hidesPerCast: Scalars['Int']['output'];
  magicLevel: Scalars['Int']['output'];
  magicXp: Scalars['Float']['output'];
  name: Scalars['String']['output'];
  requirement: Scalars['String']['output'];
  /** Runes for one cast at the instant-buy price. Null when any has no price. */
  runeCost?: Maybe<Scalars['Float']['output']>;
  runes: Array<ItemQty>;
  wikiUrl: Scalars['String']['output'];
};

export type CraftingTanner = {
  __typename?: 'CraftingTanner';
  location: Scalars['String']['output'];
  name: Scalars['String']['output'];
  /** What it takes to use this tanner. Null when anyone can. */
  requirement?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
};

/** Tanners who charge the same. */
export type CraftingTannerGroup = {
  __typename?: 'CraftingTannerGroup';
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  tanners: Array<CraftingTanner>;
};

export type CrewAssignment = {
  __typename?: 'CrewAssignment';
  activity: Scalars['String']['output'];
  crew: Scalars['String']['output'];
};

export type CrewPlan = {
  __typename?: 'CrewPlan';
  assignments: Array<CrewAssignment>;
  note: Scalars['String']['output'];
  recruits: Array<Crewmate>;
  slots: Scalars['Int']['output'];
};

export type Crewmate = {
  __typename?: 'Crewmate';
  available: Scalars['Boolean']['output'];
  id: Scalars['String']['output'];
  level: Scalars['Int']['output'];
  location: Scalars['String']['output'];
  /** Missing non-Sailing requirements. */
  missing: Array<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  recruited: Scalars['Boolean']['output'];
  requirements: Scalars['String']['output'];
  /** Helmsmanship / Privateering / Deckhandiness. */
  stats: Scalars['String']['output'];
};

export type DataInfo = {
  __typename?: 'DataInfo';
  notes: Array<Scalars['String']['output']>;
  snapshots: Array<SnapshotInfo>;
  sources: Array<DataSource>;
};

export type DataSource = {
  __typename?: 'DataSource';
  label: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type DefenceArmour = {
  __typename?: 'DefenceArmour';
  pieces: Array<ArmourPiece>;
  sources: Array<DataSource>;
  /** When the armour snapshot was synced. Null until `pnpm sync:defence` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type DefenceHub = {
  __typename?: 'DefenceHub';
  armour: DefenceArmour;
  /** Level gates in ascending level order. Does not depend on the player. */
  milestones: Array<DefenceMilestone>;
};

export type DefenceMilestone = {
  __typename?: 'DefenceMilestone';
  /** Other requirements or a count, when there is one. */
  detail?: Maybe<Scalars['String']['output']>;
  /** Stable id, e.g. armour-40, quests-65, prayer-piety. */
  id: Scalars['ID']['output'];
  kind: DefenceMilestoneKind;
  level: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  /** Id of the hub tab that lists what the row summarises (armour, quests). */
  tab?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  /** Wiki page for the milestone, when it has a single one. */
  url?: Maybe<Scalars['String']['output']>;
};

export type DefenceMilestoneKind =
  | 'ARMOUR'
  | 'DIARY'
  | 'OTHER'
  | 'PRAYER'
  | 'QUEST';

export type DiaryTier = {
  __typename?: 'DiaryTier';
  area: Scalars['String']['output'];
  /** Stable id, e.g. ardougne-hard. Used for saved ticks. */
  id: Scalars['ID']['output'];
  questReqs: Array<Scalars['String']['output']>;
  skillReqs: Array<LevelReq>;
  tier: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

/** A drop rate as the Wiki writes it: num in den searches. */
export type DropRate = {
  __typename?: 'DropRate';
  den: Scalars['Int']['output'];
  num: Scalars['Int']['output'];
};

export type EssencePouch = {
  __typename?: 'EssencePouch';
  /** The most the pouch holds. */
  capacity: Scalars['Int']['output'];
  /** Ascending by level; the pouch holds the last step at or below the player's level. */
  capacityByLevel: Array<PouchCapacityStep>;
  /** Stable tick id, e.g. pouch-small. */
  id: Scalars['ID']['output'];
  /** Level to use the pouch at all. */
  level: Scalars['Int']['output'];
  /** Upper end of the level range the Wiki gives (colossal: 85). */
  levelMax?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  /** The Wiki's footnote for the row. Empty when none. */
  note: Scalars['String']['output'];
  obtainedBy: Scalars['String']['output'];
  /** True when the pouch is carried instead of the smaller pouches, not with them (colossal). */
  replacesPrevious: Scalars['Boolean']['output'];
  /** The Wiki's uses before decay, as written (No decay, 45). */
  usesBeforeDecay: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type FarmingCarriedItem = {
  __typename?: 'FarmingCarriedItem';
  name: Scalars['String']['output'];
  requirements: FarmingRequirements;
  /** One slot however many are brought. */
  stackable: Scalars['Boolean']['output'];
  tradeable: Scalars['Boolean']['output'];
};

export type FarmingCompost = {
  __typename?: 'FarmingCompost';
  /** The bucket that holds it, and the patches one bucketful then treats. */
  bucket: Scalars['String']['output'];
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  price?: Maybe<ItemPrice>;
  usesPerBucket: Scalars['Int']['output'];
};

export type FarmingContractTask = {
  __typename?: 'FarmingContractTask';
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** The seed pack tier it pays. */
  packTier: Scalars['Int']['output'];
  patchType: Scalars['String']['output'];
};

export type FarmingContractTier = {
  __typename?: 'FarmingContractTier';
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  tasks: Array<FarmingContractTask>;
};

export type FarmingCrop = {
  __typename?: 'FarmingCrop';
  checkXp?: Maybe<Scalars['Float']['output']>;
  growthStages: Scalars['Int']['output'];
  /** Items the Wiki's totals assume are harvested. Null when it gives no figure. */
  harvestCount?: Maybe<Scalars['Float']['output']>;
  /** XP for each item harvested. */
  harvestXp?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** What a gardener takes to protect one patch. Empty when nobody protects it. */
  payment: Array<ItemQty>;
  plantXp: Scalars['Float']['output'];
  produce?: Maybe<Scalars['String']['output']>;
  produceItemId?: Maybe<Scalars['Int']['output']>;
  producePrice?: Maybe<ItemPrice>;
  /** Plants that protect an allotment crop. */
  protectedBy: Array<Scalars['String']['output']>;
  /** The Wiki's words when there is no payment. */
  protectionNote: Scalars['String']['output'];
  /** What is planted instead of the seed, for trees. */
  sapling?: Maybe<Scalars['String']['output']>;
  saplingItemId?: Maybe<Scalars['Int']['output']>;
  saplingPrice?: Maybe<ItemPrice>;
  seed: Scalars['String']['output'];
  seedItemId?: Maybe<Scalars['Int']['output']>;
  seedPrice?: Maybe<ItemPrice>;
  /** Null when the Wiki's tables do not say. */
  seedsPerPatch?: Maybe<Scalars['Int']['output']>;
  stageMinutes: Scalars['Int']['output'];
  /** Which of the Wiki's seed tables it is in, e.g. fruit-tree. */
  type: Scalars['ID']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type FarmingCrops = {
  __typename?: 'FarmingCrops';
  crops: Array<FarmingCrop>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type FarmingDiaryReq = {
  __typename?: 'FarmingDiaryReq';
  /** The diary tier id that a profile's diary ticks use. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type FarmingGear = {
  __typename?: 'FarmingGear';
  effect: Scalars['String']['output'];
  item: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type FarmingHub = {
  __typename?: 'FarmingHub';
  crops: FarmingCrops;
  patches: FarmingPatches;
  rewards: FarmingRewards;
  runSetup: FarmingRunSetup;
};

/** All patches of one type at one location. */
export type FarmingPatch = {
  __typename?: 'FarmingPatch';
  bonuses: Array<FarmingPatchBonus>;
  count: Scalars['Int']['output'];
  gardener?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  location: Scalars['String']['output'];
  /** The lowest Farming level of any crop for this patch. */
  plantLevel: Scalars['Int']['output'];
  requirements: FarmingRequirements;
  transport: Array<FarmingTransport>;
  type: Scalars['ID']['output'];
  typeName: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type FarmingPatchBonus = {
  __typename?: 'FarmingPatchBonus';
  diseaseFree: Scalars['Boolean']['output'];
  requirements: FarmingRequirements;
  text: Scalars['String']['output'];
};

export type FarmingPatches = {
  __typename?: 'FarmingPatches';
  /** Teleport items named in the patch tables. */
  carried: Array<FarmingCarriedItem>;
  patches: Array<FarmingPatch>;
  sources: Array<DataSource>;
  /** Teleport spells named in the patch tables. */
  spells: Array<FarmingSpell>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type FarmingQuestReq = {
  __typename?: 'FarmingQuestReq';
  name: Scalars['String']['output'];
  /** The quest only has to be started or part done. */
  partial: Scalars['Boolean']['output'];
};

/** What has to be done first. Everything listed is needed. */
export type FarmingRequirements = {
  __typename?: 'FarmingRequirements';
  diaries: Array<FarmingDiaryReq>;
  /** Things the app cannot check, in the Wiki's words. */
  other: Array<Scalars['String']['output']>;
  quests: Array<FarmingQuestReq>;
  skills: Array<LevelReq>;
};

export type FarmingRewards = {
  __typename?: 'FarmingRewards';
  contracts: Array<FarmingContractTier>;
  plants: Array<FarmingTithePlant>;
  pointsPerHour?: Maybe<Scalars['Int']['output']>;
  /** The Tithe Farm reward shop, in the Wiki's order. */
  rewards: Array<FarmingTitheReward>;
  /** Fruit in one full sack, and the points for depositing it. */
  sackFruit?: Maybe<Scalars['Int']['output']>;
  sackPoints?: Maybe<Scalars['Int']['output']>;
  seedPacks: Array<FarmingSeedPack>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type FarmingRun = {
  __typename?: 'FarmingRun';
  gear: Array<FarmingGear>;
  id: Scalars['ID']['output'];
  /** Teleport items and networks the Wiki's guide to this run uses. */
  kit: Array<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  tools: Array<Scalars['String']['output']>;
};

export type FarmingRunRules = {
  __typename?: 'FarmingRunRules';
  /** Coins a gardener takes to clear one tree or fruit tree. */
  clearCost: Scalars['Int']['output'];
  compost: FarmingCompost;
  /** Held to use a fairy ring. */
  fairyRingStaff: Scalars['String']['output'];
  /** Herbs per patch that the Wiki's profit figures assume. */
  herbsForProfit: Scalars['Float']['output'];
  /** Herbs per patch that the Wiki's XP totals assume. */
  herbsForXp: Scalars['Float']['output'];
  leprechaunStores: Array<Scalars['String']['output']>;
  /** The diary tier id that does away with the staff. */
  noStaffDiary: Scalars['ID']['output'];
  /** The Wiki's inventories carry payments as bank notes. */
  notedPayments: Scalars['Boolean']['output'];
  /** Farmer's outfit bonus, in percent. */
  outfitBonus: Scalars['Float']['output'];
};

export type FarmingRunSetup = {
  __typename?: 'FarmingRunSetup';
  /** Null until the snapshot has been synced. */
  rules?: Maybe<FarmingRunRules>;
  runs: Array<FarmingRun>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:farming` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** What a transport network, or an item without its own page, needs first. */
  unlocks: Array<FarmingUnlock>;
};

/** Rolls on each seed table, as the Wiki words them. */
export type FarmingSeedPack = {
  __typename?: 'FarmingSeedPack';
  high: Scalars['String']['output'];
  low: Scalars['String']['output'];
  medium: Scalars['String']['output'];
  tier: Scalars['Int']['output'];
  total: Scalars['String']['output'];
};

export type FarmingSpell = {
  __typename?: 'FarmingSpell';
  magicLevel: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  quests: Array<Scalars['String']['output']>;
  runes: Array<FarmingSpellRune>;
  spellbook: Scalars['String']['output'];
  /** The tablet that does the same teleport. */
  tablet?: Maybe<Scalars['String']['output']>;
};

export type FarmingSpellRune = {
  __typename?: 'FarmingSpellRune';
  item: Scalars['String']['output'];
  quantity: Scalars['Int']['output'];
};

export type FarmingTithePlant = {
  __typename?: 'FarmingTithePlant';
  /** Bonus XP for the 75th fruit put in a sack. */
  bonusXp: Scalars['Float']['output'];
  harvestXp: Scalars['Float']['output'];
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  xpPerHour: Scalars['Float']['output'];
  /** With the full farmer's outfit. */
  xpPerHourWithOutfit: Scalars['Float']['output'];
};

export type FarmingTitheReward = {
  __typename?: 'FarmingTitheReward';
  /** Tithe Farm points. */
  cost: Scalars['Int']['output'];
  description: Scalars['String']['output'];
  /** Stable id from the Wiki item name. The owned tick is rewards-<id>. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  /** A one-off unlock, not something bought again and again. */
  permanent: Scalars['Boolean']['output'];
  wikiUrl: Scalars['String']['output'];
};

/** One way to the patch: every network listed and, if there are items or a spell, any one of those. */
export type FarmingTransport = {
  __typename?: 'FarmingTransport';
  items: Array<Scalars['String']['output']>;
  networks: Array<Scalars['String']['output']>;
  requirements: FarmingRequirements;
  spell?: Maybe<Scalars['String']['output']>;
  text: Scalars['String']['output'];
};

export type FarmingUnlock = {
  __typename?: 'FarmingUnlock';
  name: Scalars['String']['output'];
  requirements: FarmingRequirements;
};

export type FiremakingCremation = {
  __typename?: 'FiremakingCremation';
  logId: Scalars['ID']['output'];
  prayerXp: Scalars['Float']['output'];
  /** With the Hard Morytania Diary. */
  prayerXpWithDiary: Scalars['Float']['output'];
  remainsId: Scalars['ID']['output'];
};

export type FiremakingHub = {
  __typename?: 'FiremakingHub';
  logs: FiremakingLogs;
  shades: FiremakingShades;
  wintertodt: FiremakingWintertodt;
};

export type FiremakingLog = {
  __typename?: 'FiremakingLog';
  campfireXpPerHourHigh?: Maybe<Scalars['Float']['output']>;
  /** XP per hour on a Forester's Campfire. Null when the Wiki's campfire table has no row for the log. */
  campfireXpPerHourLow?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Latest Grand Exchange price. Null when it is not sold there. */
  price?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
  xp: Scalars['Float']['output'];
};

export type FiremakingLogs = {
  __typename?: 'FiremakingLogs';
  campfireLogsPerHourHigh?: Maybe<Scalars['Int']['output']>;
  /** Logs an hour on a Forester's Campfire with little effort, and tended at once each time. */
  campfireLogsPerHourLow?: Maybe<Scalars['Int']['output']>;
  /** In the Wiki's order, lowest level first. */
  logs: Array<FiremakingLog>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type FiremakingPyreLog = {
  __typename?: 'FiremakingPyreLog';
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  /** Firemaking level to burn it. */
  level: Scalars['Int']['output'];
  /** The plain log and the oil vial it is made from. */
  log: Scalars['String']['output'];
  logItemId?: Maybe<Scalars['Int']['output']>;
  /** Instant-buy price of the plain log and the oil. Null when either has no price. */
  materialsCost?: Maybe<Scalars['Float']['output']>;
  name: Scalars['String']['output'];
  oil: Scalars['String']['output'];
  /** Doses of sacred oil to make one. */
  oilDoses: Scalars['Int']['output'];
  oilItemId?: Maybe<Scalars['Int']['output']>;
  /** Latest Grand Exchange price of the finished pyre log. */
  price?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
  /** Firemaking XP for one cremation. */
  xp: Scalars['Float']['output'];
  /** The Wiki's own figure with the Elite Morytania Diary. */
  xpWithDiary: Scalars['Float']['output'];
};

export type FiremakingRollThreshold = {
  __typename?: 'FiremakingRollThreshold';
  points: Scalars['Int']['output'];
  rolls: Scalars['Int']['output'];
};

export type FiremakingShadeKey = {
  __typename?: 'FiremakingShadeKey';
  /** Percent chance of a key of this metal from one cremation. */
  chance: Scalars['Float']['output'];
  /** Trim colours, worst loot first. */
  colours: Array<Scalars['String']['output']>;
  metal: Scalars['String']['output'];
};

export type FiremakingShadeRemains = {
  __typename?: 'FiremakingShadeRemains';
  coinsHigh: Scalars['Int']['output'];
  coinsLow: Scalars['Int']['output'];
  combatLevel: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  /** Key that opens the shade's part of the catacombs. Null when none is needed. */
  keyNeeded?: Maybe<Scalars['String']['output']>;
  keys: Array<FiremakingShadeKey>;
  name: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  shade: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type FiremakingShades = {
  __typename?: 'FiremakingShades';
  /** Percent chance of coins instead of a key from one cremation. */
  coinChance?: Maybe<Scalars['Float']['output']>;
  /** Every pair of pyre log and remains the Wiki allows. */
  cremations: Array<FiremakingCremation>;
  logs: Array<FiremakingPyreLog>;
  /** Quest needed for the minigame. */
  quest?: Maybe<Scalars['String']['output']>;
  /** Lowest tier first. */
  remains: Array<FiremakingShadeRemains>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type FiremakingWintertodt = {
  __typename?: 'FiremakingWintertodt';
  actions: Array<FiremakingWintertodtAction>;
  /** Firemaking level needed to take part. */
  level?: Maybe<Scalars['Int']['output']>;
  sources: Array<DataSource>;
  /** When the Wintertodt snapshot was synced. Null until `pnpm sync:firemaking` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** Points that give certain reward rolls, lowest first. The first is the least for any reward. */
  thresholds: Array<FiremakingRollThreshold>;
  /** Unique rewards a player keeps, in the Wiki's order. */
  uniques: Array<FiremakingWintertodtUnique>;
};

export type FiremakingWintertodtAction = {
  __typename?: 'FiremakingWintertodtAction';
  /** light-brazier, cut-root, feed-root, fletch-root, feed-kindling, fix-brazier, make-potion, heal-pyromancer or win. */
  id: Scalars['ID']['output'];
  /** XP is this times the player's level in the skill. */
  multiplier?: Maybe<Scalars['Float']['output']>;
  name: Scalars['String']['output'];
  /** Null when the Wiki lists no points. */
  points?: Maybe<Scalars['Int']['output']>;
  /** Skill id that gains XP. Null when the Wiki lists no XP. */
  skill?: Maybe<Scalars['String']['output']>;
};

export type FiremakingWintertodtUnique = {
  __typename?: 'FiremakingWintertodtUnique';
  /** Stable id from the Wiki item name, e.g. warm-gloves. The owned tick is wintertodt-<id>. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  /** Chance per search is 1 in this, counting the earlier rolls that must fail first. */
  oneIn: Scalars['Float']['output'];
  /** The roll's name when several items share it, e.g. Pyromancer outfit. */
  sharedRoll?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
};

export type FishingCatch = {
  __typename?: 'FishingCatch';
  /** False for boots, caskets and everything else that is not a fish. */
  fish: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** The Wiki's qualifier, e.g. net. Empty when none. */
  note: Scalars['String']['output'];
  /** Every level here is needed. Empty when the Wiki gives none. */
  reqs: Array<LevelReq>;
};

export type FishingFish = {
  __typename?: 'FishingFish';
  caughtWith: Array<Scalars['String']['output']>;
  cookedItemId?: Maybe<Scalars['Int']['output']>;
  /** Latest Grand Exchange price of the cooked fish. Null when it is not cooked or untradeable. */
  cookedPrice?: Maybe<ItemPrice>;
  /** Level to cook, cut or prepare it. Null when the Wiki gives none. */
  cookingLevel?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  /** Fishing level. */
  level: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** What is done to it, e.g. cooked or cut. Null when nothing is. */
  process?: Maybe<Scalars['String']['output']>;
  /** What it turns into. Null when nothing. */
  product?: Maybe<Scalars['String']['output']>;
  /** Latest Grand Exchange price of the raw fish. Null when untradeable. */
  rawPrice?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
  /** Null when the XP varies. */
  xp?: Maybe<Scalars['Float']['output']>;
};

export type FishingFishTable = {
  __typename?: 'FishingFishTable';
  fish: Array<FishingFish>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type FishingHub = {
  __typename?: 'FishingHub';
  fish: FishingFishTable;
  spots: FishingSpots;
  tempoross: FishingTempoross;
};

export type FishingLocation = {
  __typename?: 'FishingLocation';
  /** Null for boat spots, which the Wiki does not mark. */
  members?: Maybe<Scalars['Boolean']['output']>;
  name: Scalars['String']['output'];
};

export type FishingReward = {
  __typename?: 'FishingReward';
  /** True for one-off rewards, which can be ticked. */
  collectable: Scalars['Boolean']['output'];
  /** Stable id from the Wiki item name. The owned tick is tempoross-<id>. */
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  notes: Array<Scalars['String']['output']>;
  /** Latest Grand Exchange price. Null when untradeable. */
  price?: Maybe<ItemPrice>;
  quantityMax: Scalars['Int']['output'];
  quantityMin: Scalars['Int']['output'];
  /** Chance per reward permit. */
  rarity: DropRate;
  wikiUrl: Scalars['String']['output'];
};

export type FishingSpot = {
  __typename?: 'FishingSpot';
  /** Boats that can fish it. Empty for land spots. The Wiki lists no Sailing level. */
  boats: Array<Scalars['String']['output']>;
  catches: Array<FishingCatch>;
  /** Stable id from the spot's Wiki page. */
  id: Scalars['ID']['output'];
  /** land or boat. */
  kind: Scalars['String']['output'];
  locations: Array<FishingLocation>;
  /** The spot as the Wiki words it, e.g. Cage/Harpoon. */
  name: Scalars['String']['output'];
  /** Quests named on the spot's own page. */
  quests: Array<Scalars['String']['output']>;
  /** One entry per way to fish the spot. */
  tools: Array<Scalars['String']['output']>;
  /** From the Wiki's Untradeable catch table. */
  untradeable: Scalars['Boolean']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type FishingSpots = {
  __typename?: 'FishingSpots';
  sources: Array<DataSource>;
  spots: Array<FishingSpot>;
  /** When the spot snapshot was synced. Null until `pnpm sync:fishing` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type FishingTempoross = {
  __typename?: 'FishingTempoross';
  /** Null until synced. */
  permits?: Maybe<TemporossPermits>;
  points: Array<TemporossPoints>;
  rates: Array<TemporossRate>;
  rewards: Array<FishingReward>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** Every level from 35 to 99. */
  xpPerAction: Array<TemporossActionXp>;
};

/** A finished bow, crossbow or shield and the stages of making it. */
export type FletchingBow = {
  __typename?: 'FletchingBow';
  id: Scalars['ID']['output'];
  kind: FletchingBowKind;
  level: Scalars['Int']['output'];
  log: Scalars['String']['output'];
  name: Scalars['String']['output'];
  /** Quest or unlock needed. Null when the Wiki names none. */
  requirement?: Maybe<Scalars['String']['output']>;
  /** The cut first, the string last. A shield has only the cut. */
  steps: Array<FletchingStep>;
  wikiUrl: Scalars['String']['output'];
};

export type FletchingBowKind =
  | 'crossbow'
  | 'longbow'
  | 'ogre_bow'
  | 'shield'
  | 'shortbow';

export type FletchingBows = {
  __typename?: 'FletchingBows';
  /** Bows, then crossbows, then shields, in the Wiki's order. */
  bows: Array<FletchingBow>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:fletching` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type FletchingHub = {
  __typename?: 'FletchingHub';
  bows: FletchingBows;
  projectiles: FletchingProjectiles;
  valeTotems: FletchingValeTotems;
};

export type FletchingItem = {
  __typename?: 'FletchingItem';
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  /** Null for an untradeable item. */
  price?: Maybe<ItemPrice>;
  quantity: Scalars['Float']['output'];
};

export type FletchingProjectile = {
  __typename?: 'FletchingProjectile';
  id: Scalars['ID']['output'];
  /** Materials for one set. */
  inputs: Array<FletchingItem>;
  kind: FletchingProjectileKind;
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  note: Scalars['String']['output'];
  /** The finished items. Its quantity is the set size. */
  output: FletchingItem;
  /** What the rate assumes. Empty when the Wiki does not say. */
  rateNote: Scalars['String']['output'];
  requirement?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
  /** The Wiki table's rate. Null when the table gives none. */
  xpPerHour?: Maybe<Scalars['Float']['output']>;
  xpPerSet: Scalars['Float']['output'];
};

export type FletchingProjectileKind =
  | 'arrow'
  | 'bolt'
  | 'dart'
  | 'javelin'
  | 'ogre_arrow'
  | 'other'
  | 'tipped_bolt';

export type FletchingProjectiles = {
  __typename?: 'FletchingProjectiles';
  /** Quest needed to smith dart tips. Fletching darts does not need it. */
  dartTipQuest?: Maybe<Scalars['String']['output']>;
  projectiles: Array<FletchingProjectile>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

/** One stage, which makes one item. */
export type FletchingStep = {
  __typename?: 'FletchingStep';
  inputs: Array<FletchingItem>;
  kind: FletchingStepKind;
  output: FletchingItem;
  xp: Scalars['Float']['output'];
};

export type FletchingStepKind =
  | 'cut'
  | 'limbs'
  | 'string';

export type FletchingValeTotems = {
  __typename?: 'FletchingValeTotems';
  decorationsPerTotem?: Maybe<Scalars['Int']['output']>;
  /** Fletching level to take part. Null until the snapshot has been synced. */
  level?: Maybe<Scalars['Int']['output']>;
  miniquest?: Maybe<Scalars['String']['output']>;
  /** Offerings used by one rummage, which also gives one research point. */
  offeringsPerRoll?: Maybe<Scalars['Int']['output']>;
  rewards: Array<ValeTotemReward>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  tiers: Array<ValeTotem>;
};

/** One line of the Forestry Shop's stock table. */
export type ForestryReward = {
  __typename?: 'ForestryReward';
  /** Anima-infused bark the shop charges. */
  barkCost: Scalars['Int']['output'];
  /** Stable id from the Wiki item name, e.g. log-basket. The owned tick is forestry-<id>. */
  id: Scalars['ID']['output'];
  /** The Wiki item name. */
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  /** Other items handed over with the bark (the Lumberjack piece a Forestry piece upgrades). */
  items: Array<ItemQty>;
  /** Logs handed over with the bark. */
  logs: Array<ItemQty>;
  /** Materials the Wiki describes in words rather than as an item and a quantity. */
  materialNotes: Array<Scalars['String']['output']>;
  /** Materials needed afterwards to craft the reward into its finished item. */
  materials: Array<ItemQty>;
  members: Scalars['Boolean']['output'];
  /** The shop's display name, e.g. Sawmill voucher (x10). */
  name: Scalars['String']['output'];
  /** Latest Grand Exchange price of the reward. Null when untradeable. */
  price?: Maybe<ItemPrice>;
  /** Skill levels needed to craft the reward into its finished item. */
  skillReqs: Array<LevelReq>;
  wikiUrl: Scalars['String']['output'];
};

/** One obtainable item with its best version's bonuses. */
export type GearItem = {
  __typename?: 'GearItem';
  crush: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  /** GE name, which can be an uncharged version of the item. */
  itemName?: Maybe<Scalars['String']['output']>;
  magic: Scalars['Int']['output'];
  /** Percent. */
  magicDamage: Scalars['Float']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Latest GE price. Null when the item is not on the GE. */
  price?: Maybe<ItemPrice>;
  ranged: Scalars['Int']['output'];
  rangedStrength: Scalars['Int']['output'];
  /** Null when the Wiki's level up tables do not list the item: unknown, not none. */
  requirements?: Maybe<GearRequirements>;
  slash: Scalars['Int']['output'];
  /** weapon, 2h, shield, ammo, head, neck, cape, body, legs, hands, feet or ring. */
  slot: Scalars['String']['output'];
  /** Ticks between attacks. Null for anything but weapons. */
  speed?: Maybe<Scalars['Int']['output']>;
  stab: Scalars['Int']['output'];
  strength: Scalars['Int']['output'];
  /** Copies with the same bonuses. */
  variants: Array<Scalars['String']['output']>;
  /** Infobox version the bonuses belong to. Null when all usable versions agree. */
  version?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
};

export type GearRequirements = {
  __typename?: 'GearRequirements';
  other: Array<Scalars['String']['output']>;
  /** Quest names; a partial completion ends in (partial). */
  quests: Array<Scalars['String']['output']>;
  skills: Array<LevelReq>;
};

export type GearTab = {
  __typename?: 'GearTab';
  items: Array<GearItem>;
  /** Items kept for each slot, level tier and bonus. */
  perTier?: Maybe<Scalars['Int']['output']>;
  /** The same for items with unknown requirements, which form one tier. */
  perUnknownTier?: Maybe<Scalars['Int']['output']>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:gear` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type Guide = {
  __typename?: 'Guide';
  afk: Array<GuideStep>;
  fast: Array<GuideStep>;
  profit: Array<GuideStep>;
  /** Tick-manipulation methods, kept out of fast. May have gaps; empty when none is sourced. */
  tick: Array<GuideStep>;
  writtenAt: Scalars['String']['output'];
};

/** Jagex's Grand Exchange guide price on one day (via Weird Gloop). */
export type GuidePricePoint = {
  __typename?: 'GuidePricePoint';
  price: Scalars['Float']['output'];
  /** Unix seconds. */
  timestamp: Scalars['Int']['output'];
  /** Units traded that day as Jagex reports it. Null before Jagex published volumes. */
  volume?: Maybe<Scalars['Float']['output']>;
};

export type GuideStep = {
  __typename?: 'GuideStep';
  estimated: Scalars['Boolean']['output'];
  fromLevel: Scalars['Int']['output'];
  gpPerHour?: Maybe<Scalars['Float']['output']>;
  method: Scalars['String']['output'];
  notes: Scalars['String']['output'];
  requirements: Array<Scalars['String']['output']>;
  sourceUrl: Scalars['String']['output'];
  toLevel: Scalars['Int']['output'];
  xpPerHourHigh?: Maybe<Scalars['Int']['output']>;
  xpPerHourLow?: Maybe<Scalars['Int']['output']>;
};

export type GuildHunter = {
  __typename?: 'GuildHunter';
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  /** Id of the hunter's RumourTier. */
  tier: Scalars['ID']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type Hiscores = {
  __typename?: 'Hiscores';
  accountType: AccountType;
  /** Boss kill counts, clue scrolls, minigames and collections logged. */
  activities: Array<Activity>;
  fetchedAt: Scalars['String']['output'];
  /** The 24 skills plus Overall, in Hiscores order. */
  skills: Array<Skill>;
  username: Scalars['String']['output'];
};

export type HistoryPeriod =
  | 'MONTH'
  | 'WEEK'
  | 'YEAR';

export type HitpointsCombatStyle = {
  __typename?: 'HitpointsCombatStyle';
  /** True when casting also gives Magic XP that does not come from damage. */
  baseSpellXp: Scalars['Boolean']['output'];
  group: HitpointsStyleGroup;
  /** 0 for a cannon. */
  hitpointsXp: Scalars['Float']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
  /** XP for a point of damage, Hitpoints left out. */
  xpPerDamage: Array<HitpointsXpShare>;
};

export type HitpointsHealFormula = {
  __typename?: 'HitpointsHealFormula';
  flat: Scalars['Int']['output'];
  percent: Scalars['Float']['output'];
};

export type HitpointsHealing = {
  __typename?: 'HitpointsHealing';
  /** Hitpoints above the maximum lost each minute. */
  overhealDecayPerMinute?: Maybe<Scalars['Float']['output']>;
  /** Every combination of effects. Empty until synced. */
  regenRates: Array<HitpointsRegenRate>;
  rows: Array<HitpointsHealingSource>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:hitpoints` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type HitpointsHealingKind =
  | 'ITEM'
  | 'LEECH'
  | 'OTHERS'
  | 'OVERHEAL'
  | 'PLACE'
  | 'REGENERATION';

/** A way to heal that is not food. */
export type HitpointsHealingSource = {
  __typename?: 'HitpointsHealingSource';
  /** In the Wiki's terms. Empty when the Wiki gives no amount. */
  amount: Scalars['String']['output'];
  /** Hitpoints by Hitpoints level: flat + floor(level * percent / 100). Null without a formula. */
  byLevel?: Maybe<HitpointsHealFormula>;
  /** Instant-buy price of every item. Null when any of them has no price. */
  cost?: Maybe<Scalars['Float']['output']>;
  detail: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  /** More than one when a whole set is needed. Empty for spells, prayers and places. */
  items: Array<ItemQty>;
  kind: HitpointsHealingKind;
  name: Scalars['String']['output'];
  /** Quest needed, or empty. */
  quest: Scalars['String']['output'];
  /** Levels the Wiki page states. Empty when it states none. */
  skillReqs: Array<LevelReq>;
  wikiUrl: Scalars['String']['output'];
};

export type HitpointsHub = {
  __typename?: 'HitpointsHub';
  healing: HitpointsHealing;
  planner: HitpointsPlanner;
};

export type HitpointsPlanner = {
  __typename?: 'HitpointsPlanner';
  /** Hitpoints XP for a point of damage, by default. */
  hitpointsXpPerDamage?: Maybe<Scalars['Float']['output']>;
  /** Slayer XP for each hitpoint of a monster killed on a task, before any experience bonus. */
  slayerXpPerHitpoint?: Maybe<Scalars['Float']['output']>;
  sources: Array<DataSource>;
  styles: Array<HitpointsCombatStyle>;
  /** When the snapshot was synced. Null until `pnpm sync:hitpoints` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type HitpointsRegenRate = {
  __typename?: 'HitpointsRegenRate';
  bracelet: Scalars['Boolean']['output'];
  dream: Scalars['Boolean']['output'];
  perMinute: Scalars['Float']['output'];
  /** Rapid Heal or the Hitpoints cape: the two do not stack. */
  rapid: Scalars['Boolean']['output'];
};

export type HitpointsStyleGroup =
  | 'MAGIC'
  | 'MELEE'
  | 'RANGED';

export type HitpointsXpShare = {
  __typename?: 'HitpointsXpShare';
  skill: Scalars['String']['output'];
  xp: Scalars['Float']['output'];
};

export type HubTab = {
  __typename?: 'HubTab';
  id: Scalars['ID']['output'];
  label: Scalars['String']['output'];
};

export type HubVariant =
  | 'COMBAT'
  | 'STANDARD';

export type HunterArea = {
  __typename?: 'HunterArea';
  area: Scalars['String']['output'];
  areaUrl: Scalars['String']['output'];
  creature: Scalars['String']['output'];
  creatureUrl: Scalars['String']['output'];
  /** The in-game Hunter guide's name for the kind of area, e.g. Jungle. */
  guide: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
};

export type HunterAreas = {
  __typename?: 'HunterAreas';
  /** One row per creature per area, in the Wiki's order. */
  rows: Array<HunterArea>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type HunterBirdhouses = {
  __typename?: 'HunterBirdhouses';
  /** Minutes a bird house takes to fill, so the shortest time between runs. */
  fillMinutes?: Maybe<Scalars['Int']['output']>;
  /** Bird houses in one run. Null before the first sync. */
  housesPerRun?: Maybe<Scalars['Int']['output']>;
  /** Seconds of play per run that the effective XP/hour assumes. Null when the Wiki gives none. */
  runSeconds?: Maybe<Scalars['Int']['output']>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** Lowest level first. */
  tiers: Array<BirdhouseTier>;
};

export type HunterHub = {
  __typename?: 'HunterHub';
  areas: HunterAreas;
  birdhouses: HunterBirdhouses;
  rumours: HunterRumours;
};

export type HunterRumours = {
  __typename?: 'HunterRumours';
  /** Every creature a rumour can be about, lowest level first. */
  creatures: Array<RumourCreature>;
  /** Rare creature part rates per hunting method. */
  dropRates: Array<RumourDropRate>;
  /** In the Wiki's order, lowest tier first. */
  hunters: Array<GuildHunter>;
  sources: Array<DataSource>;
  /** When the rumour snapshot was synced. Null until `pnpm sync:hunter` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** Lowest level first. */
  tiers: Array<RumourTier>;
};

export type Item = {
  __typename?: 'Item';
  examine?: Maybe<Scalars['String']['output']>;
  fiveMinute?: Maybe<PriceAverage>;
  highAlch?: Maybe<Scalars['Int']['output']>;
  /** Wiki image file name for the inventory icon. */
  icon?: Maybe<Scalars['String']['output']>;
  id: Scalars['Int']['output'];
  latest?: Maybe<ItemPrice>;
  /** Grand Exchange buy limit per 4 hours. */
  limit?: Maybe<Scalars['Int']['output']>;
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  oneHour?: Maybe<PriceAverage>;
};

export type ItemPrice = {
  __typename?: 'ItemPrice';
  /** Latest instant-buy price. Float: prices can pass the 32-bit Int limit. */
  high?: Maybe<Scalars['Float']['output']>;
  /** Unix seconds of the latest instant-buy trade. */
  highTime?: Maybe<Scalars['Int']['output']>;
  itemId: Scalars['Int']['output'];
  /** Latest instant-sell price. */
  low?: Maybe<Scalars['Float']['output']>;
  /** Unix seconds of the latest instant-sell trade. */
  lowTime?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
};

export type ItemQty = {
  __typename?: 'ItemQty';
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  price?: Maybe<ItemPrice>;
  quantity: Scalars['Float']['output'];
};

export type ItemRating = {
  __typename?: 'ItemRating';
  dayChange?: Maybe<Scalars['Float']['output']>;
  /** False when there is no three-year range, so only recent moves and related items were read. */
  hasRange: Scalars['Boolean']['output'];
  itemId: Scalars['Int']['output'];
  /** Null when the item cannot be rated; unrated says why. */
  rating?: Maybe<Rating>;
  reasons: Array<WatchReason>;
  related: Array<RelatedMover>;
  relativePosition?: Maybe<Scalars['Float']['output']>;
  /** Tailwinds minus headwinds. 0 when unrated. */
  score: Scalars['Int']['output'];
  season?: Maybe<SeasonalWindow>;
  /** Days in every seasonal window. */
  seasonDays: Scalars['Int']['output'];
  unrated?: Maybe<UnratedReason>;
  volumeVsNormal?: Maybe<Scalars['Float']['output']>;
  /** This week's median daily price against the week before. */
  weekChange?: Maybe<Scalars['Float']['output']>;
};

/** The single most likely reading of a move. A hint, not proof. */
export type JumpCause =
  /** Down on falling volume: buyers stepped away. */
  | 'BUYERS_GONE'
  /** Up on rising volume: more buying than usual. */
  | 'DEMAND_SURGE'
  /** Down on rising volume: heavy selling. */
  | 'DUMP'
  /** Volume about as usual: the market settled on a new price. */
  | 'REPRICED'
  /** Up on falling volume: fewer sellers, as when bots supplying it are banned. */
  | 'SUPPLY_CUT'
  /** Too few trades for volume to mean much: one player can move the price. */
  | 'THIN_MARKET';

export type JumpDirection =
  | 'DOWN'
  | 'UP';

/** A dated event that may explain a move: a Jagex news post or a researched ban wave. */
export type JumpEvent = {
  __typename?: 'JumpEvent';
  /** Jagex's category for a news post; null for a ban wave. */
  category?: Maybe<Scalars['String']['output']>;
  /** YYYY-MM-DD. */
  date: Scalars['String']['output'];
  /** True when a ban wave rests on community reports rather than a Jagex statement. */
  estimated: Scalars['Boolean']['output'];
  kind: JumpEventKind;
  title: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type JumpEventKind =
  | 'BAN_WAVE'
  | 'GAME_UPDATE'
  | 'NEWS';

/** Evidence about why a price moved. */
export type JumpSignal =
  /** The move started within 14 days after a researched ban wave. */
  | 'AFTER_BAN_WAVE'
  /** The move started on the day of a Jagex Game Updates post or the day after. */
  | 'AFTER_UPDATE'
  /** An NPC or activity on the researched botted list gives it. */
  | 'BOTTED_SOURCE'
  /** At least two items from the same NPC or activity, and a quarter of its traded ones, moved the same way. */
  | 'SOURCE_MOVE'
  /** An hour (or day) in the window traded at twice its median price or more, or half or less: a few extreme offers. */
  | 'SPIKY_TRADES'
  /** The baseline week traded fewer a day than one player may buy in four hours (or under 25 without a limit). */
  | 'THIN_MARKET'
  /** Units a day are at most two thirds of the baseline week's. */
  | 'VOLUME_DRY'
  /** Units a day are at least 1.5 times the baseline week's. */
  | 'VOLUME_SURGE'
  /** Instant buy is at least 5% above instant sell. */
  | 'WIDE_SPREAD';

/** Where the current price sits between the baseline and the peak. */
export type JumpState =
  /** At or past the peak bucket's price. */
  | 'BUILDING'
  /** Keeps at least 60% of the move. */
  | 'HOLDING'
  /** Has given back more than 40% of the move. */
  | 'REVERTING';

/** The recent window Price jumps compares with the seven days before it. */
export type JumpWindow =
  /** The last 24 complete hours. */
  | 'DAY'
  /** The last complete hour, on a 24-hour timeline. */
  | 'HOUR'
  /** The last seven complete UTC days, on a 14-day timeline. */
  | 'WEEK';

export type LevelReq = {
  __typename?: 'LevelReq';
  level: Scalars['Int']['output'];
  skill: Scalars['ID']['output'];
};

export type Lookback =
  | 'DAY'
  | 'MONTH'
  | 'SIX_HOURS'
  | 'WEEK'
  | 'YEAR';

export type MagicAlchemy = {
  __typename?: 'MagicAlchemy';
  castsPerHour?: Maybe<Scalars['Int']['output']>;
  /** Every Grand Exchange item with a High Alchemy value. Null when the prices API is down. */
  items?: Maybe<Array<MagicAlchemyItem>>;
  /** Null before the first sync, like the three fields after it. */
  level?: Maybe<Scalars['Int']['output']>;
  runes: Array<MagicRune>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  wikiUrl?: Maybe<Scalars['String']['output']>;
  xp?: Maybe<Scalars['Float']['output']>;
};

export type MagicAlchemyItem = {
  __typename?: 'MagicAlchemyItem';
  /** Latest instant-buy price. Null when it has never been recorded. */
  buyPrice?: Maybe<Scalars['Float']['output']>;
  /** Unix seconds of that trade. */
  buyTime?: Maybe<Scalars['Int']['output']>;
  highAlch: Scalars['Int']['output'];
  itemId: Scalars['Int']['output'];
  /** Grand Exchange buy limit per 4 hours. */
  limit?: Maybe<Scalars['Int']['output']>;
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Bought plus sold in the last full hour. Null when the hourly figures could not be fetched. */
  volume?: Maybe<Scalars['Int']['output']>;
};

/** Magic's unique tabs. Generated by `pnpm sync:magic`. */
export type MagicHub = {
  __typename?: 'MagicHub';
  alchemy: MagicAlchemy;
  spells: MagicSpells;
};

export type MagicRune = {
  __typename?: 'MagicRune';
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  price?: Maybe<ItemPrice>;
  quantity: Scalars['Float']['output'];
};

export type MagicSpell = {
  __typename?: 'MagicSpell';
  /** A staff that must be worn, and items the Wiki lists with the runes. Not in any cost. */
  alsoNeeds: Array<MagicSpellItem>;
  /** Wiki pages that give another figure. The figures here are from the spell's own page. */
  conflicts: Array<MagicSpellConflict>;
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  /** Base max hit when first unlocked. Null for a spell that deals no damage. */
  maxHit?: Maybe<Scalars['Int']['output']>;
  /** A second case or a formula. */
  maxHitNote?: Maybe<Scalars['String']['output']>;
  /** Base max hit once every stronger spell of its group is unlocked. */
  maxHitTop?: Maybe<Scalars['Int']['output']>;
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Quests that unlock it, the spellbook's own included. */
  quests: Array<Scalars['String']['output']>;
  runes: Array<MagicRune>;
  slayerLevel?: Maybe<Scalars['Int']['output']>;
  /** standard, ancient, lunar, arceuus, or all for the spells in every spellbook. */
  spellbook: Scalars['String']['output'];
  /** combat, teleport or utility. */
  type: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
  /** For a successful cast, before any XP for damage. */
  xp: Scalars['Float']['output'];
};

export type MagicSpellConflict = {
  __typename?: 'MagicSpellConflict';
  /** xp, runes or maxHit. */
  field: Scalars['String']['output'];
  page: Scalars['String']['output'];
  says: Scalars['String']['output'];
};

export type MagicSpellItem = {
  __typename?: 'MagicSpellItem';
  item: Scalars['String']['output'];
  quantity?: Maybe<Scalars['Int']['output']>;
};

export type MagicSpells = {
  __typename?: 'MagicSpells';
  sources: Array<DataSource>;
  /** In spellbook order, then by level. Leagues spells are left out. */
  spells: Array<MagicSpell>;
  /** ISO time of the last sync. Null before the first one. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type MarksRate = {
  __typename?: 'MarksRate';
  approximate: Scalars['Boolean']['output'];
  /** True when the Wiki says the rate stays the same at every Agility level. */
  constant: Scalars['Boolean']['output'];
  high: Scalars['Float']['output'];
  low: Scalars['Float']['output'];
  note: Scalars['String']['output'];
  /** What the rate needs, e.g. hard diary. Null for the course's ordinary rate. */
  variant?: Maybe<Scalars['String']['output']>;
};

export type Material = {
  __typename?: 'Material';
  item: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  quantity: Scalars['Int']['output'];
};

export type MoneyMaker = {
  __typename?: 'MoneyMaker';
  category?: Maybe<Scalars['String']['output']>;
  /** Recomputed from latest prices; falls back to the wiki's figure when prices are missing. */
  gpPerHour?: Maybe<Scalars['Float']['output']>;
  inputs: Array<ItemQty>;
  intensity?: Maybe<Scalars['String']['output']>;
  /** True when gpPerHour came from live prices rather than the snapshot. */
  live: Scalars['Boolean']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  outputs: Array<ItemQty>;
  skillReqs: Array<LevelReq>;
  wikiUrl: Scalars['String']['output'];
};

export type Planner = {
  __typename?: 'Planner';
  /** Every Wiki money-making guide. */
  moneyMakers: Array<MoneyMaker>;
  /** Farming patch runs and bird houses, each with how long every option takes. */
  runs: Array<TimedRun>;
  /** One entry per skill, in skill-tab order, with whatever editorial data it has. */
  skills: Array<SkillPlan>;
};

export type PouchCapacityStep = {
  __typename?: 'PouchCapacityStep';
  capacity: Scalars['Int']['output'];
  level: Scalars['Int']['output'];
};

export type PrayerBones = {
  __typename?: 'PrayerBones';
  methods: Array<PrayerMethod>;
  /** Bones and demonic ashes, lowest base XP first. */
  remains: Array<PrayerRemains>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:prayer` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type PrayerBook = {
  __typename?: 'PrayerBook';
  /** Drain resistance = baseResistance + resistancePerBonus x prayer bonus. */
  baseResistance?: Maybe<Scalars['Int']['output']>;
  /** Every prayer, lowest level first. */
  prayers: Array<PrayerBookEntry>;
  resistancePerBonus?: Maybe<Scalars['Int']['output']>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type PrayerBookEntry = {
  __typename?: 'PrayerBookEntry';
  /** Ids of the prayers that cannot be on at the same time. */
  conflictsWith: Array<Scalars['ID']['output']>;
  drainEffect: Scalars['Float']['output'];
  effect: Scalars['String']['output'];
  /** defence, offence, combined, overhead or none. */
  group: Scalars['String']['output'];
  /** Stable slug. The unlocked tick is prayers-<id>. */
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  overhead: Scalars['Boolean']['output'];
  /** At no prayer bonus. */
  secondsPerPoint: Scalars['Float']['output'];
  /** Null when the level is enough. */
  unlock?: Maybe<PrayerUnlock>;
  wikiUrl: Scalars['String']['output'];
};

export type PrayerEnsouled = {
  __typename?: 'PrayerEnsouled';
  /** Lowest XP first within each spell. */
  heads: Array<PrayerEnsouledHead>;
  /** The Wiki's most heads an hour, with high combat stats. */
  headsPerHour?: Maybe<Scalars['Float']['output']>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type PrayerEnsouledHead = {
  __typename?: 'PrayerEnsouledHead';
  /** The head and its runes at the latest buy prices. Null when any has no price. */
  costPerHead?: Maybe<Scalars['Float']['output']>;
  creature: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  magicLevel: Scalars['Int']['output'];
  magicXp: Scalars['Float']['output'];
  name: Scalars['String']['output'];
  prayerXp: Scalars['Float']['output'];
  price?: Maybe<ItemPrice>;
  /** Runes for one cast, which reanimates one head. */
  runes: Array<PrayerItem>;
  slayerNote: Scalars['String']['output'];
  /** yes, partial or no. */
  slayerTask: Scalars['String']['output'];
  spell: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type PrayerHub = {
  __typename?: 'PrayerHub';
  bones: PrayerBones;
  ensouled: PrayerEnsouled;
  prayers: PrayerBook;
};

/** An item used up with bones, or a rune. */
export type PrayerItem = {
  __typename?: 'PrayerItem';
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  price?: Maybe<ItemPrice>;
  quantity: Scalars['Float']['output'];
};

/** One way of turning bones or ashes into Prayer XP. */
export type PrayerMethod = {
  __typename?: 'PrayerMethod';
  batchSize: Scalars['Int']['output'];
  /** bone or shard. */
  batchUnit: Scalars['String']['output'];
  /** Bones used up in an hour by the Wiki's rate. Null when no page gives one. */
  bonesPerHour?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  /** Used up with every batchSize bones or shards. */
  inputs: Array<PrayerItem>;
  magicLevel?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  /** Prayer level the place needs. A bone can need more. */
  prayerLevel: Scalars['Int']['output'];
  quest?: Maybe<Scalars['String']['output']>;
  /** Coins to unnote one bone beside the altar, paid to unnoteNpc. Not part of any cost. */
  unnoteFee?: Maybe<Scalars['Int']['output']>;
  unnoteNpc?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
  /** Set when the place is in the Wilderness. */
  wildernessLevel?: Maybe<Scalars['Int']['output']>;
};

export type PrayerRemains = {
  __typename?: 'PrayerRemains';
  /** XP for burying or scattering one. */
  baseXp: Scalars['Float']['output'];
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  /** bones or ashes. */
  kind: Scalars['String']['output'];
  level: Scalars['Int']['output'];
  methods: Array<PrayerRemainsMethod>;
  name: Scalars['String']['output'];
  /** Null when it is not sold on the Grand Exchange. */
  price?: Maybe<ItemPrice>;
  /** Blessed bone shards from one. Null when it cannot be blessed. */
  shards?: Maybe<Scalars['Int']['output']>;
  wikiUrl: Scalars['String']['output'];
};

export type PrayerRemainsMethod = {
  __typename?: 'PrayerRemainsMethod';
  /** One bone and its share of the method's inputs at the latest buy prices. Null when any has no price. */
  costPerBone?: Maybe<Scalars['Float']['output']>;
  /** Id of a PrayerMethod. */
  method: Scalars['ID']['output'];
  /** XP for one. The Chaos altar's is the average per bone used up. */
  xp: Scalars['Float']['output'];
};

export type PrayerUnlock = {
  __typename?: 'PrayerUnlock';
  /** Where the item comes from. Null for an activity. */
  from?: Maybe<Scalars['String']['output']>;
  itemId?: Maybe<Scalars['Int']['output']>;
  /** The item to use, or the activity to complete. */
  name: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  /** Id of the prayer it replaces for good. */
  replaces?: Maybe<Scalars['ID']['output']>;
  wikiUrl: Scalars['String']['output'];
};

export type PriceAverage = {
  __typename?: 'PriceAverage';
  avgHigh?: Maybe<Scalars['Float']['output']>;
  avgLow?: Maybe<Scalars['Float']['output']>;
  highVolume?: Maybe<Scalars['Float']['output']>;
  lowVolume?: Maybe<Scalars['Float']['output']>;
};

export type PriceJumpRow = {
  __typename?: 'PriceJumpRow';
  baselineDailyVolume: Scalars['Float']['output'];
  /** Median of the baseline week's daily mid prices, in gp. */
  baselinePrice: Scalars['Float']['output'];
  cause: JumpCause;
  /** price / baselinePrice - 1. */
  change: Scalars['Float']['output'];
  /** Mid of the latest 5-minute average, else of the latest instant prices, in gp. */
  current?: Maybe<Scalars['Float']['output']>;
  /** Units a day over the recent window. */
  dailyVolume: Scalars['Float']['output'];
  /** The dated events behind AFTER_UPDATE and AFTER_BAN_WAVE. */
  events: Array<JumpEvent>;
  itemId: Scalars['Int']['output'];
  /** Share of the move to the peak the current price keeps (1 is at the peak). */
  kept?: Maybe<Scalars['Float']['output']>;
  latestHigh?: Maybe<Scalars['Float']['output']>;
  latestLow?: Maybe<Scalars['Float']['output']>;
  /** Grand Exchange buy limit per 4 hours. */
  limit?: Maybe<Scalars['Int']['output']>;
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  peakAt?: Maybe<Scalars['Int']['output']>;
  /** The most extreme bucket price since the move started, in gp. */
  peakPrice?: Maybe<Scalars['Float']['output']>;
  /** Median of the recent window's hourly (or daily) mid prices, in gp: a few extreme trades do not move it. */
  price: Scalars['Float']['output'];
  signals: Array<JumpSignal>;
  sourceCount: Scalars['Int']['output'];
  sourceMove?: Maybe<SourceMove>;
  /** Up to three NPCs or activities that give it, botted ones first. */
  sources: Array<BotWatchSource>;
  /** Mid price per timeline bucket; null where it did not trade. */
  sparkline: Array<Maybe<Scalars['Float']['output']>>;
  /** latestHigh / latestLow - 1. */
  spread?: Maybe<Scalars['Float']['output']>;
  /** Start (unix seconds) of the bucket the move started in: the latest run past halfway to the recent price. */
  startedAt?: Maybe<Scalars['Int']['output']>;
  /** True when the move was already under way at the start of the timeline. */
  startedBefore: Scalars['Boolean']['output'];
  state?: Maybe<JumpState>;
  /** dailyVolume / baselineDailyVolume. Null when the baseline did not trade. */
  volumeRatio?: Maybe<Scalars['Float']['output']>;
};

export type PriceJumps = {
  __typename?: 'PriceJumps';
  /** First and last day (YYYY-MM-DD, UTC) of the baseline week. */
  baselineFrom: Scalars['String']['output'];
  baselineTo: Scalars['String']['output'];
  /** 3600 for the hour and 24-hour windows, 86400 for the week. */
  bucketSeconds: Scalars['Int']['output'];
  /** Timeline bucket starts (unix seconds), oldest first; sparklines line up with them. */
  buckets: Array<Scalars['Int']['output']>;
  direction: JumpDirection;
  /** Jagex news from the last three weeks and researched ban waves from the last 90 days, newest first. */
  events: Array<JumpEvent>;
  minChange: Scalars['Float']['output'];
  minDailyVolume: Scalars['Int']['output'];
  minPrice: Scalars['Float']['output'];
  /** False when the Jagex news feed could not be read. */
  newsAvailable: Scalars['Boolean']['output'];
  /** Start of the recent window (unix seconds). */
  recentStart: Scalars['Int']['output'];
  rows: Array<PriceJumpRow>;
  sources: Array<DataSource>;
  /** When the drops and skilling snapshots were synced. Null before sync:drops. */
  sourcesSyncedAt?: Maybe<Scalars['String']['output']>;
  /** Items that matched; rows holds the 250 with the most gp traded a day, in that order. */
  total: Scalars['Int']['output'];
  window: JumpWindow;
};

export type PricePoint = {
  __typename?: 'PricePoint';
  avgHigh?: Maybe<Scalars['Float']['output']>;
  avgLow?: Maybe<Scalars['Float']['output']>;
  highVolume?: Maybe<Scalars['Float']['output']>;
  lowVolume?: Maybe<Scalars['Float']['output']>;
  /** Unix seconds. */
  timestamp: Scalars['Int']['output'];
};

/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type Query = {
  __typename?: 'Query';
  /** Agility unique tabs: courses, shortcuts and the Hallowed Sepulchre's reward shop. */
  agilityHub: AgilityHub;
  /** Researched ban waves (chart markers) and documented price moves after bans. */
  botMarketHistory: BotMarketHistory;
  /**
   * Grand Exchange Bot watch: items NPCs drop (COMBAT) or gathering activities produce (SKILLING)
   * whose price has fallen over the lookback, with the signals that bots may be behind it. Prices
   * are weekly averages of daily data.
   */
  botWatch: BotWatch;
  /** Long-run signals for up to 60 items (two cached history requests per item). */
  botWatchHistory: Array<BotHistorySignals>;
  /** NPCs and gathering activities whose name contains the query (two characters or more). */
  botWatchSearch: Array<BotWatchSourceRef>;
  /** One NPC or gathering activity and its tradeable items. Null when the id is unknown. */
  botWatchSource?: Maybe<BotWatchSourceDetail>;
  /** Construction unique tabs: Mahogany Homes, house milestones, and planks and servants. */
  constructionHub: ConstructionHub;
  /** Cooking unique tabs: stop-burn levels and healing food. */
  cookingHub: CookingHub;
  /** Crafting unique tabs: jewellery, hides and leather, and gems. */
  craftingHub: CraftingHub;
  /** When each snapshot was synced, and where the data comes from. */
  dataInfo: DataInfo;
  /** Defence unique tabs: armour gated by Defence level, and level milestones. */
  defenceHub: DefenceHub;
  /** Every achievement diary tier with its skill and quest requirements. */
  diaries: Array<DiaryTier>;
  /** Wise Old Man efficiency rates: one meta method per XP bracket, for every skill. */
  efficiencyRates: Array<SkillRates>;
  /** Farming unique tabs: run setup, crops, patches, and the Tithe Farm and contracts. */
  farmingHub: FarmingHub;
  /** Firemaking unique tabs: the Wintertodt, Shades of Mort'ton and log burning costs. */
  firemakingHub: FiremakingHub;
  /** Fishing unique tabs: fishing spots, Tempoross and the fish table. */
  fishingHub: FishingHub;
  /** Fletching unique tabs: bows, projectiles and Vale Totems. */
  fletchingHub: FletchingHub;
  /** The Gear tab of the Strength, Ranged and Magic hubs. Other skills get an empty list. */
  gear: GearTab;
  /** Levels, XP and activity scores from the official OSRS Hiscores for one account type. */
  hiscores: Hiscores;
  /** Hitpoints unique tabs: the combat XP planner, and healing and regeneration. */
  hitpointsHub: HitpointsHub;
  /** Hunter unique tabs: rumours, bird houses and Hunter areas. */
  hunterHub: HunterHub;
  /** One Grand Exchange item with latest and averaged prices. */
  item?: Maybe<Item>;
  /** Jagex's guide price for one item, about weekly, back to 2015 (Weird Gloop). */
  itemGuideHistory: Array<GuidePricePoint>;
  /**
   * Strong buy to Strong sell for up to 5,000 items, with the reasons: the Watchlist score in five
   * bands. A summary of the evidence, not a forecast.
   */
  itemRatings: Array<ItemRating>;
  /** Grand Exchange items whose name contains the query. */
  itemSearch: Array<Item>;
  /** Price time series for one item. */
  itemSeries: Array<PricePoint>;
  /** Magic unique tabs: every spell, and live High Level Alchemy profits. */
  magicHub: MagicHub;
  /** Everything the What next page ranks: every skill's tracks and methods, money makers and timed runs. */
  planner: Planner;
  /** Prayer unique tabs: bones and altars, prayers, and ensouled heads. */
  prayerHub: PrayerHub;
  /**
   * Grand Exchange Price jumps: items whose price moved sharply against the week before, when the
   * move started, and readings of why (volume, spread, buy limit, botted sources, items moving
   * together, Jagex news and ban waves). Readings are hints, not proof.
   */
  priceJumps: PriceJumps;
  /** Latest prices for the given item names. */
  prices: Array<ItemPrice>;
  /** Every quest with skill and quest requirements and XP rewards. */
  quests: Array<QuestInfo>;
  /** Ranged unique tab: ammunition, enchanted bolts and Ava's devices. */
  rangedHub: RangedHub;
  /** Runecraft unique tabs: runes per essence, essence pouches and Guardians of the Rift rewards. */
  runecraftHub: RunecraftHub;
  /** Sailing unique tabs: boats, crew and shopping for one account at one Sailing level. */
  sailingPlan: SailingPlan;
  /** Everything a skill hub shows that does not depend on the player. */
  skillHub: SkillHub;
  /** The 24 skills, in in-game skill-tab order, with whether a hub has been generated. */
  skills: Array<SkillInfo>;
  /** Slayer unique tabs: masters and their task lists, the reward shop, and reward points. */
  slayerHub: SlayerHub;
  /** Smithing unique tabs: Blast Furnace, Giants' Foundry and what each metal makes. */
  smithingHub: SmithingHub;
  /** Strength unique tab: the max hit calculator's numbers. */
  strengthHub: StrengthHub;
  /** Thieving unique tabs: pickpocket targets, stalls and chests, and Pyramid Plunder. */
  thievingHub: ThievingHub;
  /**
   * Grand Exchange Watchlist: liquid items with reasons their price could move next (place in a
   * three-year range, moves building or fading, volume against a typical day, related items from
   * recipes, seasonal windows, botted sources). The score is tailwinds minus headwinds, one each:
   * a list to look into, not a forecast.
   */
  watchlist: Watchlist;
  /** Woodcutting unique tabs: axes, the Forestry shop and trees. */
  woodcuttingHub: WoodcuttingHub;
  /** XP over time for one skill from Wise Old Man snapshots. Empty if the player is not tracked. */
  xpHistory: XpHistory;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryBotWatchArgs = {
  confirmedOnly?: InputMaybe<Scalars['Boolean']['input']>;
  kind?: InputMaybe<BotWatchKind>;
  lookback?: InputMaybe<TrendLookback>;
  minDailyVolume?: InputMaybe<Scalars['Int']['input']>;
  minDecline?: InputMaybe<Scalars['Float']['input']>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryBotWatchHistoryArgs = {
  itemIds: Array<Scalars['Int']['input']>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryBotWatchSearchArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  query: Scalars['String']['input'];
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryBotWatchSourceArgs = {
  id: Scalars['String']['input'];
  kind: SourceKind;
  lookback?: InputMaybe<TrendLookback>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryEfficiencyRatesArgs = {
  accountType?: InputMaybe<AccountType>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryGearArgs = {
  skill: Scalars['ID']['input'];
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryHiscoresArgs = {
  accountType?: InputMaybe<AccountType>;
  username: Scalars['String']['input'];
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryItemArgs = {
  id: Scalars['Int']['input'];
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryItemGuideHistoryArgs = {
  id: Scalars['Int']['input'];
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryItemRatingsArgs = {
  itemIds: Array<Scalars['Int']['input']>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryItemSearchArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  query: Scalars['String']['input'];
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryItemSeriesArgs = {
  id: Scalars['Int']['input'];
  lookback?: InputMaybe<Lookback>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryPriceJumpsArgs = {
  direction?: InputMaybe<JumpDirection>;
  minChange?: InputMaybe<Scalars['Float']['input']>;
  minDailyVolume?: InputMaybe<Scalars['Int']['input']>;
  minPrice?: InputMaybe<Scalars['Float']['input']>;
  window?: InputMaybe<JumpWindow>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryPricesArgs = {
  itemNames: Array<Scalars['String']['input']>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QuerySailingPlanArgs = {
  input: SailingPlanInput;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QuerySkillHubArgs = {
  skill: Scalars['ID']['input'];
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryWatchlistArgs = {
  minDailyVolume?: InputMaybe<Scalars['Int']['input']>;
  minPrice?: InputMaybe<Scalars['Float']['input']>;
  view?: InputMaybe<WatchView>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 *
 * Hub data (actions, quests, money makers) comes from committed snapshots in server/data/.
 * Hiscores, prices and Wise Old Man are fetched live and cached.
 */
export type QueryXpHistoryArgs = {
  period?: InputMaybe<HistoryPeriod>;
  skill: Scalars['ID']['input'];
  username: Scalars['String']['input'];
};

export type QuestInfo = {
  __typename?: 'QuestInfo';
  difficulty?: Maybe<Scalars['String']['output']>;
  length?: Maybe<Scalars['String']['output']>;
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  questPoints?: Maybe<Scalars['Int']['output']>;
  questReqs: Array<Scalars['String']['output']>;
  skillReqs: Array<QuestSkillReq>;
  wikiUrl: Scalars['String']['output'];
  xpRewards: Array<XpReward>;
};

export type QuestSkillReq = {
  __typename?: 'QuestSkillReq';
  boostable: Scalars['Boolean']['output'];
  ironmanOnly: Scalars['Boolean']['output'];
  level: Scalars['Int']['output'];
  skill: Scalars['ID']['output'];
};

export type RangedAmmo = {
  __typename?: 'RangedAmmo';
  /** Instant-buy price over Ranged strength. */
  gpPerStrength?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  kind: RangedAmmoKind;
  /** Ranged level of the weapon it needs. Null when the Wiki gives none. */
  level?: Maybe<Scalars['Int']['output']>;
  /** Cannonballs only: a fixed max hit instead of Ranged strength. */
  maxHit?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  /** Where it works or comes from, in the Wiki's words. */
  note: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  rangedAttack?: Maybe<Scalars['Int']['output']>;
  /** Null for cannonballs and for fire arrows, which vary. */
  rangedStrength?: Maybe<Scalars['Int']['output']>;
  /** Whether Ava's devices recover it. Null when the Wiki does not say. */
  recoverable?: Maybe<Scalars['Boolean']['output']>;
  /** Levels in other skills. */
  skillReqs: Array<RangedSkillReq>;
  thrown: Scalars['Boolean']['output'];
  /** Names in RangedAmmunition.weapons, lowest level first. The dwarf multicannon is not listed there. */
  weapons: Array<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
};

export type RangedAmmoKind =
  | 'ARROW'
  | 'BOLT'
  /** For the dwarf multicannon. */
  | 'CANNONBALL'
  | 'DART'
  | 'JAVELIN'
  | 'TAR';

export type RangedAmmunition = {
  __typename?: 'RangedAmmunition';
  /** In the Wiki's order: arrows, bolts, darts, javelins, tar, then cannonballs. */
  ammunition: Array<RangedAmmo>;
  /** By the Magic level that enchants them. */
  enchantedBolts: Array<RangedBoltEffect>;
  /** Ava's devices. */
  recovery: Array<RangedRecoveryDevice>;
  sources: Array<DataSource>;
  /** Null until `pnpm sync:ranged` has run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** Every weapon that fires something in the list. */
  weapons: Array<RangedWeapon>;
};

export type RangedBoltEffect = {
  __typename?: 'RangedBoltEffect';
  bolts: Array<RangedEnchantedBolt>;
  /** True when the effect skips the accuracy roll. */
  bypassesAccuracy: Scalars['Boolean']['output'];
  /** Percentages. Null when the effect does nothing there. */
  chancePvm?: Maybe<Scalars['Float']['output']>;
  /** With the hard Kandarin Diary. */
  chancePvmDiary?: Maybe<Scalars['Float']['output']>;
  chancePvp?: Maybe<Scalars['Float']['output']>;
  chancePvpDiary?: Maybe<Scalars['Float']['output']>;
  description: Scalars['String']['output'];
  effect: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  /** Magic level to enchant the bolts. */
  magicLevel: Scalars['Int']['output'];
};

export type RangedEnchantedBolt = {
  __typename?: 'RangedEnchantedBolt';
  name: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  rangedStrength: Scalars['Int']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type RangedHub = {
  __typename?: 'RangedHub';
  ammunition: RangedAmmunition;
};

export type RangedRecoveryDevice = {
  __typename?: 'RangedRecoveryDevice';
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Percentage of fired ammunition it brings back. */
  recoveryRate: Scalars['Float']['output'];
  /** Average uses of one piece of ammunition. */
  uses: Scalars['Float']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type RangedSkillReq = {
  __typename?: 'RangedSkillReq';
  level: Scalars['Int']['output'];
  skill: Scalars['ID']['output'];
};

export type RangedWeapon = {
  __typename?: 'RangedWeapon';
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  type: RangedWeaponType;
  wikiUrl: Scalars['String']['output'];
};

export type RangedWeaponType =
  | 'BLOWPIPE'
  | 'BOW'
  /** Includes ballistae. */
  | 'CROSSBOW'
  | 'SALAMANDER';

export type RateMethod = {
  __typename?: 'RateMethod';
  description: Scalars['String']['output'];
  /** XP per hour. */
  rate: Scalars['Float']['output'];
  startLevel: Scalars['Int']['output'];
  startXp: Scalars['Float']['output'];
};

/** The Watchlist score in five bands: +3 or more, +2, +1 to -1, -2, -3 or less. */
export type Rating =
  | 'BUY'
  | 'HOLD'
  | 'SELL'
  | 'STRONG_BUY'
  | 'STRONG_SELL';

export type RelatedMover = {
  __typename?: 'RelatedMover';
  change: Scalars['Float']['output'];
  itemId: Scalars['Int']['output'];
  name: Scalars['String']['output'];
};

export type RiftReward = {
  __typename?: 'RiftReward';
  /** The rate once the player owns every essence pouch or a colossal pouch, when the Wiki gives one. */
  altRarity?: Maybe<DropRate>;
  /** Rewards with the same value share one roll: at most one of them drops per search. */
  exclusiveGroup?: Maybe<Scalars['String']['output']>;
  /** Stable tick id, e.g. rift-abyssal-needle. */
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  noted: Scalars['Boolean']['output'];
  /** The Wiki's footnotes for the line. */
  notes: Array<Scalars['String']['output']>;
  /** Latest Grand Exchange price. Null when untradeable. */
  price?: Maybe<ItemPrice>;
  quantityMax: Scalars['Int']['output'];
  quantityMin: Scalars['Int']['output'];
  rarity: DropRate;
  section: Scalars['String']['output'];
  unique: Scalars['Boolean']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type RiftSection = {
  __typename?: 'RiftSection';
  name: Scalars['String']['output'];
  /** The Wiki's line under the heading. Empty when none. */
  note: Scalars['String']['output'];
  /** True for the headings whose rewards are uniques (rare reward table, tertiary). */
  unique: Scalars['Boolean']['output'];
};

export type RumourCreature = {
  __typename?: 'RumourCreature';
  /** Ids of the guild hunters who assign it. */
  assignedBy: Array<Scalars['ID']['output']>;
  /** Id of the method's RumourDropRate. */
  dropRateId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  /** Hunter level to catch it, as the rumour table gives it. */
  level: Scalars['Int']['output'];
  locations: Array<RumourLocation>;
  method: Scalars['String']['output'];
  name: Scalars['String']['output'];
  /** The Wiki's footnote on the creature (other requirements). Empty when none. */
  note: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
};

/** Rates are 1 in N. Adjusted rates include the pity threshold; the outfit is the guild hunter outfit. */
export type RumourDropRate = {
  __typename?: 'RumourDropRate';
  adjustedOneIn: Scalars['Float']['output'];
  adjustedOneInWithOutfit: Scalars['Float']['output'];
  id: Scalars['ID']['output'];
  method: Scalars['String']['output'];
  oneIn: Scalars['Float']['output'];
  /** Catches after which the part is guaranteed. */
  pity: Scalars['Int']['output'];
  pityWithOutfit: Scalars['Int']['output'];
};

export type RumourLocation = {
  __typename?: 'RumourLocation';
  name: Scalars['String']['output'];
  /** The Wiki's footnote on the location. Empty when none. */
  note: Scalars['String']['output'];
};

export type RumourTier = {
  __typename?: 'RumourTier';
  /** novice, adept, expert or master. */
  id: Scalars['ID']['output'];
  /** Hunter level. It cannot be boosted. */
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Quest the tier also needs. */
  quest?: Maybe<Scalars['String']['output']>;
};

export type RunOption = {
  __typename?: 'RunOption';
  id: Scalars['ID']['output'];
  /** Farming level to plant, or Hunter level to set the bird house. */
  level: Scalars['Int']['output'];
  /** Minutes from planting or setting until it is ready, from the Wiki. */
  minutes: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  wikiUrl: Scalars['String']['output'];
  /** XP per patch or per run from the Wiki's figures. Null when the Wiki gives no complete figure. */
  xp?: Maybe<Scalars['Float']['output']>;
};

/** One row of the Wiki's rune table. */
export type Rune = {
  __typename?: 'Rune';
  /** Other items one craft consumes besides essence. Not netted from any GP figure. */
  alsoUses: Array<Scalars['String']['output']>;
  altars: Array<Scalars['String']['output']>;
  /** Names of the essences the rune can be crafted from; each is in RunecraftRunes.essences. */
  essence: Array<Scalars['String']['output']>;
  /** Stable id, e.g. air-rune, blood-rune-kourend. */
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  /** Level to craft one rune per essence. */
  level: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  /** Entry i is the level for i + 1 runes per essence; entry 0 equals `level`. A level above 99 needs a boost. */
  multipleLevels: Array<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  /** The Wiki's footnotes for the row. Empty when none. */
  note: Scalars['String']['output'];
  /** Latest Grand Exchange price of one rune. */
  price?: Maybe<ItemPrice>;
  /** The Wiki's qualifier for a second row of the same rune (Kourend). */
  variant?: Maybe<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
  xpHigh: Scalars['Float']['output'];
  /** XP per essence. Combination runes give the lower figure at one altar and the higher at the other. */
  xpLow: Scalars['Float']['output'];
};

export type RuneEssence = {
  __typename?: 'RuneEssence';
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  /** Latest Grand Exchange price. Null when untradeable (dark essence). */
  price?: Maybe<ItemPrice>;
};

export type RunecraftHub = {
  __typename?: 'RunecraftHub';
  pouches: RunecraftPouches;
  rift: RunecraftRift;
  runes: RunecraftRunes;
};

export type RunecraftPouches = {
  __typename?: 'RunecraftPouches';
  /** In the Wiki table's order: smallest first. */
  pouches: Array<EssencePouch>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type RunecraftRift = {
  __typename?: 'RunecraftRift';
  rewards: Array<RiftReward>;
  /** The Rewards Guardian page's reward headings, in page order. */
  sections: Array<RiftSection>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type RunecraftRunes = {
  __typename?: 'RunecraftRunes';
  /** Every essence a rune row names, with its live price. */
  essences: Array<RuneEssence>;
  runes: Array<Rune>;
  sources: Array<DataSource>;
  /** When the rune snapshot was synced. Null until `pnpm sync:runecraft` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type SailingPlan = {
  __typename?: 'SailingPlan';
  boatSlots: Scalars['Int']['output'];
  boats: Array<Boat>;
  crew: CrewPlan;
  level: Scalars['Int']['output'];
  shopping: ShoppingList;
};

export type SailingPlanInput = {
  account: AccountInput;
  construction: Scalars['Int']['input'];
  /** Ids of everything ticked off in the browser (built parts and facilities, recruited crew). */
  done: Array<Scalars['String']['input']>;
  /** How many levels ahead the shopping list looks. Defaults to 10. */
  lookahead?: InputMaybe<Scalars['Int']['input']>;
  sailing: Scalars['Int']['input'];
};

/** One year of a seasonal window. */
export type SeasonYear = {
  __typename?: 'SeasonYear';
  /** Log move against the market's median move (0.1 is about 10%). */
  excess: Scalars['Float']['output'];
  year: Scalars['Int']['output'];
};

/** A calendar window in which an item moved the same way against the market in almost every recent year. */
export type SeasonalWindow = {
  __typename?: 'SeasonalWindow';
  /** Years it moved the same way as meanExcess. */
  agreeing: Scalars['Int']['output'];
  /** Mean log move against the market (0.1 is about 10%). */
  meanExcess: Scalars['Float']['output'];
  perYear: Array<SeasonYear>;
  /** First day of the window, MM-DD. */
  start: Scalars['String']['output'];
  years: Scalars['Int']['output'];
};

export type SepulchreReward = {
  __typename?: 'SepulchreReward';
  /** Hallowed marks for one. */
  cost: Scalars['Int']['output'];
  description: Scalars['String']['output'];
  /** Stable id from the Wiki item name, e.g. hallowed-ring. The owned tick is sepulchre-<id>. */
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  /** Latest Grand Exchange price. Null when untradeable. */
  price?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
};

export type ShoppingLine = {
  __typename?: 'ShoppingLine';
  forUpgrades: Array<Scalars['String']['output']>;
  item: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  quantity: Scalars['Int']['output'];
  /** quantity × latest price, if a price was found. */
  total?: Maybe<Scalars['Float']['output']>;
};

export type ShoppingList = {
  __typename?: 'ShoppingList';
  fromLevel: Scalars['Int']['output'];
  lines: Array<ShoppingLine>;
  toLevel: Scalars['Int']['output'];
  /** Upgrades the list covers. */
  upgrades: Array<ShoppingUpgrade>;
};

export type ShoppingUpgrade = {
  __typename?: 'ShoppingUpgrade';
  id: Scalars['String']['output'];
  label: Scalars['String']['output'];
  sailing: Scalars['Int']['output'];
};

export type ShortcutRequirement = {
  __typename?: 'ShortcutRequirement';
  /** grapple or barehanded. Null when there is only one way. */
  label?: Maybe<Scalars['String']['output']>;
  /** Every level here is needed. */
  reqs: Array<LevelReq>;
};

export type Skill = {
  __typename?: 'Skill';
  /** Lowercase skill id, or overall. */
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Null when the player is unranked, in which case level and xp are unknown, not 1 and 0. */
  rank?: Maybe<Scalars['Int']['output']>;
  /** Float, not Int: Overall XP can pass GraphQL's 32-bit Int limit. */
  xp: Scalars['Float']['output'];
};

export type SkillAction = {
  __typename?: 'SkillAction';
  category: Scalars['String']['output'];
  facilities: Array<Scalars['String']['output']>;
  /** netCost / xp. Positive costs GP, negative makes GP. */
  gpPerXp?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  inputs: Array<ItemQty>;
  level: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Cost of inputs minus value of outputs at latest prices. Null if any tradeable price is missing. */
  netCost?: Maybe<Scalars['Float']['output']>;
  otherSkills: Array<SkillReq>;
  outputs: Array<ItemQty>;
  ticks?: Maybe<Scalars['Int']['output']>;
  tools: Array<Scalars['String']['output']>;
  wikiUrl: Scalars['String']['output'];
  /** XP per action. Null when the wiki says it varies. */
  xp?: Maybe<Scalars['Float']['output']>;
};

export type SkillCategory =
  | 'ARTISAN'
  | 'COMBAT'
  | 'GATHERING'
  | 'SUPPORT';

export type SkillHub = {
  __typename?: 'SkillHub';
  /** Trainable actions from the wiki snapshot. Empty for combat hubs. */
  actions: Array<SkillAction>;
  /** Researched combat training methods. Empty for standard hubs. */
  combatMethods: Array<CombatMethod>;
  /** Diary tiers that require this skill. */
  diaries: Array<DiaryTier>;
  /** Researched training tracks. Editorial, never overwritten by a data sync. */
  guide?: Maybe<Guide>;
  /** Wiki money-making guides that require this skill. */
  moneyMakers: Array<MoneyMaker>;
  /** Quests that require this skill or reward XP in it. */
  quests: Array<QuestInfo>;
  skill: SkillInfo;
  sources: Array<DataSource>;
  /** When the actions snapshot was synced. Null for combat hubs. */
  syncedAt?: Maybe<Scalars['String']['output']>;
  uniqueTabs: Array<HubTab>;
  variant: HubVariant;
  wikiTrainingUrl: Scalars['String']['output'];
};

export type SkillInfo = {
  __typename?: 'SkillInfo';
  category: SkillCategory;
  /** False until the new-skill-hub generator has been run for this skill. */
  hasHub: Scalars['Boolean']['output'];
  /** Self-hosted icon path under the client's public directory. */
  icon: Scalars['String']['output'];
  /** Lowercase id, e.g. mining. Matches the hub route and the Hiscores name lowercased. */
  id: Scalars['ID']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
};

export type SkillPlan = {
  __typename?: 'SkillPlan';
  /** Researched combat training methods. Empty for non-combat skills. */
  combatMethods: Array<CombatMethod>;
  /** Researched training tracks. Null when the skill has none yet. */
  guide?: Maybe<Guide>;
  skill: SkillInfo;
};

export type SkillRates = {
  __typename?: 'SkillRates';
  methods: Array<RateMethod>;
  skill: Scalars['ID']['output'];
};

export type SkillReq = {
  __typename?: 'SkillReq';
  level: Scalars['Int']['output'];
  skill: Scalars['ID']['output'];
  /** XP granted in that skill (0 when it is only a requirement). */
  xp: Scalars['Float']['output'];
};

export type SlayerHub = {
  __typename?: 'SlayerHub';
  masters: SlayerMasters;
  points: SlayerPoints;
  rewards: SlayerRewards;
};

export type SlayerMaster = {
  __typename?: 'SlayerMaster';
  /** Points to block one task. */
  blockCost: Scalars['Int']['output'];
  /** The most tasks that can be blocked. */
  blockSlots: Scalars['Int']['output'];
  combatLevel?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  /** Assigns tasks whatever the player's combat level (Krystilia). */
  ignoresCombatLevel: Scalars['Boolean']['output'];
  location: Scalars['String']['output'];
  /** Both names where a quest replaces the master, e.g. Turael/Aya. */
  name: Scalars['String']['output'];
  questReqs: Array<SlayerQuestReq>;
  slayerLevel?: Maybe<Scalars['Int']['output']>;
  tasks: Array<SlayerTask>;
  wikiUrl: Scalars['String']['output'];
};

export type SlayerMasters = {
  __typename?: 'SlayerMasters';
  masters: Array<SlayerMaster>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:slayer` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type SlayerPointDiary = {
  __typename?: 'SlayerPointDiary';
  /** Diary tier id, as in SkillHub.diaries. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type SlayerPointMaster = {
  __typename?: 'SlayerPointMaster';
  diary?: Maybe<SlayerPointDiary>;
  /** Points per task once the diary is done. */
  diaryPoints?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  /** The most a task modifier can give (Mortimer). */
  modifierMax?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  points: Scalars['Int']['output'];
  streak: SlayerStreak;
};

/** Every `every`th task in a row gives `multiplier` times the master's points. */
export type SlayerPointMilestone = {
  __typename?: 'SlayerPointMilestone';
  every: Scalars['Int']['output'];
  multiplier: Scalars['Int']['output'];
};

export type SlayerPoints = {
  __typename?: 'SlayerPoints';
  masters: Array<SlayerPointMaster>;
  milestones: Array<SlayerPointMilestone>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** Tasks at the start of a streak that give no points. Null until the snapshot has been synced. */
  tasksWithoutPoints?: Maybe<Scalars['Int']['output']>;
};

/** One quest requirement, met by any one of the quests. */
export type SlayerQuestReq = {
  __typename?: 'SlayerQuestReq';
  anyOf: Array<Scalars['String']['output']>;
  /** Only part of the quest is needed. */
  partial: Scalars['Boolean']['output'];
};

export type SlayerReward = {
  __typename?: 'SlayerReward';
  effect: Scalars['String']['output'];
  /** Stable id from the Wiki name. The bought tick is rewards-<id>. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  points: Scalars['Int']['output'];
  /** Above points when the cost depends on the master. */
  pointsHigh: Scalars['Int']['output'];
  section: SlayerRewardSection;
  /** Tasks the reward changes. */
  tasks: Array<SlayerRewardTask>;
  /** Null for lines that are not unlocks. */
  toggle?: Maybe<SlayerRewardToggle>;
};

export type SlayerRewardEffect =
  | 'extend'
  | 'remove'
  | 'unlock'
  | 'weight';

export type SlayerRewardSection =
  | 'buy'
  | 'cosmetics'
  | 'extend'
  | 'tasks'
  | 'unlock';

export type SlayerRewardTask = {
  __typename?: 'SlayerRewardTask';
  effect: SlayerRewardEffect;
  /** Ids of the masters whose list has the task. */
  masters: Array<Scalars['ID']['output']>;
  taskId: Scalars['ID']['output'];
  taskName: Scalars['String']['output'];
};

export type SlayerRewardToggle =
  /** Turned on and off for free. */
  | 'free'
  /** Costs the points again after it is turned off. */
  | 'paid'
  /** Cannot be turned off. */
  | 'permanent';

export type SlayerRewards = {
  __typename?: 'SlayerRewards';
  /** Every line of the reward shop, in the Wiki's order. */
  rewards: Array<SlayerReward>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type SlayerStreak =
  /** Tasks do not count (Mortimer). */
  | 'none'
  /** The master counts her own streak (Krystilia). */
  | 'own'
  | 'shared';

export type SlayerTask = {
  __typename?: 'SlayerTask';
  amountHigh: Scalars['Int']['output'];
  amountLow: Scalars['Int']['output'];
  combatLevel?: Maybe<Scalars['Int']['output']>;
  extendedBy?: Maybe<Scalars['ID']['output']>;
  extendedHigh?: Maybe<Scalars['Int']['output']>;
  /** Amount once the extendedBy reward is bought. */
  extendedLow?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  /** Levels in other skills. Each entry is met by any one of its levels. */
  levelReqs: Array<Array<LevelReq>>;
  /** Where the task has to be done. Empty when anywhere counts. */
  locations: Array<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  questReqs: Array<SlayerQuestReq>;
  raisedBy?: Maybe<Scalars['ID']['output']>;
  /** Weight once the raisedBy reward is bought. */
  raisedWeight?: Maybe<Scalars['Int']['output']>;
  /** Id of the reward that takes the task off every list. */
  removedBy?: Maybe<Scalars['ID']['output']>;
  slayerLevel?: Maybe<Scalars['Int']['output']>;
  /** Id of the reward that turns the task on. */
  unlockedBy?: Maybe<Scalars['ID']['output']>;
  weight: Scalars['Int']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type SmithingBlastFurnace = {
  __typename?: 'SmithingBlastFurnace';
  /** Every bar the Blast Furnace makes, lowest level first. */
  bars: Array<SmithingFurnaceBar>;
  fees?: Maybe<SmithingFurnaceFees>;
  /** The Wiki's rates table, in its order. Includes mixed (hybrid) runs. */
  rates: Array<SmithingFurnaceRate>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:smithing` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type SmithingFoundry = {
  __typename?: 'SmithingFoundry';
  /** Default moulds, then purchasable ones, in the Wiki's order. */
  moulds: Array<SmithingMould>;
  rewards: Array<SmithingFoundryReward>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type SmithingFoundryReward = {
  __typename?: 'SmithingFoundryReward';
  /** Foundry Reputation for one. */
  cost: Scalars['Int']['output'];
  /** Stable id from the Wiki item name. The tick is foundry-<id>. */
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  note: Scalars['String']['output'];
  /** Latest Grand Exchange price. Null when untradeable. */
  price?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
};

export type SmithingFurnaceBar = {
  __typename?: 'SmithingFurnaceBar';
  id: Scalars['ID']['output'];
  /** Ore and coal for one bar at the Blast Furnace. */
  inputs: Array<ItemQty>;
  itemId?: Maybe<Scalars['Int']['output']>;
  level: Scalars['Int']['output'];
  /** Live cost of the inputs. Null when any price is missing. */
  materialCost?: Maybe<Scalars['Float']['output']>;
  name: Scalars['String']['output'];
  /** Live sale price of one bar, before Grand Exchange tax. */
  value?: Maybe<Scalars['Float']['output']>;
  wikiUrl: Scalars['String']['output'];
  xp: Scalars['Float']['output'];
};

export type SmithingFurnaceFees = {
  __typename?: 'SmithingFurnaceFees';
  /** Coins an hour into the coffer on a Blast Furnace world. */
  cofferPerHour: Scalars['Int']['output'];
  /** Coins to the foreman every foremanMinutes, below Smithing level foremanFreeLevel. */
  foremanFee: Scalars['Int']['output'];
  foremanFeeCharos: Scalars['Int']['output'];
  foremanFreeLevel: Scalars['Int']['output'];
  foremanMinutes: Scalars['Int']['output'];
};

export type SmithingFurnaceProduct = {
  __typename?: 'SmithingFurnaceProduct';
  /** A SmithingFurnaceBar id. */
  barId: Scalars['ID']['output'];
  /** Bars an hour without a coal bag. */
  perHour?: Maybe<SmithingRange>;
  perHourCoalBag: SmithingRange;
};

export type SmithingFurnaceRate = {
  __typename?: 'SmithingFurnaceRate';
  coalBagHelps: Scalars['Boolean']['output'];
  /** True when there is no rate without a coal bag. */
  coalBagRequired: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Item behind the XP, e.g. Goldsmith gauntlets. Null when none. */
  needs?: Maybe<Scalars['String']['output']>;
  note: Scalars['String']['output'];
  products: Array<SmithingFurnaceProduct>;
  /** The average over both bars for a hybrid. */
  xpPerBar: Scalars['Float']['output'];
  xpPerHour?: Maybe<SmithingRange>;
  xpPerHourCoalBag: SmithingRange;
};

export type SmithingHub = {
  __typename?: 'SmithingHub';
  blastFurnace: SmithingBlastFurnace;
  foundry: SmithingFoundry;
  smithables: SmithingSmithables;
};

export type SmithingItem = {
  __typename?: 'SmithingItem';
  bars: Scalars['Int']['output'];
  facility: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  /** The bars and anything else used up. */
  inputs: Array<ItemQty>;
  itemId?: Maybe<Scalars['Int']['output']>;
  level: Scalars['Int']['output'];
  /** Live cost of the inputs. Null when any price is missing. */
  materialCost?: Maybe<Scalars['Float']['output']>;
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** A quest or miniquest it needs. Empty when none. */
  note: Scalars['String']['output'];
  /** Items made in one go. */
  quantity: Scalars['Int']['output'];
  /** Live sale price of everything one go makes, before Grand Exchange tax. */
  value?: Maybe<Scalars['Float']['output']>;
  wikiUrl: Scalars['String']['output'];
  /** XP for one go. */
  xp: Scalars['Float']['output'];
};

export type SmithingMetal = {
  __typename?: 'SmithingMetal';
  bar: Scalars['String']['output'];
  barItemId?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  /** Lowest level first. */
  items: Array<SmithingItem>;
  name: Scalars['String']['output'];
};

export type SmithingMould = {
  __typename?: 'SmithingMould';
  broad: Scalars['Int']['output'];
  /** Foundry Reputation. Null for a default mould. */
  cost?: Maybe<Scalars['Int']['output']>;
  flat: Scalars['Int']['output'];
  heavy: Scalars['Int']['output'];
  /** Stable id from the mould's name. A purchasable mould's tick is foundry-<id>. */
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  light: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  narrow: Scalars['Int']['output'];
  spiked: Scalars['Int']['output'];
  /** Forte, Blade or Tip. */
  type: Scalars['String']['output'];
};

export type SmithingRange = {
  __typename?: 'SmithingRange';
  high: Scalars['Float']['output'];
  low: Scalars['Float']['output'];
};

export type SmithingSmithables = {
  __typename?: 'SmithingSmithables';
  metals: Array<SmithingMetal>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type SnapshotInfo = {
  __typename?: 'SnapshotInfo';
  /** e.g. skills/mining/actions or shared/quests. */
  name: Scalars['String']['output'];
  rows: Scalars['Int']['output'];
  syncedAt: Scalars['String']['output'];
};

/** Where an item comes from: an NPC's drops, or a gathering activity (a creature, rock, tree, spot or target). */
export type SourceKind =
  | 'ACTIVITY'
  | 'NPC';

/** Other items from one NPC or activity that moved the same way. */
export type SourceMove = {
  __typename?: 'SourceMove';
  /** Items from the source that moved, this one included. */
  moved: Scalars['Int']['output'];
  /** Biggest move first, at most six. */
  movers: Array<RelatedMover>;
  source: BotWatchSourceRef;
  /** Items from the source that traded in both windows. */
  traded: Scalars['Int']['output'];
};

/** Dragon battleaxe special: flat + floor(sum of floor(level × drainPercent / 100) × sharePercent / 100). */
export type StrengthBattleaxe = {
  __typename?: 'StrengthBattleaxe';
  drainPercent: Scalars['Int']['output'];
  drainSkills: Array<Scalars['ID']['output']>;
  flat: Scalars['Int']['output'];
  sharePercent: Scalars['Int']['output'];
};

/** flat + floor(level × percent / 100), from the unboosted Strength level. */
export type StrengthBoost = {
  __typename?: 'StrengthBoost';
  /** Other items with the same formula. */
  alsoFrom: Array<Scalars['String']['output']>;
  /** Minigame or raid the boost is limited to. */
  area?: Maybe<Scalars['String']['output']>;
  flat: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  percent: Scalars['Int']['output'];
  wikiUrl: Scalars['String']['output'];
};

/** Multiplies the floored base hit by numerator / denominator. */
export type StrengthEffect = {
  __typename?: 'StrengthEffect';
  denominator: Scalars['Int']['output'];
  /** Hits the attack makes, each with this maximum. */
  hits: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  /** special or passive. */
  kind: Scalars['String']['output'];
  name: Scalars['String']['output'];
  numerator: Scalars['Int']['output'];
};

export type StrengthHub = {
  __typename?: 'StrengthHub';
  maxHit: StrengthMaxHit;
};

export type StrengthMaxHit = {
  __typename?: 'StrengthMaxHit';
  /** Null until the snapshot exists. */
  data?: Maybe<StrengthMaxHitData>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:strength` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

/** The numbers in the Wiki's maximum melee hit formula. */
export type StrengthMaxHitData = {
  __typename?: 'StrengthMaxHitData';
  battleaxe: StrengthBattleaxe;
  /** Potions and drinks, weakest at level 99 first. */
  boosts: Array<StrengthBoost>;
  /** Most damage one hit can do. */
  damageCap: Scalars['Int']['output'];
  /** Special attacks and passive effects with a fixed multiplier. */
  effects: Array<StrengthEffect>;
  /** Lowest level first. */
  prayers: Array<StrengthPrayer>;
  styles: Array<StrengthStyle>;
  /** Effects whose multiplier depends on something else, by name. */
  variableEffects: Array<Scalars['String']['output']>;
  /** Void melee armour's multiplier in percent (110). */
  voidPercent: Scalars['Int']['output'];
};

export type StrengthPrayer = {
  __typename?: 'StrengthPrayer';
  id: Scalars['ID']['output'];
  /** Prayer level. */
  level: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  /** Least levels the prayer adds. */
  minimumBoost: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Multiplier in percent: 123 for ×1.23. */
  percent: Scalars['Int']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type StrengthStyle = {
  __typename?: 'StrengthStyle';
  bonus: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type TemporossActionXp = {
  __typename?: 'TemporossActionXp';
  /** XP for catching one harpoonfish. */
  catching: Scalars['Float']['output'];
  level: Scalars['Int']['output'];
  /** XP for loading one fish into the ammunition crate. */
  loading: Scalars['Float']['output'];
  /** XP for one action at the spirit pool. */
  spiritPool: Scalars['Float']['output'];
};

/** Fishing XP per hour by harpoon. Null where the Wiki lists none. */
export type TemporossHarpoonXp = {
  __typename?: 'TemporossHarpoonXp';
  crystal?: Maybe<Scalars['Int']['output']>;
  dragon?: Maybe<Scalars['Int']['output']>;
  infernal?: Maybe<Scalars['Int']['output']>;
  regular?: Maybe<Scalars['Int']['output']>;
};

export type TemporossPermits = {
  __typename?: 'TemporossPermits';
  /** Points for the first reward permit. */
  firstPoints: Scalars['Int']['output'];
  /** The most points one game can give. */
  maxPoints: Scalars['Int']['output'];
  /** Points for each permit after that. */
  stepPoints: Scalars['Int']['output'];
};

export type TemporossPoints = {
  __typename?: 'TemporossPoints';
  activity: Scalars['String']['output'];
  /** What the points are for one of, e.g. raw fish. Empty for a flat award. */
  per: Scalars['String']['output'];
  points: Scalars['Int']['output'];
  skill?: Maybe<Scalars['ID']['output']>;
};

export type TemporossRate = {
  __typename?: 'TemporossRate';
  cooking: Scalars['Boolean']['output'];
  level: Scalars['Int']['output'];
  note: Scalars['String']['output'];
  xpPerHour: TemporossHarpoonXp;
};

export type ThievingArtefact = {
  __typename?: 'ThievingArtefact';
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  roomFrom: Scalars['Int']['output'];
  roomTo: Scalars['Int']['output'];
  /** Coins Simon Templeton pays. */
  templetonPrice: Scalars['Int']['output'];
  wikiUrl: Scalars['String']['output'];
};

export type ThievingHelp = {
  __typename?: 'ThievingHelp';
  /** Percent chance to avoid the stun and damage of a failure. */
  avoidStunPercent?: Maybe<Scalars['Int']['output']>;
  doubleLoot: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  needs: Scalars['String']['output'];
  /** Percent added to the chance of success. */
  successPercent?: Maybe<Scalars['Int']['output']>;
  wikiUrl: Scalars['String']['output'];
};

export type ThievingHub = {
  __typename?: 'ThievingHub';
  pickpocketing: ThievingPickpocketing;
  pyramidPlunder: ThievingPyramidPlunder;
  stalls: ThievingStalls;
};

export type ThievingLoot = {
  __typename?: 'ThievingLoot';
  /** The other end of a rate that varies. */
  altRarity?: Maybe<Scalars['String']['output']>;
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  noted: Scalars['Boolean']['output'];
  /** One in this many. Null when the Wiki gives no figure. */
  oneIn?: Maybe<Scalars['Float']['output']>;
  /** Latest Grand Exchange price. Null when it is not sold there. */
  price?: Maybe<ItemPrice>;
  quantityMax: Scalars['Int']['output'];
  quantityMin: Scalars['Int']['output'];
  /** As the Wiki writes it, e.g. 105/128 or Always. */
  rarity: Scalars['String']['output'];
  /** Which version of the loot it is in, e.g. Hard Wilderness Diary. Empty when there is only one. */
  version: Scalars['String']['output'];
};

export type ThievingPickpocketing = {
  __typename?: 'ThievingPickpocketing';
  /** Equipment, a spell and diaries that help. */
  help: Array<ThievingHelp>;
  sources: Array<DataSource>;
  /** When the snapshot was synced. Null until `pnpm sync:thieving` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** In the Wiki's order, lowest level first. */
  targets: Array<ThievingTarget>;
};

export type ThievingPlunderRate = {
  __typename?: 'ThievingPlunderRate';
  level: Scalars['Int']['output'];
  xpPerHour: Scalars['Int']['output'];
};

export type ThievingPlunderRoom = {
  __typename?: 'ThievingPlunderRoom';
  /** None is given when a scarab swarm appears. */
  chestXp: Scalars['Float']['output'];
  /** Halved with a lockpick. Null in the last room. */
  doorXp?: Maybe<Scalars['Float']['output']>;
  level: Scalars['Int']['output'];
  room: Scalars['Int']['output'];
  /** Strength XP, not Thieving. */
  sarcophagusStrengthXp: Scalars['Float']['output'];
  /** Sceptre odds, one in this many, for the chest and the sarcophagus alike. */
  sceptreOneIn: Scalars['Float']['output'];
  urnXp: Scalars['Float']['output'];
  urns: Scalars['Int']['output'];
};

export type ThievingPlunderUnique = {
  __typename?: 'ThievingPlunderUnique';
  /** The owned tick is pyramid-plunder-<id>. */
  id: Scalars['ID']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
};

export type ThievingPyramidPlunder = {
  __typename?: 'ThievingPyramidPlunder';
  artefacts: Array<ThievingArtefact>;
  /** For XP, golden chests are worth looting from this room on. */
  chestsFromRoom?: Maybe<Scalars['Int']['output']>;
  /** Seconds to keep for the last room. */
  lastRoomSeconds?: Maybe<Scalars['Int']['output']>;
  minutesPerRun?: Maybe<Scalars['Int']['output']>;
  /** The best XP per hour the Wiki gives, by level. */
  rates: Array<ThievingPlunderRate>;
  rooms: Array<ThievingPlunderRoom>;
  sceptreRuns: Array<ThievingSceptreRun>;
  sources: Array<DataSource>;
  /** XP for the spear trap at the start of each room. */
  spearTrapXp?: Maybe<Scalars['Int']['output']>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** The collection log item. Null until the snapshot has been synced. */
  unique?: Maybe<ThievingPlunderUnique>;
};

/** Sceptre odds for one whole run, one in this many. */
export type ThievingSceptreRun = {
  __typename?: 'ThievingSceptreRun';
  chestsOnly: Scalars['Float']['output'];
  everything: Scalars['Float']['output'];
  levelFrom: Scalars['Int']['output'];
  levelTo: Scalars['Int']['output'];
  /** Every chest, and sarcophagi from room 4 on. */
  skipEarlySarcophagi: Scalars['Float']['output'];
};

export type ThievingStalls = {
  __typename?: 'ThievingStalls';
  /** Stalls, then chests, then doors. */
  rows: Array<ThievingSteal>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type ThievingSteal = {
  __typename?: 'ThievingSteal';
  id: Scalars['ID']['output'];
  /** stall, chest or door. */
  kind: Scalars['String']['output'];
  level: Scalars['Int']['output'];
  locations: Array<Scalars['String']['output']>;
  loot: Array<ThievingLoot>;
  name: Scalars['String']['output'];
  requirements: Array<Scalars['String']['output']>;
  respawnNote: Scalars['String']['output'];
  /** Null for doors, and when the Wiki does not know it. */
  respawnSeconds?: Maybe<Scalars['Float']['output']>;
  wikiUrl: Scalars['String']['output'];
  /** all, some or none of its places are in the Wilderness. */
  wilderness: Scalars['String']['output'];
  /** XP for one steal, or for picking the lock. */
  xp: Scalars['Float']['output'];
  /** The Wiki's calculated rate. Stalls only. */
  xpPerHour?: Maybe<Scalars['Int']['output']>;
  xpPerHourNote: Scalars['String']['output'];
};

/** The chance out of 256 at levels 1 and 99, for one set of bonuses. */
export type ThievingSuccessCurve = {
  __typename?: 'ThievingSuccessCurve';
  /** none, gloves, diary or cape-diary. */
  bonus: Scalars['String']['output'];
  high: Scalars['Int']['output'];
  low: Scalars['Int']['output'];
};

export type ThievingTarget = {
  __typename?: 'ThievingTarget';
  /** Coins from one pickpocket, only when coins are all it gives. */
  coins?: Maybe<Scalars['Int']['output']>;
  /** Success chart lines. Empty when the Wiki has no chart. */
  curves: Array<ThievingSuccessCurve>;
  damageMax: Scalars['Int']['output'];
  /** Damage from a failure. */
  damageMin: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  locations: Array<Scalars['String']['output']>;
  loot: Array<ThievingLoot>;
  name: Scalars['String']['output'];
  /** level, always-can-fail or unknown, with the Ardougne Diary bonus. */
  neverFails: Scalars['String']['output'];
  /** Set when neverFails is level. */
  neverFailsLevel?: Maybe<Scalars['Int']['output']>;
  note: Scalars['String']['output'];
  requirements: Array<Scalars['String']['output']>;
  /** Null when the target's Wiki page gives no stun time. */
  stunSeconds?: Maybe<Scalars['Float']['output']>;
  wikiUrl: Scalars['String']['output'];
  wilderness: Scalars['Boolean']['output'];
  /** XP for one pickpocket. */
  xp: Scalars['Float']['output'];
};

export type Tier = {
  __typename?: 'Tier';
  construction: Scalars['Int']['output'];
  index: Scalars['Int']['output'];
  materials: Array<Material>;
  name: Scalars['String']['output'];
  /** Extra things you need that aren't bought (schematics, trial rewards). */
  notes?: Maybe<Scalars['String']['output']>;
  sailing: Scalars['Int']['output'];
};

/** A run that is done, then waited on: a Farming patch type, or a set of bird houses. */
export type TimedRun = {
  __typename?: 'TimedRun';
  /** Stable id, saved with the player's timers: herb, tree, fruit-tree, allotment, hops, bush, cactus, hardwood, birdhouse. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  /** Crops or bird house tiers, lowest level first. */
  options: Array<RunOption>;
  skill: Scalars['ID']['output'];
  wikiUrl: Scalars['String']['output'];
  /** What an option's xp is per: patch (Farming) or run (four bird houses). */
  xpPer: Scalars['String']['output'];
};

/** How far back the Bot watch compares this week's prices. */
export type TrendLookback =
  /** The week starting 30 days ago. */
  | 'MONTH'
  /** The week starting 90 days ago. */
  | 'QUARTER';

/** Why an item has no rating. */
export type UnratedReason =
  /** No trades in the last seven days or in the week before. */
  | 'NOT_TRADED'
  /** A day this week traded at twice its typical price or more, or half or less. */
  | 'SPIKY_TRADES'
  /** The week before traded fewer a day than one buy limit: one player can move the price. */
  | 'THIN_MARKET';

/** One wood a totem can be made of: one log, plus decorations of the same wood. */
export type ValeTotem = {
  __typename?: 'ValeTotem';
  /** XP for the build and for each of the three carvings. */
  buildXp: Scalars['Float']['output'];
  /** XP for each decoration. */
  decorationXp: Scalars['Float']['output'];
  decorations: Array<ValeTotemDecoration>;
  id: Scalars['ID']['output'];
  level: Scalars['Int']['output'];
  log: Scalars['String']['output'];
  logPrice?: Maybe<ItemPrice>;
  name: Scalars['String']['output'];
  /** Offerings over all visits, fully decorated. */
  offerings: Scalars['Int']['output'];
  /** Ent visits before it has to be rebuilt. */
  visits: Scalars['Int']['output'];
  xpPerTotem: Scalars['Float']['output'];
};

export type ValeTotemDecoration = {
  __typename?: 'ValeTotemDecoration';
  item: Scalars['String']['output'];
  /** Fletching level to make it. */
  level: Scalars['Int']['output'];
};

export type ValeTotemReward = {
  __typename?: 'ValeTotemReward';
  /** Chance from one rummage, e.g. 0.005. */
  chance: Scalars['Float']['output'];
  /** Vale Research Points. Null when the shop does not sell it. */
  cost?: Maybe<Scalars['Int']['output']>;
  description: Scalars['String']['output'];
  /** Stable id from the Wiki item name. The owned tick of a unique is vale-totems-<id>. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  quantityHigh: Scalars['Int']['output'];
  quantityLow: Scalars['Int']['output'];
  /** On the unique roll, not the loot table. */
  unique: Scalars['Boolean']['output'];
  wikiUrl: Scalars['String']['output'];
};

/** One reason on the Watchlist. Tailwinds count +1, headwinds -1. */
export type WatchReason =
  /** Headwind: up 20% or more in a day, or 30% in a week: buying now is chasing. */
  | 'ALREADY_JUMPED'
  /** Tailwind: a source on the researched botted lists, the price falling and in the lowest quarter of its range. A ban wave would cut supply. */
  | 'BOTTED_DIP'
  /** Headwind: rose at least 5% but has given most of it back. */
  | 'FADING'
  /** Headwind: down at least 5% on the day or week, and still near its low. */
  | 'FALLING'
  /** Headwind: at or above the 90th percentile of the last three years, after the market's drift. */
  | 'HIGH_IN_RANGE'
  /** Tailwind: at or below the 15th percentile of the last three years, after the whole market's drift is taken out. */
  | 'LOW_IN_RANGE'
  /** Headwind: related items fell 10% or more this week; it has not. */
  | 'RELATED_FALLING'
  /** Tailwind: items it is made from, made into or made alongside rose 10% or more this week; it has not. */
  | 'RELATED_RISING'
  /** Tailwind: up at least 5% on the day or week, and still near its high. */
  | 'RISING'
  /** Headwind: in almost every recent year it trailed the market over the coming weeks. */
  | 'SEASONAL_HEADWIND'
  /** Tailwind: in almost every recent year it beat the market over the coming weeks. */
  | 'SEASONAL_TAILWIND'
  /** Tailwind: this week's volume is at most half a typical day while the price holds or rises. */
  | 'SUPPLY_GONE'
  /** Headwind: this week's volume is at least twice a typical day while the price falls. */
  | 'VOLUME_GLUT';

export type WatchRow = {
  __typename?: 'WatchRow';
  /** The week before last, in gp. */
  baselinePrice: Scalars['Float']['output'];
  /** From a source on the researched botted lists. */
  botted: Scalars['Boolean']['output'];
  /** Units traded a day this week. */
  dailyVolume: Scalars['Float']['output'];
  /** The last 24 hours against the week before. Null without hourly data. */
  dayChange?: Maybe<Scalars['Float']['output']>;
  itemId: Scalars['Int']['output'];
  latestHigh?: Maybe<Scalars['Float']['output']>;
  latestLow?: Maybe<Scalars['Float']['output']>;
  limit?: Maybe<Scalars['Int']['output']>;
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Median units traded a day over the year to the history sync. */
  normalDailyVolume?: Maybe<Scalars['Float']['output']>;
  /** Latest mid price, in gp. */
  price: Scalars['Float']['output'];
  rangeHigh?: Maybe<Scalars['Float']['output']>;
  rangeLow?: Maybe<Scalars['Float']['output']>;
  /** 0 (three-year low) to 1 (three-year high), in gp. Null under two years of history. */
  rangePosition?: Maybe<Scalars['Float']['output']>;
  /** The score in five bands. */
  rating: Rating;
  reasons: Array<WatchReason>;
  /** Linked items that moved 10% or more this week, biggest move first. */
  related: Array<RelatedMover>;
  /** The same once the whole market's drift is taken out. The reasons use this one. */
  relativePosition?: Maybe<Scalars['Float']['output']>;
  /** Tailwinds minus headwinds. */
  score: Scalars['Int']['output'];
  /** The seasonal window starting within a week of today, if any. */
  season?: Maybe<SeasonalWindow>;
  /** Daily median prices over the last two weeks, oldest first. */
  sparkline: Array<Maybe<Scalars['Float']['output']>>;
  spread?: Maybe<Scalars['Float']['output']>;
  /** dailyVolume / normalDailyVolume. */
  volumeVsNormal?: Maybe<Scalars['Float']['output']>;
  /** This week's median daily price against the week before. */
  weekChange: Scalars['Float']['output'];
};

/** Which Watchlist rows: more tailwinds than headwinds, or the reverse. */
export type WatchView =
  | 'HEADWINDS'
  | 'TAILWINDS';

export type Watchlist = {
  __typename?: 'Watchlist';
  historyItems: Scalars['Int']['output'];
  /** When pnpm sync:history last ran. Null before the first run. */
  historySyncedAt?: Maybe<Scalars['String']['output']>;
  /** Today's typical price against each item's three-year median (0.8: 20% below). Null without history. */
  marketLevel?: Maybe<Scalars['Float']['output']>;
  minDailyVolume: Scalars['Int']['output'];
  minPrice: Scalars['Float']['output'];
  rows: Array<WatchRow>;
  /** Days in every seasonal window. */
  seasonDays: Scalars['Int']['output'];
  sources: Array<DataSource>;
  /** Rows passing the filters (at most 200 are returned). */
  total: Scalars['Int']['output'];
  view: WatchView;
  /** First and last day (YYYY-MM-DD) of the week judged. */
  weekFrom: Scalars['String']['output'];
  weekTo: Scalars['String']['output'];
};

export type WoodcuttingAxes = {
  __typename?: 'WoodcuttingAxes';
  /** In the Wiki's order: standard, felling, then other axes, each lowest level first. */
  axes: Array<Axe>;
  sources: Array<DataSource>;
  /** When the axe snapshot was synced. Null until `pnpm sync:woodcutting` has been run. */
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type WoodcuttingForestry = {
  __typename?: 'WoodcuttingForestry';
  /** The Forestry Shop's stock, in the Wiki's order. */
  rewards: Array<ForestryReward>;
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
};

export type WoodcuttingHub = {
  __typename?: 'WoodcuttingHub';
  axes: WoodcuttingAxes;
  forestry: WoodcuttingForestry;
  trees: WoodcuttingTrees;
};

export type WoodcuttingTree = {
  __typename?: 'WoodcuttingTree';
  /** GP earned per XP: the item's instant-sell price divided by the XP. Null without a price. */
  gpPerXp?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  /** The item one cut gives, e.g. Yew logs. */
  item: Scalars['String']['output'];
  itemId?: Maybe<Scalars['Int']['output']>;
  level: Scalars['Int']['output'];
  members: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /** Latest Grand Exchange price of the item. */
  price?: Maybe<ItemPrice>;
  wikiUrl: Scalars['String']['output'];
  /** XP per item cut. */
  xp: Scalars['Float']['output'];
};

export type WoodcuttingTrees = {
  __typename?: 'WoodcuttingTrees';
  sources: Array<DataSource>;
  syncedAt?: Maybe<Scalars['String']['output']>;
  /** One row per distinct tree in the skill's actions, lowest level first. */
  trees: Array<WoodcuttingTree>;
};

export type XpHistory = {
  __typename?: 'XpHistory';
  points: Array<XpPoint>;
  /** False when Wise Old Man has no record of this player. */
  tracked: Scalars['Boolean']['output'];
};

export type XpPoint = {
  __typename?: 'XpPoint';
  /** ISO date-time. */
  date: Scalars['String']['output'];
  xp: Scalars['Float']['output'];
};

export type XpReward = {
  __typename?: 'XpReward';
  skill: Scalars['ID']['output'];
  xp: Scalars['Float']['output'];
};

export type WithIndex<TObject> = TObject & Record<string, any>;
export type ResolversObject<TObject> = WithIndex<TObject>;

export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = Record<PropertyKey, never>, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;





/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = ResolversObject<{
  AccountInput: AccountInput;
  AccountType: AccountType;
  Activity: ResolverTypeWrapper<Activity>;
  AgilityCourse: ResolverTypeWrapper<AgilityCourse>;
  AgilityCourses: ResolverTypeWrapper<AgilityCourses>;
  AgilityHub: ResolverTypeWrapper<AgilityHub>;
  AgilitySepulchre: ResolverTypeWrapper<AgilitySepulchre>;
  AgilityShortcut: ResolverTypeWrapper<AgilityShortcut>;
  AgilityShortcuts: ResolverTypeWrapper<AgilityShortcuts>;
  ArmourClass: ArmourClass;
  ArmourPiece: ResolverTypeWrapper<ArmourPiece>;
  ArmourSlot: ArmourSlot;
  Attention: Attention;
  Axe: ResolverTypeWrapper<Axe>;
  AxeGroup: AxeGroup;
  BanWave: ResolverTypeWrapper<BanWave>;
  BirdhouseTier: ResolverTypeWrapper<BirdhouseTierModel>;
  Boat: ResolverTypeWrapper<Boat>;
  BoatPart: ResolverTypeWrapper<BoatPart>;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  BotCaseStudy: ResolverTypeWrapper<BotCaseStudy>;
  BotEvidence: ResolverTypeWrapper<BotEvidence>;
  BotHistorySignals: ResolverTypeWrapper<BotHistorySignals>;
  BotMarketHistory: ResolverTypeWrapper<BotMarketHistory>;
  BotSignal: BotSignal;
  BotWatch: ResolverTypeWrapper<BotWatch>;
  BotWatchKind: BotWatchKind;
  BotWatchRow: ResolverTypeWrapper<BotWatchRow>;
  BotWatchSource: ResolverTypeWrapper<BotWatchSource>;
  BotWatchSourceDetail: ResolverTypeWrapper<BotWatchSourceDetail>;
  BotWatchSourceItem: ResolverTypeWrapper<BotWatchSourceItem>;
  BotWatchSourceRef: ResolverTypeWrapper<BotWatchSourceRef>;
  CombatMethod: ResolverTypeWrapper<CombatMethod>;
  ConstructionContractReward: ResolverTypeWrapper<ConstructionContractReward>;
  ConstructionContractTier: ResolverTypeWrapper<ContractTierModel>;
  ConstructionHub: ResolverTypeWrapper<Omit<ConstructionHub, 'mahoganyHomes'> & { mahoganyHomes: ResolversTypes['ConstructionMahoganyHomes'] }>;
  ConstructionMahoganyHomes: ResolverTypeWrapper<Omit<ConstructionMahoganyHomes, 'tiers'> & { tiers: Array<ResolversTypes['ConstructionContractTier']> }>;
  ConstructionMilestone: ResolverTypeWrapper<ConstructionMilestone>;
  ConstructionMilestoneSection: ResolverTypeWrapper<ConstructionMilestoneSection>;
  ConstructionMilestones: ResolverTypeWrapper<ConstructionMilestones>;
  ConstructionPlank: ResolverTypeWrapper<ConstructionPlank>;
  ConstructionPlankMake: ResolverTypeWrapper<ConstructionPlankMake>;
  ConstructionPlanks: ResolverTypeWrapper<ConstructionPlanks>;
  ConstructionServant: ResolverTypeWrapper<ConstructionServant>;
  ConstructionSpellRune: ResolverTypeWrapper<ConstructionSpellRune>;
  CookingBurnFood: ResolverTypeWrapper<CookingBurnFood>;
  CookingBurnLevels: ResolverTypeWrapper<CookingBurnLevels>;
  CookingBurnPoint: ResolverTypeWrapper<CookingBurnPoint>;
  CookingBurnStatus: CookingBurnStatus;
  CookingFood: ResolverTypeWrapper<CookingFood>;
  CookingFoodGroup: CookingFoodGroup;
  CookingHealingFood: ResolverTypeWrapper<CookingHealingFood>;
  CookingHub: ResolverTypeWrapper<CookingHub>;
  CookingMethod: CookingMethod;
  CraftingBoltTips: ResolverTypeWrapper<CraftingBoltTips>;
  CraftingEnchant: ResolverTypeWrapper<CraftingEnchant>;
  CraftingGem: ResolverTypeWrapper<CraftingGem>;
  CraftingGemCrush: ResolverTypeWrapper<CraftingGemCrush>;
  CraftingGems: ResolverTypeWrapper<CraftingGems>;
  CraftingHideItem: ResolverTypeWrapper<CraftingHideItem>;
  CraftingHideSource: ResolverTypeWrapper<CraftingHideSource>;
  CraftingHides: ResolverTypeWrapper<CraftingHides>;
  CraftingHub: ResolverTypeWrapper<CraftingHub>;
  CraftingJewellery: ResolverTypeWrapper<CraftingJewellery>;
  CraftingJewelleryItem: ResolverTypeWrapper<CraftingJewelleryItem>;
  CraftingLeather: ResolverTypeWrapper<CraftingLeather>;
  CraftingTanFee: ResolverTypeWrapper<CraftingTanFee>;
  CraftingTanSpell: ResolverTypeWrapper<CraftingTanSpell>;
  CraftingTanner: ResolverTypeWrapper<CraftingTanner>;
  CraftingTannerGroup: ResolverTypeWrapper<CraftingTannerGroup>;
  CrewAssignment: ResolverTypeWrapper<CrewAssignment>;
  CrewPlan: ResolverTypeWrapper<CrewPlan>;
  Crewmate: ResolverTypeWrapper<Crewmate>;
  DataInfo: ResolverTypeWrapper<DataInfo>;
  DataSource: ResolverTypeWrapper<DataSource>;
  DefenceArmour: ResolverTypeWrapper<DefenceArmour>;
  DefenceHub: ResolverTypeWrapper<DefenceHub>;
  DefenceMilestone: ResolverTypeWrapper<DefenceMilestone>;
  DefenceMilestoneKind: DefenceMilestoneKind;
  DiaryTier: ResolverTypeWrapper<DiaryTier>;
  DropRate: ResolverTypeWrapper<DropRate>;
  EssencePouch: ResolverTypeWrapper<EssencePouch>;
  FarmingCarriedItem: ResolverTypeWrapper<FarmingCarriedItem>;
  FarmingCompost: ResolverTypeWrapper<FarmingCompost>;
  FarmingContractTask: ResolverTypeWrapper<FarmingContractTask>;
  FarmingContractTier: ResolverTypeWrapper<FarmingContractTier>;
  FarmingCrop: ResolverTypeWrapper<FarmingCrop>;
  FarmingCrops: ResolverTypeWrapper<FarmingCrops>;
  FarmingDiaryReq: ResolverTypeWrapper<FarmingDiaryReq>;
  FarmingGear: ResolverTypeWrapper<FarmingGear>;
  FarmingHub: ResolverTypeWrapper<FarmingHub>;
  FarmingPatch: ResolverTypeWrapper<FarmingPatch>;
  FarmingPatchBonus: ResolverTypeWrapper<FarmingPatchBonus>;
  FarmingPatches: ResolverTypeWrapper<FarmingPatches>;
  FarmingQuestReq: ResolverTypeWrapper<FarmingQuestReq>;
  FarmingRequirements: ResolverTypeWrapper<FarmingRequirements>;
  FarmingRewards: ResolverTypeWrapper<FarmingRewards>;
  FarmingRun: ResolverTypeWrapper<FarmingRun>;
  FarmingRunRules: ResolverTypeWrapper<FarmingRunRules>;
  FarmingRunSetup: ResolverTypeWrapper<FarmingRunSetup>;
  FarmingSeedPack: ResolverTypeWrapper<FarmingSeedPack>;
  FarmingSpell: ResolverTypeWrapper<FarmingSpell>;
  FarmingSpellRune: ResolverTypeWrapper<FarmingSpellRune>;
  FarmingTithePlant: ResolverTypeWrapper<FarmingTithePlant>;
  FarmingTitheReward: ResolverTypeWrapper<FarmingTitheReward>;
  FarmingTransport: ResolverTypeWrapper<FarmingTransport>;
  FarmingUnlock: ResolverTypeWrapper<FarmingUnlock>;
  FiremakingCremation: ResolverTypeWrapper<FiremakingCremation>;
  FiremakingHub: ResolverTypeWrapper<FiremakingHub>;
  FiremakingLog: ResolverTypeWrapper<FiremakingLog>;
  FiremakingLogs: ResolverTypeWrapper<FiremakingLogs>;
  FiremakingPyreLog: ResolverTypeWrapper<FiremakingPyreLog>;
  FiremakingRollThreshold: ResolverTypeWrapper<FiremakingRollThreshold>;
  FiremakingShadeKey: ResolverTypeWrapper<FiremakingShadeKey>;
  FiremakingShadeRemains: ResolverTypeWrapper<FiremakingShadeRemains>;
  FiremakingShades: ResolverTypeWrapper<FiremakingShades>;
  FiremakingWintertodt: ResolverTypeWrapper<FiremakingWintertodt>;
  FiremakingWintertodtAction: ResolverTypeWrapper<FiremakingWintertodtAction>;
  FiremakingWintertodtUnique: ResolverTypeWrapper<FiremakingWintertodtUnique>;
  FishingCatch: ResolverTypeWrapper<FishingCatch>;
  FishingFish: ResolverTypeWrapper<FishingFish>;
  FishingFishTable: ResolverTypeWrapper<FishingFishTable>;
  FishingHub: ResolverTypeWrapper<FishingHub>;
  FishingLocation: ResolverTypeWrapper<FishingLocation>;
  FishingReward: ResolverTypeWrapper<FishingReward>;
  FishingSpot: ResolverTypeWrapper<FishingSpot>;
  FishingSpots: ResolverTypeWrapper<FishingSpots>;
  FishingTempoross: ResolverTypeWrapper<FishingTempoross>;
  FletchingBow: ResolverTypeWrapper<Omit<FletchingBow, 'steps'> & { steps: Array<ResolversTypes['FletchingStep']> }>;
  FletchingBowKind: FletchingBowKind;
  FletchingBows: ResolverTypeWrapper<Omit<FletchingBows, 'bows'> & { bows: Array<ResolversTypes['FletchingBow']> }>;
  FletchingHub: ResolverTypeWrapper<Omit<FletchingHub, 'bows' | 'projectiles' | 'valeTotems'> & { bows: ResolversTypes['FletchingBows'], projectiles: ResolversTypes['FletchingProjectiles'], valeTotems: ResolversTypes['FletchingValeTotems'] }>;
  FletchingItem: ResolverTypeWrapper<FletchingItemModel>;
  FletchingProjectile: ResolverTypeWrapper<Omit<FletchingProjectile, 'inputs' | 'output'> & { inputs: Array<ResolversTypes['FletchingItem']>, output: ResolversTypes['FletchingItem'] }>;
  FletchingProjectileKind: FletchingProjectileKind;
  FletchingProjectiles: ResolverTypeWrapper<Omit<FletchingProjectiles, 'projectiles'> & { projectiles: Array<ResolversTypes['FletchingProjectile']> }>;
  FletchingStep: ResolverTypeWrapper<Omit<FletchingStep, 'inputs' | 'output'> & { inputs: Array<ResolversTypes['FletchingItem']>, output: ResolversTypes['FletchingItem'] }>;
  FletchingStepKind: FletchingStepKind;
  FletchingValeTotems: ResolverTypeWrapper<Omit<FletchingValeTotems, 'tiers'> & { tiers: Array<ResolversTypes['ValeTotem']> }>;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  ForestryReward: ResolverTypeWrapper<ForestryReward>;
  GearItem: ResolverTypeWrapper<GearItem>;
  GearRequirements: ResolverTypeWrapper<GearRequirements>;
  GearTab: ResolverTypeWrapper<GearTab>;
  Guide: ResolverTypeWrapper<Guide>;
  GuidePricePoint: ResolverTypeWrapper<GuidePricePoint>;
  GuideStep: ResolverTypeWrapper<GuideStep>;
  GuildHunter: ResolverTypeWrapper<GuildHunter>;
  Hiscores: ResolverTypeWrapper<Hiscores>;
  HistoryPeriod: HistoryPeriod;
  HitpointsCombatStyle: ResolverTypeWrapper<HitpointsCombatStyle>;
  HitpointsHealFormula: ResolverTypeWrapper<HitpointsHealFormula>;
  HitpointsHealing: ResolverTypeWrapper<HitpointsHealing>;
  HitpointsHealingKind: HitpointsHealingKind;
  HitpointsHealingSource: ResolverTypeWrapper<HitpointsHealingSource>;
  HitpointsHub: ResolverTypeWrapper<HitpointsHub>;
  HitpointsPlanner: ResolverTypeWrapper<HitpointsPlanner>;
  HitpointsRegenRate: ResolverTypeWrapper<HitpointsRegenRate>;
  HitpointsStyleGroup: HitpointsStyleGroup;
  HitpointsXpShare: ResolverTypeWrapper<HitpointsXpShare>;
  HubTab: ResolverTypeWrapper<HubTab>;
  HubVariant: HubVariant;
  HunterArea: ResolverTypeWrapper<HunterArea>;
  HunterAreas: ResolverTypeWrapper<HunterAreas>;
  HunterBirdhouses: ResolverTypeWrapper<Omit<HunterBirdhouses, 'tiers'> & { tiers: Array<ResolversTypes['BirdhouseTier']> }>;
  HunterHub: ResolverTypeWrapper<Omit<HunterHub, 'birdhouses'> & { birdhouses: ResolversTypes['HunterBirdhouses'] }>;
  HunterRumours: ResolverTypeWrapper<HunterRumours>;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  Item: ResolverTypeWrapper<Item>;
  ItemPrice: ResolverTypeWrapper<ItemPrice>;
  ItemQty: ResolverTypeWrapper<ItemQty>;
  ItemRating: ResolverTypeWrapper<ItemRating>;
  JumpCause: JumpCause;
  JumpDirection: JumpDirection;
  JumpEvent: ResolverTypeWrapper<JumpEvent>;
  JumpEventKind: JumpEventKind;
  JumpSignal: JumpSignal;
  JumpState: JumpState;
  JumpWindow: JumpWindow;
  LevelReq: ResolverTypeWrapper<LevelReq>;
  Lookback: Lookback;
  MagicAlchemy: ResolverTypeWrapper<MagicAlchemy>;
  MagicAlchemyItem: ResolverTypeWrapper<MagicAlchemyItem>;
  MagicHub: ResolverTypeWrapper<MagicHub>;
  MagicRune: ResolverTypeWrapper<MagicRune>;
  MagicSpell: ResolverTypeWrapper<MagicSpell>;
  MagicSpellConflict: ResolverTypeWrapper<MagicSpellConflict>;
  MagicSpellItem: ResolverTypeWrapper<MagicSpellItem>;
  MagicSpells: ResolverTypeWrapper<MagicSpells>;
  MarksRate: ResolverTypeWrapper<MarksRate>;
  Material: ResolverTypeWrapper<Material>;
  MoneyMaker: ResolverTypeWrapper<MoneyMakerModel>;
  Planner: ResolverTypeWrapper<Omit<Planner, 'moneyMakers'> & { moneyMakers: Array<ResolversTypes['MoneyMaker']> }>;
  PouchCapacityStep: ResolverTypeWrapper<PouchCapacityStep>;
  PrayerBones: ResolverTypeWrapper<Omit<PrayerBones, 'remains'> & { remains: Array<ResolversTypes['PrayerRemains']> }>;
  PrayerBook: ResolverTypeWrapper<PrayerBook>;
  PrayerBookEntry: ResolverTypeWrapper<PrayerBookEntry>;
  PrayerEnsouled: ResolverTypeWrapper<PrayerEnsouled>;
  PrayerEnsouledHead: ResolverTypeWrapper<PrayerEnsouledHead>;
  PrayerHub: ResolverTypeWrapper<Omit<PrayerHub, 'bones'> & { bones: ResolversTypes['PrayerBones'] }>;
  PrayerItem: ResolverTypeWrapper<PrayerItem>;
  PrayerMethod: ResolverTypeWrapper<PrayerMethod>;
  PrayerRemains: ResolverTypeWrapper<Omit<PrayerRemains, 'methods'> & { methods: Array<ResolversTypes['PrayerRemainsMethod']> }>;
  PrayerRemainsMethod: ResolverTypeWrapper<RemainsXpModel>;
  PrayerUnlock: ResolverTypeWrapper<PrayerUnlock>;
  PriceAverage: ResolverTypeWrapper<PriceAverage>;
  PriceJumpRow: ResolverTypeWrapper<PriceJumpRow>;
  PriceJumps: ResolverTypeWrapper<PriceJumps>;
  PricePoint: ResolverTypeWrapper<PricePoint>;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  QuestInfo: ResolverTypeWrapper<QuestInfo>;
  QuestSkillReq: ResolverTypeWrapper<QuestSkillReq>;
  RangedAmmo: ResolverTypeWrapper<RangedAmmoModel>;
  RangedAmmoKind: RangedAmmoKind;
  RangedAmmunition: ResolverTypeWrapper<Omit<RangedAmmunition, 'ammunition' | 'enchantedBolts'> & { ammunition: Array<ResolversTypes['RangedAmmo']>, enchantedBolts: Array<ResolversTypes['RangedBoltEffect']> }>;
  RangedBoltEffect: ResolverTypeWrapper<Omit<RangedBoltEffect, 'bolts'> & { bolts: Array<ResolversTypes['RangedEnchantedBolt']> }>;
  RangedEnchantedBolt: ResolverTypeWrapper<RangedEnchantedBoltModel>;
  RangedHub: ResolverTypeWrapper<Omit<RangedHub, 'ammunition'> & { ammunition: ResolversTypes['RangedAmmunition'] }>;
  RangedRecoveryDevice: ResolverTypeWrapper<RangedRecoveryDevice>;
  RangedSkillReq: ResolverTypeWrapper<RangedSkillReq>;
  RangedWeapon: ResolverTypeWrapper<RangedWeapon>;
  RangedWeaponType: RangedWeaponType;
  RateMethod: ResolverTypeWrapper<RateMethod>;
  Rating: Rating;
  RelatedMover: ResolverTypeWrapper<RelatedMover>;
  RiftReward: ResolverTypeWrapper<RiftReward>;
  RiftSection: ResolverTypeWrapper<RiftSection>;
  RumourCreature: ResolverTypeWrapper<RumourCreature>;
  RumourDropRate: ResolverTypeWrapper<RumourDropRate>;
  RumourLocation: ResolverTypeWrapper<RumourLocation>;
  RumourTier: ResolverTypeWrapper<RumourTier>;
  RunOption: ResolverTypeWrapper<RunOption>;
  Rune: ResolverTypeWrapper<Rune>;
  RuneEssence: ResolverTypeWrapper<RuneEssence>;
  RunecraftHub: ResolverTypeWrapper<RunecraftHub>;
  RunecraftPouches: ResolverTypeWrapper<RunecraftPouches>;
  RunecraftRift: ResolverTypeWrapper<RunecraftRift>;
  RunecraftRunes: ResolverTypeWrapper<RunecraftRunes>;
  SailingPlan: ResolverTypeWrapper<SailingPlan>;
  SailingPlanInput: SailingPlanInput;
  SeasonYear: ResolverTypeWrapper<SeasonYear>;
  SeasonalWindow: ResolverTypeWrapper<SeasonalWindow>;
  SepulchreReward: ResolverTypeWrapper<SepulchreReward>;
  ShoppingLine: ResolverTypeWrapper<ShoppingLine>;
  ShoppingList: ResolverTypeWrapper<ShoppingList>;
  ShoppingUpgrade: ResolverTypeWrapper<ShoppingUpgrade>;
  ShortcutRequirement: ResolverTypeWrapper<ShortcutRequirement>;
  Skill: ResolverTypeWrapper<Skill>;
  SkillAction: ResolverTypeWrapper<SkillActionModel>;
  SkillCategory: SkillCategory;
  SkillHub: ResolverTypeWrapper<Omit<SkillHub, 'actions' | 'moneyMakers'> & { actions: Array<ResolversTypes['SkillAction']>, moneyMakers: Array<ResolversTypes['MoneyMaker']> }>;
  SkillInfo: ResolverTypeWrapper<SkillInfo>;
  SkillPlan: ResolverTypeWrapper<SkillPlan>;
  SkillRates: ResolverTypeWrapper<SkillRates>;
  SkillReq: ResolverTypeWrapper<SkillReq>;
  SlayerHub: ResolverTypeWrapper<SlayerHub>;
  SlayerMaster: ResolverTypeWrapper<SlayerMaster>;
  SlayerMasters: ResolverTypeWrapper<SlayerMasters>;
  SlayerPointDiary: ResolverTypeWrapper<SlayerPointDiary>;
  SlayerPointMaster: ResolverTypeWrapper<SlayerPointMaster>;
  SlayerPointMilestone: ResolverTypeWrapper<SlayerPointMilestone>;
  SlayerPoints: ResolverTypeWrapper<SlayerPoints>;
  SlayerQuestReq: ResolverTypeWrapper<SlayerQuestReq>;
  SlayerReward: ResolverTypeWrapper<SlayerReward>;
  SlayerRewardEffect: SlayerRewardEffect;
  SlayerRewardSection: SlayerRewardSection;
  SlayerRewardTask: ResolverTypeWrapper<SlayerRewardTask>;
  SlayerRewardToggle: SlayerRewardToggle;
  SlayerRewards: ResolverTypeWrapper<SlayerRewards>;
  SlayerStreak: SlayerStreak;
  SlayerTask: ResolverTypeWrapper<SlayerTask>;
  SmithingBlastFurnace: ResolverTypeWrapper<SmithingBlastFurnace>;
  SmithingFoundry: ResolverTypeWrapper<SmithingFoundry>;
  SmithingFoundryReward: ResolverTypeWrapper<SmithingFoundryReward>;
  SmithingFurnaceBar: ResolverTypeWrapper<SmithingFurnaceBar>;
  SmithingFurnaceFees: ResolverTypeWrapper<SmithingFurnaceFees>;
  SmithingFurnaceProduct: ResolverTypeWrapper<SmithingFurnaceProduct>;
  SmithingFurnaceRate: ResolverTypeWrapper<SmithingFurnaceRate>;
  SmithingHub: ResolverTypeWrapper<SmithingHub>;
  SmithingItem: ResolverTypeWrapper<SmithingItem>;
  SmithingMetal: ResolverTypeWrapper<SmithingMetal>;
  SmithingMould: ResolverTypeWrapper<SmithingMould>;
  SmithingRange: ResolverTypeWrapper<SmithingRange>;
  SmithingSmithables: ResolverTypeWrapper<SmithingSmithables>;
  SnapshotInfo: ResolverTypeWrapper<SnapshotInfo>;
  SourceKind: SourceKind;
  SourceMove: ResolverTypeWrapper<SourceMove>;
  StrengthBattleaxe: ResolverTypeWrapper<StrengthBattleaxe>;
  StrengthBoost: ResolverTypeWrapper<StrengthBoost>;
  StrengthEffect: ResolverTypeWrapper<StrengthEffect>;
  StrengthHub: ResolverTypeWrapper<StrengthHub>;
  StrengthMaxHit: ResolverTypeWrapper<StrengthMaxHit>;
  StrengthMaxHitData: ResolverTypeWrapper<StrengthMaxHitData>;
  StrengthPrayer: ResolverTypeWrapper<StrengthPrayer>;
  StrengthStyle: ResolverTypeWrapper<StrengthStyle>;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  TemporossActionXp: ResolverTypeWrapper<TemporossActionXp>;
  TemporossHarpoonXp: ResolverTypeWrapper<TemporossHarpoonXp>;
  TemporossPermits: ResolverTypeWrapper<TemporossPermits>;
  TemporossPoints: ResolverTypeWrapper<TemporossPoints>;
  TemporossRate: ResolverTypeWrapper<TemporossRate>;
  ThievingArtefact: ResolverTypeWrapper<ThievingArtefact>;
  ThievingHelp: ResolverTypeWrapper<ThievingHelp>;
  ThievingHub: ResolverTypeWrapper<ThievingHub>;
  ThievingLoot: ResolverTypeWrapper<ThievingLoot>;
  ThievingPickpocketing: ResolverTypeWrapper<ThievingPickpocketing>;
  ThievingPlunderRate: ResolverTypeWrapper<ThievingPlunderRate>;
  ThievingPlunderRoom: ResolverTypeWrapper<ThievingPlunderRoom>;
  ThievingPlunderUnique: ResolverTypeWrapper<ThievingPlunderUnique>;
  ThievingPyramidPlunder: ResolverTypeWrapper<ThievingPyramidPlunder>;
  ThievingSceptreRun: ResolverTypeWrapper<ThievingSceptreRun>;
  ThievingStalls: ResolverTypeWrapper<ThievingStalls>;
  ThievingSteal: ResolverTypeWrapper<ThievingSteal>;
  ThievingSuccessCurve: ResolverTypeWrapper<ThievingSuccessCurve>;
  ThievingTarget: ResolverTypeWrapper<ThievingTarget>;
  Tier: ResolverTypeWrapper<Tier>;
  TimedRun: ResolverTypeWrapper<TimedRun>;
  TrendLookback: TrendLookback;
  UnratedReason: UnratedReason;
  ValeTotem: ResolverTypeWrapper<ValeTotemModel>;
  ValeTotemDecoration: ResolverTypeWrapper<ValeTotemDecoration>;
  ValeTotemReward: ResolverTypeWrapper<ValeTotemReward>;
  WatchReason: WatchReason;
  WatchRow: ResolverTypeWrapper<WatchRow>;
  WatchView: WatchView;
  Watchlist: ResolverTypeWrapper<Watchlist>;
  WoodcuttingAxes: ResolverTypeWrapper<WoodcuttingAxes>;
  WoodcuttingForestry: ResolverTypeWrapper<WoodcuttingForestry>;
  WoodcuttingHub: ResolverTypeWrapper<WoodcuttingHub>;
  WoodcuttingTree: ResolverTypeWrapper<WoodcuttingTree>;
  WoodcuttingTrees: ResolverTypeWrapper<WoodcuttingTrees>;
  XpHistory: ResolverTypeWrapper<XpHistory>;
  XpPoint: ResolverTypeWrapper<XpPoint>;
  XpReward: ResolverTypeWrapper<XpReward>;
}>;

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = ResolversObject<{
  AccountInput: AccountInput;
  Activity: Activity;
  AgilityCourse: AgilityCourse;
  AgilityCourses: AgilityCourses;
  AgilityHub: AgilityHub;
  AgilitySepulchre: AgilitySepulchre;
  AgilityShortcut: AgilityShortcut;
  AgilityShortcuts: AgilityShortcuts;
  ArmourPiece: ArmourPiece;
  Axe: Axe;
  BanWave: BanWave;
  BirdhouseTier: BirdhouseTierModel;
  Boat: Boat;
  BoatPart: BoatPart;
  Boolean: Scalars['Boolean']['output'];
  BotCaseStudy: BotCaseStudy;
  BotEvidence: BotEvidence;
  BotHistorySignals: BotHistorySignals;
  BotMarketHistory: BotMarketHistory;
  BotWatch: BotWatch;
  BotWatchRow: BotWatchRow;
  BotWatchSource: BotWatchSource;
  BotWatchSourceDetail: BotWatchSourceDetail;
  BotWatchSourceItem: BotWatchSourceItem;
  BotWatchSourceRef: BotWatchSourceRef;
  CombatMethod: CombatMethod;
  ConstructionContractReward: ConstructionContractReward;
  ConstructionContractTier: ContractTierModel;
  ConstructionHub: Omit<ConstructionHub, 'mahoganyHomes'> & { mahoganyHomes: ResolversParentTypes['ConstructionMahoganyHomes'] };
  ConstructionMahoganyHomes: Omit<ConstructionMahoganyHomes, 'tiers'> & { tiers: Array<ResolversParentTypes['ConstructionContractTier']> };
  ConstructionMilestone: ConstructionMilestone;
  ConstructionMilestoneSection: ConstructionMilestoneSection;
  ConstructionMilestones: ConstructionMilestones;
  ConstructionPlank: ConstructionPlank;
  ConstructionPlankMake: ConstructionPlankMake;
  ConstructionPlanks: ConstructionPlanks;
  ConstructionServant: ConstructionServant;
  ConstructionSpellRune: ConstructionSpellRune;
  CookingBurnFood: CookingBurnFood;
  CookingBurnLevels: CookingBurnLevels;
  CookingBurnPoint: CookingBurnPoint;
  CookingFood: CookingFood;
  CookingHealingFood: CookingHealingFood;
  CookingHub: CookingHub;
  CraftingBoltTips: CraftingBoltTips;
  CraftingEnchant: CraftingEnchant;
  CraftingGem: CraftingGem;
  CraftingGemCrush: CraftingGemCrush;
  CraftingGems: CraftingGems;
  CraftingHideItem: CraftingHideItem;
  CraftingHideSource: CraftingHideSource;
  CraftingHides: CraftingHides;
  CraftingHub: CraftingHub;
  CraftingJewellery: CraftingJewellery;
  CraftingJewelleryItem: CraftingJewelleryItem;
  CraftingLeather: CraftingLeather;
  CraftingTanFee: CraftingTanFee;
  CraftingTanSpell: CraftingTanSpell;
  CraftingTanner: CraftingTanner;
  CraftingTannerGroup: CraftingTannerGroup;
  CrewAssignment: CrewAssignment;
  CrewPlan: CrewPlan;
  Crewmate: Crewmate;
  DataInfo: DataInfo;
  DataSource: DataSource;
  DefenceArmour: DefenceArmour;
  DefenceHub: DefenceHub;
  DefenceMilestone: DefenceMilestone;
  DiaryTier: DiaryTier;
  DropRate: DropRate;
  EssencePouch: EssencePouch;
  FarmingCarriedItem: FarmingCarriedItem;
  FarmingCompost: FarmingCompost;
  FarmingContractTask: FarmingContractTask;
  FarmingContractTier: FarmingContractTier;
  FarmingCrop: FarmingCrop;
  FarmingCrops: FarmingCrops;
  FarmingDiaryReq: FarmingDiaryReq;
  FarmingGear: FarmingGear;
  FarmingHub: FarmingHub;
  FarmingPatch: FarmingPatch;
  FarmingPatchBonus: FarmingPatchBonus;
  FarmingPatches: FarmingPatches;
  FarmingQuestReq: FarmingQuestReq;
  FarmingRequirements: FarmingRequirements;
  FarmingRewards: FarmingRewards;
  FarmingRun: FarmingRun;
  FarmingRunRules: FarmingRunRules;
  FarmingRunSetup: FarmingRunSetup;
  FarmingSeedPack: FarmingSeedPack;
  FarmingSpell: FarmingSpell;
  FarmingSpellRune: FarmingSpellRune;
  FarmingTithePlant: FarmingTithePlant;
  FarmingTitheReward: FarmingTitheReward;
  FarmingTransport: FarmingTransport;
  FarmingUnlock: FarmingUnlock;
  FiremakingCremation: FiremakingCremation;
  FiremakingHub: FiremakingHub;
  FiremakingLog: FiremakingLog;
  FiremakingLogs: FiremakingLogs;
  FiremakingPyreLog: FiremakingPyreLog;
  FiremakingRollThreshold: FiremakingRollThreshold;
  FiremakingShadeKey: FiremakingShadeKey;
  FiremakingShadeRemains: FiremakingShadeRemains;
  FiremakingShades: FiremakingShades;
  FiremakingWintertodt: FiremakingWintertodt;
  FiremakingWintertodtAction: FiremakingWintertodtAction;
  FiremakingWintertodtUnique: FiremakingWintertodtUnique;
  FishingCatch: FishingCatch;
  FishingFish: FishingFish;
  FishingFishTable: FishingFishTable;
  FishingHub: FishingHub;
  FishingLocation: FishingLocation;
  FishingReward: FishingReward;
  FishingSpot: FishingSpot;
  FishingSpots: FishingSpots;
  FishingTempoross: FishingTempoross;
  FletchingBow: Omit<FletchingBow, 'steps'> & { steps: Array<ResolversParentTypes['FletchingStep']> };
  FletchingBows: Omit<FletchingBows, 'bows'> & { bows: Array<ResolversParentTypes['FletchingBow']> };
  FletchingHub: Omit<FletchingHub, 'bows' | 'projectiles' | 'valeTotems'> & { bows: ResolversParentTypes['FletchingBows'], projectiles: ResolversParentTypes['FletchingProjectiles'], valeTotems: ResolversParentTypes['FletchingValeTotems'] };
  FletchingItem: FletchingItemModel;
  FletchingProjectile: Omit<FletchingProjectile, 'inputs' | 'output'> & { inputs: Array<ResolversParentTypes['FletchingItem']>, output: ResolversParentTypes['FletchingItem'] };
  FletchingProjectiles: Omit<FletchingProjectiles, 'projectiles'> & { projectiles: Array<ResolversParentTypes['FletchingProjectile']> };
  FletchingStep: Omit<FletchingStep, 'inputs' | 'output'> & { inputs: Array<ResolversParentTypes['FletchingItem']>, output: ResolversParentTypes['FletchingItem'] };
  FletchingValeTotems: Omit<FletchingValeTotems, 'tiers'> & { tiers: Array<ResolversParentTypes['ValeTotem']> };
  Float: Scalars['Float']['output'];
  ForestryReward: ForestryReward;
  GearItem: GearItem;
  GearRequirements: GearRequirements;
  GearTab: GearTab;
  Guide: Guide;
  GuidePricePoint: GuidePricePoint;
  GuideStep: GuideStep;
  GuildHunter: GuildHunter;
  Hiscores: Hiscores;
  HitpointsCombatStyle: HitpointsCombatStyle;
  HitpointsHealFormula: HitpointsHealFormula;
  HitpointsHealing: HitpointsHealing;
  HitpointsHealingSource: HitpointsHealingSource;
  HitpointsHub: HitpointsHub;
  HitpointsPlanner: HitpointsPlanner;
  HitpointsRegenRate: HitpointsRegenRate;
  HitpointsXpShare: HitpointsXpShare;
  HubTab: HubTab;
  HunterArea: HunterArea;
  HunterAreas: HunterAreas;
  HunterBirdhouses: Omit<HunterBirdhouses, 'tiers'> & { tiers: Array<ResolversParentTypes['BirdhouseTier']> };
  HunterHub: Omit<HunterHub, 'birdhouses'> & { birdhouses: ResolversParentTypes['HunterBirdhouses'] };
  HunterRumours: HunterRumours;
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  Item: Item;
  ItemPrice: ItemPrice;
  ItemQty: ItemQty;
  ItemRating: ItemRating;
  JumpEvent: JumpEvent;
  LevelReq: LevelReq;
  MagicAlchemy: MagicAlchemy;
  MagicAlchemyItem: MagicAlchemyItem;
  MagicHub: MagicHub;
  MagicRune: MagicRune;
  MagicSpell: MagicSpell;
  MagicSpellConflict: MagicSpellConflict;
  MagicSpellItem: MagicSpellItem;
  MagicSpells: MagicSpells;
  MarksRate: MarksRate;
  Material: Material;
  MoneyMaker: MoneyMakerModel;
  Planner: Omit<Planner, 'moneyMakers'> & { moneyMakers: Array<ResolversParentTypes['MoneyMaker']> };
  PouchCapacityStep: PouchCapacityStep;
  PrayerBones: Omit<PrayerBones, 'remains'> & { remains: Array<ResolversParentTypes['PrayerRemains']> };
  PrayerBook: PrayerBook;
  PrayerBookEntry: PrayerBookEntry;
  PrayerEnsouled: PrayerEnsouled;
  PrayerEnsouledHead: PrayerEnsouledHead;
  PrayerHub: Omit<PrayerHub, 'bones'> & { bones: ResolversParentTypes['PrayerBones'] };
  PrayerItem: PrayerItem;
  PrayerMethod: PrayerMethod;
  PrayerRemains: Omit<PrayerRemains, 'methods'> & { methods: Array<ResolversParentTypes['PrayerRemainsMethod']> };
  PrayerRemainsMethod: RemainsXpModel;
  PrayerUnlock: PrayerUnlock;
  PriceAverage: PriceAverage;
  PriceJumpRow: PriceJumpRow;
  PriceJumps: PriceJumps;
  PricePoint: PricePoint;
  Query: Record<PropertyKey, never>;
  QuestInfo: QuestInfo;
  QuestSkillReq: QuestSkillReq;
  RangedAmmo: RangedAmmoModel;
  RangedAmmunition: Omit<RangedAmmunition, 'ammunition' | 'enchantedBolts'> & { ammunition: Array<ResolversParentTypes['RangedAmmo']>, enchantedBolts: Array<ResolversParentTypes['RangedBoltEffect']> };
  RangedBoltEffect: Omit<RangedBoltEffect, 'bolts'> & { bolts: Array<ResolversParentTypes['RangedEnchantedBolt']> };
  RangedEnchantedBolt: RangedEnchantedBoltModel;
  RangedHub: Omit<RangedHub, 'ammunition'> & { ammunition: ResolversParentTypes['RangedAmmunition'] };
  RangedRecoveryDevice: RangedRecoveryDevice;
  RangedSkillReq: RangedSkillReq;
  RangedWeapon: RangedWeapon;
  RateMethod: RateMethod;
  RelatedMover: RelatedMover;
  RiftReward: RiftReward;
  RiftSection: RiftSection;
  RumourCreature: RumourCreature;
  RumourDropRate: RumourDropRate;
  RumourLocation: RumourLocation;
  RumourTier: RumourTier;
  RunOption: RunOption;
  Rune: Rune;
  RuneEssence: RuneEssence;
  RunecraftHub: RunecraftHub;
  RunecraftPouches: RunecraftPouches;
  RunecraftRift: RunecraftRift;
  RunecraftRunes: RunecraftRunes;
  SailingPlan: SailingPlan;
  SailingPlanInput: SailingPlanInput;
  SeasonYear: SeasonYear;
  SeasonalWindow: SeasonalWindow;
  SepulchreReward: SepulchreReward;
  ShoppingLine: ShoppingLine;
  ShoppingList: ShoppingList;
  ShoppingUpgrade: ShoppingUpgrade;
  ShortcutRequirement: ShortcutRequirement;
  Skill: Skill;
  SkillAction: SkillActionModel;
  SkillHub: Omit<SkillHub, 'actions' | 'moneyMakers'> & { actions: Array<ResolversParentTypes['SkillAction']>, moneyMakers: Array<ResolversParentTypes['MoneyMaker']> };
  SkillInfo: SkillInfo;
  SkillPlan: SkillPlan;
  SkillRates: SkillRates;
  SkillReq: SkillReq;
  SlayerHub: SlayerHub;
  SlayerMaster: SlayerMaster;
  SlayerMasters: SlayerMasters;
  SlayerPointDiary: SlayerPointDiary;
  SlayerPointMaster: SlayerPointMaster;
  SlayerPointMilestone: SlayerPointMilestone;
  SlayerPoints: SlayerPoints;
  SlayerQuestReq: SlayerQuestReq;
  SlayerReward: SlayerReward;
  SlayerRewardTask: SlayerRewardTask;
  SlayerRewards: SlayerRewards;
  SlayerTask: SlayerTask;
  SmithingBlastFurnace: SmithingBlastFurnace;
  SmithingFoundry: SmithingFoundry;
  SmithingFoundryReward: SmithingFoundryReward;
  SmithingFurnaceBar: SmithingFurnaceBar;
  SmithingFurnaceFees: SmithingFurnaceFees;
  SmithingFurnaceProduct: SmithingFurnaceProduct;
  SmithingFurnaceRate: SmithingFurnaceRate;
  SmithingHub: SmithingHub;
  SmithingItem: SmithingItem;
  SmithingMetal: SmithingMetal;
  SmithingMould: SmithingMould;
  SmithingRange: SmithingRange;
  SmithingSmithables: SmithingSmithables;
  SnapshotInfo: SnapshotInfo;
  SourceMove: SourceMove;
  StrengthBattleaxe: StrengthBattleaxe;
  StrengthBoost: StrengthBoost;
  StrengthEffect: StrengthEffect;
  StrengthHub: StrengthHub;
  StrengthMaxHit: StrengthMaxHit;
  StrengthMaxHitData: StrengthMaxHitData;
  StrengthPrayer: StrengthPrayer;
  StrengthStyle: StrengthStyle;
  String: Scalars['String']['output'];
  TemporossActionXp: TemporossActionXp;
  TemporossHarpoonXp: TemporossHarpoonXp;
  TemporossPermits: TemporossPermits;
  TemporossPoints: TemporossPoints;
  TemporossRate: TemporossRate;
  ThievingArtefact: ThievingArtefact;
  ThievingHelp: ThievingHelp;
  ThievingHub: ThievingHub;
  ThievingLoot: ThievingLoot;
  ThievingPickpocketing: ThievingPickpocketing;
  ThievingPlunderRate: ThievingPlunderRate;
  ThievingPlunderRoom: ThievingPlunderRoom;
  ThievingPlunderUnique: ThievingPlunderUnique;
  ThievingPyramidPlunder: ThievingPyramidPlunder;
  ThievingSceptreRun: ThievingSceptreRun;
  ThievingStalls: ThievingStalls;
  ThievingSteal: ThievingSteal;
  ThievingSuccessCurve: ThievingSuccessCurve;
  ThievingTarget: ThievingTarget;
  Tier: Tier;
  TimedRun: TimedRun;
  ValeTotem: ValeTotemModel;
  ValeTotemDecoration: ValeTotemDecoration;
  ValeTotemReward: ValeTotemReward;
  WatchRow: WatchRow;
  Watchlist: Watchlist;
  WoodcuttingAxes: WoodcuttingAxes;
  WoodcuttingForestry: WoodcuttingForestry;
  WoodcuttingHub: WoodcuttingHub;
  WoodcuttingTree: WoodcuttingTree;
  WoodcuttingTrees: WoodcuttingTrees;
  XpHistory: XpHistory;
  XpPoint: XpPoint;
  XpReward: XpReward;
}>;

export type ActivityResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Activity'] = ResolversParentTypes['Activity']> = ResolversObject<{
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rank?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  score?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type AgilityCourseResolvers<ContextType = Context, ParentType extends ResolversParentTypes['AgilityCourse'] = ResolversParentTypes['AgilityCourse']> = ResolversObject<{
  category?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  marks?: Resolver<Array<ResolversTypes['MarksRate']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rewardNote?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rewards?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpPerHourHigh?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  xpPerHourLow?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type AgilityCoursesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['AgilityCourses'] = ResolversParentTypes['AgilityCourses']> = ResolversObject<{
  courses?: Resolver<Array<ResolversTypes['AgilityCourse']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type AgilityHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['AgilityHub'] = ResolversParentTypes['AgilityHub']> = ResolversObject<{
  courses?: Resolver<ResolversTypes['AgilityCourses'], ParentType, ContextType>;
  sepulchre?: Resolver<ResolversTypes['AgilitySepulchre'], ParentType, ContextType>;
  shortcuts?: Resolver<ResolversTypes['AgilityShortcuts'], ParentType, ContextType>;
}>;

export type AgilitySepulchreResolvers<ContextType = Context, ParentType extends ResolversParentTypes['AgilitySepulchre'] = ResolversParentTypes['AgilitySepulchre']> = ResolversObject<{
  rewards?: Resolver<Array<ResolversTypes['SepulchreReward']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type AgilityShortcutResolvers<ContextType = Context, ParentType extends ResolversParentTypes['AgilityShortcut'] = ResolversParentTypes['AgilityShortcut']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  location?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirements?: Resolver<Array<ResolversTypes['ShortcutRequirement']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  xpOnFailure?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  xpText?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type AgilityShortcutsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['AgilityShortcuts'] = ResolversParentTypes['AgilityShortcuts']> = ResolversObject<{
  shortcuts?: Resolver<Array<ResolversTypes['AgilityShortcut']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type ArmourPieceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ArmourPiece'] = ResolversParentTypes['ArmourPiece']> = ResolversObject<{
  classFromBonuses?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  classes?: Resolver<Array<ResolversTypes['ArmourClass']>, ParentType, ContextType>;
  crush?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  defenceLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  levelFromItemPage?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  magic?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  prayer?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  ranged?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  requirements?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  set?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  setWikiUrl?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  slash?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  slot?: Resolver<ResolversTypes['ArmourSlot'], ParentType, ContextType>;
  stab?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  version?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type AxeResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Axe'] = ResolversParentTypes['Axe']> = ResolversObject<{
  attackLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  group?: Resolver<ResolversTypes['AxeGroup'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  shopPrice?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  woodcuttingLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type BanWaveResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BanWave'] = ResolversParentTypes['BanWave']> = ResolversObject<{
  date?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estimated?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  sourceUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type BirdhouseTierResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BirdhouseTier'] = ResolversParentTypes['BirdhouseTier']> = ResolversObject<{
  craftingLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  craftingXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  craftingXpPerHour?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  craftingXpPerRun?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  housesToGoal?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  hunterLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  hunterXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  hunterXpPerHour?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  hunterXpPerRun?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  log?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  logCostPerRun?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  logItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  logPrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  runsToGoal?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type BoatResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Boat'] = ResolversParentTypes['Boat']> = ResolversObject<{
  cost?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  parts?: Resolver<Array<ResolversTypes['BoatPart']>, ParentType, ContextType>;
  role?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  type?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type BoatPartResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BoatPart'] = ResolversParentTypes['BoatPart']> = ResolversObject<{
  best?: Resolver<Maybe<ResolversTypes['Tier']>, ParentType, ContextType>;
  built?: Resolver<Maybe<ResolversTypes['Tier']>, ParentType, ContextType>;
  checkIds?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  constructionBlocked?: Resolver<Maybe<ResolversTypes['Tier']>, ParentType, ContextType>;
  count?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  facility?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  info?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  key?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  label?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  next?: Resolver<Maybe<ResolversTypes['Tier']>, ParentType, ContextType>;
  source?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  upgradeAvailable?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
}>;

export type BotCaseStudyResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotCaseStudy'] = ResolversParentTypes['BotCaseStudy']> = ResolversObject<{
  activity?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  date?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estimated?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  sourceKind?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  sourceUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  whatHappened?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type BotEvidenceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotEvidence'] = ResolversParentTypes['BotEvidence']> = ResolversObject<{
  estimated?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  evidence?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  fallingItems?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  historical?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  itemNames?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  skill?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  sourceDate?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  sourceUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['BotWatchSourceRef']>, ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type BotHistorySignalsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotHistorySignals'] = ResolversParentTypes['BotHistorySignals']> = ResolversObject<{
  high?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  low?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  percentile?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  signals?: Resolver<Array<ResolversTypes['BotSignal']>, ParentType, ContextType>;
  trend?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  volumeRatio?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type BotMarketHistoryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotMarketHistory'] = ResolversParentTypes['BotMarketHistory']> = ResolversObject<{
  banWaves?: Resolver<Array<ResolversTypes['BanWave']>, ParentType, ContextType>;
  caseStudies?: Resolver<Array<ResolversTypes['BotCaseStudy']>, ParentType, ContextType>;
  patterns?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  writtenAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type BotWatchResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotWatch'] = ResolversParentTypes['BotWatch']> = ResolversObject<{
  baselineFrom?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  evidence?: Resolver<Array<ResolversTypes['BotEvidence']>, ParentType, ContextType>;
  evidenceWrittenAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['BotWatchKind'], ParentType, ContextType>;
  lookback?: Resolver<ResolversTypes['TrendLookback'], ParentType, ContextType>;
  recentFrom?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rows?: Resolver<Array<ResolversTypes['BotWatchRow']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type BotWatchRowResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotWatchRow'] = ResolversParentTypes['BotWatchRow']> = ResolversObject<{
  alchFloor?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  baselinePrice?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  change?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  dailyVolume?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  floorGap?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  shopFloor?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  shopFloorGap?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  shopFloorHard?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  shopFloorShop?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  signals?: Resolver<Array<ResolversTypes['BotSignal']>, ParentType, ContextType>;
  sourceCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['BotWatchSource']>, ParentType, ContextType>;
  volumeChange?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type BotWatchSourceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotWatchSource'] = ResolversParentTypes['BotWatchSource']> = ResolversObject<{
  botted?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['SourceKind'], ParentType, ContextType>;
  level?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rarity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  skill?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  slayerLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type BotWatchSourceDetailResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotWatchSourceDetail'] = ResolversParentTypes['BotWatchSourceDetail']> = ResolversObject<{
  baselineFrom?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  evidence?: Resolver<Array<ResolversTypes['BotEvidence']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['BotWatchSourceItem']>, ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['SourceKind'], ParentType, ContextType>;
  level?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  lookback?: Resolver<ResolversTypes['TrendLookback'], ParentType, ContextType>;
  members?: Resolver<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  recentFrom?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  skill?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  slayerLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type BotWatchSourceItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotWatchSourceItem'] = ResolversParentTypes['BotWatchSourceItem']> = ResolversObject<{
  alchFloor?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  baselinePrice?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  botted?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  chance?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  change?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  dailyVolume?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  floorGap?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  gpPerAction?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  level?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  limit?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  perAction?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rarity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  shopFloor?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  shopFloorGap?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  shopFloorHard?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  shopFloorShop?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  signals?: Resolver<Array<ResolversTypes['BotSignal']>, ParentType, ContextType>;
  sourceCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  volumeChange?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type BotWatchSourceRefResolvers<ContextType = Context, ParentType extends ResolversParentTypes['BotWatchSourceRef'] = ResolversParentTypes['BotWatchSourceRef']> = ResolversObject<{
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['SourceKind'], ParentType, ContextType>;
  level?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  skill?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type CombatMethodResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CombatMethod'] = ResolversParentTypes['CombatMethod']> = ResolversObject<{
  attention?: Resolver<ResolversTypes['Attention'], ParentType, ContextType>;
  estimated?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  fromLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  gpPerHour?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  notes?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirements?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  sourceUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  style?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  trains?: Resolver<Array<ResolversTypes['ID']>, ParentType, ContextType>;
  xpPerHourHigh?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  xpPerHourLow?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type ConstructionContractRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionContractReward'] = ResolversParentTypes['ConstructionContractReward']> = ResolversObject<{
  cost?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  description?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ConstructionContractTierResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionContractTier'] = ResolversParentTypes['ConstructionContractTier']> = ResolversObject<{
  avgBars?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  avgPlanks?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  avgXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  avgXpWithOutfit?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  completionXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  costPerContract?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  plank?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  plankPrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  points?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  sackXpPerHourHigh?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  sackXpPerHourLow?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  xpPerHourHigh?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  xpPerHourLow?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type ConstructionHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionHub'] = ResolversParentTypes['ConstructionHub']> = ResolversObject<{
  mahoganyHomes?: Resolver<ResolversTypes['ConstructionMahoganyHomes'], ParentType, ContextType>;
  milestones?: Resolver<ResolversTypes['ConstructionMilestones'], ParentType, ContextType>;
  planks?: Resolver<ResolversTypes['ConstructionPlanks'], ParentType, ContextType>;
}>;

export type ConstructionMahoganyHomesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionMahoganyHomes'] = ResolversParentTypes['ConstructionMahoganyHomes']> = ResolversObject<{
  rewards?: Resolver<Array<ResolversTypes['ConstructionContractReward']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tiers?: Resolver<Array<ResolversTypes['ConstructionContractTier']>, ParentType, ContextType>;
}>;

export type ConstructionMilestoneResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionMilestone'] = ResolversParentTypes['ConstructionMilestone']> = ResolversObject<{
  boostNote?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  boostedLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  gives?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  materials?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  otherReqs?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
  room?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type ConstructionMilestoneSectionResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionMilestoneSection'] = ResolversParentTypes['ConstructionMilestoneSection']> = ResolversObject<{
  givesLabel?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rows?: Resolver<Array<ResolversTypes['ConstructionMilestone']>, ParentType, ContextType>;
}>;

export type ConstructionMilestonesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionMilestones'] = ResolversParentTypes['ConstructionMilestones']> = ResolversObject<{
  sections?: Resolver<Array<ResolversTypes['ConstructionMilestoneSection']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type ConstructionPlankResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionPlank'] = ResolversParentTypes['ConstructionPlank']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  log?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  logItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  logPrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  plankMakeFee?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  sawmillFee?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ConstructionPlankMakeResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionPlankMake'] = ResolversParentTypes['ConstructionPlankMake']> = ResolversObject<{
  magicLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  quest?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  runes?: Resolver<Array<ResolversTypes['ConstructionSpellRune']>, ParentType, ContextType>;
}>;

export type ConstructionPlanksResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionPlanks'] = ResolversParentTypes['ConstructionPlanks']> = ResolversObject<{
  plankMake?: Resolver<Maybe<ResolversTypes['ConstructionPlankMake']>, ParentType, ContextType>;
  planks?: Resolver<Array<ResolversTypes['ConstructionPlank']>, ParentType, ContextType>;
  servants?: Resolver<Array<ResolversTypes['ConstructionServant']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tripsPerPayment?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type ConstructionServantResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionServant'] = ResolversParentTypes['ConstructionServant']> = ResolversObject<{
  capacity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  food?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  sawmill?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  tripSeconds?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  tripTicks?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  wage?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ConstructionSpellRuneResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ConstructionSpellRune'] = ResolversParentTypes['ConstructionSpellRune']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type CookingBurnFoodResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CookingBurnFood'] = ResolversParentTypes['CookingBurnFood']> = ResolversObject<{
  burn?: Resolver<Array<ResolversTypes['CookingBurnPoint']>, ParentType, ContextType>;
  cookingLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type CookingBurnLevelsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CookingBurnLevels'] = ResolversParentTypes['CookingBurnLevels']> = ResolversObject<{
  foods?: Resolver<Array<ResolversTypes['CookingBurnFood']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type CookingBurnPointResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CookingBurnPoint'] = ResolversParentTypes['CookingBurnPoint']> = ResolversObject<{
  level?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  method?: Resolver<ResolversTypes['CookingMethod'], ParentType, ContextType>;
  status?: Resolver<ResolversTypes['CookingBurnStatus'], ParentType, ContextType>;
}>;

export type CookingFoodResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CookingFood'] = ResolversParentTypes['CookingFood']> = ResolversObject<{
  foods?: Resolver<Array<ResolversTypes['CookingHealingFood']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type CookingHealingFoodResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CookingHealingFood'] = ResolversParentTypes['CookingHealingFood']> = ResolversObject<{
  cookingLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  gpPerHitpointHigh?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  gpPerHitpointLow?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  group?: Resolver<ResolversTypes['CookingFoodGroup'], ParentType, ContextType>;
  healsHigh?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  healsLow?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  healsScale?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  healsText?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  requirementText?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  skillReqs?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type CookingHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CookingHub'] = ResolversParentTypes['CookingHub']> = ResolversObject<{
  burnLevels?: Resolver<ResolversTypes['CookingBurnLevels'], ParentType, ContextType>;
  food?: Resolver<ResolversTypes['CookingFood'], ParentType, ContextType>;
}>;

export type CraftingBoltTipsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingBoltTips'] = ResolversParentTypes['CraftingBoltTips']> = ResolversObject<{
  fletchingLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type CraftingEnchantResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingEnchant'] = ResolversParentTypes['CraftingEnchant']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  magicLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  magicXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  note?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  runeCost?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  runes?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  spell?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type CraftingGemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingGem'] = ResolversParentTypes['CraftingGem']> = ResolversObject<{
  boltTips?: Resolver<Maybe<ResolversTypes['CraftingBoltTips']>, ParentType, ContextType>;
  crush?: Resolver<Maybe<ResolversTypes['CraftingGemCrush']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  uncut?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  uncutItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  uncutPrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type CraftingGemCrushResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingGemCrush'] = ResolversParentTypes['CraftingGemCrush']> = ResolversObject<{
  high?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  low?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type CraftingGemsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingGems'] = ResolversParentTypes['CraftingGems']> = ResolversObject<{
  gems?: Resolver<Array<ResolversTypes['CraftingGem']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type CraftingHideItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingHideItem'] = ResolversParentTypes['CraftingHideItem']> = ResolversObject<{
  category?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  leatherId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  leatherQuantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  otherCost?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  otherInputs?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type CraftingHideSourceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingHideSource'] = ResolversParentTypes['CraftingHideSource']> = ResolversObject<{
  fees?: Resolver<Array<ResolversTypes['CraftingTanFee']>, ParentType, ContextType>;
  hide?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  hideItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  spell?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type CraftingHidesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingHides'] = ResolversParentTypes['CraftingHides']> = ResolversObject<{
  items?: Resolver<Array<ResolversTypes['CraftingHideItem']>, ParentType, ContextType>;
  leathers?: Resolver<Array<ResolversTypes['CraftingLeather']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  spell?: Resolver<Maybe<ResolversTypes['CraftingTanSpell']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tannerGroups?: Resolver<Array<ResolversTypes['CraftingTannerGroup']>, ParentType, ContextType>;
}>;

export type CraftingHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingHub'] = ResolversParentTypes['CraftingHub']> = ResolversObject<{
  gems?: Resolver<ResolversTypes['CraftingGems'], ParentType, ContextType>;
  hides?: Resolver<ResolversTypes['CraftingHides'], ParentType, ContextType>;
  jewellery?: Resolver<ResolversTypes['CraftingJewellery'], ParentType, ContextType>;
}>;

export type CraftingJewelleryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingJewellery'] = ResolversParentTypes['CraftingJewellery']> = ResolversObject<{
  items?: Resolver<Array<ResolversTypes['CraftingJewelleryItem']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type CraftingJewelleryItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingJewelleryItem'] = ResolversParentTypes['CraftingJewelleryItem']> = ResolversObject<{
  enchant?: Resolver<Maybe<ResolversTypes['CraftingEnchant']>, ParentType, ContextType>;
  gem?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  inputs?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  materialCost?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  metal?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  type?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type CraftingLeatherResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingLeather'] = ResolversParentTypes['CraftingLeather']> = ResolversObject<{
  hides?: Resolver<Array<ResolversTypes['CraftingHideSource']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type CraftingTanFeeResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingTanFee'] = ResolversParentTypes['CraftingTanFee']> = ResolversObject<{
  coinsHigh?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  coinsLow?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  groupId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
}>;

export type CraftingTanSpellResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingTanSpell'] = ResolversParentTypes['CraftingTanSpell']> = ResolversObject<{
  hidesPerCast?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  magicLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  magicXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirement?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  runeCost?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  runes?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type CraftingTannerResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingTanner'] = ResolversParentTypes['CraftingTanner']> = ResolversObject<{
  location?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirement?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type CraftingTannerGroupResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CraftingTannerGroup'] = ResolversParentTypes['CraftingTannerGroup']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tanners?: Resolver<Array<ResolversTypes['CraftingTanner']>, ParentType, ContextType>;
}>;

export type CrewAssignmentResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CrewAssignment'] = ResolversParentTypes['CrewAssignment']> = ResolversObject<{
  activity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  crew?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type CrewPlanResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CrewPlan'] = ResolversParentTypes['CrewPlan']> = ResolversObject<{
  assignments?: Resolver<Array<ResolversTypes['CrewAssignment']>, ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  recruits?: Resolver<Array<ResolversTypes['Crewmate']>, ParentType, ContextType>;
  slots?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type CrewmateResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Crewmate'] = ResolversParentTypes['Crewmate']> = ResolversObject<{
  available?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  location?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  missing?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  recruited?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  requirements?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  stats?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type DataInfoResolvers<ContextType = Context, ParentType extends ResolversParentTypes['DataInfo'] = ResolversParentTypes['DataInfo']> = ResolversObject<{
  notes?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  snapshots?: Resolver<Array<ResolversTypes['SnapshotInfo']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
}>;

export type DataSourceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['DataSource'] = ResolversParentTypes['DataSource']> = ResolversObject<{
  label?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  url?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type DefenceArmourResolvers<ContextType = Context, ParentType extends ResolversParentTypes['DefenceArmour'] = ResolversParentTypes['DefenceArmour']> = ResolversObject<{
  pieces?: Resolver<Array<ResolversTypes['ArmourPiece']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type DefenceHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['DefenceHub'] = ResolversParentTypes['DefenceHub']> = ResolversObject<{
  armour?: Resolver<ResolversTypes['DefenceArmour'], ParentType, ContextType>;
  milestones?: Resolver<Array<ResolversTypes['DefenceMilestone']>, ParentType, ContextType>;
}>;

export type DefenceMilestoneResolvers<ContextType = Context, ParentType extends ResolversParentTypes['DefenceMilestone'] = ResolversParentTypes['DefenceMilestone']> = ResolversObject<{
  detail?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['DefenceMilestoneKind'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  tab?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  url?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type DiaryTierResolvers<ContextType = Context, ParentType extends ResolversParentTypes['DiaryTier'] = ResolversParentTypes['DiaryTier']> = ResolversObject<{
  area?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  questReqs?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  skillReqs?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
  tier?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type DropRateResolvers<ContextType = Context, ParentType extends ResolversParentTypes['DropRate'] = ResolversParentTypes['DropRate']> = ResolversObject<{
  den?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  num?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type EssencePouchResolvers<ContextType = Context, ParentType extends ResolversParentTypes['EssencePouch'] = ResolversParentTypes['EssencePouch']> = ResolversObject<{
  capacity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  capacityByLevel?: Resolver<Array<ResolversTypes['PouchCapacityStep']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  levelMax?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  obtainedBy?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  replacesPrevious?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  usesBeforeDecay?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingCarriedItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingCarriedItem'] = ResolversParentTypes['FarmingCarriedItem']> = ResolversObject<{
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirements?: Resolver<ResolversTypes['FarmingRequirements'], ParentType, ContextType>;
  stackable?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  tradeable?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
}>;

export type FarmingCompostResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingCompost'] = ResolversParentTypes['FarmingCompost']> = ResolversObject<{
  bucket?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  usesPerBucket?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type FarmingContractTaskResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingContractTask'] = ResolversParentTypes['FarmingContractTask']> = ResolversObject<{
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  packTier?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  patchType?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingContractTierResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingContractTier'] = ResolversParentTypes['FarmingContractTier']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tasks?: Resolver<Array<ResolversTypes['FarmingContractTask']>, ParentType, ContextType>;
}>;

export type FarmingCropResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingCrop'] = ResolversParentTypes['FarmingCrop']> = ResolversObject<{
  checkXp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  growthStages?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  harvestCount?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  harvestXp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  payment?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  plantXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  produce?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  produceItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  producePrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  protectedBy?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  protectionNote?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  sapling?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  saplingItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  saplingPrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  seed?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  seedItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  seedPrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  seedsPerPatch?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  stageMinutes?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  type?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingCropsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingCrops'] = ResolversParentTypes['FarmingCrops']> = ResolversObject<{
  crops?: Resolver<Array<ResolversTypes['FarmingCrop']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FarmingDiaryReqResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingDiaryReq'] = ResolversParentTypes['FarmingDiaryReq']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingGearResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingGear'] = ResolversParentTypes['FarmingGear']> = ResolversObject<{
  effect?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingHub'] = ResolversParentTypes['FarmingHub']> = ResolversObject<{
  crops?: Resolver<ResolversTypes['FarmingCrops'], ParentType, ContextType>;
  patches?: Resolver<ResolversTypes['FarmingPatches'], ParentType, ContextType>;
  rewards?: Resolver<ResolversTypes['FarmingRewards'], ParentType, ContextType>;
  runSetup?: Resolver<ResolversTypes['FarmingRunSetup'], ParentType, ContextType>;
}>;

export type FarmingPatchResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingPatch'] = ResolversParentTypes['FarmingPatch']> = ResolversObject<{
  bonuses?: Resolver<Array<ResolversTypes['FarmingPatchBonus']>, ParentType, ContextType>;
  count?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  gardener?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  location?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  plantLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  requirements?: Resolver<ResolversTypes['FarmingRequirements'], ParentType, ContextType>;
  transport?: Resolver<Array<ResolversTypes['FarmingTransport']>, ParentType, ContextType>;
  type?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  typeName?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingPatchBonusResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingPatchBonus'] = ResolversParentTypes['FarmingPatchBonus']> = ResolversObject<{
  diseaseFree?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  requirements?: Resolver<ResolversTypes['FarmingRequirements'], ParentType, ContextType>;
  text?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingPatchesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingPatches'] = ResolversParentTypes['FarmingPatches']> = ResolversObject<{
  carried?: Resolver<Array<ResolversTypes['FarmingCarriedItem']>, ParentType, ContextType>;
  patches?: Resolver<Array<ResolversTypes['FarmingPatch']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  spells?: Resolver<Array<ResolversTypes['FarmingSpell']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FarmingQuestReqResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingQuestReq'] = ResolversParentTypes['FarmingQuestReq']> = ResolversObject<{
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  partial?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
}>;

export type FarmingRequirementsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingRequirements'] = ResolversParentTypes['FarmingRequirements']> = ResolversObject<{
  diaries?: Resolver<Array<ResolversTypes['FarmingDiaryReq']>, ParentType, ContextType>;
  other?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  quests?: Resolver<Array<ResolversTypes['FarmingQuestReq']>, ParentType, ContextType>;
  skills?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
}>;

export type FarmingRewardsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingRewards'] = ResolversParentTypes['FarmingRewards']> = ResolversObject<{
  contracts?: Resolver<Array<ResolversTypes['FarmingContractTier']>, ParentType, ContextType>;
  plants?: Resolver<Array<ResolversTypes['FarmingTithePlant']>, ParentType, ContextType>;
  pointsPerHour?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  rewards?: Resolver<Array<ResolversTypes['FarmingTitheReward']>, ParentType, ContextType>;
  sackFruit?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sackPoints?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  seedPacks?: Resolver<Array<ResolversTypes['FarmingSeedPack']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FarmingRunResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingRun'] = ResolversParentTypes['FarmingRun']> = ResolversObject<{
  gear?: Resolver<Array<ResolversTypes['FarmingGear']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  kit?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tools?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FarmingRunRulesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingRunRules'] = ResolversParentTypes['FarmingRunRules']> = ResolversObject<{
  clearCost?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  compost?: Resolver<ResolversTypes['FarmingCompost'], ParentType, ContextType>;
  fairyRingStaff?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  herbsForProfit?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  herbsForXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  leprechaunStores?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  noStaffDiary?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  notedPayments?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  outfitBonus?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type FarmingRunSetupResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingRunSetup'] = ResolversParentTypes['FarmingRunSetup']> = ResolversObject<{
  rules?: Resolver<Maybe<ResolversTypes['FarmingRunRules']>, ParentType, ContextType>;
  runs?: Resolver<Array<ResolversTypes['FarmingRun']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  unlocks?: Resolver<Array<ResolversTypes['FarmingUnlock']>, ParentType, ContextType>;
}>;

export type FarmingSeedPackResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingSeedPack'] = ResolversParentTypes['FarmingSeedPack']> = ResolversObject<{
  high?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  low?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  medium?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tier?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  total?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingSpellResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingSpell'] = ResolversParentTypes['FarmingSpell']> = ResolversObject<{
  magicLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quests?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  runes?: Resolver<Array<ResolversTypes['FarmingSpellRune']>, ParentType, ContextType>;
  spellbook?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tablet?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FarmingSpellRuneResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingSpellRune'] = ResolversParentTypes['FarmingSpellRune']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type FarmingTithePlantResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingTithePlant'] = ResolversParentTypes['FarmingTithePlant']> = ResolversObject<{
  bonusXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  harvestXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpPerHour?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  xpPerHourWithOutfit?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type FarmingTitheRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingTitheReward'] = ResolversParentTypes['FarmingTitheReward']> = ResolversObject<{
  cost?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  description?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  permanent?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingTransportResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingTransport'] = ResolversParentTypes['FarmingTransport']> = ResolversObject<{
  items?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  networks?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  requirements?: Resolver<ResolversTypes['FarmingRequirements'], ParentType, ContextType>;
  spell?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  text?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FarmingUnlockResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FarmingUnlock'] = ResolversParentTypes['FarmingUnlock']> = ResolversObject<{
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirements?: Resolver<ResolversTypes['FarmingRequirements'], ParentType, ContextType>;
}>;

export type FiremakingCremationResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingCremation'] = ResolversParentTypes['FiremakingCremation']> = ResolversObject<{
  logId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  prayerXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  prayerXpWithDiary?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  remainsId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
}>;

export type FiremakingHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingHub'] = ResolversParentTypes['FiremakingHub']> = ResolversObject<{
  logs?: Resolver<ResolversTypes['FiremakingLogs'], ParentType, ContextType>;
  shades?: Resolver<ResolversTypes['FiremakingShades'], ParentType, ContextType>;
  wintertodt?: Resolver<ResolversTypes['FiremakingWintertodt'], ParentType, ContextType>;
}>;

export type FiremakingLogResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingLog'] = ResolversParentTypes['FiremakingLog']> = ResolversObject<{
  campfireXpPerHourHigh?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  campfireXpPerHourLow?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type FiremakingLogsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingLogs'] = ResolversParentTypes['FiremakingLogs']> = ResolversObject<{
  campfireLogsPerHourHigh?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  campfireLogsPerHourLow?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  logs?: Resolver<Array<ResolversTypes['FiremakingLog']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FiremakingPyreLogResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingPyreLog'] = ResolversParentTypes['FiremakingPyreLog']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  log?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  logItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  materialsCost?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  oil?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  oilDoses?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  oilItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  xpWithDiary?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type FiremakingRollThresholdResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingRollThreshold'] = ResolversParentTypes['FiremakingRollThreshold']> = ResolversObject<{
  points?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  rolls?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type FiremakingShadeKeyResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingShadeKey'] = ResolversParentTypes['FiremakingShadeKey']> = ResolversObject<{
  chance?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  colours?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  metal?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FiremakingShadeRemainsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingShadeRemains'] = ResolversParentTypes['FiremakingShadeRemains']> = ResolversObject<{
  coinsHigh?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  coinsLow?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  combatLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  keyNeeded?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  keys?: Resolver<Array<ResolversTypes['FiremakingShadeKey']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  shade?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FiremakingShadesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingShades'] = ResolversParentTypes['FiremakingShades']> = ResolversObject<{
  coinChance?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  cremations?: Resolver<Array<ResolversTypes['FiremakingCremation']>, ParentType, ContextType>;
  logs?: Resolver<Array<ResolversTypes['FiremakingPyreLog']>, ParentType, ContextType>;
  quest?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  remains?: Resolver<Array<ResolversTypes['FiremakingShadeRemains']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FiremakingWintertodtResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingWintertodt'] = ResolversParentTypes['FiremakingWintertodt']> = ResolversObject<{
  actions?: Resolver<Array<ResolversTypes['FiremakingWintertodtAction']>, ParentType, ContextType>;
  level?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  thresholds?: Resolver<Array<ResolversTypes['FiremakingRollThreshold']>, ParentType, ContextType>;
  uniques?: Resolver<Array<ResolversTypes['FiremakingWintertodtUnique']>, ParentType, ContextType>;
}>;

export type FiremakingWintertodtActionResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingWintertodtAction'] = ResolversParentTypes['FiremakingWintertodtAction']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  multiplier?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  points?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  skill?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FiremakingWintertodtUniqueResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FiremakingWintertodtUnique'] = ResolversParentTypes['FiremakingWintertodtUnique']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  oneIn?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  sharedRoll?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FishingCatchResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FishingCatch'] = ResolversParentTypes['FishingCatch']> = ResolversObject<{
  fish?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  reqs?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
}>;

export type FishingFishResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FishingFish'] = ResolversParentTypes['FishingFish']> = ResolversObject<{
  caughtWith?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  cookedItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  cookedPrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  cookingLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  process?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  product?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  rawPrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type FishingFishTableResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FishingFishTable'] = ResolversParentTypes['FishingFishTable']> = ResolversObject<{
  fish?: Resolver<Array<ResolversTypes['FishingFish']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FishingHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FishingHub'] = ResolversParentTypes['FishingHub']> = ResolversObject<{
  fish?: Resolver<ResolversTypes['FishingFishTable'], ParentType, ContextType>;
  spots?: Resolver<ResolversTypes['FishingSpots'], ParentType, ContextType>;
  tempoross?: Resolver<ResolversTypes['FishingTempoross'], ParentType, ContextType>;
}>;

export type FishingLocationResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FishingLocation'] = ResolversParentTypes['FishingLocation']> = ResolversObject<{
  members?: Resolver<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FishingRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FishingReward'] = ResolversParentTypes['FishingReward']> = ResolversObject<{
  collectable?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  notes?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantityMax?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  quantityMin?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  rarity?: Resolver<ResolversTypes['DropRate'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FishingSpotResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FishingSpot'] = ResolversParentTypes['FishingSpot']> = ResolversObject<{
  boats?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  catches?: Resolver<Array<ResolversTypes['FishingCatch']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  locations?: Resolver<Array<ResolversTypes['FishingLocation']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quests?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  tools?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  untradeable?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FishingSpotsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FishingSpots'] = ResolversParentTypes['FishingSpots']> = ResolversObject<{
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  spots?: Resolver<Array<ResolversTypes['FishingSpot']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FishingTemporossResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FishingTempoross'] = ResolversParentTypes['FishingTempoross']> = ResolversObject<{
  permits?: Resolver<Maybe<ResolversTypes['TemporossPermits']>, ParentType, ContextType>;
  points?: Resolver<Array<ResolversTypes['TemporossPoints']>, ParentType, ContextType>;
  rates?: Resolver<Array<ResolversTypes['TemporossRate']>, ParentType, ContextType>;
  rewards?: Resolver<Array<ResolversTypes['FishingReward']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  xpPerAction?: Resolver<Array<ResolversTypes['TemporossActionXp']>, ParentType, ContextType>;
}>;

export type FletchingBowResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FletchingBow'] = ResolversParentTypes['FletchingBow']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['FletchingBowKind'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  log?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirement?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  steps?: Resolver<Array<ResolversTypes['FletchingStep']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type FletchingBowsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FletchingBows'] = ResolversParentTypes['FletchingBows']> = ResolversObject<{
  bows?: Resolver<Array<ResolversTypes['FletchingBow']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FletchingHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FletchingHub'] = ResolversParentTypes['FletchingHub']> = ResolversObject<{
  bows?: Resolver<ResolversTypes['FletchingBows'], ParentType, ContextType>;
  projectiles?: Resolver<ResolversTypes['FletchingProjectiles'], ParentType, ContextType>;
  valeTotems?: Resolver<ResolversTypes['FletchingValeTotems'], ParentType, ContextType>;
}>;

export type FletchingItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FletchingItem'] = ResolversParentTypes['FletchingItem']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type FletchingProjectileResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FletchingProjectile'] = ResolversParentTypes['FletchingProjectile']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  inputs?: Resolver<Array<ResolversTypes['FletchingItem']>, ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['FletchingProjectileKind'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  output?: Resolver<ResolversTypes['FletchingItem'], ParentType, ContextType>;
  rateNote?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirement?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpPerHour?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  xpPerSet?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type FletchingProjectilesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FletchingProjectiles'] = ResolversParentTypes['FletchingProjectiles']> = ResolversObject<{
  dartTipQuest?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  projectiles?: Resolver<Array<ResolversTypes['FletchingProjectile']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type FletchingStepResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FletchingStep'] = ResolversParentTypes['FletchingStep']> = ResolversObject<{
  inputs?: Resolver<Array<ResolversTypes['FletchingItem']>, ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['FletchingStepKind'], ParentType, ContextType>;
  output?: Resolver<ResolversTypes['FletchingItem'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type FletchingValeTotemsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['FletchingValeTotems'] = ResolversParentTypes['FletchingValeTotems']> = ResolversObject<{
  decorationsPerTotem?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  miniquest?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  offeringsPerRoll?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  rewards?: Resolver<Array<ResolversTypes['ValeTotemReward']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tiers?: Resolver<Array<ResolversTypes['ValeTotem']>, ParentType, ContextType>;
}>;

export type ForestryRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ForestryReward'] = ResolversParentTypes['ForestryReward']> = ResolversObject<{
  barkCost?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  logs?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  materialNotes?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  materials?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  skillReqs?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type GearItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['GearItem'] = ResolversParentTypes['GearItem']> = ResolversObject<{
  crush?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  itemName?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  magic?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  magicDamage?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  ranged?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  rangedStrength?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  requirements?: Resolver<Maybe<ResolversTypes['GearRequirements']>, ParentType, ContextType>;
  slash?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  slot?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  speed?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  stab?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  strength?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  variants?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  version?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type GearRequirementsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['GearRequirements'] = ResolversParentTypes['GearRequirements']> = ResolversObject<{
  other?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  quests?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  skills?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
}>;

export type GearTabResolvers<ContextType = Context, ParentType extends ResolversParentTypes['GearTab'] = ResolversParentTypes['GearTab']> = ResolversObject<{
  items?: Resolver<Array<ResolversTypes['GearItem']>, ParentType, ContextType>;
  perTier?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  perUnknownTier?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type GuideResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Guide'] = ResolversParentTypes['Guide']> = ResolversObject<{
  afk?: Resolver<Array<ResolversTypes['GuideStep']>, ParentType, ContextType>;
  fast?: Resolver<Array<ResolversTypes['GuideStep']>, ParentType, ContextType>;
  profit?: Resolver<Array<ResolversTypes['GuideStep']>, ParentType, ContextType>;
  tick?: Resolver<Array<ResolversTypes['GuideStep']>, ParentType, ContextType>;
  writtenAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type GuidePricePointResolvers<ContextType = Context, ParentType extends ResolversParentTypes['GuidePricePoint'] = ResolversParentTypes['GuidePricePoint']> = ResolversObject<{
  price?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  timestamp?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  volume?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type GuideStepResolvers<ContextType = Context, ParentType extends ResolversParentTypes['GuideStep'] = ResolversParentTypes['GuideStep']> = ResolversObject<{
  estimated?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  fromLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  gpPerHour?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  method?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  notes?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirements?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  sourceUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  toLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  xpPerHourHigh?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  xpPerHourLow?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type GuildHunterResolvers<ContextType = Context, ParentType extends ResolversParentTypes['GuildHunter'] = ResolversParentTypes['GuildHunter']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  tier?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type HiscoresResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Hiscores'] = ResolversParentTypes['Hiscores']> = ResolversObject<{
  accountType?: Resolver<ResolversTypes['AccountType'], ParentType, ContextType>;
  activities?: Resolver<Array<ResolversTypes['Activity']>, ParentType, ContextType>;
  fetchedAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  skills?: Resolver<Array<ResolversTypes['Skill']>, ParentType, ContextType>;
  username?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type HitpointsCombatStyleResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HitpointsCombatStyle'] = ResolversParentTypes['HitpointsCombatStyle']> = ResolversObject<{
  baseSpellXp?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  group?: Resolver<ResolversTypes['HitpointsStyleGroup'], ParentType, ContextType>;
  hitpointsXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpPerDamage?: Resolver<Array<ResolversTypes['HitpointsXpShare']>, ParentType, ContextType>;
}>;

export type HitpointsHealFormulaResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HitpointsHealFormula'] = ResolversParentTypes['HitpointsHealFormula']> = ResolversObject<{
  flat?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  percent?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type HitpointsHealingResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HitpointsHealing'] = ResolversParentTypes['HitpointsHealing']> = ResolversObject<{
  overhealDecayPerMinute?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  regenRates?: Resolver<Array<ResolversTypes['HitpointsRegenRate']>, ParentType, ContextType>;
  rows?: Resolver<Array<ResolversTypes['HitpointsHealingSource']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type HitpointsHealingSourceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HitpointsHealingSource'] = ResolversParentTypes['HitpointsHealingSource']> = ResolversObject<{
  amount?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  byLevel?: Resolver<Maybe<ResolversTypes['HitpointsHealFormula']>, ParentType, ContextType>;
  cost?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  detail?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['HitpointsHealingKind'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quest?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  skillReqs?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type HitpointsHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HitpointsHub'] = ResolversParentTypes['HitpointsHub']> = ResolversObject<{
  healing?: Resolver<ResolversTypes['HitpointsHealing'], ParentType, ContextType>;
  planner?: Resolver<ResolversTypes['HitpointsPlanner'], ParentType, ContextType>;
}>;

export type HitpointsPlannerResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HitpointsPlanner'] = ResolversParentTypes['HitpointsPlanner']> = ResolversObject<{
  hitpointsXpPerDamage?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  slayerXpPerHitpoint?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  styles?: Resolver<Array<ResolversTypes['HitpointsCombatStyle']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type HitpointsRegenRateResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HitpointsRegenRate'] = ResolversParentTypes['HitpointsRegenRate']> = ResolversObject<{
  bracelet?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  dream?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  perMinute?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  rapid?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
}>;

export type HitpointsXpShareResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HitpointsXpShare'] = ResolversParentTypes['HitpointsXpShare']> = ResolversObject<{
  skill?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type HubTabResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HubTab'] = ResolversParentTypes['HubTab']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  label?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type HunterAreaResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HunterArea'] = ResolversParentTypes['HunterArea']> = ResolversObject<{
  area?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  areaUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  creature?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  creatureUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  guide?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type HunterAreasResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HunterAreas'] = ResolversParentTypes['HunterAreas']> = ResolversObject<{
  rows?: Resolver<Array<ResolversTypes['HunterArea']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type HunterBirdhousesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HunterBirdhouses'] = ResolversParentTypes['HunterBirdhouses']> = ResolversObject<{
  fillMinutes?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  housesPerRun?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  runSeconds?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tiers?: Resolver<Array<ResolversTypes['BirdhouseTier']>, ParentType, ContextType>;
}>;

export type HunterHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HunterHub'] = ResolversParentTypes['HunterHub']> = ResolversObject<{
  areas?: Resolver<ResolversTypes['HunterAreas'], ParentType, ContextType>;
  birdhouses?: Resolver<ResolversTypes['HunterBirdhouses'], ParentType, ContextType>;
  rumours?: Resolver<ResolversTypes['HunterRumours'], ParentType, ContextType>;
}>;

export type HunterRumoursResolvers<ContextType = Context, ParentType extends ResolversParentTypes['HunterRumours'] = ResolversParentTypes['HunterRumours']> = ResolversObject<{
  creatures?: Resolver<Array<ResolversTypes['RumourCreature']>, ParentType, ContextType>;
  dropRates?: Resolver<Array<ResolversTypes['RumourDropRate']>, ParentType, ContextType>;
  hunters?: Resolver<Array<ResolversTypes['GuildHunter']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tiers?: Resolver<Array<ResolversTypes['RumourTier']>, ParentType, ContextType>;
}>;

export type ItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Item'] = ResolversParentTypes['Item']> = ResolversObject<{
  examine?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  fiveMinute?: Resolver<Maybe<ResolversTypes['PriceAverage']>, ParentType, ContextType>;
  highAlch?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  icon?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  latest?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  limit?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  oneHour?: Resolver<Maybe<ResolversTypes['PriceAverage']>, ParentType, ContextType>;
}>;

export type ItemPriceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ItemPrice'] = ResolversParentTypes['ItemPrice']> = ResolversObject<{
  high?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  highTime?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  low?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  lowTime?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ItemQtyResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ItemQty'] = ResolversParentTypes['ItemQty']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type ItemRatingResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ItemRating'] = ResolversParentTypes['ItemRating']> = ResolversObject<{
  dayChange?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  hasRange?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  rating?: Resolver<Maybe<ResolversTypes['Rating']>, ParentType, ContextType>;
  reasons?: Resolver<Array<ResolversTypes['WatchReason']>, ParentType, ContextType>;
  related?: Resolver<Array<ResolversTypes['RelatedMover']>, ParentType, ContextType>;
  relativePosition?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  score?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  season?: Resolver<Maybe<ResolversTypes['SeasonalWindow']>, ParentType, ContextType>;
  seasonDays?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  unrated?: Resolver<Maybe<ResolversTypes['UnratedReason']>, ParentType, ContextType>;
  volumeVsNormal?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  weekChange?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type JumpEventResolvers<ContextType = Context, ParentType extends ResolversParentTypes['JumpEvent'] = ResolversParentTypes['JumpEvent']> = ResolversObject<{
  category?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  date?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estimated?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['JumpEventKind'], ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  url?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type LevelReqResolvers<ContextType = Context, ParentType extends ResolversParentTypes['LevelReq'] = ResolversParentTypes['LevelReq']> = ResolversObject<{
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  skill?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
}>;

export type MagicAlchemyResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MagicAlchemy'] = ResolversParentTypes['MagicAlchemy']> = ResolversObject<{
  castsPerHour?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  items?: Resolver<Maybe<Array<ResolversTypes['MagicAlchemyItem']>>, ParentType, ContextType>;
  level?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  runes?: Resolver<Array<ResolversTypes['MagicRune']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  xp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type MagicAlchemyItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MagicAlchemyItem'] = ResolversParentTypes['MagicAlchemyItem']> = ResolversObject<{
  buyPrice?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  buyTime?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  highAlch?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  limit?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  volume?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type MagicHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MagicHub'] = ResolversParentTypes['MagicHub']> = ResolversObject<{
  alchemy?: Resolver<ResolversTypes['MagicAlchemy'], ParentType, ContextType>;
  spells?: Resolver<ResolversTypes['MagicSpells'], ParentType, ContextType>;
}>;

export type MagicRuneResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MagicRune'] = ResolversParentTypes['MagicRune']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type MagicSpellResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MagicSpell'] = ResolversParentTypes['MagicSpell']> = ResolversObject<{
  alsoNeeds?: Resolver<Array<ResolversTypes['MagicSpellItem']>, ParentType, ContextType>;
  conflicts?: Resolver<Array<ResolversTypes['MagicSpellConflict']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  maxHit?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  maxHitNote?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  maxHitTop?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quests?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  runes?: Resolver<Array<ResolversTypes['MagicRune']>, ParentType, ContextType>;
  slayerLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  spellbook?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  type?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type MagicSpellConflictResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MagicSpellConflict'] = ResolversParentTypes['MagicSpellConflict']> = ResolversObject<{
  field?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  page?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  says?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type MagicSpellItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MagicSpellItem'] = ResolversParentTypes['MagicSpellItem']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quantity?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type MagicSpellsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MagicSpells'] = ResolversParentTypes['MagicSpells']> = ResolversObject<{
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  spells?: Resolver<Array<ResolversTypes['MagicSpell']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type MarksRateResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MarksRate'] = ResolversParentTypes['MarksRate']> = ResolversObject<{
  approximate?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  constant?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  high?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  low?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  variant?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type MaterialResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Material'] = ResolversParentTypes['Material']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type MoneyMakerResolvers<ContextType = Context, ParentType extends ResolversParentTypes['MoneyMaker'] = ResolversParentTypes['MoneyMaker']> = ResolversObject<{
  category?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  gpPerHour?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  inputs?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  intensity?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  live?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  outputs?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  skillReqs?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type PlannerResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Planner'] = ResolversParentTypes['Planner']> = ResolversObject<{
  moneyMakers?: Resolver<Array<ResolversTypes['MoneyMaker']>, ParentType, ContextType>;
  runs?: Resolver<Array<ResolversTypes['TimedRun']>, ParentType, ContextType>;
  skills?: Resolver<Array<ResolversTypes['SkillPlan']>, ParentType, ContextType>;
}>;

export type PouchCapacityStepResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PouchCapacityStep'] = ResolversParentTypes['PouchCapacityStep']> = ResolversObject<{
  capacity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type PrayerBonesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerBones'] = ResolversParentTypes['PrayerBones']> = ResolversObject<{
  methods?: Resolver<Array<ResolversTypes['PrayerMethod']>, ParentType, ContextType>;
  remains?: Resolver<Array<ResolversTypes['PrayerRemains']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type PrayerBookResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerBook'] = ResolversParentTypes['PrayerBook']> = ResolversObject<{
  baseResistance?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  prayers?: Resolver<Array<ResolversTypes['PrayerBookEntry']>, ParentType, ContextType>;
  resistancePerBonus?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type PrayerBookEntryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerBookEntry'] = ResolversParentTypes['PrayerBookEntry']> = ResolversObject<{
  conflictsWith?: Resolver<Array<ResolversTypes['ID']>, ParentType, ContextType>;
  drainEffect?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  effect?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  group?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  overhead?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  secondsPerPoint?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  unlock?: Resolver<Maybe<ResolversTypes['PrayerUnlock']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type PrayerEnsouledResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerEnsouled'] = ResolversParentTypes['PrayerEnsouled']> = ResolversObject<{
  heads?: Resolver<Array<ResolversTypes['PrayerEnsouledHead']>, ParentType, ContextType>;
  headsPerHour?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type PrayerEnsouledHeadResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerEnsouledHead'] = ResolversParentTypes['PrayerEnsouledHead']> = ResolversObject<{
  costPerHead?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  creature?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  magicLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  magicXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  prayerXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  runes?: Resolver<Array<ResolversTypes['PrayerItem']>, ParentType, ContextType>;
  slayerNote?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  slayerTask?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  spell?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type PrayerHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerHub'] = ResolversParentTypes['PrayerHub']> = ResolversObject<{
  bones?: Resolver<ResolversTypes['PrayerBones'], ParentType, ContextType>;
  ensouled?: Resolver<ResolversTypes['PrayerEnsouled'], ParentType, ContextType>;
  prayers?: Resolver<ResolversTypes['PrayerBook'], ParentType, ContextType>;
}>;

export type PrayerItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerItem'] = ResolversParentTypes['PrayerItem']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type PrayerMethodResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerMethod'] = ResolversParentTypes['PrayerMethod']> = ResolversObject<{
  batchSize?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  batchUnit?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  bonesPerHour?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  inputs?: Resolver<Array<ResolversTypes['PrayerItem']>, ParentType, ContextType>;
  magicLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  prayerLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  quest?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  unnoteFee?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  unnoteNpc?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wildernessLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type PrayerRemainsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerRemains'] = ResolversParentTypes['PrayerRemains']> = ResolversObject<{
  baseXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  methods?: Resolver<Array<ResolversTypes['PrayerRemainsMethod']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  shards?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type PrayerRemainsMethodResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerRemainsMethod'] = ResolversParentTypes['PrayerRemainsMethod']> = ResolversObject<{
  costPerBone?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  method?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type PrayerUnlockResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PrayerUnlock'] = ResolversParentTypes['PrayerUnlock']> = ResolversObject<{
  from?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  replaces?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type PriceAverageResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PriceAverage'] = ResolversParentTypes['PriceAverage']> = ResolversObject<{
  avgHigh?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  avgLow?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  highVolume?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  lowVolume?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type PriceJumpRowResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PriceJumpRow'] = ResolversParentTypes['PriceJumpRow']> = ResolversObject<{
  baselineDailyVolume?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  baselinePrice?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  cause?: Resolver<ResolversTypes['JumpCause'], ParentType, ContextType>;
  change?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  current?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  dailyVolume?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  events?: Resolver<Array<ResolversTypes['JumpEvent']>, ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  kept?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  latestHigh?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  latestLow?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  limit?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  peakAt?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  peakPrice?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  price?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  signals?: Resolver<Array<ResolversTypes['JumpSignal']>, ParentType, ContextType>;
  sourceCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  sourceMove?: Resolver<Maybe<ResolversTypes['SourceMove']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['BotWatchSource']>, ParentType, ContextType>;
  sparkline?: Resolver<Array<Maybe<ResolversTypes['Float']>>, ParentType, ContextType>;
  spread?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  startedAt?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  startedBefore?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  state?: Resolver<Maybe<ResolversTypes['JumpState']>, ParentType, ContextType>;
  volumeRatio?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type PriceJumpsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PriceJumps'] = ResolversParentTypes['PriceJumps']> = ResolversObject<{
  baselineFrom?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  baselineTo?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  bucketSeconds?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  buckets?: Resolver<Array<ResolversTypes['Int']>, ParentType, ContextType>;
  direction?: Resolver<ResolversTypes['JumpDirection'], ParentType, ContextType>;
  events?: Resolver<Array<ResolversTypes['JumpEvent']>, ParentType, ContextType>;
  minChange?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  minDailyVolume?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  minPrice?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  newsAvailable?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  recentStart?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  rows?: Resolver<Array<ResolversTypes['PriceJumpRow']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  sourcesSyncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  window?: Resolver<ResolversTypes['JumpWindow'], ParentType, ContextType>;
}>;

export type PricePointResolvers<ContextType = Context, ParentType extends ResolversParentTypes['PricePoint'] = ResolversParentTypes['PricePoint']> = ResolversObject<{
  avgHigh?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  avgLow?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  highVolume?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  lowVolume?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  timestamp?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type QueryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = ResolversObject<{
  agilityHub?: Resolver<ResolversTypes['AgilityHub'], ParentType, ContextType>;
  botMarketHistory?: Resolver<ResolversTypes['BotMarketHistory'], ParentType, ContextType>;
  botWatch?: Resolver<ResolversTypes['BotWatch'], ParentType, ContextType, RequireFields<QueryBotWatchArgs, 'confirmedOnly' | 'kind' | 'lookback' | 'minDailyVolume' | 'minDecline'>>;
  botWatchHistory?: Resolver<Array<ResolversTypes['BotHistorySignals']>, ParentType, ContextType, RequireFields<QueryBotWatchHistoryArgs, 'itemIds'>>;
  botWatchSearch?: Resolver<Array<ResolversTypes['BotWatchSourceRef']>, ParentType, ContextType, RequireFields<QueryBotWatchSearchArgs, 'limit' | 'query'>>;
  botWatchSource?: Resolver<Maybe<ResolversTypes['BotWatchSourceDetail']>, ParentType, ContextType, RequireFields<QueryBotWatchSourceArgs, 'id' | 'kind' | 'lookback'>>;
  constructionHub?: Resolver<ResolversTypes['ConstructionHub'], ParentType, ContextType>;
  cookingHub?: Resolver<ResolversTypes['CookingHub'], ParentType, ContextType>;
  craftingHub?: Resolver<ResolversTypes['CraftingHub'], ParentType, ContextType>;
  dataInfo?: Resolver<ResolversTypes['DataInfo'], ParentType, ContextType>;
  defenceHub?: Resolver<ResolversTypes['DefenceHub'], ParentType, ContextType>;
  diaries?: Resolver<Array<ResolversTypes['DiaryTier']>, ParentType, ContextType>;
  efficiencyRates?: Resolver<Array<ResolversTypes['SkillRates']>, ParentType, ContextType, RequireFields<QueryEfficiencyRatesArgs, 'accountType'>>;
  farmingHub?: Resolver<ResolversTypes['FarmingHub'], ParentType, ContextType>;
  firemakingHub?: Resolver<ResolversTypes['FiremakingHub'], ParentType, ContextType>;
  fishingHub?: Resolver<ResolversTypes['FishingHub'], ParentType, ContextType>;
  fletchingHub?: Resolver<ResolversTypes['FletchingHub'], ParentType, ContextType>;
  gear?: Resolver<ResolversTypes['GearTab'], ParentType, ContextType, RequireFields<QueryGearArgs, 'skill'>>;
  hiscores?: Resolver<ResolversTypes['Hiscores'], ParentType, ContextType, RequireFields<QueryHiscoresArgs, 'accountType' | 'username'>>;
  hitpointsHub?: Resolver<ResolversTypes['HitpointsHub'], ParentType, ContextType>;
  hunterHub?: Resolver<ResolversTypes['HunterHub'], ParentType, ContextType>;
  item?: Resolver<Maybe<ResolversTypes['Item']>, ParentType, ContextType, RequireFields<QueryItemArgs, 'id'>>;
  itemGuideHistory?: Resolver<Array<ResolversTypes['GuidePricePoint']>, ParentType, ContextType, RequireFields<QueryItemGuideHistoryArgs, 'id'>>;
  itemRatings?: Resolver<Array<ResolversTypes['ItemRating']>, ParentType, ContextType, RequireFields<QueryItemRatingsArgs, 'itemIds'>>;
  itemSearch?: Resolver<Array<ResolversTypes['Item']>, ParentType, ContextType, RequireFields<QueryItemSearchArgs, 'limit' | 'query'>>;
  itemSeries?: Resolver<Array<ResolversTypes['PricePoint']>, ParentType, ContextType, RequireFields<QueryItemSeriesArgs, 'id' | 'lookback'>>;
  magicHub?: Resolver<ResolversTypes['MagicHub'], ParentType, ContextType>;
  planner?: Resolver<ResolversTypes['Planner'], ParentType, ContextType>;
  prayerHub?: Resolver<ResolversTypes['PrayerHub'], ParentType, ContextType>;
  priceJumps?: Resolver<ResolversTypes['PriceJumps'], ParentType, ContextType, RequireFields<QueryPriceJumpsArgs, 'direction' | 'minChange' | 'minDailyVolume' | 'minPrice' | 'window'>>;
  prices?: Resolver<Array<ResolversTypes['ItemPrice']>, ParentType, ContextType, RequireFields<QueryPricesArgs, 'itemNames'>>;
  quests?: Resolver<Array<ResolversTypes['QuestInfo']>, ParentType, ContextType>;
  rangedHub?: Resolver<ResolversTypes['RangedHub'], ParentType, ContextType>;
  runecraftHub?: Resolver<ResolversTypes['RunecraftHub'], ParentType, ContextType>;
  sailingPlan?: Resolver<ResolversTypes['SailingPlan'], ParentType, ContextType, RequireFields<QuerySailingPlanArgs, 'input'>>;
  skillHub?: Resolver<ResolversTypes['SkillHub'], ParentType, ContextType, RequireFields<QuerySkillHubArgs, 'skill'>>;
  skills?: Resolver<Array<ResolversTypes['SkillInfo']>, ParentType, ContextType>;
  slayerHub?: Resolver<ResolversTypes['SlayerHub'], ParentType, ContextType>;
  smithingHub?: Resolver<ResolversTypes['SmithingHub'], ParentType, ContextType>;
  strengthHub?: Resolver<ResolversTypes['StrengthHub'], ParentType, ContextType>;
  thievingHub?: Resolver<ResolversTypes['ThievingHub'], ParentType, ContextType>;
  watchlist?: Resolver<ResolversTypes['Watchlist'], ParentType, ContextType, RequireFields<QueryWatchlistArgs, 'minDailyVolume' | 'minPrice' | 'view'>>;
  woodcuttingHub?: Resolver<ResolversTypes['WoodcuttingHub'], ParentType, ContextType>;
  xpHistory?: Resolver<ResolversTypes['XpHistory'], ParentType, ContextType, RequireFields<QueryXpHistoryArgs, 'period' | 'skill' | 'username'>>;
}>;

export type QuestInfoResolvers<ContextType = Context, ParentType extends ResolversParentTypes['QuestInfo'] = ResolversParentTypes['QuestInfo']> = ResolversObject<{
  difficulty?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  length?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  questPoints?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  questReqs?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  skillReqs?: Resolver<Array<ResolversTypes['QuestSkillReq']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpRewards?: Resolver<Array<ResolversTypes['XpReward']>, ParentType, ContextType>;
}>;

export type QuestSkillReqResolvers<ContextType = Context, ParentType extends ResolversParentTypes['QuestSkillReq'] = ResolversParentTypes['QuestSkillReq']> = ResolversObject<{
  boostable?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  ironmanOnly?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  skill?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
}>;

export type RangedAmmoResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RangedAmmo'] = ResolversParentTypes['RangedAmmo']> = ResolversObject<{
  gpPerStrength?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['RangedAmmoKind'], ParentType, ContextType>;
  level?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  maxHit?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  rangedAttack?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  rangedStrength?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  recoverable?: Resolver<Maybe<ResolversTypes['Boolean']>, ParentType, ContextType>;
  skillReqs?: Resolver<Array<ResolversTypes['RangedSkillReq']>, ParentType, ContextType>;
  thrown?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  weapons?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type RangedAmmunitionResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RangedAmmunition'] = ResolversParentTypes['RangedAmmunition']> = ResolversObject<{
  ammunition?: Resolver<Array<ResolversTypes['RangedAmmo']>, ParentType, ContextType>;
  enchantedBolts?: Resolver<Array<ResolversTypes['RangedBoltEffect']>, ParentType, ContextType>;
  recovery?: Resolver<Array<ResolversTypes['RangedRecoveryDevice']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  weapons?: Resolver<Array<ResolversTypes['RangedWeapon']>, ParentType, ContextType>;
}>;

export type RangedBoltEffectResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RangedBoltEffect'] = ResolversParentTypes['RangedBoltEffect']> = ResolversObject<{
  bolts?: Resolver<Array<ResolversTypes['RangedEnchantedBolt']>, ParentType, ContextType>;
  bypassesAccuracy?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  chancePvm?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  chancePvmDiary?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  chancePvp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  chancePvpDiary?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  description?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  effect?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  magicLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type RangedEnchantedBoltResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RangedEnchantedBolt'] = ResolversParentTypes['RangedEnchantedBolt']> = ResolversObject<{
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  rangedStrength?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type RangedHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RangedHub'] = ResolversParentTypes['RangedHub']> = ResolversObject<{
  ammunition?: Resolver<ResolversTypes['RangedAmmunition'], ParentType, ContextType>;
}>;

export type RangedRecoveryDeviceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RangedRecoveryDevice'] = ResolversParentTypes['RangedRecoveryDevice']> = ResolversObject<{
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  recoveryRate?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  uses?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type RangedSkillReqResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RangedSkillReq'] = ResolversParentTypes['RangedSkillReq']> = ResolversObject<{
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  skill?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
}>;

export type RangedWeaponResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RangedWeapon'] = ResolversParentTypes['RangedWeapon']> = ResolversObject<{
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  type?: Resolver<ResolversTypes['RangedWeaponType'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type RateMethodResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RateMethod'] = ResolversParentTypes['RateMethod']> = ResolversObject<{
  description?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rate?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  startLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  startXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type RelatedMoverResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RelatedMover'] = ResolversParentTypes['RelatedMover']> = ResolversObject<{
  change?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type RiftRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RiftReward'] = ResolversParentTypes['RiftReward']> = ResolversObject<{
  altRarity?: Resolver<Maybe<ResolversTypes['DropRate']>, ParentType, ContextType>;
  exclusiveGroup?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  noted?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  notes?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantityMax?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  quantityMin?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  rarity?: Resolver<ResolversTypes['DropRate'], ParentType, ContextType>;
  section?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  unique?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type RiftSectionResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RiftSection'] = ResolversParentTypes['RiftSection']> = ResolversObject<{
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  unique?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
}>;

export type RumourCreatureResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RumourCreature'] = ResolversParentTypes['RumourCreature']> = ResolversObject<{
  assignedBy?: Resolver<Array<ResolversTypes['ID']>, ParentType, ContextType>;
  dropRateId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  locations?: Resolver<Array<ResolversTypes['RumourLocation']>, ParentType, ContextType>;
  method?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type RumourDropRateResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RumourDropRate'] = ResolversParentTypes['RumourDropRate']> = ResolversObject<{
  adjustedOneIn?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  adjustedOneInWithOutfit?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  method?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  oneIn?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  pity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  pityWithOutfit?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type RumourLocationResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RumourLocation'] = ResolversParentTypes['RumourLocation']> = ResolversObject<{
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type RumourTierResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RumourTier'] = ResolversParentTypes['RumourTier']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quest?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type RunOptionResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RunOption'] = ResolversParentTypes['RunOption']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  minutes?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type RuneResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Rune'] = ResolversParentTypes['Rune']> = ResolversObject<{
  alsoUses?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  altars?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  essence?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  multipleLevels?: Resolver<Array<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  variant?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpHigh?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  xpLow?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type RuneEssenceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RuneEssence'] = ResolversParentTypes['RuneEssence']> = ResolversObject<{
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
}>;

export type RunecraftHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RunecraftHub'] = ResolversParentTypes['RunecraftHub']> = ResolversObject<{
  pouches?: Resolver<ResolversTypes['RunecraftPouches'], ParentType, ContextType>;
  rift?: Resolver<ResolversTypes['RunecraftRift'], ParentType, ContextType>;
  runes?: Resolver<ResolversTypes['RunecraftRunes'], ParentType, ContextType>;
}>;

export type RunecraftPouchesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RunecraftPouches'] = ResolversParentTypes['RunecraftPouches']> = ResolversObject<{
  pouches?: Resolver<Array<ResolversTypes['EssencePouch']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type RunecraftRiftResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RunecraftRift'] = ResolversParentTypes['RunecraftRift']> = ResolversObject<{
  rewards?: Resolver<Array<ResolversTypes['RiftReward']>, ParentType, ContextType>;
  sections?: Resolver<Array<ResolversTypes['RiftSection']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type RunecraftRunesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['RunecraftRunes'] = ResolversParentTypes['RunecraftRunes']> = ResolversObject<{
  essences?: Resolver<Array<ResolversTypes['RuneEssence']>, ParentType, ContextType>;
  runes?: Resolver<Array<ResolversTypes['Rune']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type SailingPlanResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SailingPlan'] = ResolversParentTypes['SailingPlan']> = ResolversObject<{
  boatSlots?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  boats?: Resolver<Array<ResolversTypes['Boat']>, ParentType, ContextType>;
  crew?: Resolver<ResolversTypes['CrewPlan'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  shopping?: Resolver<ResolversTypes['ShoppingList'], ParentType, ContextType>;
}>;

export type SeasonYearResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SeasonYear'] = ResolversParentTypes['SeasonYear']> = ResolversObject<{
  excess?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  year?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type SeasonalWindowResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SeasonalWindow'] = ResolversParentTypes['SeasonalWindow']> = ResolversObject<{
  agreeing?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  meanExcess?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  perYear?: Resolver<Array<ResolversTypes['SeasonYear']>, ParentType, ContextType>;
  start?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  years?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type SepulchreRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SepulchreReward'] = ResolversParentTypes['SepulchreReward']> = ResolversObject<{
  cost?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  description?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ShoppingLineResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ShoppingLine'] = ResolversParentTypes['ShoppingLine']> = ResolversObject<{
  forUpgrades?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  total?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type ShoppingListResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ShoppingList'] = ResolversParentTypes['ShoppingList']> = ResolversObject<{
  fromLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  lines?: Resolver<Array<ResolversTypes['ShoppingLine']>, ParentType, ContextType>;
  toLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  upgrades?: Resolver<Array<ResolversTypes['ShoppingUpgrade']>, ParentType, ContextType>;
}>;

export type ShoppingUpgradeResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ShoppingUpgrade'] = ResolversParentTypes['ShoppingUpgrade']> = ResolversObject<{
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  label?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  sailing?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type ShortcutRequirementResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ShortcutRequirement'] = ResolversParentTypes['ShortcutRequirement']> = ResolversObject<{
  label?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  reqs?: Resolver<Array<ResolversTypes['LevelReq']>, ParentType, ContextType>;
}>;

export type SkillResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Skill'] = ResolversParentTypes['Skill']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rank?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type SkillActionResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SkillAction'] = ResolversParentTypes['SkillAction']> = ResolversObject<{
  category?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  facilities?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  gpPerXp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  inputs?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  netCost?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  otherSkills?: Resolver<Array<ResolversTypes['SkillReq']>, ParentType, ContextType>;
  outputs?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  ticks?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  tools?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
}>;

export type SkillHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SkillHub'] = ResolversParentTypes['SkillHub']> = ResolversObject<{
  actions?: Resolver<Array<ResolversTypes['SkillAction']>, ParentType, ContextType>;
  combatMethods?: Resolver<Array<ResolversTypes['CombatMethod']>, ParentType, ContextType>;
  diaries?: Resolver<Array<ResolversTypes['DiaryTier']>, ParentType, ContextType>;
  guide?: Resolver<Maybe<ResolversTypes['Guide']>, ParentType, ContextType>;
  moneyMakers?: Resolver<Array<ResolversTypes['MoneyMaker']>, ParentType, ContextType>;
  quests?: Resolver<Array<ResolversTypes['QuestInfo']>, ParentType, ContextType>;
  skill?: Resolver<ResolversTypes['SkillInfo'], ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  uniqueTabs?: Resolver<Array<ResolversTypes['HubTab']>, ParentType, ContextType>;
  variant?: Resolver<ResolversTypes['HubVariant'], ParentType, ContextType>;
  wikiTrainingUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SkillInfoResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SkillInfo'] = ResolversParentTypes['SkillInfo']> = ResolversObject<{
  category?: Resolver<ResolversTypes['SkillCategory'], ParentType, ContextType>;
  hasHub?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  icon?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SkillPlanResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SkillPlan'] = ResolversParentTypes['SkillPlan']> = ResolversObject<{
  combatMethods?: Resolver<Array<ResolversTypes['CombatMethod']>, ParentType, ContextType>;
  guide?: Resolver<Maybe<ResolversTypes['Guide']>, ParentType, ContextType>;
  skill?: Resolver<ResolversTypes['SkillInfo'], ParentType, ContextType>;
}>;

export type SkillRatesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SkillRates'] = ResolversParentTypes['SkillRates']> = ResolversObject<{
  methods?: Resolver<Array<ResolversTypes['RateMethod']>, ParentType, ContextType>;
  skill?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
}>;

export type SkillReqResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SkillReq'] = ResolversParentTypes['SkillReq']> = ResolversObject<{
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  skill?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type SlayerHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerHub'] = ResolversParentTypes['SlayerHub']> = ResolversObject<{
  masters?: Resolver<ResolversTypes['SlayerMasters'], ParentType, ContextType>;
  points?: Resolver<ResolversTypes['SlayerPoints'], ParentType, ContextType>;
  rewards?: Resolver<ResolversTypes['SlayerRewards'], ParentType, ContextType>;
}>;

export type SlayerMasterResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerMaster'] = ResolversParentTypes['SlayerMaster']> = ResolversObject<{
  blockCost?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  blockSlots?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  combatLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  ignoresCombatLevel?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  location?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  questReqs?: Resolver<Array<ResolversTypes['SlayerQuestReq']>, ParentType, ContextType>;
  slayerLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  tasks?: Resolver<Array<ResolversTypes['SlayerTask']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SlayerMastersResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerMasters'] = ResolversParentTypes['SlayerMasters']> = ResolversObject<{
  masters?: Resolver<Array<ResolversTypes['SlayerMaster']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type SlayerPointDiaryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerPointDiary'] = ResolversParentTypes['SlayerPointDiary']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SlayerPointMasterResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerPointMaster'] = ResolversParentTypes['SlayerPointMaster']> = ResolversObject<{
  diary?: Resolver<Maybe<ResolversTypes['SlayerPointDiary']>, ParentType, ContextType>;
  diaryPoints?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  modifierMax?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  points?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  streak?: Resolver<ResolversTypes['SlayerStreak'], ParentType, ContextType>;
}>;

export type SlayerPointMilestoneResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerPointMilestone'] = ResolversParentTypes['SlayerPointMilestone']> = ResolversObject<{
  every?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  multiplier?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type SlayerPointsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerPoints'] = ResolversParentTypes['SlayerPoints']> = ResolversObject<{
  masters?: Resolver<Array<ResolversTypes['SlayerPointMaster']>, ParentType, ContextType>;
  milestones?: Resolver<Array<ResolversTypes['SlayerPointMilestone']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tasksWithoutPoints?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type SlayerQuestReqResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerQuestReq'] = ResolversParentTypes['SlayerQuestReq']> = ResolversObject<{
  anyOf?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  partial?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
}>;

export type SlayerRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerReward'] = ResolversParentTypes['SlayerReward']> = ResolversObject<{
  effect?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  points?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  pointsHigh?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  section?: Resolver<ResolversTypes['SlayerRewardSection'], ParentType, ContextType>;
  tasks?: Resolver<Array<ResolversTypes['SlayerRewardTask']>, ParentType, ContextType>;
  toggle?: Resolver<Maybe<ResolversTypes['SlayerRewardToggle']>, ParentType, ContextType>;
}>;

export type SlayerRewardTaskResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerRewardTask'] = ResolversParentTypes['SlayerRewardTask']> = ResolversObject<{
  effect?: Resolver<ResolversTypes['SlayerRewardEffect'], ParentType, ContextType>;
  masters?: Resolver<Array<ResolversTypes['ID']>, ParentType, ContextType>;
  taskId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  taskName?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SlayerRewardsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerRewards'] = ResolversParentTypes['SlayerRewards']> = ResolversObject<{
  rewards?: Resolver<Array<ResolversTypes['SlayerReward']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type SlayerTaskResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SlayerTask'] = ResolversParentTypes['SlayerTask']> = ResolversObject<{
  amountHigh?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  amountLow?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  combatLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  extendedBy?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  extendedHigh?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  extendedLow?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  levelReqs?: Resolver<Array<Array<ResolversTypes['LevelReq']>>, ParentType, ContextType>;
  locations?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  questReqs?: Resolver<Array<ResolversTypes['SlayerQuestReq']>, ParentType, ContextType>;
  raisedBy?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  raisedWeight?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  removedBy?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  slayerLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  unlockedBy?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  weight?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SmithingBlastFurnaceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingBlastFurnace'] = ResolversParentTypes['SmithingBlastFurnace']> = ResolversObject<{
  bars?: Resolver<Array<ResolversTypes['SmithingFurnaceBar']>, ParentType, ContextType>;
  fees?: Resolver<Maybe<ResolversTypes['SmithingFurnaceFees']>, ParentType, ContextType>;
  rates?: Resolver<Array<ResolversTypes['SmithingFurnaceRate']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type SmithingFoundryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingFoundry'] = ResolversParentTypes['SmithingFoundry']> = ResolversObject<{
  moulds?: Resolver<Array<ResolversTypes['SmithingMould']>, ParentType, ContextType>;
  rewards?: Resolver<Array<ResolversTypes['SmithingFoundryReward']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type SmithingFoundryRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingFoundryReward'] = ResolversParentTypes['SmithingFoundryReward']> = ResolversObject<{
  cost?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SmithingFurnaceBarResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingFurnaceBar'] = ResolversParentTypes['SmithingFurnaceBar']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  inputs?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  materialCost?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  value?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type SmithingFurnaceFeesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingFurnaceFees'] = ResolversParentTypes['SmithingFurnaceFees']> = ResolversObject<{
  cofferPerHour?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  foremanFee?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  foremanFeeCharos?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  foremanFreeLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  foremanMinutes?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type SmithingFurnaceProductResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingFurnaceProduct'] = ResolversParentTypes['SmithingFurnaceProduct']> = ResolversObject<{
  barId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  perHour?: Resolver<Maybe<ResolversTypes['SmithingRange']>, ParentType, ContextType>;
  perHourCoalBag?: Resolver<ResolversTypes['SmithingRange'], ParentType, ContextType>;
}>;

export type SmithingFurnaceRateResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingFurnaceRate'] = ResolversParentTypes['SmithingFurnaceRate']> = ResolversObject<{
  coalBagHelps?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  coalBagRequired?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  needs?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  products?: Resolver<Array<ResolversTypes['SmithingFurnaceProduct']>, ParentType, ContextType>;
  xpPerBar?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  xpPerHour?: Resolver<Maybe<ResolversTypes['SmithingRange']>, ParentType, ContextType>;
  xpPerHourCoalBag?: Resolver<ResolversTypes['SmithingRange'], ParentType, ContextType>;
}>;

export type SmithingHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingHub'] = ResolversParentTypes['SmithingHub']> = ResolversObject<{
  blastFurnace?: Resolver<ResolversTypes['SmithingBlastFurnace'], ParentType, ContextType>;
  foundry?: Resolver<ResolversTypes['SmithingFoundry'], ParentType, ContextType>;
  smithables?: Resolver<ResolversTypes['SmithingSmithables'], ParentType, ContextType>;
}>;

export type SmithingItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingItem'] = ResolversParentTypes['SmithingItem']> = ResolversObject<{
  bars?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  facility?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  inputs?: Resolver<Array<ResolversTypes['ItemQty']>, ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  materialCost?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  value?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type SmithingMetalResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingMetal'] = ResolversParentTypes['SmithingMetal']> = ResolversObject<{
  bar?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  barItemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['SmithingItem']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SmithingMouldResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingMould'] = ResolversParentTypes['SmithingMould']> = ResolversObject<{
  broad?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  cost?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  flat?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  heavy?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  light?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  narrow?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  spiked?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  type?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SmithingRangeResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingRange'] = ResolversParentTypes['SmithingRange']> = ResolversObject<{
  high?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  low?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type SmithingSmithablesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SmithingSmithables'] = ResolversParentTypes['SmithingSmithables']> = ResolversObject<{
  metals?: Resolver<Array<ResolversTypes['SmithingMetal']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type SnapshotInfoResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SnapshotInfo'] = ResolversParentTypes['SnapshotInfo']> = ResolversObject<{
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rows?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  syncedAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type SourceMoveResolvers<ContextType = Context, ParentType extends ResolversParentTypes['SourceMove'] = ResolversParentTypes['SourceMove']> = ResolversObject<{
  moved?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  movers?: Resolver<Array<ResolversTypes['RelatedMover']>, ParentType, ContextType>;
  source?: Resolver<ResolversTypes['BotWatchSourceRef'], ParentType, ContextType>;
  traded?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type StrengthBattleaxeResolvers<ContextType = Context, ParentType extends ResolversParentTypes['StrengthBattleaxe'] = ResolversParentTypes['StrengthBattleaxe']> = ResolversObject<{
  drainPercent?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  drainSkills?: Resolver<Array<ResolversTypes['ID']>, ParentType, ContextType>;
  flat?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  sharePercent?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type StrengthBoostResolvers<ContextType = Context, ParentType extends ResolversParentTypes['StrengthBoost'] = ResolversParentTypes['StrengthBoost']> = ResolversObject<{
  alsoFrom?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  area?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  flat?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  percent?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type StrengthEffectResolvers<ContextType = Context, ParentType extends ResolversParentTypes['StrengthEffect'] = ResolversParentTypes['StrengthEffect']> = ResolversObject<{
  denominator?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  hits?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  numerator?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type StrengthHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['StrengthHub'] = ResolversParentTypes['StrengthHub']> = ResolversObject<{
  maxHit?: Resolver<ResolversTypes['StrengthMaxHit'], ParentType, ContextType>;
}>;

export type StrengthMaxHitResolvers<ContextType = Context, ParentType extends ResolversParentTypes['StrengthMaxHit'] = ResolversParentTypes['StrengthMaxHit']> = ResolversObject<{
  data?: Resolver<Maybe<ResolversTypes['StrengthMaxHitData']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type StrengthMaxHitDataResolvers<ContextType = Context, ParentType extends ResolversParentTypes['StrengthMaxHitData'] = ResolversParentTypes['StrengthMaxHitData']> = ResolversObject<{
  battleaxe?: Resolver<ResolversTypes['StrengthBattleaxe'], ParentType, ContextType>;
  boosts?: Resolver<Array<ResolversTypes['StrengthBoost']>, ParentType, ContextType>;
  damageCap?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  effects?: Resolver<Array<ResolversTypes['StrengthEffect']>, ParentType, ContextType>;
  prayers?: Resolver<Array<ResolversTypes['StrengthPrayer']>, ParentType, ContextType>;
  styles?: Resolver<Array<ResolversTypes['StrengthStyle']>, ParentType, ContextType>;
  variableEffects?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  voidPercent?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type StrengthPrayerResolvers<ContextType = Context, ParentType extends ResolversParentTypes['StrengthPrayer'] = ResolversParentTypes['StrengthPrayer']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  minimumBoost?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  percent?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type StrengthStyleResolvers<ContextType = Context, ParentType extends ResolversParentTypes['StrengthStyle'] = ResolversParentTypes['StrengthStyle']> = ResolversObject<{
  bonus?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type TemporossActionXpResolvers<ContextType = Context, ParentType extends ResolversParentTypes['TemporossActionXp'] = ResolversParentTypes['TemporossActionXp']> = ResolversObject<{
  catching?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  loading?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  spiritPool?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type TemporossHarpoonXpResolvers<ContextType = Context, ParentType extends ResolversParentTypes['TemporossHarpoonXp'] = ResolversParentTypes['TemporossHarpoonXp']> = ResolversObject<{
  crystal?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  dragon?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  infernal?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  regular?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type TemporossPermitsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['TemporossPermits'] = ResolversParentTypes['TemporossPermits']> = ResolversObject<{
  firstPoints?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  maxPoints?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  stepPoints?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type TemporossPointsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['TemporossPoints'] = ResolversParentTypes['TemporossPoints']> = ResolversObject<{
  activity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  per?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  points?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  skill?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
}>;

export type TemporossRateResolvers<ContextType = Context, ParentType extends ResolversParentTypes['TemporossRate'] = ResolversParentTypes['TemporossRate']> = ResolversObject<{
  cooking?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpPerHour?: Resolver<ResolversTypes['TemporossHarpoonXp'], ParentType, ContextType>;
}>;

export type ThievingArtefactResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingArtefact'] = ResolversParentTypes['ThievingArtefact']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  roomFrom?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  roomTo?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  templetonPrice?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ThievingHelpResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingHelp'] = ResolversParentTypes['ThievingHelp']> = ResolversObject<{
  avoidStunPercent?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  doubleLoot?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  needs?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  successPercent?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ThievingHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingHub'] = ResolversParentTypes['ThievingHub']> = ResolversObject<{
  pickpocketing?: Resolver<ResolversTypes['ThievingPickpocketing'], ParentType, ContextType>;
  pyramidPlunder?: Resolver<ResolversTypes['ThievingPyramidPlunder'], ParentType, ContextType>;
  stalls?: Resolver<ResolversTypes['ThievingStalls'], ParentType, ContextType>;
}>;

export type ThievingLootResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingLoot'] = ResolversParentTypes['ThievingLoot']> = ResolversObject<{
  altRarity?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  noted?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  oneIn?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantityMax?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  quantityMin?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  rarity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  version?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ThievingPickpocketingResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingPickpocketing'] = ResolversParentTypes['ThievingPickpocketing']> = ResolversObject<{
  help?: Resolver<Array<ResolversTypes['ThievingHelp']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  targets?: Resolver<Array<ResolversTypes['ThievingTarget']>, ParentType, ContextType>;
}>;

export type ThievingPlunderRateResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingPlunderRate'] = ResolversParentTypes['ThievingPlunderRate']> = ResolversObject<{
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  xpPerHour?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type ThievingPlunderRoomResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingPlunderRoom'] = ResolversParentTypes['ThievingPlunderRoom']> = ResolversObject<{
  chestXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  doorXp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  room?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  sarcophagusStrengthXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  sceptreOneIn?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  urnXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  urns?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type ThievingPlunderUniqueResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingPlunderUnique'] = ResolversParentTypes['ThievingPlunderUnique']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ThievingPyramidPlunderResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingPyramidPlunder'] = ResolversParentTypes['ThievingPyramidPlunder']> = ResolversObject<{
  artefacts?: Resolver<Array<ResolversTypes['ThievingArtefact']>, ParentType, ContextType>;
  chestsFromRoom?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  lastRoomSeconds?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  minutesPerRun?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  rates?: Resolver<Array<ResolversTypes['ThievingPlunderRate']>, ParentType, ContextType>;
  rooms?: Resolver<Array<ResolversTypes['ThievingPlunderRoom']>, ParentType, ContextType>;
  sceptreRuns?: Resolver<Array<ResolversTypes['ThievingSceptreRun']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  spearTrapXp?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  unique?: Resolver<Maybe<ResolversTypes['ThievingPlunderUnique']>, ParentType, ContextType>;
}>;

export type ThievingSceptreRunResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingSceptreRun'] = ResolversParentTypes['ThievingSceptreRun']> = ResolversObject<{
  chestsOnly?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  everything?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  levelFrom?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  levelTo?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  skipEarlySarcophagi?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type ThievingStallsResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingStalls'] = ResolversParentTypes['ThievingStalls']> = ResolversObject<{
  rows?: Resolver<Array<ResolversTypes['ThievingSteal']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type ThievingStealResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingSteal'] = ResolversParentTypes['ThievingSteal']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  locations?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  loot?: Resolver<Array<ResolversTypes['ThievingLoot']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirements?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  respawnNote?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  respawnSeconds?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wilderness?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  xpPerHour?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  xpPerHourNote?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ThievingSuccessCurveResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingSuccessCurve'] = ResolversParentTypes['ThievingSuccessCurve']> = ResolversObject<{
  bonus?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  high?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  low?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type ThievingTargetResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ThievingTarget'] = ResolversParentTypes['ThievingTarget']> = ResolversObject<{
  coins?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  curves?: Resolver<Array<ResolversTypes['ThievingSuccessCurve']>, ParentType, ContextType>;
  damageMax?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  damageMin?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  locations?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  loot?: Resolver<Array<ResolversTypes['ThievingLoot']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  neverFails?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  neverFailsLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  note?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  requirements?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  stunSeconds?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wilderness?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type TierResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Tier'] = ResolversParentTypes['Tier']> = ResolversObject<{
  construction?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  index?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  materials?: Resolver<Array<ResolversTypes['Material']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  notes?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  sailing?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type TimedRunResolvers<ContextType = Context, ParentType extends ResolversParentTypes['TimedRun'] = ResolversParentTypes['TimedRun']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  options?: Resolver<Array<ResolversTypes['RunOption']>, ParentType, ContextType>;
  skill?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpPer?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ValeTotemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ValeTotem'] = ResolversParentTypes['ValeTotem']> = ResolversObject<{
  buildXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  decorationXp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  decorations?: Resolver<Array<ResolversTypes['ValeTotemDecoration']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  log?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  logPrice?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  offerings?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  visits?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  xpPerTotem?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type ValeTotemDecorationResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ValeTotemDecoration'] = ResolversParentTypes['ValeTotemDecoration']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type ValeTotemRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ValeTotemReward'] = ResolversParentTypes['ValeTotemReward']> = ResolversObject<{
  chance?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  cost?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  description?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  quantityHigh?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  quantityLow?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  unique?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type WatchRowResolvers<ContextType = Context, ParentType extends ResolversParentTypes['WatchRow'] = ResolversParentTypes['WatchRow']> = ResolversObject<{
  baselinePrice?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  botted?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  dailyVolume?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  dayChange?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  latestHigh?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  latestLow?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  limit?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  normalDailyVolume?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  price?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  rangeHigh?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  rangeLow?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  rangePosition?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  rating?: Resolver<ResolversTypes['Rating'], ParentType, ContextType>;
  reasons?: Resolver<Array<ResolversTypes['WatchReason']>, ParentType, ContextType>;
  related?: Resolver<Array<ResolversTypes['RelatedMover']>, ParentType, ContextType>;
  relativePosition?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  score?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  season?: Resolver<Maybe<ResolversTypes['SeasonalWindow']>, ParentType, ContextType>;
  sparkline?: Resolver<Array<Maybe<ResolversTypes['Float']>>, ParentType, ContextType>;
  spread?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  volumeVsNormal?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  weekChange?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type WatchlistResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Watchlist'] = ResolversParentTypes['Watchlist']> = ResolversObject<{
  historyItems?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  historySyncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  marketLevel?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  minDailyVolume?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  minPrice?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  rows?: Resolver<Array<ResolversTypes['WatchRow']>, ParentType, ContextType>;
  seasonDays?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  view?: Resolver<ResolversTypes['WatchView'], ParentType, ContextType>;
  weekFrom?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  weekTo?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type WoodcuttingAxesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['WoodcuttingAxes'] = ResolversParentTypes['WoodcuttingAxes']> = ResolversObject<{
  axes?: Resolver<Array<ResolversTypes['Axe']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type WoodcuttingForestryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['WoodcuttingForestry'] = ResolversParentTypes['WoodcuttingForestry']> = ResolversObject<{
  rewards?: Resolver<Array<ResolversTypes['ForestryReward']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type WoodcuttingHubResolvers<ContextType = Context, ParentType extends ResolversParentTypes['WoodcuttingHub'] = ResolversParentTypes['WoodcuttingHub']> = ResolversObject<{
  axes?: Resolver<ResolversTypes['WoodcuttingAxes'], ParentType, ContextType>;
  forestry?: Resolver<ResolversTypes['WoodcuttingForestry'], ParentType, ContextType>;
  trees?: Resolver<ResolversTypes['WoodcuttingTrees'], ParentType, ContextType>;
}>;

export type WoodcuttingTreeResolvers<ContextType = Context, ParentType extends ResolversParentTypes['WoodcuttingTree'] = ResolversParentTypes['WoodcuttingTree']> = ResolversObject<{
  gpPerXp?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  itemId?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  members?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  wikiUrl?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type WoodcuttingTreesResolvers<ContextType = Context, ParentType extends ResolversParentTypes['WoodcuttingTrees'] = ResolversParentTypes['WoodcuttingTrees']> = ResolversObject<{
  sources?: Resolver<Array<ResolversTypes['DataSource']>, ParentType, ContextType>;
  syncedAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  trees?: Resolver<Array<ResolversTypes['WoodcuttingTree']>, ParentType, ContextType>;
}>;

export type XpHistoryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['XpHistory'] = ResolversParentTypes['XpHistory']> = ResolversObject<{
  points?: Resolver<Array<ResolversTypes['XpPoint']>, ParentType, ContextType>;
  tracked?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
}>;

export type XpPointResolvers<ContextType = Context, ParentType extends ResolversParentTypes['XpPoint'] = ResolversParentTypes['XpPoint']> = ResolversObject<{
  date?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type XpRewardResolvers<ContextType = Context, ParentType extends ResolversParentTypes['XpReward'] = ResolversParentTypes['XpReward']> = ResolversObject<{
  skill?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type Resolvers<ContextType = Context> = ResolversObject<{
  Activity?: ActivityResolvers<ContextType>;
  AgilityCourse?: AgilityCourseResolvers<ContextType>;
  AgilityCourses?: AgilityCoursesResolvers<ContextType>;
  AgilityHub?: AgilityHubResolvers<ContextType>;
  AgilitySepulchre?: AgilitySepulchreResolvers<ContextType>;
  AgilityShortcut?: AgilityShortcutResolvers<ContextType>;
  AgilityShortcuts?: AgilityShortcutsResolvers<ContextType>;
  ArmourPiece?: ArmourPieceResolvers<ContextType>;
  Axe?: AxeResolvers<ContextType>;
  BanWave?: BanWaveResolvers<ContextType>;
  BirdhouseTier?: BirdhouseTierResolvers<ContextType>;
  Boat?: BoatResolvers<ContextType>;
  BoatPart?: BoatPartResolvers<ContextType>;
  BotCaseStudy?: BotCaseStudyResolvers<ContextType>;
  BotEvidence?: BotEvidenceResolvers<ContextType>;
  BotHistorySignals?: BotHistorySignalsResolvers<ContextType>;
  BotMarketHistory?: BotMarketHistoryResolvers<ContextType>;
  BotWatch?: BotWatchResolvers<ContextType>;
  BotWatchRow?: BotWatchRowResolvers<ContextType>;
  BotWatchSource?: BotWatchSourceResolvers<ContextType>;
  BotWatchSourceDetail?: BotWatchSourceDetailResolvers<ContextType>;
  BotWatchSourceItem?: BotWatchSourceItemResolvers<ContextType>;
  BotWatchSourceRef?: BotWatchSourceRefResolvers<ContextType>;
  CombatMethod?: CombatMethodResolvers<ContextType>;
  ConstructionContractReward?: ConstructionContractRewardResolvers<ContextType>;
  ConstructionContractTier?: ConstructionContractTierResolvers<ContextType>;
  ConstructionHub?: ConstructionHubResolvers<ContextType>;
  ConstructionMahoganyHomes?: ConstructionMahoganyHomesResolvers<ContextType>;
  ConstructionMilestone?: ConstructionMilestoneResolvers<ContextType>;
  ConstructionMilestoneSection?: ConstructionMilestoneSectionResolvers<ContextType>;
  ConstructionMilestones?: ConstructionMilestonesResolvers<ContextType>;
  ConstructionPlank?: ConstructionPlankResolvers<ContextType>;
  ConstructionPlankMake?: ConstructionPlankMakeResolvers<ContextType>;
  ConstructionPlanks?: ConstructionPlanksResolvers<ContextType>;
  ConstructionServant?: ConstructionServantResolvers<ContextType>;
  ConstructionSpellRune?: ConstructionSpellRuneResolvers<ContextType>;
  CookingBurnFood?: CookingBurnFoodResolvers<ContextType>;
  CookingBurnLevels?: CookingBurnLevelsResolvers<ContextType>;
  CookingBurnPoint?: CookingBurnPointResolvers<ContextType>;
  CookingFood?: CookingFoodResolvers<ContextType>;
  CookingHealingFood?: CookingHealingFoodResolvers<ContextType>;
  CookingHub?: CookingHubResolvers<ContextType>;
  CraftingBoltTips?: CraftingBoltTipsResolvers<ContextType>;
  CraftingEnchant?: CraftingEnchantResolvers<ContextType>;
  CraftingGem?: CraftingGemResolvers<ContextType>;
  CraftingGemCrush?: CraftingGemCrushResolvers<ContextType>;
  CraftingGems?: CraftingGemsResolvers<ContextType>;
  CraftingHideItem?: CraftingHideItemResolvers<ContextType>;
  CraftingHideSource?: CraftingHideSourceResolvers<ContextType>;
  CraftingHides?: CraftingHidesResolvers<ContextType>;
  CraftingHub?: CraftingHubResolvers<ContextType>;
  CraftingJewellery?: CraftingJewelleryResolvers<ContextType>;
  CraftingJewelleryItem?: CraftingJewelleryItemResolvers<ContextType>;
  CraftingLeather?: CraftingLeatherResolvers<ContextType>;
  CraftingTanFee?: CraftingTanFeeResolvers<ContextType>;
  CraftingTanSpell?: CraftingTanSpellResolvers<ContextType>;
  CraftingTanner?: CraftingTannerResolvers<ContextType>;
  CraftingTannerGroup?: CraftingTannerGroupResolvers<ContextType>;
  CrewAssignment?: CrewAssignmentResolvers<ContextType>;
  CrewPlan?: CrewPlanResolvers<ContextType>;
  Crewmate?: CrewmateResolvers<ContextType>;
  DataInfo?: DataInfoResolvers<ContextType>;
  DataSource?: DataSourceResolvers<ContextType>;
  DefenceArmour?: DefenceArmourResolvers<ContextType>;
  DefenceHub?: DefenceHubResolvers<ContextType>;
  DefenceMilestone?: DefenceMilestoneResolvers<ContextType>;
  DiaryTier?: DiaryTierResolvers<ContextType>;
  DropRate?: DropRateResolvers<ContextType>;
  EssencePouch?: EssencePouchResolvers<ContextType>;
  FarmingCarriedItem?: FarmingCarriedItemResolvers<ContextType>;
  FarmingCompost?: FarmingCompostResolvers<ContextType>;
  FarmingContractTask?: FarmingContractTaskResolvers<ContextType>;
  FarmingContractTier?: FarmingContractTierResolvers<ContextType>;
  FarmingCrop?: FarmingCropResolvers<ContextType>;
  FarmingCrops?: FarmingCropsResolvers<ContextType>;
  FarmingDiaryReq?: FarmingDiaryReqResolvers<ContextType>;
  FarmingGear?: FarmingGearResolvers<ContextType>;
  FarmingHub?: FarmingHubResolvers<ContextType>;
  FarmingPatch?: FarmingPatchResolvers<ContextType>;
  FarmingPatchBonus?: FarmingPatchBonusResolvers<ContextType>;
  FarmingPatches?: FarmingPatchesResolvers<ContextType>;
  FarmingQuestReq?: FarmingQuestReqResolvers<ContextType>;
  FarmingRequirements?: FarmingRequirementsResolvers<ContextType>;
  FarmingRewards?: FarmingRewardsResolvers<ContextType>;
  FarmingRun?: FarmingRunResolvers<ContextType>;
  FarmingRunRules?: FarmingRunRulesResolvers<ContextType>;
  FarmingRunSetup?: FarmingRunSetupResolvers<ContextType>;
  FarmingSeedPack?: FarmingSeedPackResolvers<ContextType>;
  FarmingSpell?: FarmingSpellResolvers<ContextType>;
  FarmingSpellRune?: FarmingSpellRuneResolvers<ContextType>;
  FarmingTithePlant?: FarmingTithePlantResolvers<ContextType>;
  FarmingTitheReward?: FarmingTitheRewardResolvers<ContextType>;
  FarmingTransport?: FarmingTransportResolvers<ContextType>;
  FarmingUnlock?: FarmingUnlockResolvers<ContextType>;
  FiremakingCremation?: FiremakingCremationResolvers<ContextType>;
  FiremakingHub?: FiremakingHubResolvers<ContextType>;
  FiremakingLog?: FiremakingLogResolvers<ContextType>;
  FiremakingLogs?: FiremakingLogsResolvers<ContextType>;
  FiremakingPyreLog?: FiremakingPyreLogResolvers<ContextType>;
  FiremakingRollThreshold?: FiremakingRollThresholdResolvers<ContextType>;
  FiremakingShadeKey?: FiremakingShadeKeyResolvers<ContextType>;
  FiremakingShadeRemains?: FiremakingShadeRemainsResolvers<ContextType>;
  FiremakingShades?: FiremakingShadesResolvers<ContextType>;
  FiremakingWintertodt?: FiremakingWintertodtResolvers<ContextType>;
  FiremakingWintertodtAction?: FiremakingWintertodtActionResolvers<ContextType>;
  FiremakingWintertodtUnique?: FiremakingWintertodtUniqueResolvers<ContextType>;
  FishingCatch?: FishingCatchResolvers<ContextType>;
  FishingFish?: FishingFishResolvers<ContextType>;
  FishingFishTable?: FishingFishTableResolvers<ContextType>;
  FishingHub?: FishingHubResolvers<ContextType>;
  FishingLocation?: FishingLocationResolvers<ContextType>;
  FishingReward?: FishingRewardResolvers<ContextType>;
  FishingSpot?: FishingSpotResolvers<ContextType>;
  FishingSpots?: FishingSpotsResolvers<ContextType>;
  FishingTempoross?: FishingTemporossResolvers<ContextType>;
  FletchingBow?: FletchingBowResolvers<ContextType>;
  FletchingBows?: FletchingBowsResolvers<ContextType>;
  FletchingHub?: FletchingHubResolvers<ContextType>;
  FletchingItem?: FletchingItemResolvers<ContextType>;
  FletchingProjectile?: FletchingProjectileResolvers<ContextType>;
  FletchingProjectiles?: FletchingProjectilesResolvers<ContextType>;
  FletchingStep?: FletchingStepResolvers<ContextType>;
  FletchingValeTotems?: FletchingValeTotemsResolvers<ContextType>;
  ForestryReward?: ForestryRewardResolvers<ContextType>;
  GearItem?: GearItemResolvers<ContextType>;
  GearRequirements?: GearRequirementsResolvers<ContextType>;
  GearTab?: GearTabResolvers<ContextType>;
  Guide?: GuideResolvers<ContextType>;
  GuidePricePoint?: GuidePricePointResolvers<ContextType>;
  GuideStep?: GuideStepResolvers<ContextType>;
  GuildHunter?: GuildHunterResolvers<ContextType>;
  Hiscores?: HiscoresResolvers<ContextType>;
  HitpointsCombatStyle?: HitpointsCombatStyleResolvers<ContextType>;
  HitpointsHealFormula?: HitpointsHealFormulaResolvers<ContextType>;
  HitpointsHealing?: HitpointsHealingResolvers<ContextType>;
  HitpointsHealingSource?: HitpointsHealingSourceResolvers<ContextType>;
  HitpointsHub?: HitpointsHubResolvers<ContextType>;
  HitpointsPlanner?: HitpointsPlannerResolvers<ContextType>;
  HitpointsRegenRate?: HitpointsRegenRateResolvers<ContextType>;
  HitpointsXpShare?: HitpointsXpShareResolvers<ContextType>;
  HubTab?: HubTabResolvers<ContextType>;
  HunterArea?: HunterAreaResolvers<ContextType>;
  HunterAreas?: HunterAreasResolvers<ContextType>;
  HunterBirdhouses?: HunterBirdhousesResolvers<ContextType>;
  HunterHub?: HunterHubResolvers<ContextType>;
  HunterRumours?: HunterRumoursResolvers<ContextType>;
  Item?: ItemResolvers<ContextType>;
  ItemPrice?: ItemPriceResolvers<ContextType>;
  ItemQty?: ItemQtyResolvers<ContextType>;
  ItemRating?: ItemRatingResolvers<ContextType>;
  JumpEvent?: JumpEventResolvers<ContextType>;
  LevelReq?: LevelReqResolvers<ContextType>;
  MagicAlchemy?: MagicAlchemyResolvers<ContextType>;
  MagicAlchemyItem?: MagicAlchemyItemResolvers<ContextType>;
  MagicHub?: MagicHubResolvers<ContextType>;
  MagicRune?: MagicRuneResolvers<ContextType>;
  MagicSpell?: MagicSpellResolvers<ContextType>;
  MagicSpellConflict?: MagicSpellConflictResolvers<ContextType>;
  MagicSpellItem?: MagicSpellItemResolvers<ContextType>;
  MagicSpells?: MagicSpellsResolvers<ContextType>;
  MarksRate?: MarksRateResolvers<ContextType>;
  Material?: MaterialResolvers<ContextType>;
  MoneyMaker?: MoneyMakerResolvers<ContextType>;
  Planner?: PlannerResolvers<ContextType>;
  PouchCapacityStep?: PouchCapacityStepResolvers<ContextType>;
  PrayerBones?: PrayerBonesResolvers<ContextType>;
  PrayerBook?: PrayerBookResolvers<ContextType>;
  PrayerBookEntry?: PrayerBookEntryResolvers<ContextType>;
  PrayerEnsouled?: PrayerEnsouledResolvers<ContextType>;
  PrayerEnsouledHead?: PrayerEnsouledHeadResolvers<ContextType>;
  PrayerHub?: PrayerHubResolvers<ContextType>;
  PrayerItem?: PrayerItemResolvers<ContextType>;
  PrayerMethod?: PrayerMethodResolvers<ContextType>;
  PrayerRemains?: PrayerRemainsResolvers<ContextType>;
  PrayerRemainsMethod?: PrayerRemainsMethodResolvers<ContextType>;
  PrayerUnlock?: PrayerUnlockResolvers<ContextType>;
  PriceAverage?: PriceAverageResolvers<ContextType>;
  PriceJumpRow?: PriceJumpRowResolvers<ContextType>;
  PriceJumps?: PriceJumpsResolvers<ContextType>;
  PricePoint?: PricePointResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  QuestInfo?: QuestInfoResolvers<ContextType>;
  QuestSkillReq?: QuestSkillReqResolvers<ContextType>;
  RangedAmmo?: RangedAmmoResolvers<ContextType>;
  RangedAmmunition?: RangedAmmunitionResolvers<ContextType>;
  RangedBoltEffect?: RangedBoltEffectResolvers<ContextType>;
  RangedEnchantedBolt?: RangedEnchantedBoltResolvers<ContextType>;
  RangedHub?: RangedHubResolvers<ContextType>;
  RangedRecoveryDevice?: RangedRecoveryDeviceResolvers<ContextType>;
  RangedSkillReq?: RangedSkillReqResolvers<ContextType>;
  RangedWeapon?: RangedWeaponResolvers<ContextType>;
  RateMethod?: RateMethodResolvers<ContextType>;
  RelatedMover?: RelatedMoverResolvers<ContextType>;
  RiftReward?: RiftRewardResolvers<ContextType>;
  RiftSection?: RiftSectionResolvers<ContextType>;
  RumourCreature?: RumourCreatureResolvers<ContextType>;
  RumourDropRate?: RumourDropRateResolvers<ContextType>;
  RumourLocation?: RumourLocationResolvers<ContextType>;
  RumourTier?: RumourTierResolvers<ContextType>;
  RunOption?: RunOptionResolvers<ContextType>;
  Rune?: RuneResolvers<ContextType>;
  RuneEssence?: RuneEssenceResolvers<ContextType>;
  RunecraftHub?: RunecraftHubResolvers<ContextType>;
  RunecraftPouches?: RunecraftPouchesResolvers<ContextType>;
  RunecraftRift?: RunecraftRiftResolvers<ContextType>;
  RunecraftRunes?: RunecraftRunesResolvers<ContextType>;
  SailingPlan?: SailingPlanResolvers<ContextType>;
  SeasonYear?: SeasonYearResolvers<ContextType>;
  SeasonalWindow?: SeasonalWindowResolvers<ContextType>;
  SepulchreReward?: SepulchreRewardResolvers<ContextType>;
  ShoppingLine?: ShoppingLineResolvers<ContextType>;
  ShoppingList?: ShoppingListResolvers<ContextType>;
  ShoppingUpgrade?: ShoppingUpgradeResolvers<ContextType>;
  ShortcutRequirement?: ShortcutRequirementResolvers<ContextType>;
  Skill?: SkillResolvers<ContextType>;
  SkillAction?: SkillActionResolvers<ContextType>;
  SkillHub?: SkillHubResolvers<ContextType>;
  SkillInfo?: SkillInfoResolvers<ContextType>;
  SkillPlan?: SkillPlanResolvers<ContextType>;
  SkillRates?: SkillRatesResolvers<ContextType>;
  SkillReq?: SkillReqResolvers<ContextType>;
  SlayerHub?: SlayerHubResolvers<ContextType>;
  SlayerMaster?: SlayerMasterResolvers<ContextType>;
  SlayerMasters?: SlayerMastersResolvers<ContextType>;
  SlayerPointDiary?: SlayerPointDiaryResolvers<ContextType>;
  SlayerPointMaster?: SlayerPointMasterResolvers<ContextType>;
  SlayerPointMilestone?: SlayerPointMilestoneResolvers<ContextType>;
  SlayerPoints?: SlayerPointsResolvers<ContextType>;
  SlayerQuestReq?: SlayerQuestReqResolvers<ContextType>;
  SlayerReward?: SlayerRewardResolvers<ContextType>;
  SlayerRewardTask?: SlayerRewardTaskResolvers<ContextType>;
  SlayerRewards?: SlayerRewardsResolvers<ContextType>;
  SlayerTask?: SlayerTaskResolvers<ContextType>;
  SmithingBlastFurnace?: SmithingBlastFurnaceResolvers<ContextType>;
  SmithingFoundry?: SmithingFoundryResolvers<ContextType>;
  SmithingFoundryReward?: SmithingFoundryRewardResolvers<ContextType>;
  SmithingFurnaceBar?: SmithingFurnaceBarResolvers<ContextType>;
  SmithingFurnaceFees?: SmithingFurnaceFeesResolvers<ContextType>;
  SmithingFurnaceProduct?: SmithingFurnaceProductResolvers<ContextType>;
  SmithingFurnaceRate?: SmithingFurnaceRateResolvers<ContextType>;
  SmithingHub?: SmithingHubResolvers<ContextType>;
  SmithingItem?: SmithingItemResolvers<ContextType>;
  SmithingMetal?: SmithingMetalResolvers<ContextType>;
  SmithingMould?: SmithingMouldResolvers<ContextType>;
  SmithingRange?: SmithingRangeResolvers<ContextType>;
  SmithingSmithables?: SmithingSmithablesResolvers<ContextType>;
  SnapshotInfo?: SnapshotInfoResolvers<ContextType>;
  SourceMove?: SourceMoveResolvers<ContextType>;
  StrengthBattleaxe?: StrengthBattleaxeResolvers<ContextType>;
  StrengthBoost?: StrengthBoostResolvers<ContextType>;
  StrengthEffect?: StrengthEffectResolvers<ContextType>;
  StrengthHub?: StrengthHubResolvers<ContextType>;
  StrengthMaxHit?: StrengthMaxHitResolvers<ContextType>;
  StrengthMaxHitData?: StrengthMaxHitDataResolvers<ContextType>;
  StrengthPrayer?: StrengthPrayerResolvers<ContextType>;
  StrengthStyle?: StrengthStyleResolvers<ContextType>;
  TemporossActionXp?: TemporossActionXpResolvers<ContextType>;
  TemporossHarpoonXp?: TemporossHarpoonXpResolvers<ContextType>;
  TemporossPermits?: TemporossPermitsResolvers<ContextType>;
  TemporossPoints?: TemporossPointsResolvers<ContextType>;
  TemporossRate?: TemporossRateResolvers<ContextType>;
  ThievingArtefact?: ThievingArtefactResolvers<ContextType>;
  ThievingHelp?: ThievingHelpResolvers<ContextType>;
  ThievingHub?: ThievingHubResolvers<ContextType>;
  ThievingLoot?: ThievingLootResolvers<ContextType>;
  ThievingPickpocketing?: ThievingPickpocketingResolvers<ContextType>;
  ThievingPlunderRate?: ThievingPlunderRateResolvers<ContextType>;
  ThievingPlunderRoom?: ThievingPlunderRoomResolvers<ContextType>;
  ThievingPlunderUnique?: ThievingPlunderUniqueResolvers<ContextType>;
  ThievingPyramidPlunder?: ThievingPyramidPlunderResolvers<ContextType>;
  ThievingSceptreRun?: ThievingSceptreRunResolvers<ContextType>;
  ThievingStalls?: ThievingStallsResolvers<ContextType>;
  ThievingSteal?: ThievingStealResolvers<ContextType>;
  ThievingSuccessCurve?: ThievingSuccessCurveResolvers<ContextType>;
  ThievingTarget?: ThievingTargetResolvers<ContextType>;
  Tier?: TierResolvers<ContextType>;
  TimedRun?: TimedRunResolvers<ContextType>;
  ValeTotem?: ValeTotemResolvers<ContextType>;
  ValeTotemDecoration?: ValeTotemDecorationResolvers<ContextType>;
  ValeTotemReward?: ValeTotemRewardResolvers<ContextType>;
  WatchRow?: WatchRowResolvers<ContextType>;
  Watchlist?: WatchlistResolvers<ContextType>;
  WoodcuttingAxes?: WoodcuttingAxesResolvers<ContextType>;
  WoodcuttingForestry?: WoodcuttingForestryResolvers<ContextType>;
  WoodcuttingHub?: WoodcuttingHubResolvers<ContextType>;
  WoodcuttingTree?: WoodcuttingTreeResolvers<ContextType>;
  WoodcuttingTrees?: WoodcuttingTreesResolvers<ContextType>;
  XpHistory?: XpHistoryResolvers<ContextType>;
  XpPoint?: XpPointResolvers<ContextType>;
  XpReward?: XpRewardResolvers<ContextType>;
}>;

