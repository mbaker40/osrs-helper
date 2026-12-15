/**
 * pnpm sync:construction
 * Writes the snapshots behind the Construction hub's unique tabs:
 * - server/data/skills/construction/mahogany-homes.json: contract tiers and the reward shop.
 * - server/data/skills/construction/milestones.json: the Construction page's notable milestones.
 * - server/data/skills/construction/planks.json: plank fees, Plank Make and servants.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ConstructionHomesSnapshot,
  ConstructionMilestonesSnapshot,
  ConstructionPlanksSnapshot,
  HubConfig,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  CONSTRUCTION_PAGE,
  HIRING_TEMPLATE,
  HOMES_PAGE,
  PLANK_MAKE_PAGE,
  SAWMILL_PAGE,
  SERVANT_PAGE,
  buildHomes,
  buildMilestones,
  buildPlanks,
  checkHiringRules,
  parseContractRewards,
  parseContractTiers,
  parseMilestones,
  parsePlankMake,
  parseSawmillPrices,
  parseServants,
  parseTripsPerPayment,
  validateHomes,
  validateMilestones,
  validatePlanks,
} from './lib/construction.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchPages, fetchRawPage, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'mahogany-homes', label: 'Mahogany Homes' },
  { id: 'milestones', label: 'House milestones' },
  { id: 'planks', label: 'Planks and servants' },
];

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}
const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });
const MAPPING: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'construction');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No construction hub.json: run `pnpm sync:skill construction` first.');

  const homesText = await rawPage(HOMES_PAGE);
  const tiers = parseContractTiers(homesText);
  const rewards = parseContractRewards(homesText);
  const parsedMilestones = parseMilestones(await rawPage(CONSTRUCTION_PAGE));
  const sawmill = parseSawmillPrices(await rawPage(SAWMILL_PAGE));
  const spell = parsePlankMake(await rawPage(PLANK_MAKE_PAGE));
  const servantText = await rawPage(SERVANT_PAGE);
  const tripsPerPayment = parseTripsPerPayment(servantText);
  const servants = parseServants(servantText, tripsPerPayment);
  checkHiringRules(await rawPage(HIRING_TEMPLATE));
  const titles = await fetchPages(parsedMilestones.flatMap((s) => s.rows.map((r) => r.wikiPage)));
  const items = buildItemIndex(await fetchMapping());

  const now = new Date().toISOString();
  const homes: ConstructionHomesSnapshot = {
    skill: 'construction',
    syncedAt: now,
    sources: [source(HOMES_PAGE), MAPPING],
    ...buildHomes(tiers, items),
    rewards,
  };
  const milestones: ConstructionMilestonesSnapshot = {
    skill: 'construction',
    syncedAt: now,
    sources: [source(CONSTRUCTION_PAGE)],
    sections: buildMilestones(parsedMilestones, titles),
  };
  const planks: ConstructionPlanksSnapshot = {
    skill: 'construction',
    syncedAt: now,
    sources: [
      ...[SAWMILL_PAGE, PLANK_MAKE_PAGE, SERVANT_PAGE, HIRING_TEMPLATE].map(source),
      MAPPING,
    ],
    ...buildPlanks(sawmill, spell, items),
    tripsPerPayment,
    servants,
  };

  const errors = [
    ...validateHomes(homes),
    ...validateMilestones(milestones),
    ...validatePlanks(planks),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`construction: ${errors.length} validation error(s); nothing written`);
  }

  const homesChanged = writeSnapshot(join(dir, 'mahogany-homes.json'), homes);
  const milestonesChanged = writeSnapshot(join(dir, 'milestones.json'), milestones);
  const planksChanged = writeSnapshot(join(dir, 'planks.json'), planks);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const noId = [
    ...(homes.barItemId == null ? [homes.bar] : []),
    ...homes.tiers.filter((t) => t.plankItemId == null).map((t) => t.plank),
    ...planks.planks.filter((p) => p.itemId == null).map((p) => p.name),
    ...planks.planks.filter((p) => p.logItemId == null).map((p) => p.log),
    ...planks.plankMake.runes.filter((r) => r.itemId == null).map((r) => r.item),
  ];
  console.log(
    `construction mahogany-homes: ${homes.tiers.length} tiers, ${homes.rewards.length} rewards, ` +
      `mahogany-homes.json ${state(homesChanged)}`,
  );
  console.log(
    `construction milestones: ${milestones.sections
      .map((s) => `${s.rows.length} ${s.name.toLowerCase()}`)
      .join(', ')}, milestones.json ${state(milestonesChanged)}`,
  );
  console.log(
    `construction planks: ${planks.planks.length} planks, ${planks.servants.length} servants, ` +
      `planks.json ${state(planksChanged)}, hub.json ${state(hubChanged)}; ` +
      `${noId.length} items without a GE id${noId.length ? ` (${noId.join(', ')})` : ''}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
