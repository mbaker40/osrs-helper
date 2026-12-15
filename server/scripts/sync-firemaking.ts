/**
 * pnpm sync:firemaking
 * Writes the snapshots behind the Firemaking hub's unique tabs:
 * - server/data/skills/firemaking/wintertodt.json: points, XP multipliers, reward rolls, uniques.
 * - server/data/skills/firemaking/shades.json: pyre logs, shade remains, Prayer XP and keys.
 * - server/data/skills/firemaking/logs.json: every burnable log, with campfire rates.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ActionsSnapshot,
  FiremakingLogsSnapshot,
  FiremakingShadesSnapshot,
  FiremakingWintertodtSnapshot,
  HubConfig,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  CAMPFIRE_PAGE,
  FIREMAKING_PAGE,
  REWARD_CART_PAGE,
  SHADES_PAGE,
  WINTERTODT_PAGE,
  buildLogs,
  buildShades,
  parseCampfire,
  parseLogs,
  parseShades,
  parseThresholds,
  parseUniques,
  parseWintertodt,
  validateLogs,
  validateShades,
  validateWintertodt,
} from './lib/firemaking.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchRawPage, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'wintertodt', label: 'Wintertodt' },
  { id: 'shades', label: "Shades of Mort'ton" },
  { id: 'logs', label: 'Log burning costs' },
];

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}
const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'firemaking');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  const actions = readJson<ActionsSnapshot>(join(dir, 'actions.json'));
  if (!hub || !actions)
    throw new Error('No firemaking snapshot: run `pnpm sync:skill firemaking` first.');

  const cart = await rawPage(REWARD_CART_PAGE);
  const fight = parseWintertodt(await rawPage(WINTERTODT_PAGE));
  const parsedShades = parseShades(await rawPage(SHADES_PAGE));
  const parsedLogs = parseLogs(await rawPage(FIREMAKING_PAGE));
  const campfire = parseCampfire(await rawPage(CAMPFIRE_PAGE));
  const items = buildItemIndex(await fetchMapping());

  const syncedAt = new Date().toISOString();
  const mapping: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };
  const wintertodt: FiremakingWintertodtSnapshot = {
    skill: 'firemaking',
    syncedAt,
    sources: [source(WINTERTODT_PAGE), source(REWARD_CART_PAGE)],
    level: fight.level,
    thresholds: parseThresholds(cart),
    actions: fight.actions,
    uniques: parseUniques(cart),
  };
  const shades: FiremakingShadesSnapshot = {
    skill: 'firemaking',
    syncedAt,
    sources: [source(SHADES_PAGE), mapping],
    ...buildShades(parsedShades, actions.actions, items),
  };
  const logs: FiremakingLogsSnapshot = {
    skill: 'firemaking',
    syncedAt,
    sources: [source(FIREMAKING_PAGE), source(CAMPFIRE_PAGE), mapping],
    campfireLogsPerHourLow: campfire.logsPerHourLow,
    campfireLogsPerHourHigh: campfire.logsPerHourHigh,
    logs: buildLogs(parsedLogs, campfire, items),
  };

  const errors = [
    ...validateWintertodt(wintertodt),
    ...validateShades(shades),
    ...validateLogs(logs),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`firemaking: ${errors.length} validation error(s); nothing written`);
  }

  const wintertodtChanged = writeSnapshot(join(dir, 'wintertodt.json'), wintertodt);
  const shadesChanged = writeSnapshot(join(dir, 'shades.json'), shades);
  const logsChanged = writeSnapshot(join(dir, 'logs.json'), logs);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const without = (names: string[]) =>
    `${names.length} without a GE id${names.length ? `: ${names.join(', ')}` : ''}`;
  const shadeItems = [
    ...shades.logs.flatMap((l) => [
      { name: l.name, id: l.itemId },
      { name: l.log, id: l.logItemId },
      { name: l.oil, id: l.oilItemId },
    ]),
    ...shades.remains.map((r) => ({ name: r.name, id: r.itemId })),
  ];
  console.log(
    `firemaking wintertodt: ${wintertodt.actions.length} actions, ` +
      `${wintertodt.uniques.length} uniques, wintertodt.json ${state(wintertodtChanged)}`,
  );
  console.log(
    `firemaking shades: ${shades.logs.length} pyre logs, ${shades.remains.length} remains, ` +
      `${shades.cremations.length} pairs ` +
      `(${without(shadeItems.filter((i) => i.id == null).map((i) => i.name))}), ` +
      `shades.json ${state(shadesChanged)}`,
  );
  console.log(
    `firemaking logs: ${logs.logs.length} logs ` +
      `(${without(logs.logs.filter((l) => l.itemId == null).map((l) => l.name))}), ` +
      `logs.json ${state(logsChanged)}, hub.json ${state(hubChanged)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
