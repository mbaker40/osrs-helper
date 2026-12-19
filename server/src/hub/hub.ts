import { GraphQLError } from 'graphql';
import { findSkill, SKILLS, type SkillDef } from '../skills/registry.js';
import type {
  ActionsSnapshot,
  CombatMethod,
  DefenceArmourSnapshot,
  DefenceMilestonesSnapshot,
  DiariesSnapshot,
  DiaryTierRow,
  GuideSnapshot,
  GuideStep,
  HubConfig,
  ItemQty,
  MethodsSnapshot,
  MoneyMakerRow,
  MoneyMakersSnapshot,
  NpcDropsSnapshot,
  BottedNpcsSnapshot,
  SkillingSnapshot,
  BottedActivitiesSnapshot,
  BotMarketHistorySnapshot,
  ShopFloorsSnapshot,
  PriceHistorySnapshot,
  QuestSnapshotRow,
  QuestsSnapshot,
  RunecraftPouchesSnapshot,
  RunecraftRiftSnapshot,
  RunecraftRunesSnapshot,
  SkillAction,
  SkillId,
  SkillReq,
  SnapshotSource,
  HunterAreasSnapshot,
  HunterBirdhousesSnapshot,
  HunterRumoursSnapshot,
  AgilityCoursesSnapshot,
  AgilitySepulchreSnapshot,
  AgilityShortcutsSnapshot,
  SmithingBlastFurnaceSnapshot,
  SmithingFoundrySnapshot,
  SmithingSmithablesSnapshot,
  CookingBurnLevelsSnapshot,
  CookingFoodSnapshot,
  FishingFishSnapshot,
  FishingSpotsSnapshot,
  FishingTemporossSnapshot,
  FiremakingLogsSnapshot,
  FiremakingShadesSnapshot,
  FiremakingWintertodtSnapshot,
  ConstructionHomesSnapshot,
  ConstructionMilestonesSnapshot,
  ConstructionPlanksSnapshot,
  GearSnapshot,
  StrengthMaxHitSnapshot,
  RangedAmmunitionSnapshot,
  PrayerBonesSnapshot,
  PrayerEnsouledSnapshot,
  PrayerPrayersSnapshot,
  MagicAlchemySnapshot,
  MagicSpellsSnapshot,
  HitpointsHealingSnapshot,
  HitpointsPlannerSnapshot,
  SlayerMastersSnapshot,
  SlayerRewardsSnapshot,
  SlayerPointsSnapshot,
  CraftingJewellerySnapshot,
  CraftingHidesSnapshot,
  CraftingGemsSnapshot,
  FletchingBowsSnapshot,
  FletchingProjectilesSnapshot,
  FletchingValeTotemsSnapshot,
  ThievingPickpocketingSnapshot,
  ThievingPlunderSnapshot,
  ThievingStallsSnapshot,
  FarmingRunSetupSnapshot,
  FarmingCropsSnapshot,
  FarmingPatchesSnapshot,
  FarmingRewardsSnapshot,
  WoodcuttingAxesSnapshot,
  WoodcuttingForestrySnapshot,
  WoodcuttingTreesSnapshot,
} from '../snapshots/types.js';

type MaybePromise<T> = T | Promise<T>;

export interface SnapshotListing {
  /** e.g. skills/mining/actions or shared/quests. */
  name: string;
  syncedAt: string;
  rows: number;
}

/**
 * How the server reads committed snapshots. Production uses snapshots/load.ts; tests inject
 * fixtures. Every loader answers null when its file has not been generated yet.
 */
