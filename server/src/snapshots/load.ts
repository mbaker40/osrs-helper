/**
 * Typed, cached readers for the committed JSON snapshots under server/data/. Files are read
 * once per process; restart the server after running a sync. Missing per-skill files are null,
 * missing shared files are empty snapshots.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  type AgilityCoursesSnapshot,
  type AgilitySepulchreSnapshot,
  type AgilityShortcutsSnapshot,
  type SmithingBlastFurnaceSnapshot,
  type SmithingFoundrySnapshot,
  type SmithingSmithablesSnapshot,
  type FishingFishSnapshot,
  type FishingSpotsSnapshot,
  type FishingTemporossSnapshot,
  type FiremakingLogsSnapshot,
  type FiremakingShadesSnapshot,
  type FiremakingWintertodtSnapshot,
  type ConstructionHomesSnapshot,
  type ConstructionMilestonesSnapshot,
  type ConstructionPlanksSnapshot,
  type GearSnapshot,
  type StrengthMaxHitSnapshot,
  type RangedAmmunitionSnapshot,
  type PrayerBonesSnapshot,
  type PrayerEnsouledSnapshot,
  type PrayerPrayersSnapshot,
  type MagicAlchemySnapshot,
  type MagicSpellsSnapshot,
  type HitpointsHealingSnapshot,
  type HitpointsPlannerSnapshot,
  type SlayerMastersSnapshot,
  type SlayerRewardsSnapshot,
  type SlayerPointsSnapshot,
  type CraftingJewellerySnapshot,
  type CraftingHidesSnapshot,
  type CraftingGemsSnapshot,
  type FletchingBowsSnapshot,
  type FletchingProjectilesSnapshot,
  type FletchingValeTotemsSnapshot,
  type ThievingPickpocketingSnapshot,
  type ThievingPlunderSnapshot,
  type ThievingStallsSnapshot,
  type FarmingRunSetupSnapshot,
  type FarmingCropsSnapshot,
  type FarmingPatchesSnapshot,
  type FarmingRewardsSnapshot,
  SKILL_IDS,
  type ActionsSnapshot,
  type CookingBurnLevelsSnapshot,
  type CookingFoodSnapshot,
  type DefenceArmourSnapshot,
  type DefenceMilestonesSnapshot,
  type DiariesSnapshot,
  type GuideSnapshot,
  type HubConfig,
  type MethodsSnapshot,
  type MoneyMakersSnapshot,
  type NpcDropsSnapshot,
  type SkillingSnapshot,
  type BottedActivitiesSnapshot,
  type BotMarketHistorySnapshot,
  type ShopFloorsSnapshot,
  type PriceHistorySnapshot,
  type BottedNpcsSnapshot,
  type HunterAreasSnapshot,
  type HunterBirdhousesSnapshot,
  type HunterRumoursSnapshot,
  type QuestsSnapshot,
  type RunecraftPouchesSnapshot,
  type RunecraftRiftSnapshot,
  type RunecraftRunesSnapshot,
  type SkillId,
  type WoodcuttingAxesSnapshot,
  type WoodcuttingForestrySnapshot,
  type WoodcuttingTreesSnapshot,
} from './types.js';

const DATA_DIR = new URL('../../data/', import.meta.url);
const cache = new Map<string, unknown>();

function read<T>(relativePath: string): T | null {
  if (cache.has(relativePath)) return cache.get(relativePath) as T | null;
  const path = fileURLToPath(new URL(relativePath, DATA_DIR));
  const value = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : null;
  cache.set(relativePath, value);
  return value;
}

/** Forgets everything read so far (tests, or after a sync in a long-running process). */
export function clearSnapshotCache(): void {
  cache.clear();
}

export function loadActions(skill: SkillId): ActionsSnapshot | null {
  return read<ActionsSnapshot>(`skills/${skill}/actions.json`);
}

export function loadHub(skill: SkillId): HubConfig | null {
  return read<HubConfig>(`skills/${skill}/hub.json`);
}

export function loadGuide(skill: SkillId): GuideSnapshot | null {
  return read<GuideSnapshot>(`skills/${skill}/guide.json`);
}

export function loadMethods(skill: SkillId): MethodsSnapshot | null {
  return read<MethodsSnapshot>(`skills/${skill}/methods.json`);
}

