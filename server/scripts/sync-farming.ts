/**
 * pnpm sync:farming
 * Writes the snapshots behind the Farming hub's unique tabs:
 * - server/data/skills/farming/run-setup.json: tools, gear and unlocks for each farming run.
 * - server/data/skills/farming/crops.json: every crop in the Wiki's seed tables.
 * - server/data/skills/farming/patches.json: every patch, its requirements and its teleports.
 * - server/data/skills/farming/rewards.json: the Tithe Farm, farming contracts and seed packs.
 * It also lists the four tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ActionsSnapshot,
  DiariesSnapshot,
  FarmingCropsSnapshot,
  FarmingPatchesSnapshot,
  FarmingRewardsSnapshot,
  FarmingRunSetupSnapshot,
  HubConfig,
  QuestsSnapshot,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  ALLOTMENT_PATCHES_PAGE,
  AMULET_PAGE,
  BALLOON_PAGE,
  BUCKET_PAGE,
  CONTRACTS_PAGE,
  GLIDER_PAGE,
  LEPRECHAUN_PAGE,
  PATCH_PAGES,
  RUNS_PAGE,
  SEED_PACK_PAGE,
  SEED_PAGES,
  SPECIAL_PATCHES_PAGE,
  SPECIAL_SEEDS_PAGE,
  TITHE_PAGE,
  TITHE_STRATEGY_PAGE,
  TRAINING_PAGE,
  buildCrops,
  buildPatches,
  calculatorSeeds,
  parseAllotmentPatches,
  parseBalloonRoutes,
  parseBucket,
  parseClearCost,
  parseContracts,
  parseFairyRing,
  parseFruitTreeXp,
  parseLeprechaun,
  parsePatchPage,
  parseProfitYield,
  parseRuns,
  parseSeedPacks,
  parseSeedPage,
  parseSpecialPatches,
  parseSpecialSaplings,
  parseSpecialSeeds,
  parseTithePlants,
  parseTithePoints,
  parseTitheRewards,
  parseUnlocks,
  transportTitles,
  validateCrops,
  validatePatches,
  validateRewards,
  validateRunSetup,
} from './lib/farming.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchPages, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'run-setup', label: 'Run setup' },
  { id: 'crops', label: 'Crops' },
  { id: 'patches', label: 'Patches' },
  { id: 'rewards', label: 'Tithe Farm and contracts' },
];
const COMPOST = 'Ultracompost';

const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });
const MAPPING: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };

function required<T>(path: string, command: string): T {
  const data = readJson<T>(join(DATA_DIR, path));
  if (!data) throw new Error(`No ${path}: run \`${command}\` first.`);
  return data;
}

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'farming');
  const hub = required<HubConfig>('skills/farming/hub.json', 'pnpm sync:skill farming');
  const actions = required<ActionsSnapshot>(
    'skills/farming/actions.json',
    'pnpm sync:skill farming',
  );
  const quests = required<QuestsSnapshot>('shared/quests.json', 'pnpm sync:shared');
  const diaries = required<DiariesSnapshot>('shared/diaries.json', 'pnpm sync:shared');
  const index = {
    quests: new Set(quests.quests.map((q) => q.name)),
    diaryAreas: [...new Set(diaries.tiers.map((t) => t.area))],
  };

  // One request for every page, not one each.
  const seedPages = [...SEED_PAGES.map((p) => p.page), SPECIAL_SEEDS_PAGE];
  const patchPages = [
    ALLOTMENT_PATCHES_PAGE,
    ...PATCH_PAGES.map((p) => p.page),
    SPECIAL_PATCHES_PAGE,
  ];
  const fetched = await fetchPages([
    ...seedPages,
    ...patchPages,
    TRAINING_PAGE,
    RUNS_PAGE,
    GLIDER_PAGE,
    BALLOON_PAGE,
    LEPRECHAUN_PAGE,
    BUCKET_PAGE,
    AMULET_PAGE,
    TITHE_PAGE,
    TITHE_STRATEGY_PAGE,
    CONTRACTS_PAGE,
    SEED_PACK_PAGE,
  ]);
  const page = (title: string): string => {
    const p = fetched.get(title);
    if (!p) throw new Error(`"${title}" not found`);
    if (p.title !== title) throw new Error(`"${title}" redirects to "${p.title}"`);
    return p.text;
  };
  const guides = {
    [TRAINING_PAGE]: page(TRAINING_PAGE),
    [RUNS_PAGE]: page(RUNS_PAGE),
    [GLIDER_PAGE]: page(GLIDER_PAGE),
    [BALLOON_PAGE]: page(BALLOON_PAGE),
  };

  const parsedCrops = [
    ...SEED_PAGES.flatMap((p) => parseSeedPage(page(p.page), p.type, p.page)),
    ...parseSpecialSeeds(page(SPECIAL_SEEDS_PAGE)),
  ];
  const parsedPatches = [
    ...parseAllotmentPatches(page(ALLOTMENT_PATCHES_PAGE), index),
    ...PATCH_PAGES.flatMap((p) => parsePatchPage(page(p.page), p, index)),
    ...parseSpecialPatches(page(SPECIAL_PATCHES_PAGE), index),
  ];
  const linked = await fetchPages(transportTitles(parsedPatches.map((p) => p.transportCell)));
  const balloons = parseBalloonRoutes(guides[BALLOON_PAGE]);
  const logs = await fetchPages(balloons.map((b) => b.log));
  const items = buildItemIndex(await fetchMapping());

  const stamp = { skill: 'farming' as const, syncedAt: new Date().toISOString() };
  const crops: FarmingCropsSnapshot = {
    ...stamp,
    sources: [
      ...[...seedPages, TRAINING_PAGE, SPECIAL_PATCHES_PAGE].map(source),
      { label: 'Skill calculator (seeds per patch)', url: rawPageUrl('Module:Skill calc/Farming') },
      MAPPING,
    ],
    crops: buildCrops(
      parsedCrops,
      parseFruitTreeXp(guides[TRAINING_PAGE]),
      parseSpecialSaplings(page(SPECIAL_PATCHES_PAGE)),
      calculatorSeeds(actions.actions),
      items,
    ),
  };
  const patches: FarmingPatchesSnapshot = {
    ...stamp,
    sources: [...patchPages, TRAINING_PAGE, RUNS_PAGE, BALLOON_PAGE].map(source),
    ...buildPatches(
      parsedPatches,
      guides,
      new Map([...linked, ...logs]),
      balloons,
      crops.crops,
      index,
    ),
  };
  const herb = crops.crops.find((c) => c.type === 'herb');
  const runSetup: FarmingRunSetupSnapshot = {
    ...stamp,
    sources: [
      ...[
        RUNS_PAGE,
        TRAINING_PAGE,
        GLIDER_PAGE,
        BALLOON_PAGE,
        'Herb patch/Seeds',
        LEPRECHAUN_PAGE,
        BUCKET_PAGE,
        AMULET_PAGE,
      ].map(source),
      MAPPING,
    ],
    ...parseRuns(guides[RUNS_PAGE], {
      amulet: page(AMULET_PAGE),
      carried: new Set(patches.carried.map((c) => c.name)),
    }),
    clearCost: parseClearCost(guides[TRAINING_PAGE]),
    leprechaunStores: parseLeprechaun(page(LEPRECHAUN_PAGE)),
    compost: {
      item: COMPOST,
      itemId: items.get(COMPOST)?.id ?? null,
      bucket: BUCKET_PAGE,
      usesPerBucket: parseBucket(page(BUCKET_PAGE)),
    },
    herbsForXp: herb?.harvestCount ?? 0,
    herbsForProfit: parseProfitYield(page('Herb patch/Seeds')),
    ...parseFairyRing(guides[RUNS_PAGE], guides[GLIDER_PAGE]),
    unlocks: parseUnlocks(guides, index),
  };
  const rewards: FarmingRewardsSnapshot = {
    ...stamp,
    sources: [TITHE_PAGE, TITHE_STRATEGY_PAGE, CONTRACTS_PAGE, SEED_PACK_PAGE].map(source),
    plants: parseTithePlants(page(TITHE_PAGE), page(TITHE_STRATEGY_PAGE)),
    rewards: parseTitheRewards(page(TITHE_PAGE)),
    ...parseTithePoints(page(TITHE_PAGE), page(TITHE_STRATEGY_PAGE)),
    contracts: parseContracts(page(CONTRACTS_PAGE)),
    seedPacks: parseSeedPacks(page(SEED_PACK_PAGE)),
  };

  const errors = [
    ...validateCrops(crops),
    ...validatePatches(patches),
    ...validateRunSetup(runSetup),
    ...validateRewards(rewards),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`farming: ${errors.length} validation error(s); nothing written`);
  }

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const runsChanged = writeSnapshot(join(dir, 'run-setup.json'), runSetup);
  const cropsChanged = writeSnapshot(join(dir, 'crops.json'), crops);
  const patchesChanged = writeSnapshot(join(dir, 'patches.json'), patches);
  const rewardsChanged = writeSnapshot(join(dir, 'rewards.json'), rewards);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(join(dir, 'hub.json'), {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const noId = [
    ...new Set(
      crops.crops.flatMap((c) => [
        ...(c.seedItemId == null ? [c.seed] : []),
        ...(c.sapling && c.saplingItemId == null ? [c.sapling] : []),
        ...(c.produce && c.produceItemId == null ? [c.produce] : []),
        ...c.payment.filter((p) => p.itemId == null).map((p) => p.item),
      ]),
    ),
  ];
  console.log(
    `farming run-setup: ${runSetup.runs.length} runs, run-setup.json ${state(runsChanged)}`,
  );
  console.log(
    `farming crops: ${crops.crops.length} crops, crops.json ${state(cropsChanged)}; ` +
      `${noId.length} items without a GE id${noId.length ? ` (${noId.join(', ')})` : ''}`,
  );
  console.log(
    `farming patches: ${patches.patches.length} patch rows, ${patches.spells.length} spells, ` +
      `patches.json ${state(patchesChanged)}`,
  );
  console.log(
    `farming rewards: ${rewards.rewards.length} rewards, ${rewards.contracts
      .map((c) => `${c.tasks.length} ${c.name.toLowerCase()}`)
      .join(', ')} contract tasks, rewards.json ${state(rewardsChanged)}, ` +
      `hub.json ${state(hubChanged)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