export interface SnapshotLoaders {
  loadActions(skill: SkillId): MaybePromise<ActionsSnapshot | null>;
  loadHub(skill: SkillId): MaybePromise<HubConfig | null>;
  loadGuide(skill: SkillId): MaybePromise<GuideSnapshot | null>;
  loadMethods(skill: SkillId): MaybePromise<MethodsSnapshot | null>;
  loadQuests(): MaybePromise<QuestsSnapshot | null>;
  loadDiaries(): MaybePromise<DiariesSnapshot | null>;
  loadMoneyMakers(): MaybePromise<MoneyMakersSnapshot | null>;
  loadNpcDrops(): MaybePromise<NpcDropsSnapshot | null>;
  loadBottedNpcs(): MaybePromise<BottedNpcsSnapshot | null>;
  loadSkilling(): MaybePromise<SkillingSnapshot | null>;
  loadBottedActivities(): MaybePromise<BottedActivitiesSnapshot | null>;
  loadBotMarketHistory(): MaybePromise<BotMarketHistorySnapshot | null>;
  loadShopFloors(): MaybePromise<ShopFloorsSnapshot | null>;
  loadPriceHistory(): MaybePromise<PriceHistorySnapshot | null>;
  loadDefenceArmour(): MaybePromise<DefenceArmourSnapshot | null>;
  loadDefenceMilestones(): MaybePromise<DefenceMilestonesSnapshot | null>;
  loadRunecraftRunes(): MaybePromise<RunecraftRunesSnapshot | null>;
  loadRunecraftPouches(): MaybePromise<RunecraftPouchesSnapshot | null>;
  loadRunecraftRift(): MaybePromise<RunecraftRiftSnapshot | null>;
  loadWoodcuttingAxes(): MaybePromise<WoodcuttingAxesSnapshot | null>;
  loadWoodcuttingForestry(): MaybePromise<WoodcuttingForestrySnapshot | null>;
  loadWoodcuttingTrees(): MaybePromise<WoodcuttingTreesSnapshot | null>;
  loadHunterRumours(): MaybePromise<HunterRumoursSnapshot | null>;
  loadHunterBirdhouses(): MaybePromise<HunterBirdhousesSnapshot | null>;
  loadHunterAreas(): MaybePromise<HunterAreasSnapshot | null>;
  loadAgilityCourses(): MaybePromise<AgilityCoursesSnapshot | null>;
  loadAgilityShortcuts(): MaybePromise<AgilityShortcutsSnapshot | null>;
  loadAgilitySepulchre(): MaybePromise<AgilitySepulchreSnapshot | null>;
  loadSmithingBlastFurnace(): MaybePromise<SmithingBlastFurnaceSnapshot | null>;
  loadSmithingFoundry(): MaybePromise<SmithingFoundrySnapshot | null>;
  loadSmithingSmithables(): MaybePromise<SmithingSmithablesSnapshot | null>;
  loadCookingBurnLevels(): MaybePromise<CookingBurnLevelsSnapshot | null>;
  loadCookingFood(): MaybePromise<CookingFoodSnapshot | null>;
  loadFishingSpots(): MaybePromise<FishingSpotsSnapshot | null>;
  loadFishingTempoross(): MaybePromise<FishingTemporossSnapshot | null>;
  loadFishingFish(): MaybePromise<FishingFishSnapshot | null>;
  loadFiremakingWintertodt(): MaybePromise<FiremakingWintertodtSnapshot | null>;
  loadFiremakingShades(): MaybePromise<FiremakingShadesSnapshot | null>;
  loadFiremakingLogs(): MaybePromise<FiremakingLogsSnapshot | null>;
  loadConstructionHomes(): MaybePromise<ConstructionHomesSnapshot | null>;
  loadConstructionMilestones(): MaybePromise<ConstructionMilestonesSnapshot | null>;
  loadConstructionPlanks(): MaybePromise<ConstructionPlanksSnapshot | null>;
  loadStrengthMaxHit(): MaybePromise<StrengthMaxHitSnapshot | null>;
  loadGear(): MaybePromise<GearSnapshot | null>;
  loadRangedAmmunition(): MaybePromise<RangedAmmunitionSnapshot | null>;
  loadPrayerBones(): MaybePromise<PrayerBonesSnapshot | null>;
  loadPrayerPrayers(): MaybePromise<PrayerPrayersSnapshot | null>;
  loadPrayerEnsouled(): MaybePromise<PrayerEnsouledSnapshot | null>;
  loadMagicSpells(): MaybePromise<MagicSpellsSnapshot | null>;
  loadMagicAlchemy(): MaybePromise<MagicAlchemySnapshot | null>;
  loadHitpointsPlanner(): MaybePromise<HitpointsPlannerSnapshot | null>;
  loadHitpointsHealing(): MaybePromise<HitpointsHealingSnapshot | null>;
  loadSlayerMasters(): MaybePromise<SlayerMastersSnapshot | null>;
  loadSlayerRewards(): MaybePromise<SlayerRewardsSnapshot | null>;
  loadSlayerPoints(): MaybePromise<SlayerPointsSnapshot | null>;
  loadCraftingJewellery(): MaybePromise<CraftingJewellerySnapshot | null>;
  loadCraftingHides(): MaybePromise<CraftingHidesSnapshot | null>;
  loadCraftingGems(): MaybePromise<CraftingGemsSnapshot | null>;
  loadFletchingBows(): MaybePromise<FletchingBowsSnapshot | null>;
  loadFletchingProjectiles(): MaybePromise<FletchingProjectilesSnapshot | null>;
  loadFletchingValeTotems(): MaybePromise<FletchingValeTotemsSnapshot | null>;
  loadThievingPickpocketing(): MaybePromise<ThievingPickpocketingSnapshot | null>;
  loadThievingStalls(): MaybePromise<ThievingStallsSnapshot | null>;
  loadThievingPlunder(): MaybePromise<ThievingPlunderSnapshot | null>;
  loadFarmingRunSetup(): MaybePromise<FarmingRunSetupSnapshot | null>;
  loadFarmingCrops(): MaybePromise<FarmingCropsSnapshot | null>;
  loadFarmingPatches(): MaybePromise<FarmingPatchesSnapshot | null>;
  loadFarmingRewards(): MaybePromise<FarmingRewardsSnapshot | null>;
  listSnapshots(): MaybePromise<SnapshotListing[]>;
}