export function loadQuests(): QuestsSnapshot {
  return read<QuestsSnapshot>('shared/quests.json') ?? { syncedAt: '', sources: [], quests: [] };
}

export function loadDiaries(): DiariesSnapshot {
  return read<DiariesSnapshot>('shared/diaries.json') ?? { syncedAt: '', sources: [], tiers: [] };
}

export function loadMoneyMakers(): MoneyMakersSnapshot {
  return (
    read<MoneyMakersSnapshot>('shared/moneymakers.json') ?? {
      syncedAt: '',
      sources: [],
      guides: [],
    }
  );
}

export function loadDefenceArmour(): DefenceArmourSnapshot | null {
  return read<DefenceArmourSnapshot>('skills/defence/armour.json');
}

export function loadDefenceMilestones(): DefenceMilestonesSnapshot | null {
  return read<DefenceMilestonesSnapshot>('skills/defence/milestones.json');
}

export function loadRunecraftRunes(): RunecraftRunesSnapshot | null {
  return read<RunecraftRunesSnapshot>('skills/runecraft/runes.json');
}

export function loadRunecraftPouches(): RunecraftPouchesSnapshot | null {
  return read<RunecraftPouchesSnapshot>('skills/runecraft/pouches.json');
}

export function loadRunecraftRift(): RunecraftRiftSnapshot | null {
  return read<RunecraftRiftSnapshot>('skills/runecraft/rift.json');
}

export function loadWoodcuttingAxes(): WoodcuttingAxesSnapshot | null {
  return read<WoodcuttingAxesSnapshot>('skills/woodcutting/axes.json');
}

export function loadWoodcuttingForestry(): WoodcuttingForestrySnapshot | null {
  return read<WoodcuttingForestrySnapshot>('skills/woodcutting/forestry.json');
}

export function loadWoodcuttingTrees(): WoodcuttingTreesSnapshot | null {
  return read<WoodcuttingTreesSnapshot>('skills/woodcutting/trees.json');
}

export function loadHunterRumours(): HunterRumoursSnapshot | null {
  return read<HunterRumoursSnapshot>('skills/hunter/rumours.json');
}

export function loadHunterBirdhouses(): HunterBirdhousesSnapshot | null {
  return read<HunterBirdhousesSnapshot>('skills/hunter/birdhouses.json');
}

export function loadHunterAreas(): HunterAreasSnapshot | null {
  return read<HunterAreasSnapshot>('skills/hunter/areas.json');
}

export function loadAgilityCourses(): AgilityCoursesSnapshot | null {
  return read<AgilityCoursesSnapshot>('skills/agility/courses.json');
}

export function loadAgilityShortcuts(): AgilityShortcutsSnapshot | null {
  return read<AgilityShortcutsSnapshot>('skills/agility/shortcuts.json');
}

export function loadAgilitySepulchre(): AgilitySepulchreSnapshot | null {
  return read<AgilitySepulchreSnapshot>('skills/agility/sepulchre.json');
}

export function loadSmithingBlastFurnace(): SmithingBlastFurnaceSnapshot | null {
  return read<SmithingBlastFurnaceSnapshot>('skills/smithing/blast-furnace.json');
}

export function loadSmithingFoundry(): SmithingFoundrySnapshot | null {
  return read<SmithingFoundrySnapshot>('skills/smithing/foundry.json');
}

export function loadSmithingSmithables(): SmithingSmithablesSnapshot | null {
  return read<SmithingSmithablesSnapshot>('skills/smithing/smithables.json');
}

export function loadCookingBurnLevels(): CookingBurnLevelsSnapshot | null {
  return read<CookingBurnLevelsSnapshot>('skills/cooking/burn-levels.json');
}

export function loadCookingFood(): CookingFoodSnapshot | null {
  return read<CookingFoodSnapshot>('skills/cooking/food.json');
}

export function loadFishingSpots(): FishingSpotsSnapshot | null {
  return read<FishingSpotsSnapshot>('skills/fishing/spots.json');
}

export function loadFishingTempoross(): FishingTemporossSnapshot | null {
  return read<FishingTemporossSnapshot>('skills/fishing/tempoross.json');
}

