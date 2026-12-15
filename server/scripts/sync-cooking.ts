/**
 * pnpm sync:cooking
 * Writes the snapshots behind the Cooking hub's unique tabs:
 * - server/data/skills/cooking/burn-levels.json: the Wiki's stop-burn level tables.
 * - server/data/skills/cooking/food.json: the Food page's healing tables.
 * It also lists the two tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ActionsSnapshot,
  CookingBurnLevelsSnapshot,
  CookingFoodSnapshot,
  HubConfig,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  BURN_PAGE,
  FOOD_PAGE,
  buildBurnLevels,
  buildFoods,
  levelMismatches,
  parseBurnTables,
  parseFoods,
  validateBurnLevels,
  validateFoods,
} from './lib/cooking.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchRawPage, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'burn-levels', label: 'Burn levels' },
  { id: 'food', label: 'Healing food' },
];

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}
const pageSource = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'cooking');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  const actions = readJson<ActionsSnapshot>(join(dir, 'actions.json'));
  if (!hub || !actions)
    throw new Error('No cooking hub.json or actions.json: run `pnpm sync:skill cooking` first.');

  const parsedBurns = parseBurnTables(await rawPage(BURN_PAGE));
  const parsedFoods = parseFoods(await rawPage(FOOD_PAGE));
  const items = buildItemIndex(await fetchMapping());

  const now = new Date().toISOString();
  const levelSources = actions.sources
    .filter((s) => s.url !== MAPPING_URL)
    .map((s) => ({ label: `skills/cooking/actions.json (${s.label})`, url: s.url }));
  const burns: CookingBurnLevelsSnapshot = {
    skill: 'cooking',
    syncedAt: now,
    sources: [pageSource(BURN_PAGE), ...levelSources],
    foods: buildBurnLevels(parsedBurns, actions.actions),
  };
  const food: CookingFoodSnapshot = {
    skill: 'cooking',
    syncedAt: now,
    sources: [pageSource(FOOD_PAGE), { label: 'GE item mapping', url: MAPPING_URL }],
    foods: buildFoods(parsedFoods, actions.actions, items),
  };

  const errors = [...validateBurnLevels(burns), ...validateFoods(food)];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`cooking: ${errors.length} validation error(s); nothing written`);
  }

  const burnsChanged = writeSnapshot(join(dir, 'burn-levels.json'), burns);
  const foodChanged = writeSnapshot(join(dir, 'food.json'), food);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const names = (rows: { name: string }[]) => rows.map((r) => r.name).join(', ') || 'none';
  console.log(
    `cooking burn levels: ${burns.foods.length} foods from ${parsedBurns.length} table rows, ` +
      `burn-levels.json ${state(burnsChanged)}`,
  );
  console.log(`  no Cooking level: ${names(burns.foods.filter((f) => f.cookingLevel == null))}`);
  console.log(`  tables disagree: ${names(burns.foods.filter((f) => f.note))}`);
  console.log(
    `cooking food: ${food.foods.length} foods, food.json ${state(foodChanged)}, ` +
      `hub.json ${state(hubChanged)}`,
  );
  console.log(`  no Cooking level: ${names(food.foods.filter((f) => f.cookingLevel == null))}`);
  console.log(`  healing kept as text: ${names(food.foods.filter((f) => f.healsLow == null))}`);
  console.log(`  without a GE id: ${names(food.foods.filter((f) => f.itemId == null))}`);
  const mismatches = levelMismatches(food.foods, actions.actions);
  console.log(`  level differs from actions.json: ${mismatches.join(', ') || 'none'}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