/* ---------- output shapes (mirror schema.graphql) ---------- */

export interface SkillInfo {
  id: SkillId;
  name: string;
  category: SkillDef['category'];
  members: boolean;
  icon: string;
  hasHub: boolean;
}

export interface DataSource {
  label: string;
  url: string;
}

/** A snapshot action plus its wiki link. netCost and gpPerXp are resolved from live prices. */
export interface SkillActionModel {
  id: string;
  name: string;
  category: string;
  level: number;
  xp: number | null;
  members: boolean;
  ticks: number | null;
  inputs: ItemQty[];
  outputs: ItemQty[];
  tools: string[];
  facilities: string[];
  otherSkills: SkillReq[];
  wikiUrl: string;
}

export interface GuideModel {
  writtenAt: string;
  fast: GuideStep[];
  afk: GuideStep[];
  profit: GuideStep[];
  /** Tick-manipulation bands; may have gaps, empty when none. */
  tick: GuideStep[];
}

export type Attention = 'AFK' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface CombatMethodModel extends Omit<CombatMethod, 'attention'> {
  attention: Attention;
}

export interface QuestInfo extends Omit<QuestSnapshotRow, 'wikiPage'> {
  wikiUrl: string;
}

export interface DiaryTierModel {
  id: string;
  area: string;
  tier: string;
  wikiUrl: string;
  skillReqs: { skill: SkillId; level: number }[];
  questReqs: string[];
}

/** Keeps wikiGpPerHour so gpPerHour/live can fall back to it when live prices are missing. */
export interface MoneyMakerModel extends Omit<MoneyMakerRow, 'wikiPage'> {
  wikiUrl: string;
}

export interface SkillHub {
  skill: SkillInfo;
  variant: 'STANDARD' | 'COMBAT';
  uniqueTabs: { id: string; label: string }[];
  wikiTrainingUrl: string;
  actions: SkillActionModel[];
  guide: GuideModel | null;
  combatMethods: CombatMethodModel[];
  quests: QuestInfo[];
  diaries: DiaryTierModel[];
  moneyMakers: MoneyMakerModel[];
  syncedAt: string | null;
  sources: DataSource[];
}

/* ---------- mapping ---------- */

