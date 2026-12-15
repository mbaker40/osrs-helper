import type { GraphQLResolveInfo } from 'graphql';
import type { Context } from '../context.js';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

/** Quests, diaries and other non-Sailing unlocks that gate Sailing content. */
export type AccountInput = {
  animalMagnetism?: InputMaybe<Scalars['Boolean']['input']>;
  childrenOfTheSun?: InputMaybe<Scalars['Boolean']['input']>;
  corsairCurse?: InputMaybe<Scalars['Boolean']['input']>;
  dragonSlayerI?: InputMaybe<Scalars['Boolean']['input']>;
  fremennikExiles?: InputMaybe<Scalars['Boolean']['input']>;
  fremennikTrials?: InputMaybe<Scalars['Boolean']['input']>;
  hardFremennikDiary?: InputMaybe<Scalars['Boolean']['input']>;
  inAidOfTheMyreque?: InputMaybe<Scalars['Boolean']['input']>;
  lunarDiplomacy?: InputMaybe<Scalars['Boolean']['input']>;
  makingFriendsWithMyArm?: InputMaybe<Scalars['Boolean']['input']>;
  regicide?: InputMaybe<Scalars['Boolean']['input']>;
  restlessGhost?: InputMaybe<Scalars['Boolean']['input']>;
  rfdPiratePete?: InputMaybe<Scalars['Boolean']['input']>;
  royalTrouble?: InputMaybe<Scalars['Boolean']['input']>;
  songOfTheElves?: InputMaybe<Scalars['Boolean']['input']>;
  swanSong?: InputMaybe<Scalars['Boolean']['input']>;
  temporossSubdues?: InputMaybe<Scalars['Int']['input']>;
  touristTrap?: InputMaybe<Scalars['Boolean']['input']>;
};

