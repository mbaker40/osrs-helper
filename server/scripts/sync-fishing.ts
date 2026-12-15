/**
 * pnpm sync:fishing
 * Writes the snapshots behind the Fishing hub's unique tabs:
 * - server/data/skills/fishing/spots.json: the Wiki's fishing spots, with levels from actions.json.
 * - server/data/skills/fishing/tempoross.json: points, XP, rates and rewards from Tempoross.
 * - server/data/skills/fishing/fish.json: the Wiki's fish table.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ActionsSnapshot,
  FishingFishSnapshot,
  FishingSpotsSnapshot,
  FishingTemporossSnapshot,
  HubConfig,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  FISH_PAGE,
  SPOTS_PAGE,
  TEMPOROSS_PAGE,
  buildSpots,
  parseFish,
  parsePermits,
  parsePointsTable,
  parseRates,
  parseSpots,
  parseTemporossRewards,
  parseXpPerAction,
  validateFish,
  validateSpots,
  validateTempoross,
} from './lib/fishing.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchPages, fetchRawPage, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'spots', label: 'Fishing spots' },
  { id: 'tempoross', label: 'Tempoross' },
  { id: 'fish', label: 'Fish' },
];

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}
const pageSource = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'fishing');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  const snapshot = readJson<ActionsSnapshot>(join(dir, 'actions.json'));
  if (!hub || !snapshot)
    throw new Error('No fishing hub.json or actions.json: run `pnpm sync:skill fishing` first.');
  const { actions } = snapshot;
  const actionSources = snapshot.sources
    .filter((s) => s.url !== MAPPING_URL)
    .map((s) => ({ label: `skills/fishing/actions.json (${s.label})`, url: s.url }));

  const parsedSpots = parseSpots(await rawPage(SPOTS_PAGE));
  const temporossPage = await rawPage(TEMPOROSS_PAGE);
  const fishPage = await rawPage(FISH_PAGE);
  const spotPages = await fetchPages(parsedSpots.map((s) => s.wikiPage));
  const items = buildItemIndex(await fetchMapping());
  const mappingSource = { label: 'GE item mapping', url: MAPPING_URL };

  const now = new Date().toISOString();
  const spots: FishingSpotsSnapshot = {
    skill: 'fishing',
    syncedAt: now,
    sources: [pageSource(SPOTS_PAGE), ...actionSources],
    spots: buildSpots(
      parsedSpots,
      actions,
      new Map([...spotPages].map(([title, page]) => [title, page.text])),
    ),
  };
  const tempoross: FishingTemporossSnapshot = {
    skill: 'fishing',
    syncedAt: now,
    sources: [pageSource(TEMPOROSS_PAGE), mappingSource],
    points: parsePointsTable(temporossPage),
    xpPerAction: parseXpPerAction(temporossPage),
    rates: parseRates(temporossPage),
    permits: parsePermits(temporossPage),
    rewards: parseTemporossRewards(temporossPage, items),
  };
  const fish: FishingFishSnapshot = {
    skill: 'fishing',
    syncedAt: now,
    sources: [pageSource(FISH_PAGE), ...actionSources, mappingSource],
    fish: parseFish(fishPage, actions, items),
  };

  const errors = [...validateSpots(spots), ...validateTempoross(tempoross), ...validateFish(fish)];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`fishing: ${errors.length} validation error(s); nothing written`);
  }

  const spotsChanged = writeSnapshot(join(dir, 'spots.json'), spots);
  const temporossChanged = writeSnapshot(join(dir, 'tempoross.json'), tempoross);
  const fishChanged = writeSnapshot(join(dir, 'fish.json'), fish);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const without = (rows: readonly { name: string; itemId: number | null }[]) => {
    const names = rows.filter((r) => r.itemId == null).map((r) => r.name);
    return `${names.length} without a GE id (${names.join(', ')})`;
  };
  const noLevel = [
    ...new Set(
      spots.spots.flatMap((s) =>
        s.catches.filter((c) => c.fish && c.reqs.length === 0).map((c) => c.name),
      ),
    ),
  ];
  console.log(
    `fishing spots: ${spots.spots.length} rows (${spots.spots.filter((s) => s.kind === 'boat').length} boat, ` +
      `${spots.spots.filter((s) => s.untradeable).length} untradeable), fish without a level: ` +
      `${noLevel.join(', ') || 'none'}, spots.json ${state(spotsChanged)}`,
  );
  console.log(
    `fishing tempoross: ${tempoross.points.length} point awards, ${tempoross.rates.length} rate rows, ` +
      `${tempoross.rewards.length} rewards, ${without(tempoross.rewards)}, tempoross.json ${state(temporossChanged)}`,
  );
  console.log(
    `fishing fish: ${fish.fish.length} rows, ${without(fish.fish)}, fish.json ${state(fishChanged)}, ` +
      `hub.json ${state(hubChanged)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
