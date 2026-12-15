/**
 * pnpm sync:fletching
 * Writes the snapshots behind the Fletching hub's unique tabs:
 * - server/data/skills/fletching/bows.json: bows, crossbows and shields, stage by stage.
 * - server/data/skills/fletching/projectiles.json: arrows, bolts, darts, javelins and others.
 * - server/data/skills/fletching/vale-totems.json: totems by wood, and the rewards.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ActionsSnapshot,
  FletchingBowsSnapshot,
  FletchingProjectilesSnapshot,
  FletchingValeTotemsSnapshot,
  HubConfig,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  CREATION_TEMPLATE,
  CROSSBOWS_TEMPLATE,
  FLETCHING_PAGE,
  LEVELS_PAGE,
  OFFERINGS_PAGE,
  PROJECTILE_PAGES,
  SHIELDS_TEMPLATE,
  TRAINING_PAGE,
  VALE_PAGE,
  buildBows,
  buildProjectiles,
  buildVale,
  parseBowTables,
  parseDartTipQuest,
  parseOfferings,
  parseTotemRecipes,
  parseUnlocks,
  parseVale,
  validateBows,
  validateProjectiles,
  validateVale,
} from './lib/fletching.js';
import { buildItemIndex, cmpStr } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchPages, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'bows', label: 'Bows' },
  { id: 'projectiles', label: 'Projectiles' },
  { id: 'vale-totems', label: 'Vale Totems' },
];

const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });
const MAPPING: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'fletching');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  const actions = readJson<ActionsSnapshot>(join(dir, 'actions.json'))?.actions;
  if (!hub || !actions)
    throw new Error('No fletching hub or actions: run `pnpm sync:skill fletching` first.');

  const titles = [
    ...new Set([
      FLETCHING_PAGE,
      CROSSBOWS_TEMPLATE,
      SHIELDS_TEMPLATE,
      ...PROJECTILE_PAGES,
      TRAINING_PAGE,
      LEVELS_PAGE,
      VALE_PAGE,
      CREATION_TEMPLATE,
      OFFERINGS_PAGE,
    ]),
  ];
  const fetched = await fetchPages(titles);
  const pages = new Map([...fetched].map(([title, p]) => [title, p.text]));
  const page = (title: string): string => {
    const text = pages.get(title);
    if (text == null) throw new Error(`"${title}" not found`);
    return text;
  };
  const unlocks = parseUnlocks(page(LEVELS_PAGE));
  const items = buildItemIndex(await fetchMapping());

  const now = new Date().toISOString();
  const bows: FletchingBowsSnapshot = {
    skill: 'fletching',
    syncedAt: now,
    sources: [FLETCHING_PAGE, CROSSBOWS_TEMPLATE, SHIELDS_TEMPLATE, LEVELS_PAGE].map(source),
    bows: buildBows(
      parseBowTables(page(FLETCHING_PAGE), page(CROSSBOWS_TEMPLATE), page(SHIELDS_TEMPLATE)),
      actions,
      unlocks,
    ),
  };
  const projectiles: FletchingProjectilesSnapshot = {
    skill: 'fletching',
    syncedAt: now,
    sources: [...PROJECTILE_PAGES, LEVELS_PAGE].map(source),
    dartTipQuest: parseDartTipQuest(page(TRAINING_PAGE)),
    projectiles: buildProjectiles(pages, actions, unlocks),
  };
  const vale: FletchingValeTotemsSnapshot = {
    skill: 'fletching',
    syncedAt: now,
    sources: [...[VALE_PAGE, CREATION_TEMPLATE, OFFERINGS_PAGE].map(source), MAPPING],
    ...buildVale(
      parseVale(page(VALE_PAGE)),
      parseTotemRecipes(page(CREATION_TEMPLATE)),
      parseOfferings(page(OFFERINGS_PAGE)),
      items,
    ),
  };

  const errors = [
    ...validateBows(bows),
    ...validateProjectiles(projectiles),
    ...validateVale(vale),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`fletching: ${errors.length} validation error(s); nothing written`);
  }

  const bowsChanged = writeSnapshot(join(dir, 'bows.json'), bows);
  const projectilesChanged = writeSnapshot(join(dir, 'projectiles.json'), projectiles);
  const valeChanged = writeSnapshot(join(dir, 'vale-totems.json'), vale);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const noId = [
    ...new Set([
      ...[...bows.bows.flatMap((b) => b.steps), ...projectiles.projectiles]
        .flatMap((s) => [...s.inputs, s.output])
        .filter((i) => i.itemId == null)
        .map((i) => i.item),
      ...vale.tiers
        .flatMap((t) => t.decorations)
        .filter((d) => d.itemId == null)
        .map((d) => d.item),
      ...vale.rewards.filter((r) => r.itemId == null).map((r) => r.name),
    ]),
  ].sort(cmpStr);
  console.log(`fletching bows: ${bows.bows.length} products, bows.json ${state(bowsChanged)}`);
  console.log(
    `fletching projectiles: ${projectiles.projectiles.length} rows, ` +
      `projectiles.json ${state(projectilesChanged)}`,
  );
  console.log(
    `fletching vale-totems: ${vale.tiers.length} totems, ${vale.rewards.length} rewards, ` +
      `vale-totems.json ${state(valeChanged)}, hub.json ${state(hubChanged)}; ` +
      `${noId.length} items without a GE id${noId.length ? ` (${noId.join(', ')})` : ''}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
