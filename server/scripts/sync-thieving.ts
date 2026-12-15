/**
 * pnpm sync:thieving
 * Writes the snapshots behind the Thieving hub's unique tabs:
 * - server/data/skills/thieving/pickpocketing.json: every NPC you can pickpocket, and its loot.
 * - server/data/skills/thieving/stalls.json: stalls, chests and pickable doors.
 * - server/data/skills/thieving/pyramid-plunder.json: Pyramid Plunder's rooms and rewards.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  HubConfig,
  SnapshotSource,
  ThievingPickpocketingSnapshot,
  ThievingPlunderSnapshot,
  ThievingStallsSnapshot,
} from '../src/snapshots/types.js';
import { buildItemIndex } from './lib/normalize.js';
import { DROPSLINE_FIELDS } from './lib/runecraft.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import {
  PLUNDER_PAGE,
  PORT_ROBERTS_PAGE,
  STALL_PAGE,
  THIEVING_PAGE,
  buildPlunder,
  buildSteals,
  buildTargets,
  parseChests,
  parseDoors,
  parseHelp,
  parsePlaceQuests,
  parsePlunder,
  parsePortRobertsSailing,
  parseStalls,
  parseTargets,
  validatePickpocketing,
  validatePlunder,
  validateStalls,
  type WikiPages,
} from './lib/thieving.js';
import {
  MAPPING_URL,
  bucketQuery,
  bucketUrl,
  fetchBucket,
  fetchMapping,
  fetchPages,
  rawPageUrl,
} from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'pickpocketing', label: 'Pickpocketing' },
  { id: 'stalls', label: 'Stalls and chests' },
  { id: 'pyramid-plunder', label: 'Pyramid Plunder' },
];

const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });
const MAPPING: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };
const pageText = (pages: WikiPages, title: string): string => {
  const page = pages.get(title);
  if (!page) throw new Error(`"${title}" not found`);
  return page.text;
};

/** One query for the loot of every page, instead of one per page. */
const luaString = (s: string) => `'${s.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
const lootQuery = (titles: readonly string[]) =>
  `${bucketQuery('dropsline', DROPSLINE_FIELDS)}.where(bucket.Or(${titles
    .map((t) => `{'page_name',${luaString(t)}}`)
    .join(',')}))`;

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'thieving');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No thieving hub.json: run `pnpm sync:skill thieving` first.');

  const base = await fetchPages([THIEVING_PAGE, STALL_PAGE, PORT_ROBERTS_PAGE, PLUNDER_PAGE]);
  const thieving = pageText(base, THIEVING_PAGE);
  const parsedTargets = parseTargets(thieving);
  const help = parseHelp(thieving);
  const parsedSteals = [
    ...parseStalls(pageText(base, STALL_PAGE)),
    ...parseChests(thieving),
    ...parseDoors(thieving),
  ];
  const sailing = parsePortRobertsSailing(pageText(base, PORT_ROBERTS_PAGE));
  const parsedPlunder = parsePlunder(pageText(base, PLUNDER_PAGE));

  const pages = await fetchPages([...parsedTargets, ...parsedSteals].map((r) => r.page));
  const lootPages = [...parsedTargets, ...parsedSteals.filter((r) => r.kind !== 'door')];
  const lootTitles = [...new Set(lootPages.map((r) => pages.get(r.page)?.title ?? r.page))];
  const bucket = await fetchBucket(lootQuery(lootTitles));
  const items = buildItemIndex(await fetchMapping());

  const { targets, warnings } = buildTargets(parsedTargets, pages, bucket, items);
  const steals = buildSteals(
    parsedSteals,
    pages,
    bucket,
    items,
    sailing,
    parsePlaceQuests(thieving),
  );

  const now = new Date().toISOString();
  const stamp = { skill: 'thieving' as const, syncedAt: now };
  const loot: SnapshotSource = {
    label: 'Bucket: dropsline (thieving)',
    url: bucketUrl(`${bucketQuery('dropsline', DROPSLINE_FIELDS)}.run()`),
  };
  const pickpocketing: ThievingPickpocketingSnapshot = {
    ...stamp,
    sources: [source(THIEVING_PAGE), loot, MAPPING],
    targets,
    help,
  };
  const stalls: ThievingStallsSnapshot = {
    ...stamp,
    sources: [source(THIEVING_PAGE), source(STALL_PAGE), source(PORT_ROBERTS_PAGE), loot, MAPPING],
    rows: steals.rows,
  };
  const plunder: ThievingPlunderSnapshot = {
    ...stamp,
    sources: [source(PLUNDER_PAGE), MAPPING],
    ...buildPlunder(parsedPlunder, items),
  };

  const errors = [
    ...validatePickpocketing(pickpocketing),
    ...validateStalls(stalls),
    ...validatePlunder(plunder),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`thieving: ${errors.length} validation error(s); nothing written`);
  }

  const pickpocketingChanged = writeSnapshot(join(dir, 'pickpocketing.json'), pickpocketing);
  const stallsChanged = writeSnapshot(join(dir, 'stalls.json'), stalls);
  const plunderChanged = writeSnapshot(join(dir, 'pyramid-plunder.json'), plunder);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const noId = (rows: readonly { name: string; itemId: number | null }[]) => {
    const names = [...new Set(rows.filter((r) => r.itemId == null).map((r) => r.name))];
    return `${names.length} without a GE id${names.length ? ` (${names.join(', ')})` : ''}`;
  };
  const count = (kind: string) => stalls.rows.filter((r) => r.kind === kind).length;
  const targetLoot = targets.flatMap((t) => t.loot);
  const stealLoot = stalls.rows.flatMap((r) => r.loot);
  console.log(
    `thieving pickpocketing: ${targets.length} targets, ` +
      `${targets.filter((t) => t.curves.length === 0).length} without a success chart, ` +
      `${targets.filter((t) => t.stunSeconds == null).length} without a stun time, ` +
      `${targetLoot.length} loot lines, ${noId(targetLoot)}, ` +
      `pickpocketing.json ${state(pickpocketingChanged)}`,
  );
  console.log(
    `thieving stalls: ${count('stall')} stalls, ${count('chest')} chests, ${count('door')} doors, ` +
      `${stealLoot.length} loot lines, ${noId(stealLoot)}, stalls.json ${state(stallsChanged)}`,
  );
  console.log(
    `thieving pyramid-plunder: ${plunder.rooms.length} rooms, ${plunder.sceptreRuns.length} run odds, ` +
      `${plunder.artefacts.length} artefacts, ${noId([...plunder.artefacts, plunder.unique])}, ` +
      `pyramid-plunder.json ${state(plunderChanged)}, hub.json ${state(hubChanged)}`,
  );
  for (const w of [...warnings, ...steals.warnings]) console.warn(`  ! sources disagree: ${w}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