export function loadFishingFish(): FishingFishSnapshot | null {
  return read<FishingFishSnapshot>('skills/fishing/fish.json');
}

export function loadFiremakingWintertodt(): FiremakingWintertodtSnapshot | null {
  return read<FiremakingWintertodtSnapshot>('skills/firemaking/wintertodt.json');
}

export function loadFiremakingShades(): FiremakingShadesSnapshot | null {
  return read<FiremakingShadesSnapshot>('skills/firemaking/shades.json');
}

export function loadFiremakingLogs(): FiremakingLogsSnapshot | null {
  return read<FiremakingLogsSnapshot>('skills/firemaking/logs.json');
}

export function loadConstructionHomes(): ConstructionHomesSnapshot | null {
  return read<ConstructionHomesSnapshot>('skills/construction/mahogany-homes.json');
}

export function loadConstructionMilestones(): ConstructionMilestonesSnapshot | null {
  return read<ConstructionMilestonesSnapshot>('skills/construction/milestones.json');
}

export function loadConstructionPlanks(): ConstructionPlanksSnapshot | null {
  return read<ConstructionPlanksSnapshot>('skills/construction/planks.json');
}

export function loadStrengthMaxHit(): StrengthMaxHitSnapshot | null {
  return read<StrengthMaxHitSnapshot>('skills/strength/max-hit.json');
}

/** Shared by the Strength, Ranged and Magic hubs. */
/** Tradeable combat drops per NPC, written by `pnpm sync:drops`. */
export function loadNpcDrops(): NpcDropsSnapshot | null {
  return read<NpcDropsSnapshot>('shared/drops.json');
}

/** Researched list of botted NPCs (editorial; never written by a sync). */
export function loadBottedNpcs(): BottedNpcsSnapshot | null {
  return read<BottedNpcsSnapshot>('ge/botted-npcs.json');
}

/** Gathering-skill activities and products, written by `pnpm sync:drops`. */
export function loadSkilling(): SkillingSnapshot | null {
  return read<SkillingSnapshot>('shared/skilling.json');
}

/** Researched list of botted gathering activities (editorial; never written by a sync). */
export function loadBottedActivities(): BottedActivitiesSnapshot | null {
  return read<BottedActivitiesSnapshot>('ge/botted-activities.json');
}

/** Researched ban waves and price case studies (editorial; never written by a sync). */
export function loadBotMarketHistory(): BotMarketHistorySnapshot | null {
  return read<BotMarketHistorySnapshot>('ge/bot-market-history.json');
}

/** Shop buy prices per item, written by `pnpm sync:drops`. */
export function loadShopFloors(): ShopFloorsSnapshot | null {
  return read<ShopFloorsSnapshot>('shared/shops.json');
}

/** Three-year ranges, volumes and seasonal windows, written by `pnpm sync:history`. */
export function loadPriceHistory(): PriceHistorySnapshot | null {
  return read<PriceHistorySnapshot>('shared/price-history.json');
}

export function loadGear(): GearSnapshot | null {
  return read<GearSnapshot>('shared/gear.json');
}

export function loadRangedAmmunition(): RangedAmmunitionSnapshot | null {
  return read<RangedAmmunitionSnapshot>('skills/ranged/ammunition.json');
}

export function loadPrayerBones(): PrayerBonesSnapshot | null {
  return read<PrayerBonesSnapshot>('skills/prayer/bones.json');
}

export function loadPrayerPrayers(): PrayerPrayersSnapshot | null {
  return read<PrayerPrayersSnapshot>('skills/prayer/prayers.json');
}

export function loadPrayerEnsouled(): PrayerEnsouledSnapshot | null {
  return read<PrayerEnsouledSnapshot>('skills/prayer/ensouled.json');
}

export function loadMagicSpells(): MagicSpellsSnapshot | null {
  return read<MagicSpellsSnapshot>('skills/magic/spells.json');
}

export function loadMagicAlchemy(): MagicAlchemySnapshot | null {
  return read<MagicAlchemySnapshot>('skills/magic/alchemy.json');
}

export function loadHitpointsPlanner(): HitpointsPlannerSnapshot | null {
  return read<HitpointsPlannerSnapshot>('skills/hitpoints/planner.json');
}

