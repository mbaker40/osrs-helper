import { vi } from 'vitest';
import type { SnapshotLoaders } from '../src/hub/hub.js';
import type { Fetch } from '../src/sources/http.js';

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

type Route = (url: URL) => unknown | Response | undefined;

/**
 * A fetch that never touches the network. The route returns a body (sent as 200 JSON), a
 * Response, or undefined for 404. `calls` lists every URL requested, `headers` what was sent.
 */
export function mockFetch(route: Route) {
  const calls: string[] = [];
  const headers: Record<string, string>[] = [];
  const impl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
    calls.push(url);
    headers.push(Object.fromEntries(new Headers(init?.headers).entries()));
    const out = route(new URL(url));
    if (out === undefined) return json({ error: 'not found' }, 404);
    return out instanceof Response ? out : json(out);
  });
  const fetchImpl: Fetch = impl;
  return { fetch: fetchImpl, calls, headers };
}

/** Loaders with nothing generated; override the ones a test needs. */
export const emptyLoaders = (over: Partial<SnapshotLoaders> = {}): SnapshotLoaders => ({
  loadActions: () => null,
  loadHub: () => null,
  loadGuide: () => null,
  loadMethods: () => null,
  loadQuests: () => null,
  loadDiaries: () => null,
  loadMoneyMakers: () => null,
  loadNpcDrops: () => null,
  loadBottedNpcs: () => null,
  loadSkilling: () => null,
  loadBottedActivities: () => null,
  loadBotMarketHistory: () => null,
  loadShopFloors: () => null,
  loadPriceHistory: () => null,
  loadDefenceArmour: () => null,
  loadDefenceMilestones: () => null,
  loadRunecraftRunes: () => null,
  loadRunecraftPouches: () => null,
  loadRunecraftRift: () => null,
  loadWoodcuttingAxes: () => null,
  loadWoodcuttingForestry: () => null,
  loadWoodcuttingTrees: () => null,
  loadHunterRumours: () => null,
  loadHunterBirdhouses: () => null,
  loadHunterAreas: () => null,
  loadAgilityCourses: () => null,
  loadAgilityShortcuts: () => null,
  loadAgilitySepulchre: () => null,
  loadSmithingBlastFurnace: () => null,
  loadSmithingFoundry: () => null,
  loadSmithingSmithables: () => null,
  loadCookingBurnLevels: () => null,
  loadCookingFood: () => null,
  loadFishingSpots: () => null,
  loadFishingTempoross: () => null,
  loadFishingFish: () => null,
  loadFiremakingWintertodt: () => null,
  loadFiremakingShades: () => null,
  loadFiremakingLogs: () => null,
  loadConstructionHomes: () => null,
  loadConstructionMilestones: () => null,
  loadConstructionPlanks: () => null,
  loadStrengthMaxHit: () => null,
  loadGear: () => null,
  loadRangedAmmunition: () => null,
  loadPrayerBones: () => null,
  loadPrayerPrayers: () => null,
  loadPrayerEnsouled: () => null,
  loadMagicSpells: () => null,
  loadMagicAlchemy: () => null,
  loadHitpointsPlanner: () => null,
  loadHitpointsHealing: () => null,
  loadSlayerMasters: () => null,
  loadSlayerRewards: () => null,
  loadSlayerPoints: () => null,
  loadCraftingJewellery: () => null,
  loadCraftingHides: () => null,
  loadCraftingGems: () => null,
  loadFletchingBows: () => null,
  loadFletchingProjectiles: () => null,
  loadFletchingValeTotems: () => null,
  loadThievingPickpocketing: () => null,
  loadThievingStalls: () => null,
  loadThievingPlunder: () => null,
  loadFarmingRunSetup: () => null,
  loadFarmingCrops: () => null,
  loadFarmingPatches: () => null,
  loadFarmingRewards: () => null,
  listSnapshots: () => [],
  ...over,
});
