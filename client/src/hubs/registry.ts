import type { HubTabDefinition } from './types';

/**
 * Unique tabs per skill, shown after the standard tabs in the order listed.
 *
 * The new-skill-hub generator appends entries above the `hub-registry:insert` marker; do not
 * remove or reword that comment. An entry looks like:
 *
 *   sailing: [
 *     { id: 'boats', label: 'Boats', load: () => import('./sailing/BoatsTab') },
 *   ],
 *
 * A tab's `id` should match the id the server lists in `SkillHub.uniqueTabs`. A server tab with
 * no entry here still gets a tab, showing a "not built yet" placeholder.
 */
export const uniqueTabs: Record<string /* skillId */, HubTabDefinition[]> = {
  sailing: [
    { id: 'boats', label: 'Boats', load: () => import('./sailing/BoatsTab') },
    { id: 'crew', label: 'Crew', load: () => import('./sailing/CrewTab') },
    { id: 'shopping', label: 'Shopping', load: () => import('./sailing/ShoppingTab') },
  ],
  defence: [
    { id: 'armour', label: 'Armour', load: () => import('./defence/ArmourTab') },
    { id: 'milestones', label: 'Milestones', load: () => import('./defence/MilestonesTab') },
  ],
  runecraft: [
    { id: 'runes', label: 'Runes', load: () => import('./runecraft/RunesTab') },
    { id: 'pouches', label: 'Pouches', load: () => import('./runecraft/PouchesTab') },
    { id: 'rift', label: 'Rift rewards', load: () => import('./runecraft/RiftTab') },
  ],
  woodcutting: [
    { id: 'axes', label: 'Axes', load: () => import('./woodcutting/AxesTab') },
    { id: 'forestry', label: 'Forestry shop', load: () => import('./woodcutting/ForestryTab') },
    { id: 'trees', label: 'Trees', load: () => import('./woodcutting/TreesTab') },
  ],
  hunter: [
    { id: 'rumours', label: 'Rumours', load: () => import('./hunter/RumoursTab') },
    { id: 'birdhouses', label: 'Bird houses', load: () => import('./hunter/BirdHousesTab') },
    { id: 'areas', label: 'Hunter areas', load: () => import('./hunter/AreasTab') },
  ],
  agility: [
    { id: 'courses', label: 'Courses', load: () => import('./agility/CoursesTab') },
    { id: 'shortcuts', label: 'Shortcuts', load: () => import('./agility/ShortcutsTab') },
    { id: 'sepulchre', label: 'Sepulchre shop', load: () => import('./agility/SepulchreTab') },
  ],
  smithing: [
    {
      id: 'blast-furnace',
      label: 'Blast Furnace',
      load: () => import('./smithing/BlastFurnaceTab'),
    },
    { id: 'foundry', label: "Giants' Foundry", load: () => import('./smithing/FoundryTab') },
    { id: 'smithables', label: 'Smithing table', load: () => import('./smithing/SmithablesTab') },
  ],
  cooking: [
    { id: 'burn-levels', label: 'Burn levels', load: () => import('./cooking/BurnLevelsTab') },
    { id: 'food', label: 'Healing food', load: () => import('./cooking/FoodTab') },
  ],
  fishing: [
    { id: 'spots', label: 'Fishing spots', load: () => import('./fishing/SpotsTab') },
    { id: 'tempoross', label: 'Tempoross', load: () => import('./fishing/TemporossTab') },
    { id: 'fish', label: 'Fish', load: () => import('./fishing/FishTab') },
  ],
  firemaking: [
    { id: 'wintertodt', label: 'Wintertodt', load: () => import('./firemaking/WintertodtTab') },
    { id: 'shades', label: "Shades of Mort'ton", load: () => import('./firemaking/ShadesTab') },
    { id: 'logs', label: 'Log burning costs', load: () => import('./firemaking/LogsTab') },
  ],
  construction: [
    {
      id: 'mahogany-homes',
      label: 'Mahogany Homes',
      load: () => import('./construction/MahoganyHomesTab'),
    },
    {
      id: 'milestones',
      label: 'House milestones',
      load: () => import('./construction/MilestonesTab'),
    },
    { id: 'planks', label: 'Planks and servants', load: () => import('./construction/PlanksTab') },
  ],
  strength: [
    { id: 'max-hit', label: 'Max hit', load: () => import('./strength/MaxHitTab') },
    { id: 'gear', label: 'Strength gear', load: () => import('./gear/GearTab') },
  ],
  ranged: [
    { id: 'ammunition', label: 'Ammunition', load: () => import('./ranged/AmmunitionTab') },
    { id: 'gear', label: 'Ranged gear', load: () => import('./gear/GearTab') },
  ],
  prayer: [
    { id: 'bones', label: 'Bones and altars', load: () => import('./prayer/BonesTab') },
    { id: 'prayers', label: 'Prayers', load: () => import('./prayer/PrayersTab') },
    { id: 'ensouled', label: 'Ensouled heads', load: () => import('./prayer/EnsouledTab') },
  ],
  magic: [
    { id: 'spells', label: 'Spells', load: () => import('./magic/SpellsTab') },
    { id: 'alchemy', label: 'High alchemy', load: () => import('./magic/AlchemyTab') },
    { id: 'gear', label: 'Magic gear', load: () => import('./gear/GearTab') },
  ],
  hitpoints: [
    { id: 'planner', label: 'Combat XP planner', load: () => import('./hitpoints/PlannerTab') },
    {
      id: 'healing',
      label: 'Healing and regeneration',
      load: () => import('./hitpoints/HealingTab'),
    },
  ],
  slayer: [
    { id: 'masters', label: 'Masters and tasks', load: () => import('./slayer/MastersTab') },
    { id: 'rewards', label: 'Rewards', load: () => import('./slayer/RewardsTab') },
    { id: 'points', label: 'Points planner', load: () => import('./slayer/PointsTab') },
  ],
  crafting: [
    { id: 'jewellery', label: 'Jewellery', load: () => import('./crafting/JewelleryTab') },
    { id: 'hides', label: 'Hides and leather', load: () => import('./crafting/HidesTab') },
    { id: 'gems', label: 'Gems', load: () => import('./crafting/GemsTab') },
  ],
  fletching: [
    { id: 'bows', label: 'Bows', load: () => import('./fletching/BowsTab') },
    { id: 'projectiles', label: 'Projectiles', load: () => import('./fletching/ProjectilesTab') },
    { id: 'vale-totems', label: 'Vale Totems', load: () => import('./fletching/ValeTotemsTab') },
  ],
  thieving: [
    {
      id: 'pickpocketing',
      label: 'Pickpocketing',
      load: () => import('./thieving/PickpocketingTab'),
    },
    { id: 'stalls', label: 'Stalls and chests', load: () => import('./thieving/StallsTab') },
    {
      id: 'pyramid-plunder',
      label: 'Pyramid Plunder',
      load: () => import('./thieving/PyramidPlunderTab'),
    },
  ],
  farming: [
    { id: 'run-setup', label: 'Run setup', load: () => import('./farming/RunSetupTab') },
    { id: 'crops', label: 'Crops', load: () => import('./farming/CropsTab') },
    { id: 'patches', label: 'Patches', load: () => import('./farming/PatchesTab') },
    {
      id: 'rewards',
      label: 'Tithe Farm and contracts',
      load: () => import('./farming/RewardsTab'),
    },
  ],
  // hub-registry:insert
};