export function loadHitpointsHealing(): HitpointsHealingSnapshot | null {
  return read<HitpointsHealingSnapshot>('skills/hitpoints/healing.json');
}

export function loadSlayerMasters(): SlayerMastersSnapshot | null {
  return read<SlayerMastersSnapshot>('skills/slayer/masters.json');
}

export function loadSlayerRewards(): SlayerRewardsSnapshot | null {
  return read<SlayerRewardsSnapshot>('skills/slayer/rewards.json');
}

export function loadSlayerPoints(): SlayerPointsSnapshot | null {
  return read<SlayerPointsSnapshot>('skills/slayer/points.json');
}

export function loadCraftingJewellery(): CraftingJewellerySnapshot | null {
  return read<CraftingJewellerySnapshot>('skills/crafting/jewellery.json');
}

export function loadCraftingHides(): CraftingHidesSnapshot | null {
  return read<CraftingHidesSnapshot>('skills/crafting/hides.json');
}

export function loadCraftingGems(): CraftingGemsSnapshot | null {
  return read<CraftingGemsSnapshot>('skills/crafting/gems.json');
}

export function loadFletchingBows(): FletchingBowsSnapshot | null {
  return read<FletchingBowsSnapshot>('skills/fletching/bows.json');
}

export function loadFletchingProjectiles(): FletchingProjectilesSnapshot | null {
  return read<FletchingProjectilesSnapshot>('skills/fletching/projectiles.json');
}

export function loadFletchingValeTotems(): FletchingValeTotemsSnapshot | null {
  return read<FletchingValeTotemsSnapshot>('skills/fletching/vale-totems.json');
}

export function loadThievingPickpocketing(): ThievingPickpocketingSnapshot | null {
  return read<ThievingPickpocketingSnapshot>('skills/thieving/pickpocketing.json');
}

export function loadThievingStalls(): ThievingStallsSnapshot | null {
  return read<ThievingStallsSnapshot>('skills/thieving/stalls.json');
}

export function loadThievingPlunder(): ThievingPlunderSnapshot | null {
  return read<ThievingPlunderSnapshot>('skills/thieving/pyramid-plunder.json');
}

export function loadFarmingRunSetup(): FarmingRunSetupSnapshot | null {
  return read<FarmingRunSetupSnapshot>('skills/farming/run-setup.json');
}

export function loadFarmingCrops(): FarmingCropsSnapshot | null {
  return read<FarmingCropsSnapshot>('skills/farming/crops.json');
}

export function loadFarmingPatches(): FarmingPatchesSnapshot | null {
  return read<FarmingPatchesSnapshot>('skills/farming/patches.json');
}

export function loadFarmingRewards(): FarmingRewardsSnapshot | null {
  return read<FarmingRewardsSnapshot>('skills/farming/rewards.json');
}

export interface SnapshotInfo {
  /** Path under server/data without the extension, e.g. "skills/mining/actions". */
  name: string;
  syncedAt: string;
  rows: number;
}

/**
 * Every synced snapshot present on disk: per-skill actions (in SKILL_IDS order), unique-tab
 * snapshots, then shared.
 */