export type Action = {
  __typename?: 'Action';
  /** Id to tick off when done (may differ from id). */
  checkId?: Maybe<Scalars['String']['output']>;
  detail: Scalars['String']['output'];
  id: Scalars['String']['output'];
  kind: Scalars['String']['output'];
  /** Short bullets on how to do it and where to go. */
  steps: Array<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  /** OSRS Wiki search for this task. */
  wikiUrl?: Maybe<Scalars['String']['output']>;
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

export type Breakpoint = {
  __typename?: 'Breakpoint';
  changes: Array<Scalars['String']['output']>;
  level: Scalars['Int']['output'];
};

export type CheckItem = {
  __typename?: 'CheckItem';
  detail: Scalars['String']['output'];
  done: Scalars['Boolean']['output'];
  id: Scalars['String']['output'];
  label: Scalars['String']['output'];
};

export type ChecklistGroup = {
  __typename?: 'ChecklistGroup';
  items: Array<CheckItem>;
  title: Scalars['String']['output'];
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
  lastChecked: Scalars['String']['output'];
  notes: Array<Scalars['String']['output']>;
  sources: Array<Scalars['String']['output']>;
};

export type Hiscores = {
  __typename?: 'Hiscores';
  fetchedAt: Scalars['String']['output'];
  /** Null if the Hiscores don't list Sailing for this player. */
  sailing?: Maybe<Skill>;
  skills: Array<Skill>;
  username: Scalars['String']['output'];
};

export type ItemPrice = {
  __typename?: 'ItemPrice';
  /** Latest instant-buy price. */
  high?: Maybe<Scalars['Int']['output']>;
  /** Unix seconds of the latest instant-buy trade. */
  highTime?: Maybe<Scalars['Int']['output']>;
  itemId: Scalars['Int']['output'];
  /** Latest instant-sell price. */
  low?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
};

export type Loadout = {
  __typename?: 'Loadout';
  activity: Scalars['String']['output'];
  items: Array<Scalars['String']['output']>;
};

export type Material = {
  __typename?: 'Material';
  item: Scalars['String']['output'];
  price?: Maybe<ItemPrice>;
  quantity: Scalars['Int']['output'];
};

export type Method = {
  __typename?: 'Method';
  /** Why this method can't be done yet, if something is missing. */
  blockedBy: Array<Scalars['String']['output']>;
  detail: Scalars['String']['output'];
  /** True when the rate is a rough estimate rather than a wiki figure. */
  estimated: Scalars['Boolean']['output'];
  /** The method to do instead while blocked. */
  fallback?: Maybe<Scalars['String']['output']>;
  kind: Scalars['String']['output'];
  /** Human-readable XP rate, for example "~20–24k/hr". */
  rate: Scalars['String']['output'];
  title: Scalars['String']['output'];
  /** High end of the XP/hr estimate, if numeric. */
  xpPerHourHigh?: Maybe<Scalars['Int']['output']>;
  /** Low end of the XP/hr estimate, if numeric. */
  xpPerHourLow?: Maybe<Scalars['Int']['output']>;
};

export type Plan = {
  __typename?: 'Plan';
  active: Method;
  boatSlots: Scalars['Int']['output'];
  boats: Array<Boat>;
  checklist: Array<ChecklistGroup>;
  crew: CrewPlan;
  /** Charting, courier, bounty and trawling options at this level. */
  extras: Array<Method>;
  fullAfk: Method;
  level: Scalars['Int']['output'];
  loadouts: Array<Loadout>;
  nextActions: Array<Action>;
  portTaskSlots: Scalars['Int']['output'];
  quests: Array<Quest>;
  semiAfk: Method;
  shopping: ShoppingList;
  unlocksNow: Array<Scalars['String']['output']>;
  waters: Array<Water>;
  xpGoal: XpGoal;
};

export type PlanInput = {
  account: AccountInput;
  construction: Scalars['Int']['input'];
  /** Ids of everything ticked off in the browser (upgrades, quests, pickups, crew). */
  done: Array<Scalars['String']['input']>;
  fishing: Scalars['Int']['input'];
  /** Target level for the XP-to-goal estimate. Defaults to the next breakpoint. */
  goalLevel?: InputMaybe<Scalars['Int']['input']>;
  /** How many levels ahead the shopping list looks. Defaults to 10. */
  lookahead?: InputMaybe<Scalars['Int']['input']>;
  magic?: InputMaybe<Scalars['Int']['input']>;
  sailing: Scalars['Int']['input'];
  /** Exact Sailing XP, if known (from the Hiscores or typed in). */
  sailingXp?: InputMaybe<Scalars['Int']['input']>;
};

/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 */
export type Query = {
  __typename?: 'Query';
  /** Levels where the recommended method, boats, crew slots or quests change. */
  breakpoints: Array<Breakpoint>;
  /** When the hand-maintained data was last checked, and where it came from. */
  dataInfo: DataInfo;
  /** Levels and XP for every skill from the official OSRS Hiscores. */
  hiscores: Hiscores;
  /** Everything the planner shows for one account at one Sailing level. */
  plan: Plan;
  /** Latest Grand Exchange prices (OSRS Wiki prices API) for the given item names. */
  prices: Array<ItemPrice>;
  /** Sailing recipes found in the OSRS Wiki's structured data (for debugging the wiki source). */
  wikiRecipes: Array<WikiRecipe>;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 */
export type QueryBreakpointsArgs = {
  input: PlanInput;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 */
export type QueryHiscoresArgs = {
  username: Scalars['String']['input'];
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 */
export type QueryPlanArgs = {
  input: PlanInput;
};


/**
 * osrs-helper GraphQL schema. This file is the single source of truth: `pnpm codegen`
 * generates server resolver types and client operation types from it.
 */
export type QueryPricesArgs = {
  itemNames: Array<Scalars['String']['input']>;
};

export type Quest = {
  __typename?: 'Quest';
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  notes: Scalars['String']['output'];
  status: Scalars['String']['output'];
  xp: Scalars['Int']['output'];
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

export type Skill = {
  __typename?: 'Skill';
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Null when the player is unranked in this skill. */
  rank?: Maybe<Scalars['Int']['output']>;
  /** Float, not Int: Overall XP can pass GraphQL's 32-bit Int limit. */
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

export type Water = {
  __typename?: 'Water';
  /** Which of your boats can enter, from your ticks. */
  boatsProtected: Array<Scalars['String']['output']>;
  level: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  protection: Scalars['String']['output'];
  unlockable: Scalars['Boolean']['output'];
  where: Scalars['String']['output'];
};

export type WikiRecipe = {
  __typename?: 'WikiRecipe';
  /** raft, skiff or sloop when the wiki has a separate recipe per boat. */
  boat?: Maybe<Scalars['String']['output']>;
  constructionLevel?: Maybe<Scalars['Int']['output']>;
  materials: Array<Material>;
  output?: Maybe<Scalars['String']['output']>;
  pageName: Scalars['String']['output'];
  sailingLevel?: Maybe<Scalars['Int']['output']>;
};

export type XpGoal = {
  __typename?: 'XpGoal';
  activeHours?: Maybe<Scalars['Float']['output']>;
  activeTitle: Scalars['String']['output'];
  currentLevel: Scalars['Int']['output'];
  currentXp: Scalars['Int']['output'];
  goalLevel: Scalars['Int']['output'];
  goalXp: Scalars['Int']['output'];
  remaining: Scalars['Int']['output'];
  semiAfkHours?: Maybe<Scalars['Float']['output']>;
  semiAfkTitle: Scalars['String']['output'];
  /** True when currentXp is the minimum for the level rather than an exact figure. */
  xpIsEstimate: Scalars['Boolean']['output'];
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
  Action: ResolverTypeWrapper<Action>;
  Boat: ResolverTypeWrapper<Boat>;
  BoatPart: ResolverTypeWrapper<BoatPart>;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  Breakpoint: ResolverTypeWrapper<Breakpoint>;
  CheckItem: ResolverTypeWrapper<CheckItem>;
  ChecklistGroup: ResolverTypeWrapper<ChecklistGroup>;
  CrewAssignment: ResolverTypeWrapper<CrewAssignment>;
  CrewPlan: ResolverTypeWrapper<CrewPlan>;
  Crewmate: ResolverTypeWrapper<Crewmate>;
  DataInfo: ResolverTypeWrapper<DataInfo>;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  Hiscores: ResolverTypeWrapper<Hiscores>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  ItemPrice: ResolverTypeWrapper<ItemPrice>;
  Loadout: ResolverTypeWrapper<Loadout>;
  Material: ResolverTypeWrapper<Material>;
  Method: ResolverTypeWrapper<Method>;
  Plan: ResolverTypeWrapper<Plan>;
  PlanInput: PlanInput;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  Quest: ResolverTypeWrapper<Quest>;
  ShoppingLine: ResolverTypeWrapper<ShoppingLine>;
  ShoppingList: ResolverTypeWrapper<ShoppingList>;
  ShoppingUpgrade: ResolverTypeWrapper<ShoppingUpgrade>;
  Skill: ResolverTypeWrapper<Skill>;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  Tier: ResolverTypeWrapper<Tier>;
  Water: ResolverTypeWrapper<Water>;
  WikiRecipe: ResolverTypeWrapper<WikiRecipe>;
  XpGoal: ResolverTypeWrapper<XpGoal>;
}>;

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = ResolversObject<{
  AccountInput: AccountInput;
  Action: Action;
  Boat: Boat;
  BoatPart: BoatPart;
  Boolean: Scalars['Boolean']['output'];
  Breakpoint: Breakpoint;
  CheckItem: CheckItem;
  ChecklistGroup: ChecklistGroup;
  CrewAssignment: CrewAssignment;
  CrewPlan: CrewPlan;
  Crewmate: Crewmate;
  DataInfo: DataInfo;
  Float: Scalars['Float']['output'];
  Hiscores: Hiscores;
  Int: Scalars['Int']['output'];
  ItemPrice: ItemPrice;
  Loadout: Loadout;
  Material: Material;
  Method: Method;
  Plan: Plan;
  PlanInput: PlanInput;
  Query: Record<PropertyKey, never>;
  Quest: Quest;
  ShoppingLine: ShoppingLine;
  ShoppingList: ShoppingList;
  ShoppingUpgrade: ShoppingUpgrade;
  Skill: Skill;
  String: Scalars['String']['output'];
  Tier: Tier;
  Water: Water;
  WikiRecipe: WikiRecipe;
  XpGoal: XpGoal;
}>;

export type ActionResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Action'] = ResolversParentTypes['Action']> = ResolversObject<{
  checkId?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  detail?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  steps?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  wikiUrl?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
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

export type BreakpointResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Breakpoint'] = ResolversParentTypes['Breakpoint']> = ResolversObject<{
  changes?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type CheckItemResolvers<ContextType = Context, ParentType extends ResolversParentTypes['CheckItem'] = ResolversParentTypes['CheckItem']> = ResolversObject<{
  detail?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  done?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  label?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ChecklistGroupResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ChecklistGroup'] = ResolversParentTypes['ChecklistGroup']> = ResolversObject<{
  items?: Resolver<Array<ResolversTypes['CheckItem']>, ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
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
  lastChecked?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  notes?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  sources?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type HiscoresResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Hiscores'] = ResolversParentTypes['Hiscores']> = ResolversObject<{
  fetchedAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  sailing?: Resolver<Maybe<ResolversTypes['Skill']>, ParentType, ContextType>;
  skills?: Resolver<Array<ResolversTypes['Skill']>, ParentType, ContextType>;
  username?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ItemPriceResolvers<ContextType = Context, ParentType extends ResolversParentTypes['ItemPrice'] = ResolversParentTypes['ItemPrice']> = ResolversObject<{
  high?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  highTime?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  itemId?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  low?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type LoadoutResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Loadout'] = ResolversParentTypes['Loadout']> = ResolversObject<{
  activity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type MaterialResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Material'] = ResolversParentTypes['Material']> = ResolversObject<{
  item?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  price?: Resolver<Maybe<ResolversTypes['ItemPrice']>, ParentType, ContextType>;
  quantity?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type MethodResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Method'] = ResolversParentTypes['Method']> = ResolversObject<{
  blockedBy?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  detail?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estimated?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  fallback?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rate?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  title?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpPerHourHigh?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  xpPerHourLow?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type PlanResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Plan'] = ResolversParentTypes['Plan']> = ResolversObject<{
  active?: Resolver<ResolversTypes['Method'], ParentType, ContextType>;
  boatSlots?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  boats?: Resolver<Array<ResolversTypes['Boat']>, ParentType, ContextType>;
  checklist?: Resolver<Array<ResolversTypes['ChecklistGroup']>, ParentType, ContextType>;
  crew?: Resolver<ResolversTypes['CrewPlan'], ParentType, ContextType>;
  extras?: Resolver<Array<ResolversTypes['Method']>, ParentType, ContextType>;
  fullAfk?: Resolver<ResolversTypes['Method'], ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  loadouts?: Resolver<Array<ResolversTypes['Loadout']>, ParentType, ContextType>;
  nextActions?: Resolver<Array<ResolversTypes['Action']>, ParentType, ContextType>;
  portTaskSlots?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  quests?: Resolver<Array<ResolversTypes['Quest']>, ParentType, ContextType>;
  semiAfk?: Resolver<ResolversTypes['Method'], ParentType, ContextType>;
  shopping?: Resolver<ResolversTypes['ShoppingList'], ParentType, ContextType>;
  unlocksNow?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  waters?: Resolver<Array<ResolversTypes['Water']>, ParentType, ContextType>;
  xpGoal?: Resolver<ResolversTypes['XpGoal'], ParentType, ContextType>;
}>;

export type QueryResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = ResolversObject<{
  breakpoints?: Resolver<Array<ResolversTypes['Breakpoint']>, ParentType, ContextType, RequireFields<QueryBreakpointsArgs, 'input'>>;
  dataInfo?: Resolver<ResolversTypes['DataInfo'], ParentType, ContextType>;
  hiscores?: Resolver<ResolversTypes['Hiscores'], ParentType, ContextType, RequireFields<QueryHiscoresArgs, 'username'>>;
  plan?: Resolver<ResolversTypes['Plan'], ParentType, ContextType, RequireFields<QueryPlanArgs, 'input'>>;
  prices?: Resolver<Array<ResolversTypes['ItemPrice']>, ParentType, ContextType, RequireFields<QueryPricesArgs, 'itemNames'>>;
  wikiRecipes?: Resolver<Array<ResolversTypes['WikiRecipe']>, ParentType, ContextType>;
}>;

export type QuestResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Quest'] = ResolversParentTypes['Quest']> = ResolversObject<{
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  notes?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  status?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xp?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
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

export type SkillResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Skill'] = ResolversParentTypes['Skill']> = ResolversObject<{
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rank?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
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

export type WaterResolvers<ContextType = Context, ParentType extends ResolversParentTypes['Water'] = ResolversParentTypes['Water']> = ResolversObject<{
  boatsProtected?: Resolver<Array<ResolversTypes['String']>, ParentType, ContextType>;
  level?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  protection?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  unlockable?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  where?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type WikiRecipeResolvers<ContextType = Context, ParentType extends ResolversParentTypes['WikiRecipe'] = ResolversParentTypes['WikiRecipe']> = ResolversObject<{
  boat?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  constructionLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  materials?: Resolver<Array<ResolversTypes['Material']>, ParentType, ContextType>;
  output?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  pageName?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  sailingLevel?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
}>;

export type XpGoalResolvers<ContextType = Context, ParentType extends ResolversParentTypes['XpGoal'] = ResolversParentTypes['XpGoal']> = ResolversObject<{
  activeHours?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  activeTitle?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  currentLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  currentXp?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  goalLevel?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  goalXp?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  remaining?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  semiAfkHours?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  semiAfkTitle?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  xpIsEstimate?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
}>;

export type Resolvers<ContextType = Context> = ResolversObject<{
  Action?: ActionResolvers<ContextType>;
  Boat?: BoatResolvers<ContextType>;
  BoatPart?: BoatPartResolvers<ContextType>;
  Breakpoint?: BreakpointResolvers<ContextType>;
  CheckItem?: CheckItemResolvers<ContextType>;
  ChecklistGroup?: ChecklistGroupResolvers<ContextType>;
  CrewAssignment?: CrewAssignmentResolvers<ContextType>;
  CrewPlan?: CrewPlanResolvers<ContextType>;
  Crewmate?: CrewmateResolvers<ContextType>;
  DataInfo?: DataInfoResolvers<ContextType>;
  Hiscores?: HiscoresResolvers<ContextType>;
  ItemPrice?: ItemPriceResolvers<ContextType>;
  Loadout?: LoadoutResolvers<ContextType>;
  Material?: MaterialResolvers<ContextType>;
  Method?: MethodResolvers<ContextType>;
  Plan?: PlanResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  Quest?: QuestResolvers<ContextType>;
  ShoppingLine?: ShoppingLineResolvers<ContextType>;
  ShoppingList?: ShoppingListResolvers<ContextType>;
  ShoppingUpgrade?: ShoppingUpgradeResolvers<ContextType>;
  Skill?: SkillResolvers<ContextType>;
  Tier?: TierResolvers<ContextType>;
  Water?: WaterResolvers<ContextType>;
  WikiRecipe?: WikiRecipeResolvers<ContextType>;
  XpGoal?: XpGoalResolvers<ContextType>;
}>;

