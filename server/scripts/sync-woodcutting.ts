/**
 * pnpm sync:woodcutting
 * Writes the snapshots behind the Woodcutting hub's unique tabs:
 * - server/data/skills/woodcutting/axes.json: the Wiki's Axe page tables.
 * - server/data/skills/woodcutting/forestry.json: the Forestry Shop's stock lines.
 * - server/data/skills/woodcutting/trees.json: one row per distinct tree in actions.json.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ActionsSnapshot,
  HubConfig,
  SnapshotSource,
  WoodcuttingAxesSnapshot,
  WoodcuttingForestrySnapshot,
  WoodcuttingTreesSnapshot,
} from '../src/snapshots/types.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchRawPage, rawPageUrl } from './lib/wiki.js';
import {
  AXE_PAGE,
  FORESTRY_PAGE,
  buildAxes,
  buildForestry,
  buildTrees,
  parseAxes,
  parseForestryShop,
  validateAxes,
  validateForestry,
  validateTrees,
} from './lib/woodcutting.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'axes', label: 'Axes' },
  { id: 'forestry', label: 'Forestry shop' },
  { id: 'trees', label: 'Trees' },
];
const verbose = process.argv.includes('--verbose');

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'woodcutting');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  const actions = readJson<ActionsSnapshot>(join(dir, 'actions.json'));
  if (!hub || !actions)
    throw new Error(
      'No woodcutting hub.json or actions.json: run `pnpm sync:skill woodcutting` first.',
    );

  const parsedAxes = parseAxes(await rawPage(AXE_PAGE));
  const parsedForestry = parseForestryShop(await rawPage(FORESTRY_PAGE));
  const items = buildItemIndex(await fetchMapping());

  const mappingSource: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };
  const now = new Date().toISOString();
  const axes: WoodcuttingAxesSnapshot = {
    skill: 'woodcutting',
    syncedAt: now,
    sources: [{ label: AXE_PAGE, url: rawPageUrl(AXE_PAGE) }, mappingSource],
    axes: buildAxes(parsedAxes, items),
  };
  const forestry: WoodcuttingForestrySnapshot = {
    skill: 'woodcutting',
    syncedAt: now,
    sources: [{ label: FORESTRY_PAGE, url: rawPageUrl(FORESTRY_PAGE) }, mappingSource],
    rewards: buildForestry(parsedForestry, items),
  };
  const trees: WoodcuttingTreesSnapshot = {
    skill: 'woodcutting',
    syncedAt: now,
    sources: actions.sources.map((s) => ({
      label: `skills/woodcutting/actions.json (${s.label})`,
      url: s.url,
    })),
    trees: buildTrees(actions.actions),
  };

  const errors = [...validateAxes(axes), ...validateForestry(forestry), ...validateTrees(trees)];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`woodcutting: ${errors.length} validation error(s); nothing written`);
  }

  const axesChanged = writeSnapshot(join(dir, 'axes.json'), axes);
  const forestryChanged = writeSnapshot(join(dir, 'forestry.json'), forestry);
  const treesChanged = writeSnapshot(join(dir, 'trees.json'), trees);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const noId = (rows: { name: string; itemId: number | null }[]) =>
    rows.filter((r) => r.itemId == null).map((r) => r.name);
  const inGroup = (group: string) => axes.axes.filter((a) => a.group === group).length;
  console.log(
    `woodcutting axes: ${axes.axes.length} rows (${inGroup('standard')} standard, ${inGroup('felling')} felling, ` +
      `${inGroup('other')} other; ${noId(axes.axes).length} without a GE id), axes.json ${state(axesChanged)}`,
  );
  console.log(
    `woodcutting forestry: ${forestry.rewards.length} rewards (${noId(forestry.rewards).length} without a GE id, ` +
      `${forestry.rewards.filter((r) => r.materialNotes.length).length} with a free-text material), ` +
      `forestry.json ${state(forestryChanged)}`,
  );
  console.log(
    `woodcutting trees: ${trees.trees.length} rows from ${actions.actions.length} actions ` +
      `(${noId(trees.trees).length} without a GE id), trees.json ${state(treesChanged)}, ` +
      `hub.json ${state(hubChanged)}`,
  );
  if (verbose) {
    console.log(`  axes without a GE id: ${noId(axes.axes).join(', ')}`);
    console.log(`  rewards without a GE id: ${noId(forestry.rewards).join(', ')}`);
    console.log(`  trees: ${trees.trees.map((t) => `${t.name} (${t.item})`).join(', ')}`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