export function listSnapshots(): SnapshotInfo[] {
  const out: SnapshotInfo[] = [];
  for (const skill of SKILL_IDS) {
    const a = loadActions(skill);
    if (a)
      out.push({ name: `skills/${skill}/actions`, syncedAt: a.syncedAt, rows: a.actions.length });
  }
  const armour = loadDefenceArmour();
  if (armour)
    out.push({
      name: 'skills/defence/armour',
      syncedAt: armour.syncedAt,
      rows: armour.pieces.length,
    });
  const milestones = loadDefenceMilestones();
  if (milestones)
    out.push({
      name: 'skills/defence/milestones',
      syncedAt: milestones.syncedAt,
      rows: milestones.milestones.length,
    });
  const runes = loadRunecraftRunes();
  if (runes)
    out.push({
      name: 'skills/runecraft/runes',
      syncedAt: runes.syncedAt,
      rows: runes.runes.length,
    });
  const pouches = loadRunecraftPouches();
  if (pouches)
    out.push({
      name: 'skills/runecraft/pouches',
      syncedAt: pouches.syncedAt,
      rows: pouches.pouches.length,
    });
  const rift = loadRunecraftRift();
  if (rift)
    out.push({ name: 'skills/runecraft/rift', syncedAt: rift.syncedAt, rows: rift.rewards.length });
  const axes = loadWoodcuttingAxes();
  if (axes)
    out.push({ name: 'skills/woodcutting/axes', syncedAt: axes.syncedAt, rows: axes.axes.length });
  const forestry = loadWoodcuttingForestry();
  if (forestry)
    out.push({
      name: 'skills/woodcutting/forestry',
      syncedAt: forestry.syncedAt,
      rows: forestry.rewards.length,
    });
  const trees = loadWoodcuttingTrees();
  if (trees)
    out.push({
      name: 'skills/woodcutting/trees',
      syncedAt: trees.syncedAt,
      rows: trees.trees.length,
    });
  const rumours = loadHunterRumours();
  if (rumours)
    out.push({
      name: 'skills/hunter/rumours',
      syncedAt: rumours.syncedAt,
      rows: rumours.creatures.length,
    });
  const birdhouses = loadHunterBirdhouses();
  if (birdhouses)
    out.push({
      name: 'skills/hunter/birdhouses',
      syncedAt: birdhouses.syncedAt,
      rows: birdhouses.tiers.length,
    });
  const hunterAreas = loadHunterAreas();
  if (hunterAreas)
    out.push({
      name: 'skills/hunter/areas',
      syncedAt: hunterAreas.syncedAt,
      rows: hunterAreas.rows.length,
    });
  const courses = loadAgilityCourses();
  if (courses)
    out.push({
      name: 'skills/agility/courses',
      syncedAt: courses.syncedAt,
      rows: courses.courses.length,
    });
  const shortcuts = loadAgilityShortcuts();
  if (shortcuts)
    out.push({
      name: 'skills/agility/shortcuts',
      syncedAt: shortcuts.syncedAt,
      rows: shortcuts.shortcuts.length,
    });
  const sepulchre = loadAgilitySepulchre();
  if (sepulchre)
    out.push({
      name: 'skills/agility/sepulchre',
      syncedAt: sepulchre.syncedAt,
      rows: sepulchre.rewards.length,
    });
  const blastFurnace = loadSmithingBlastFurnace();
  if (blastFurnace)
    out.push({
      name: 'skills/smithing/blast-furnace',
      syncedAt: blastFurnace.syncedAt,
      rows: blastFurnace.rates.length,
    });
  const foundry = loadSmithingFoundry();
  if (foundry)
    out.push({
      name: 'skills/smithing/foundry',
      syncedAt: foundry.syncedAt,
      rows: foundry.moulds.length + foundry.rewards.length,
    });
  const smithables = loadSmithingSmithables();
  if (smithables)
    out.push({
      name: 'skills/smithing/smithables',
      syncedAt: smithables.syncedAt,
      rows: smithables.metals.reduce((n, m) => n + m.items.length, 0),
    });
  const burnLevels = loadCookingBurnLevels();
  if (burnLevels)
    out.push({
      name: 'skills/cooking/burn-levels',
      syncedAt: burnLevels.syncedAt,
      rows: burnLevels.foods.length,
    });
  const healingFood = loadCookingFood();
  if (healingFood)
    out.push({
      name: 'skills/cooking/food',
      syncedAt: healingFood.syncedAt,
      rows: healingFood.foods.length,
    });
  const fishingSpots = loadFishingSpots();
  if (fishingSpots)
    out.push({
      name: 'skills/fishing/spots',
      syncedAt: fishingSpots.syncedAt,
      rows: fishingSpots.spots.length,
    });
  const tempoross = loadFishingTempoross();
  if (tempoross)
    out.push({
      name: 'skills/fishing/tempoross',
      syncedAt: tempoross.syncedAt,
      rows: tempoross.rewards.length,
    });
  const fish = loadFishingFish();
  if (fish)
    out.push({
      name: 'skills/fishing/fish',
      syncedAt: fish.syncedAt,
      rows: fish.fish.length,
    });
  const wintertodt = loadFiremakingWintertodt();
  if (wintertodt)
    out.push({
      name: 'skills/firemaking/wintertodt',
      syncedAt: wintertodt.syncedAt,
      rows: wintertodt.actions.length + wintertodt.uniques.length,
    });
  const shades = loadFiremakingShades();
  if (shades)
    out.push({
      name: 'skills/firemaking/shades',
      syncedAt: shades.syncedAt,
      rows: shades.cremations.length,
    });
  const burnable = loadFiremakingLogs();
  if (burnable)
    out.push({
      name: 'skills/firemaking/logs',
      syncedAt: burnable.syncedAt,
      rows: burnable.logs.length,
    });
  const homes = loadConstructionHomes();
  if (homes)
    out.push({
      name: 'skills/construction/mahogany-homes',
      syncedAt: homes.syncedAt,
      rows: homes.tiers.length + homes.rewards.length,
    });
  const houseMilestones = loadConstructionMilestones();
  if (houseMilestones)
    out.push({
      name: 'skills/construction/milestones',
      syncedAt: houseMilestones.syncedAt,
      rows: houseMilestones.sections.reduce((n, s) => n + s.rows.length, 0),
    });
  const planks = loadConstructionPlanks();
  if (planks)
    out.push({
      name: 'skills/construction/planks',
      syncedAt: planks.syncedAt,
      rows: planks.planks.length + planks.servants.length,
    });
  const maxHit = loadStrengthMaxHit();
  if (maxHit)
    out.push({
      name: 'skills/strength/max-hit',
      syncedAt: maxHit.syncedAt,
      rows: maxHit.boosts.length + maxHit.prayers.length + maxHit.effects.length,
    });
  const ammunition = loadRangedAmmunition();
  if (ammunition)
    out.push({
      name: 'skills/ranged/ammunition',
      syncedAt: ammunition.syncedAt,
      rows: ammunition.ammunition.length + ammunition.enchantedBolts.length,
    });
  const bones = loadPrayerBones();
  if (bones)
    out.push({
      name: 'skills/prayer/bones',
      syncedAt: bones.syncedAt,
      rows: bones.remains.length + bones.methods.length,
    });
  const prayerBook = loadPrayerPrayers();
  if (prayerBook)
    out.push({
      name: 'skills/prayer/prayers',
      syncedAt: prayerBook.syncedAt,
      rows: prayerBook.prayers.length,
    });
  const ensouled = loadPrayerEnsouled();
  if (ensouled)
    out.push({
      name: 'skills/prayer/ensouled',
      syncedAt: ensouled.syncedAt,
      rows: ensouled.heads.length,
    });
  const spells = loadMagicSpells();
  if (spells)
    out.push({
      name: 'skills/magic/spells',
      syncedAt: spells.syncedAt,
      rows: spells.spells.length,
    });
  const alchemy = loadMagicAlchemy();
  if (alchemy) out.push({ name: 'skills/magic/alchemy', syncedAt: alchemy.syncedAt, rows: 1 });
  const combatXp = loadHitpointsPlanner();
  if (combatXp)
    out.push({
      name: 'skills/hitpoints/planner',
      syncedAt: combatXp.syncedAt,
      rows: combatXp.styles.length,
    });
  const healing = loadHitpointsHealing();
  if (healing)
    out.push({
      name: 'skills/hitpoints/healing',
      syncedAt: healing.syncedAt,
      rows: healing.rows.length,
    });
  const slayerMasters = loadSlayerMasters();
  if (slayerMasters)
    out.push({
      name: 'skills/slayer/masters',
      syncedAt: slayerMasters.syncedAt,
      rows: slayerMasters.masters.reduce((n, m) => n + m.tasks.length, 0),
    });
  const slayerRewards = loadSlayerRewards();
  if (slayerRewards)
    out.push({
      name: 'skills/slayer/rewards',
      syncedAt: slayerRewards.syncedAt,
      rows: slayerRewards.rewards.length,
    });
  const slayerPoints = loadSlayerPoints();
  if (slayerPoints)
    out.push({
      name: 'skills/slayer/points',
      syncedAt: slayerPoints.syncedAt,
      rows: slayerPoints.masters.length,
    });
  const jewellery = loadCraftingJewellery();
  if (jewellery)
    out.push({
      name: 'skills/crafting/jewellery',
      syncedAt: jewellery.syncedAt,
      rows: jewellery.items.length,
    });
  const hides = loadCraftingHides();
  if (hides)
    out.push({
      name: 'skills/crafting/hides',
      syncedAt: hides.syncedAt,
      rows: hides.leathers.length + hides.items.length,
    });
  const gems = loadCraftingGems();
  if (gems)
    out.push({ name: 'skills/crafting/gems', syncedAt: gems.syncedAt, rows: gems.gems.length });
  const bows = loadFletchingBows();
  if (bows)
    out.push({
      name: 'skills/fletching/bows',
      syncedAt: bows.syncedAt,
      rows: bows.bows.length,
    });
  const projectiles = loadFletchingProjectiles();
  if (projectiles)
    out.push({
      name: 'skills/fletching/projectiles',
      syncedAt: projectiles.syncedAt,
      rows: projectiles.projectiles.length,
    });
  const vale = loadFletchingValeTotems();
  if (vale)
    out.push({
      name: 'skills/fletching/vale-totems',
      syncedAt: vale.syncedAt,
      rows: vale.tiers.length + vale.rewards.length,
    });
  const pickpockets = loadThievingPickpocketing();
  if (pickpockets)
    out.push({
      name: 'skills/thieving/pickpocketing',
      syncedAt: pickpockets.syncedAt,
      rows: pickpockets.targets.length,
    });
  const steals = loadThievingStalls();
  if (steals)
    out.push({
      name: 'skills/thieving/stalls',
      syncedAt: steals.syncedAt,
      rows: steals.rows.length,
    });
  const plunder = loadThievingPlunder();
  if (plunder)
    out.push({
      name: 'skills/thieving/pyramid-plunder',
      syncedAt: plunder.syncedAt,
      rows: plunder.rooms.length + plunder.artefacts.length,
    });
  const farmingRuns = loadFarmingRunSetup();
  if (farmingRuns)
    out.push({
      name: 'skills/farming/run-setup',
      syncedAt: farmingRuns.syncedAt,
      rows: farmingRuns.runs.length,
    });
  const farmingCrops = loadFarmingCrops();
  if (farmingCrops)
    out.push({
      name: 'skills/farming/crops',
      syncedAt: farmingCrops.syncedAt,
      rows: farmingCrops.crops.length,
    });
  const farmingPatches = loadFarmingPatches();
  if (farmingPatches)
    out.push({
      name: 'skills/farming/patches',
      syncedAt: farmingPatches.syncedAt,
      rows: farmingPatches.patches.length,
    });
  const farmingRewards = loadFarmingRewards();
  if (farmingRewards)
    out.push({
      name: 'skills/farming/rewards',
      syncedAt: farmingRewards.syncedAt,
      rows:
        farmingRewards.rewards.length +
        farmingRewards.contracts.reduce((n, c) => n + c.tasks.length, 0),
    });
  const quests = read<QuestsSnapshot>('shared/quests.json');
  if (quests)
    out.push({ name: 'shared/quests', syncedAt: quests.syncedAt, rows: quests.quests.length });
  const diaries = read<DiariesSnapshot>('shared/diaries.json');
  if (diaries)
    out.push({ name: 'shared/diaries', syncedAt: diaries.syncedAt, rows: diaries.tiers.length });
  const money = read<MoneyMakersSnapshot>('shared/moneymakers.json');
  if (money)
    out.push({ name: 'shared/moneymakers', syncedAt: money.syncedAt, rows: money.guides.length });
  const drops = loadNpcDrops();
  if (drops) out.push({ name: 'shared/drops', syncedAt: drops.syncedAt, rows: drops.drops.length });
  const skilling = loadSkilling();
  if (skilling)
    out.push({
      name: 'shared/skilling',
      syncedAt: skilling.syncedAt,
      rows: skilling.products.length,
    });
  const shops = loadShopFloors();
  if (shops)
    out.push({ name: 'shared/shops', syncedAt: shops.syncedAt, rows: shops.floors.length });
  const gear = loadGear();
  if (gear) out.push({ name: 'shared/gear', syncedAt: gear.syncedAt, rows: gear.items.length });
  const history = loadPriceHistory();
  if (history)
    out.push({
      name: 'shared/price-history',
      syncedAt: history.syncedAt,
      rows: history.items.length,
    });
  return out;
}
