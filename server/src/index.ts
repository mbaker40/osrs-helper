// Must stay first: loads server/.env before any module reads process.env.
import './env.js';
import { readFileSync } from 'node:fs';
import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { createSources, type Context } from './context.js';
import type { SnapshotLoaders } from './hub/hub.js';
import { resolvers } from './resolvers.js';
import {
  listSnapshots,
  loadActions,
  loadDefenceArmour,
  loadDefenceMilestones,
  loadDiaries,
  loadGuide,
  loadHub,
  loadMethods,
  loadMoneyMakers,
  loadQuests,
  loadRunecraftPouches,
  loadRunecraftRift,
  loadRunecraftRunes,
  loadWoodcuttingAxes,
  loadWoodcuttingForestry,
  loadWoodcuttingTrees,
  loadHunterRumours,
  loadHunterBirdhouses,
  loadHunterAreas,
  loadAgilityCourses,
  loadAgilityShortcuts,
  loadAgilitySepulchre,
  loadSmithingBlastFurnace,
  loadSmithingFoundry,
  loadSmithingSmithables,
  loadCookingBurnLevels,
  loadCookingFood,
  loadFishingSpots,
  loadFishingTempoross,
  loadFishingFish,
  loadFiremakingWintertodt,
  loadFiremakingShades,
  loadFiremakingLogs,
  loadConstructionHomes,
  loadConstructionMilestones,
  loadConstructionPlanks,
  loadStrengthMaxHit,
  loadGear,
  loadRangedAmmunition,
  loadPrayerBones,
  loadPrayerPrayers,
  loadPrayerEnsouled,
  loadMagicSpells,
  loadMagicAlchemy,
} from './snapshots/load.js';

const typeDefs = readFileSync(new URL('./schema.graphql', import.meta.url), 'utf8');

const server = new ApolloServer<Context>({ typeDefs, resolvers });
const sources = createSources();
const snapshots: SnapshotLoaders = {
  loadActions,
  loadHub,
  loadGuide,
  loadMethods,
  loadQuests,
  loadDiaries,
  loadMoneyMakers,
  loadDefenceArmour,
  loadDefenceMilestones,
  loadRunecraftRunes,
  loadRunecraftPouches,
  loadRunecraftRift,
  loadWoodcuttingAxes,
  loadWoodcuttingForestry,
  loadWoodcuttingTrees,
  loadHunterRumours,
  loadHunterBirdhouses,
  loadHunterAreas,
  loadAgilityCourses,
  loadAgilityShortcuts,
  loadAgilitySepulchre,
  loadSmithingBlastFurnace,
  loadSmithingFoundry,
  loadSmithingSmithables,
  loadCookingBurnLevels,
  loadCookingFood,
  loadFishingSpots,
  loadFishingTempoross,
  loadFishingFish,
  loadFiremakingWintertodt,
  loadFiremakingShades,
  loadFiremakingLogs,
  loadConstructionHomes,
  loadConstructionMilestones,
  loadConstructionPlanks,
  loadStrengthMaxHit,
  loadGear,
  loadRangedAmmunition,
  loadPrayerBones,
  loadPrayerPrayers,
  loadPrayerEnsouled,
  loadMagicSpells,
  loadMagicAlchemy,
  listSnapshots,
};

const { url } = await startStandaloneServer(server, {
  listen: { port: Number(process.env.PORT ?? 4000) },
  context: async () => ({ sources, snapshots }),
});

console.log(`osrs-helper GraphQL server ready at ${url}`);
