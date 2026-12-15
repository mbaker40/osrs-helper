/**
 * pnpm sync:skill <skillId>
 * Writes server/data/skills/<id>/actions.json and hub.json from the OSRS Wiki `recipe` bucket,
 * `Module:Skill calc/<Skill>` and the GE item mapping. Never touches guide.json or methods.json.
 * Exits non-zero, leaving existing files untouched, on any fetch or validation failure.
 */
import { join } from 'node:path';
import {
  SKILL_IDS,
  type ActionsSnapshot,
  type HubConfig,
  type SkillId,
  type SnapshotSource,
} from '../src/snapshots/types.js';
import {
  RECIPE_FIELDS,
  SKILLS_WITHOUT_CALC,
  hubVariant,
  mergeActions,
  parseCalcModule,
  parseRecipeRow,
  validateActionsSnapshot,
  type CalcDraft,
  type RecipeDraft,
} from './lib/actions.js';
import { evalLuaModule } from './lib/lua.js';
import { buildItemIndex, skillWikiName, unmatchedItems } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import {
  BUCKET_PAGE_SIZE,
  MAPPING_URL,
  bucketQuery,
  bucketUrl,
  fetchBucket,
  fetchMapping,
  fetchRawPage,
  firstExistingPage,
  rawPageUrl,
} from './lib/wiki.js';

async function main(): Promise<void> {
  const skill = process.argv[2] as SkillId | undefined;
  if (!skill || !SKILL_IDS.includes(skill)) {
    throw new Error(`Usage: sync-skill <skillId>  (one of: ${SKILL_IDS.join(', ')})`);
  }
  const wikiName = skillWikiName(skill);
  const sources: SnapshotSource[] = [];

  const query = bucketQuery('recipe', RECIPE_FIELDS, ['uses_skill', wikiName]);
  const recipeRows = await fetchBucket(query);
  sources.push({
    label: 'recipe bucket',
    url: bucketUrl(`${query}.limit(${BUCKET_PAGE_SIZE}).run()`),
  });
  const recipes: RecipeDraft[] = [];
  const skipReasons = new Map<string, number>();
  for (const row of recipeRows) {
    const p = parseRecipeRow(row, skill);
    if (p.ok) recipes.push(p.value);
    else skipReasons.set(p.reason, (skipReasons.get(p.reason) ?? 0) + 1);
  }

  const moduleTitle = `Module:Skill calc/${wikiName}`;
  const lua = await fetchRawPage(moduleTitle);
  let calc: CalcDraft[] = [];
  let calcSkipped = 0;
  if (lua == null) {
    if (!SKILLS_WITHOUT_CALC.has(skill))
      throw new Error(`${moduleTitle} returned 404 but is expected to exist`);
  } else {
    const parsed = parseCalcModule(evalLuaModule(lua));
    calc = parsed.rows;
    calcSkipped = parsed.skipped.length;
    sources.push({ label: moduleTitle, url: rawPageUrl(moduleTitle) });
  }

  const items = buildItemIndex(await fetchMapping());
  sources.push({ label: 'GE item mapping', url: MAPPING_URL });

  const { actions, stats } = mergeActions(recipes, calc, items);
  const variant = hubVariant(skill, lua != null, recipeRows.length);
  const snapshot: ActionsSnapshot = { skill, syncedAt: new Date().toISOString(), sources, actions };
  const errors = validateActionsSnapshot(snapshot, variant);

  const trainingPage = await firstExistingPage([
    `${wikiName} training`,
    `Pay-to-play ${wikiName} training`,
  ]);
  if (!trainingPage) errors.push(`no training guide page found for ${wikiName}`);

  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`${skill}: ${errors.length} validation error(s); nothing written`);
  }

  const dir = join(DATA_DIR, 'skills', skill);
  const hubPath = join(dir, 'hub.json');
  const previousHub = readJson<Partial<HubConfig>>(hubPath);
  const hub: HubConfig = {
    skill,
    variant,
    uniqueTabs: Array.isArray(previousHub?.uniqueTabs) ? previousHub.uniqueTabs : [],
    wikiTrainingPage: trainingPage!,
  };
  const actionsChanged = writeSnapshot(join(dir, 'actions.json'), snapshot);
  const hubChanged = writeJsonIfChanged(hubPath, hub);

  const unmatched = unmatchedItems(actions.flatMap((a) => [a.inputs, a.outputs]));
  const skipped = [...skipReasons.values()].reduce((a, b) => a + b, 0);
  console.log(
    `${skill}: ${actions.length} actions (${stats.recipeActions} recipe, ${stats.calcActions} calc; ` +
      `${recipeRows.length} recipe rows, ${calc.length} calc rows, ${stats.calcMerged} calc merged into recipes, ` +
      `${stats.nodeDuplicates} node-page duplicates + ${stats.duplicatesDropped} exact duplicates dropped, ` +
      `${stats.membersAssumed} members flags assumed, ${skipped} recipe + ${calcSkipped} calc rows skipped), ` +
      `${unmatched.length} item names without a GE id, hub=${variant}, ` +
      `actions.json ${actionsChanged ? 'written' : 'unchanged'}, hub.json ${hubChanged ? 'written' : 'unchanged'}`,
  );
  if (process.argv.includes('--verbose')) {
    for (const [reason, n] of skipReasons) console.log(`  skipped ${n}: ${reason}`);
    console.log(`  no GE id: ${unmatched.join(', ')}`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
