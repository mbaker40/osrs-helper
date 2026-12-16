import { SKILLS } from '../skills/registry.js';
import type { FarmingCropRow } from '../snapshots/types.js';
import {
  info,
  toCombatMethod,
  toGuide,
  toMoneyMaker,
  wikiUrl,
  type CombatMethodModel,
  type GuideModel,
  type MoneyMakerModel,
  type SkillInfo,
  type SnapshotLoaders,
} from './hub.js';

/**
 * The What next page's data: every skill's researched tracks and combat methods, every money
 * maker, and the timed runs (Farming patches and bird houses) built from the Farming and Hunter
 * snapshots. Nothing here depends on the player; the client ranks it against their levels.
 */

export interface SkillPlanModel {
  skill: SkillInfo;
  guide: GuideModel | null;
  combatMethods: CombatMethodModel[];
}

export interface RunOptionModel {
  id: string;
  name: string;
  level: number;
  minutes: number;
  xp: number | null;
  wikiUrl: string;
}

export interface TimedRunModel {
  id: string;
  name: string;
  skill: string;
  xpPer: 'patch' | 'run';
  options: RunOptionModel[];
  wikiUrl: string;
}

export interface PlannerModel {
  skills: SkillPlanModel[];
  moneyMakers: MoneyMakerModel[];
  runs: TimedRunModel[];
}

/**
 * Farming patch types that make a repeatable run, in the order the page lists them. These ids
 * are saved with the player's timers: never rename one.
 */
const FARMING_RUNS: readonly { id: string; name: string; wikiPage: string }[] = [
  { id: 'herb', name: 'Herb run', wikiPage: 'Herb patch' },
  { id: 'tree', name: 'Tree run', wikiPage: 'Tree patch' },
  { id: 'fruit-tree', name: 'Fruit tree run', wikiPage: 'Fruit tree patch' },
  { id: 'allotment', name: 'Allotment run', wikiPage: 'Allotment patch' },
  { id: 'hops', name: 'Hops run', wikiPage: 'Hops patch' },
  { id: 'bush', name: 'Bush run', wikiPage: 'Bush patch' },
  { id: 'cactus', name: 'Cactus run', wikiPage: 'Cactus patch' },
  { id: 'hardwood', name: 'Hardwood tree run', wikiPage: 'Hardwood tree patch' },
];
export const BIRDHOUSE_RUN_ID = 'birdhouse';

/**
 * XP from one patch from the Wiki's own figures: planting, checking health, and harvesting the
 * number of items its totals assume. Null when the crop yields XP per item but the Wiki gives
 * no count, so a partial sum would mislead.
 */
export function cropXpPerPatch(c: FarmingCropRow): number | null {
  if (c.harvestXp != null && c.harvestCount == null) return null;
  return c.plantXp + (c.checkXp ?? 0) + (c.harvestXp ?? 0) * (c.harvestCount ?? 0);
}

export async function buildPlanner(loaders: SnapshotLoaders): Promise<PlannerModel> {
  const [plans, makers, crops, birdhouses] = await Promise.all([
    Promise.all(
      SKILLS.map(async (def) => {
        const [hub, guide, methods] = await Promise.all([
          loaders.loadHub(def.id),
          loaders.loadGuide(def.id),
          loaders.loadMethods(def.id),
        ]);
        return {
          skill: info(def, hub != null),
          guide: guide ? toGuide(guide) : null,
          combatMethods: (methods?.methods ?? []).map(toCombatMethod),
        };
      }),
    ),
    loaders.loadMoneyMakers(),
    loaders.loadFarmingCrops(),
    loaders.loadHunterBirdhouses(),
  ]);

  const runs: TimedRunModel[] = [];
  for (const run of FARMING_RUNS) {
    const options = (crops?.crops ?? [])
      .filter((c) => c.type === run.id && c.growthStages > 0 && c.stageMinutes > 0)
      .map((c) => ({
        id: c.id,
        name: c.name,
        level: c.level,
        minutes: c.growthStages * c.stageMinutes,
        xp: cropXpPerPatch(c),
        wikiUrl: wikiUrl(c.wikiPage),
      }))
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    if (options.length) {
      runs.push({
        ...run,
        skill: 'farming',
        xpPer: 'patch',
        wikiUrl: wikiUrl(run.wikiPage),
        options,
      });
    }
  }
  if (birdhouses && birdhouses.fillMinutes > 0 && birdhouses.tiers.length) {
    runs.push({
      id: BIRDHOUSE_RUN_ID,
      name: 'Bird house run',
      skill: 'hunter',
      xpPer: 'run',
      wikiUrl: wikiUrl('Bird house trapping'),
      options: [...birdhouses.tiers]
        .sort((a, b) => a.hunterLevel - b.hunterLevel)
        .map((t) => ({
          id: t.id,
          name: `${t.name} bird houses`,
          level: t.hunterLevel,
          minutes: birdhouses.fillMinutes,
          xp: t.hunterXpPerRun,
          wikiUrl: wikiUrl(t.wikiPage),
        })),
    });
  }

  return {
    skills: plans,
    moneyMakers: (makers?.guides ?? []).map(toMoneyMaker),
    runs,
  };
}