/** `https://oldschool.runescape.wiki/w/<Page_with_underscores>`, URI-encoded, `#section` kept. */
export function wikiUrl(page: string): string {
  const [title = '', ...rest] = page.trim().split('#');
  const enc = (s: string) =>
    encodeURIComponent(s.trim().replace(/ /g, '_')).replace(/%2F/g, '/').replace(/%3A/g, ':');
  const fragment = rest.join('#');
  return `https://oldschool.runescape.wiki/w/${enc(title)}${fragment ? `#${enc(fragment)}` : ''}`;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Stable id for saved ticks, e.g. "ardougne-hard", "kourend-kebos-elite". */
export const diaryTierId = (area: string, tier: string) => `${slug(area)}-${tier.toLowerCase()}`;

const ATTENTION: Record<CombatMethod['attention'], Attention> = {
  afk: 'AFK',
  low: 'LOW',
  medium: 'MEDIUM',
  high: 'HIGH',
};

export const toCombatMethod = (m: CombatMethod): CombatMethodModel => ({
  ...m,
  attention: ATTENTION[m.attention] ?? 'MEDIUM',
});

const toAction = (a: SkillAction): SkillActionModel => ({
  id: a.id,
  name: a.name,
  category: a.category,
  level: a.level,
  xp: a.xp,
  members: a.members,
  ticks: a.ticks,
  inputs: a.inputs,
  outputs: a.outputs,
  tools: a.tools,
  facilities: a.facilities,
  otherSkills: a.otherSkills,
  wikiUrl: wikiUrl(a.wikiPage),
});

const toQuest = ({ wikiPage, ...q }: QuestSnapshotRow): QuestInfo => ({
  ...q,
  wikiUrl: wikiUrl(wikiPage),
});

const toDiary = (d: DiaryTierRow): DiaryTierModel => ({
  id: diaryTierId(d.area, d.tier),
  area: d.area,
  tier: d.tier,
  wikiUrl: wikiUrl(d.wikiPage),
  skillReqs: d.skillReqs,
  questReqs: d.questReqs,
});

export const toMoneyMaker = ({ wikiPage, ...m }: MoneyMakerRow): MoneyMakerModel => ({
  ...m,
  wikiUrl: wikiUrl(wikiPage),
});

export const toGuide = (g: GuideSnapshot): GuideModel => ({
  writtenAt: g.writtenAt,
  fast: g.tracks.fast ?? [],
  afk: g.tracks.afk ?? [],
  profit: g.tracks.profit ?? [],
  tick: g.tracks.tick ?? [],
});

const needs = (reqs: { skill: SkillId }[], skill: SkillId) => reqs.some((r) => r.skill === skill);

/* ---------- queries ---------- */

/** Unknown ids are the caller's mistake, not a missing hub. */
export function requireSkill(id: string): SkillDef {
  const def = findSkill(id);
  if (!def) {
    throw new GraphQLError(`"${id}" is not an OSRS skill.`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }
  return def;
}

export const info = (def: SkillDef, hasHub: boolean): SkillInfo => ({
  id: def.id,
  name: def.name,
  category: def.category,
  members: def.members,
  icon: def.icon,
  hasHub,
});

/** The 24 skills in skill-tab order. hasHub is true once a hub.json exists for the skill. */
export async function listSkills(loaders: SnapshotLoaders): Promise<SkillInfo[]> {
  return Promise.all(SKILLS.map(async (def) => info(def, (await loaders.loadHub(def.id)) != null)));
}

export async function allQuests(loaders: SnapshotLoaders): Promise<QuestInfo[]> {
  return ((await loaders.loadQuests())?.quests ?? []).map(toQuest);
}

export async function allDiaries(loaders: SnapshotLoaders): Promise<DiaryTierModel[]> {
  return ((await loaders.loadDiaries())?.tiers ?? []).map(toDiary);
}

function dedupe(sources: DataSource[]): DataSource[] {
  const seen = new Set<string>();
  return sources.filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)));
}

/**
 * Whether a wiki money-making guide belongs on a skill's hub. A level listed in a guide's
 * requirements is not enough: Chambers of Xeric lists Mining 80 but is not a Mining method.
 * - A guide the wiki files under skills (`skillcategory`) belongs to exactly those skills.
 * - A guide filed under none belongs only to combat hubs, when it is a combat guide that
 *   requires the skill.
 */
export function moneyMakerBelongs(
  m: Pick<MoneyMakerRow, 'skills' | 'category' | 'skillReqs'>,
  skill: SkillId,
  combatHub: boolean,
): boolean {
  if (m.skills?.length) return m.skills.includes(skill);
  return combatHub && (m.category ?? '').startsWith('Combat') && needs(m.skillReqs, skill);
}

/**
 * Everything a hub shows that does not depend on the player. A skill with no generated hub
 * still answers, with whatever snapshots exist and empty lists for the rest.
 */
