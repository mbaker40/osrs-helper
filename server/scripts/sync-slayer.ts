/**
 * pnpm sync:slayer
 * Writes the snapshots behind the Slayer hub's unique tabs:
 * - server/data/skills/slayer/masters.json: every Slayer Master's task list with its weights.
 * - server/data/skills/slayer/rewards.json: the Slayer Rewards shop.
 * - server/data/skills/slayer/points.json: reward points per task and the streak bonuses.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  HubConfig,
  QuestsSnapshot,
  SlayerMastersSnapshot,
  SlayerPointsSnapshot,
  SlayerRewardsSnapshot,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  MASTERS_PAGE,
  POINTS_PAGE,
  REWARDS_PAGE,
  TASK_PAGE,
  TASK_PAGES,
  joinRewards,
  parseAssignments,
  parseMasters,
  parsePoints,
  parseRewards,
  parseTasks,
  validateMasters,
  validatePoints,
  validateRewards,
} from './lib/slayer.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { fetchRawPage, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'masters', label: 'Masters and tasks' },
  { id: 'rewards', label: 'Rewards' },
  { id: 'points', label: 'Points planner' },
];

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}
const pageSource = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'slayer');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No slayer hub.json: run `pnpm sync:skill slayer` first.');
  const quests = readJson<QuestsSnapshot>(join(DATA_DIR, 'shared', 'quests.json'));
  if (!quests) throw new Error('No quests.json: run `pnpm sync:shared` first.');
  const questNames = quests.quests.map((q) => q.name);

  const rewardsPage = await rawPage(REWARDS_PAGE);
  const assignments = parseAssignments(await rawPage(TASK_PAGE), questNames);
  const parsedMasters = [];
  for (const m of parseMasters(await rawPage(MASTERS_PAGE), rewardsPage, questNames)) {
    const page = TASK_PAGES[m.id];
    if (!page) throw new Error(`${MASTERS_PAGE}: no task page known for ${m.name}`);
    parsedMasters.push({
      ...m,
      tasks: parseTasks(await rawPage(page), m.id, assignments, questNames),
    });
  }
  const joined = joinRewards(parsedMasters, parseRewards(rewardsPage));
  const parsedPoints = parsePoints(await rawPage(POINTS_PAGE), joined.masters);

  const now = new Date().toISOString();
  const masters: SlayerMastersSnapshot = {
    skill: 'slayer',
    syncedAt: now,
    sources: [MASTERS_PAGE, TASK_PAGE, ...joined.masters.map((m) => TASK_PAGES[m.id]!)].map((p) =>
      pageSource(p),
    ),
    masters: joined.masters,
  };
  const rewards: SlayerRewardsSnapshot = {
    skill: 'slayer',
    syncedAt: now,
    sources: [pageSource(REWARDS_PAGE)],
    rewards: joined.rewards,
  };
  const points: SlayerPointsSnapshot = {
    skill: 'slayer',
    syncedAt: now,
    sources: [pageSource(POINTS_PAGE)],
    ...parsedPoints,
  };

  const errors = [
    ...validateMasters(masters),
    ...validateRewards(rewards, masters),
    ...validatePoints(points, masters),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`slayer: ${errors.length} validation error(s); nothing written`);
  }

  const mastersChanged = writeSnapshot(join(dir, 'masters.json'), masters);
  const rewardsChanged = writeSnapshot(join(dir, 'rewards.json'), rewards);
  const pointsChanged = writeSnapshot(join(dir, 'points.json'), points);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const filled = parsedMasters.flatMap((m) =>
    m.tasks.filter((t) => t.filled).map((t) => `${t.name} (${m.name})`),
  );
  console.log(
    `slayer masters: ${masters.masters.map((m) => `${m.name} ${m.tasks.length}`).join(', ')}; ` +
      `masters.json ${state(mastersChanged)}`,
  );
  if (filled.length)
    console.log(`  requirements from the list of assignments: ${filled.join(', ')}`);
  console.log(
    `slayer rewards: ${(['unlock', 'extend', 'buy', 'tasks', 'cosmetics'] as const)
      .map((s) => `${rewards.rewards.filter((r) => r.section === s).length} ${s}`)
      .join(', ')}; rewards.json ${state(rewardsChanged)}`,
  );
  console.log(
    `slayer points: ${points.masters.length} masters, ${points.milestones.length} milestones; ` +
      `points.json ${state(pointsChanged)}, hub.json ${state(hubChanged)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
