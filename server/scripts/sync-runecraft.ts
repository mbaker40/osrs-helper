/**
 * pnpm sync:runecraft
 * Writes the snapshots behind the Runecraft hub's unique tabs from the OSRS Wiki:
 * - server/data/skills/runecraft/runes.json: runes, their levels and multiple-rune levels.
 * - server/data/skills/runecraft/pouches.json: essence pouches and their capacities.
 * - server/data/skills/runecraft/rift.json: the Rewards Guardian's reward lines.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ActionsSnapshot,
  HubConfig,
  RunecraftPouchesSnapshot,
  RunecraftRiftSnapshot,
  RunecraftRunesSnapshot,
  SnapshotSource,
} from '../src/snapshots/types.js';
import { buildItemIndex } from './lib/normalize.js';
import {
  DROPSLINE_FIELDS,
  REWARDS_PAGE,
  RUNECRAFT_PAGE,
  buildPouches,
  buildRewards,
  buildRunes,
  crossCheckDrops,
  parseCapacityTable,
  parseMultipleRunes,
  parsePouchTable,
  parseRewards,
  parseRuneTable,
  validatePouches,
  validateRift,
  validateRunes,
} from './lib/runecraft.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import {
  BUCKET_PAGE_SIZE,
  MAPPING_URL,
  bucketQuery,
  bucketUrl,
  fetchBucket,
  fetchMapping,
  fetchRawPage,
  rawPageUrl,
} from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'runes', label: 'Runes' },
  { id: 'pouches', label: 'Pouches' },
  { id: 'rift', label: 'Rift rewards' },
];
const verbose = process.argv.includes('--verbose');

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'runecraft');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  const actions = readJson<ActionsSnapshot>(join(dir, 'actions.json'));
  if (!hub || !actions)
    throw new Error('No runecraft hub.json or actions.json. Run pnpm sync:skill runecraft first.');

  const skillPage = await rawPage(RUNECRAFT_PAGE);
  const runeTable = parseRuneTable(skillPage);
  const multiples = parseMultipleRunes(skillPage);
  const pouchTable = parsePouchTable(skillPage);

  // A pouch whose level is a range (colossal) has its capacity steps on its own page.
  const capacitySteps = new Map<string, { level: number; capacity: number }[]>();
  for (const p of pouchTable.filter((r) => r.levelMax != null))
    capacitySteps.set(p.name, parseCapacityTable(await rawPage(p.name)));

  const parsedRewards = parseRewards(await rawPage(REWARDS_PAGE));
  const dropsQuery = bucketQuery('dropsline', DROPSLINE_FIELDS, ['page_name', REWARDS_PAGE]);
  const dropRows = await fetchBucket(dropsQuery);

  const items = buildItemIndex(await fetchMapping());
  const builtRunes = buildRunes(runeTable, multiples, actions.actions, items);

  const skillSource: SnapshotSource = { label: RUNECRAFT_PAGE, url: rawPageUrl(RUNECRAFT_PAGE) };
  const mappingSource: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };
  const now = new Date().toISOString();
  const runes: RunecraftRunesSnapshot = {
    skill: 'runecraft',
    syncedAt: now,
    sources: [
      skillSource,
      { label: 'skills/runecraft/actions.json (recipe bucket)', url: actions.sources[0]!.url },
      mappingSource,
    ],
    essences: builtRunes.essences,
    runes: builtRunes.runes,
  };
  const pouches: RunecraftPouchesSnapshot = {
    skill: 'runecraft',
    syncedAt: now,
    sources: [
      skillSource,
      ...[...capacitySteps.keys()].map((name) => ({ label: name, url: rawPageUrl(name) })),
    ],
    pouches: buildPouches(pouchTable, capacitySteps),
  };
  const rift: RunecraftRiftSnapshot = {
    skill: 'runecraft',
    syncedAt: now,
    sources: [
      { label: REWARDS_PAGE, url: rawPageUrl(REWARDS_PAGE) },
      {
        label: 'dropsline bucket (cross-check)',
        url: bucketUrl(`${dropsQuery}.limit(${BUCKET_PAGE_SIZE}).run()`),
      },
      mappingSource,
    ],
    sections: parsedRewards.sections,
    rewards: buildRewards(parsedRewards, items),
  };

  const errors = [
    ...validateRunes(runes),
    ...builtRunes.unmatched.map((n) => `"${n}" has multiple-rune levels but no rune table row`),
    ...validatePouches(pouches),
    ...validateRift(rift),
    ...crossCheckDrops(parsedRewards.rewards, dropRows),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`runecraft: ${errors.length} validation error(s); nothing written`);
  }

  const runesChanged = writeSnapshot(join(dir, 'runes.json'), runes);
  const pouchesChanged = writeSnapshot(join(dir, 'pouches.json'), pouches);
  const riftChanged = writeSnapshot(join(dir, 'rift.json'), rift);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const noId = (rows: { name: string; itemId: number | null }[]) =>
    rows.filter((r) => r.itemId == null).map((r) => r.name);
  const uniques = rift.rewards.filter((r) => r.unique);
  console.log(
    `runecraft runes: ${runes.runes.length} rows (${runes.runes.filter((r) => r.multipleLevels.length > 1).length} ` +
      `with multiple-rune levels, ${runes.runes.filter((r) => r.alsoUses.length).length} that use other items), ` +
      `${runes.essences.length} essences (${noId(runes.essences).length} without a GE id), ` +
      `runes.json ${state(runesChanged)}`,
  );
  console.log(
    `runecraft pouches: ${pouches.pouches.length} rows (${capacitySteps.size} with capacity steps from ` +
      `their own page), pouches.json ${state(pouchesChanged)}`,
  );
  console.log(
    `runecraft rift: ${rift.rewards.length} rewards in ${rift.sections.length} sections ` +
      `(${uniques.length} unique, ${noId(rift.rewards).length} without a GE id), ${dropRows.length} dropsline ` +
      `rows cross-checked, rift.json ${state(riftChanged)}, hub.json ${state(hubChanged)}`,
  );
  if (verbose) {
    console.log(`  essences without a GE id: ${noId(runes.essences).join(', ')}`);
    console.log(`  uniques: ${uniques.map((r) => r.name).join(', ')}`);
    console.log(`  rewards without a GE id: ${noId(rift.rewards).join(', ')}`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