export async function buildSkillHub(skillId: string, loaders: SnapshotLoaders): Promise<SkillHub> {
  const def = requireSkill(skillId);
  const skill = def.id;
  const [hub, actions, guide, methods, quests, diaries, makers] = await Promise.all([
    loaders.loadHub(skill),
    loaders.loadActions(skill),
    loaders.loadGuide(skill),
    loaders.loadMethods(skill),
    loaders.loadQuests(),
    loaders.loadDiaries(),
    loaders.loadMoneyMakers(),
  ]);

  const combat = (hub?.variant ?? def.defaultVariant) === 'combat';
  // Combat hubs show the researched method table; the schema promises no actions for them.
  const actionRows = combat ? null : actions;
  const trainingPage = hub?.wikiTrainingPage || `${def.name} training`;
  const hubQuests = (quests?.quests ?? []).filter(
    (q) => needs(q.skillReqs, skill) || needs(q.xpRewards, skill),
  );
  const hubDiaries = (diaries?.tiers ?? []).filter((d) => needs(d.skillReqs, skill));
  const hubMakers = (makers?.guides ?? []).filter((m) =>
    moneyMakerBelongs(m, skill, def.category === 'COMBAT'),
  );

  const shared = (rows: unknown[], sources: SnapshotSource[] | undefined) =>
    rows.length ? (sources ?? []) : [];

  return {
    skill: info(def, hub != null),
    variant: combat ? 'COMBAT' : 'STANDARD',
    uniqueTabs: hub?.uniqueTabs ?? [],
    wikiTrainingUrl: wikiUrl(trainingPage),
    actions: (actionRows?.actions ?? []).map(toAction),
    guide: guide ? toGuide(guide) : null,
    combatMethods: (methods?.methods ?? []).map(toCombatMethod),
    quests: hubQuests.map(toQuest),
    diaries: hubDiaries.map(toDiary),
    moneyMakers: hubMakers.map(toMoneyMaker),
    syncedAt: actionRows?.syncedAt ?? null,
    sources: dedupe([
      { label: `OSRS Wiki: ${trainingPage}`, url: wikiUrl(trainingPage) },
      ...(actionRows?.sources ?? []),
      ...shared(hubQuests, quests?.sources),
      ...shared(hubDiaries, diaries?.sources),
      ...shared(hubMakers, makers?.sources),
    ]),
  };
}

/* ---------- data info ---------- */

export const DATA_SOURCES: DataSource[] = [
  {
    label: 'Old School RuneScape Wiki (text and data, CC BY-NC-SA 3.0)',
    url: 'https://oldschool.runescape.wiki/',
  },
  {
    label: 'CC BY-NC-SA 3.0 licence',
    url: 'https://creativecommons.org/licenses/by-nc-sa/3.0/',
  },
  {
    label: 'Official OSRS Hiscores (Jagex)',
    url: 'https://secure.runescape.com/m=hiscore_oldschool/overall',
  },
  {
    label: 'OSRS Wiki real-time prices API',
    url: 'https://oldschool.runescape.wiki/w/RuneScape:Real-time_Prices',
  },
  { label: 'Wise Old Man (efficiency rates and XP history)', url: 'https://wiseoldman.net/' },
  {
    label: 'Jagex Old School news feed (dated events on the Price jumps page)',
    url: 'https://secure.runescape.com/m=news/archive?oldschool=1',
  },
  {
    label: 'Weird Gloop exchange API (Grand Exchange guide-price history)',
    url: 'https://api.weirdgloop.org/#/exchange',
  },
];

export const DATA_NOTES: string[] = [
  'Actions, quests, achievement diaries and money makers are snapshots of the Old School RuneScape Wiki, used under CC BY-NC-SA 3.0. They change only when a sync is run.',
  'Training guides and combat methods are researched editorial data. A sync never overwrites them, and rates marked as estimates are rough guides.',
  'Levels, XP and activity scores come live from the official Hiscores, which update when a player logs out. Lookups are cached for five minutes.',
  'Prices come live from the OSRS Wiki real-time prices API (RuneLite trade data), cached for one minute. Costs buy inputs at the instant-buy price and sell outputs at the instant-sell price.',
  'Efficiency rates and XP history come from Wise Old Man. XP history only exists for players Wise Old Man already tracks.',
  'Old School RuneScape is a trademark of Jagex Ltd. This tool is not affiliated with or endorsed by Jagex.',
];
