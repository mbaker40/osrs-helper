import { toPlanInput, type SailingPlanArgs } from './input.js';
import { buildPlan, type Plan } from './logic/plan.js';
import { factOverrides } from './logic/wikiFacts.js';
import type { WikiSource } from './wiki.js';

export { SAILING_DATA_INFO } from './data/meta.js';
export { toPlanInput, type SailingPlanArgs } from './input.js';
export { WikiSource as SailingWikiSource } from './wiki.js';

/** Boats, crew and shopping list for one account at one Sailing level. */
export async function sailingPlan(args: SailingPlanArgs, wiki: WikiSource): Promise<Plan> {
  return buildPlan(toPlanInput(args), factOverrides(await wiki.sailingRecipes()));
}
