/**
 * pnpm sync:hunter
 * Writes the snapshots behind the Hunter hub's unique tabs:
 * - server/data/skills/hunter/rumours.json: tiers, guild hunters, creatures and drop rates.
 * - server/data/skills/hunter/birdhouses.json: the bird house table, with each tier's log.
 * - server/data/skills/hunter/areas.json: the Hunter page's "Hunter areas" table.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  HubConfig,
  HunterAreasSnapshot,
  HunterBirdhousesSnapshot,
  HunterRumoursSnapshot,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  BIRDHOUSE_PAGE,
  BIRDHOUSE_TABLE_PAGE,
  HUNTER_PAGE,
  RUMOURS_PAGE,
  buildBirdhouses,
  parseBirdhouseTable,
  parseFillMinutes,
  parseHunterAreas,
  parseRumours,
  validateAreas,
  validateBirdhouses,
  validateRumours,
} from './lib/hunter.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchPages, fetchRawPage, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'rumours', label: 'Rumours' },
  { id: 'birdhouses', label: 'Bird houses' },
  { id: 'areas', label: 'Hunter areas' },
];

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}
const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'hunter');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No hunter hub.json: run `pnpm sync:skill hunter` first.');

  const parsedRumours = parseRumours(await rawPage(RUMOURS_PAGE));
  const { tiers, ...birdhouseFacts } = parseBirdhouseTable(await rawPage(BIRDHOUSE_TABLE_PAGE));
  const fillMinutes = parseFillMinutes(await rawPage(BIRDHOUSE_PAGE));
  const rows = parseHunterAreas(await rawPage(HUNTER_PAGE));
  const housePages = await fetchPages(tiers.map((t) => t.wikiPage));
  const items = buildItemIndex(await fetchMapping());

  const now = new Date().toISOString();
  const rumours: HunterRumoursSnapshot = {
    skill: 'hunter',
    syncedAt: now,
    sources: [source(RUMOURS_PAGE)],
    ...parsedRumours,
  };
  const birdhouses: HunterBirdhousesSnapshot = {
    skill: 'hunter',
    syncedAt: now,
    sources: [
      ...[BIRDHOUSE_TABLE_PAGE, BIRDHOUSE_PAGE, ...tiers.map((t) => t.wikiPage)].map(source),
      { label: 'GE item mapping', url: MAPPING_URL },
    ],
    housesPerRun: birdhouseFacts.housesPerRun,
    fillMinutes,
    runSeconds: birdhouseFacts.runSeconds,
    notes: birdhouseFacts.notes,
    tiers: buildBirdhouses(tiers, housePages, items),
  };
  const areas: HunterAreasSnapshot = {
    skill: 'hunter',
    syncedAt: now,
    sources: [source(HUNTER_PAGE)],
    rows,
  };

  const errors = [
    ...validateRumours(rumours),
    ...validateBirdhouses(birdhouses),
    ...validateAreas(areas),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`hunter: ${errors.length} validation error(s); nothing written`);
  }

  const rumoursChanged = writeSnapshot(join(dir, 'rumours.json'), rumours);
  const birdhousesChanged = writeSnapshot(join(dir, 'birdhouses.json'), birdhouses);
  const areasChanged = writeSnapshot(join(dir, 'areas.json'), areas);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const noId = birdhouses.tiers.filter((t) => t.logItemId == null).map((t) => t.log);
  console.log(
    `hunter rumours: ${rumours.tiers.length} tiers, ${rumours.hunters.length} guild hunters, ` +
      `${rumours.creatures.length} creatures, ${rumours.dropRates.length} drop rates, ` +
      `rumours.json ${state(rumoursChanged)}`,
  );
  console.log(
    `hunter birdhouses: ${birdhouses.tiers.length} tiers (${noId.length} logs without a GE id` +
      `${noId.length ? `: ${noId.join(', ')}` : ''}), birdhouses.json ${state(birdhousesChanged)}`,
  );
  console.log(
    `hunter areas: ${rows.length} rows in ${new Set(rows.map((r) => r.area)).size} areas, ` +
      `areas.json ${state(areasChanged)}, hub.json ${state(hubChanged)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
