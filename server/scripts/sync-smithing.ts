/**
 * pnpm sync:smithing
 * Writes the snapshots behind the Smithing hub's unique tabs:
 * - server/data/skills/smithing/blast-furnace.json: the Blast Furnace's rates, fees and bars.
 * - server/data/skills/smithing/foundry.json: the Giants' Foundry's moulds and rewards.
 * - server/data/skills/smithing/smithables.json: what each metal makes.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ActionsSnapshot,
  HubConfig,
  SmithingBlastFurnaceSnapshot,
  SmithingFoundrySnapshot,
  SmithingSmithablesSnapshot,
  SnapshotSource,
} from '../src/snapshots/types.js';
import { buildItemIndex } from './lib/normalize.js';
import {
  BLAST_FURNACE_PAGE,
  FOUNDRY_PAGE,
  MOULD_LIST_PAGE,
  SMITHING_PAGE,
  TABLE_HEAD_PAGE,
  buildMetal,
  furnaceBars,
  parseBarXp,
  parseFoundryRewards,
  parseFurnaceFees,
  parseFurnaceRates,
  parseMetals,
  parseMoulds,
  parseSmithables,
  validateBlastFurnace,
  validateFoundry,
  validateSmithables,
} from './lib/smithing.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchRawPage, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'blast-furnace', label: 'Blast Furnace' },
  { id: 'foundry', label: "Giants' Foundry" },
  { id: 'smithables', label: 'Smithing table' },
];

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}
const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'smithing');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  const actions = readJson<ActionsSnapshot>(join(dir, 'actions.json'))?.actions;
  if (!hub || !actions)
    throw new Error('No smithing hub.json or actions.json: run `pnpm sync:skill smithing` first.');

  const furnacePage = await rawPage(BLAST_FURNACE_PAGE);
  const foundryPage = await rawPage(FOUNDRY_PAGE);
  const mouldList = await rawPage(MOULD_LIST_PAGE);
  const metalTables = parseMetals(await rawPage(SMITHING_PAGE));
  const barXp = parseBarXp(await rawPage(TABLE_HEAD_PAGE));
  const items = buildItemIndex(await fetchMapping());
  const metals = [];
  for (const m of metalTables)
    metals.push(
      buildMetal(m, parseSmithables(await rawPage(m.template), m.template, barXp), actions, items),
    );

  const now = new Date().toISOString();
  const recipes: SnapshotSource = {
    label: 'Smithing recipes (skills/smithing/actions.json)',
    url: 'https://oldschool.runescape.wiki/w/Bucket:Recipe',
  };
  const mapping: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };
  const bars = furnaceBars(actions);
  const furnace: SmithingBlastFurnaceSnapshot = {
    skill: 'smithing',
    syncedAt: now,
    sources: [source(BLAST_FURNACE_PAGE), recipes],
    fees: parseFurnaceFees(furnacePage),
    bars,
    rates: parseFurnaceRates(furnacePage, bars),
  };
  const foundry: SmithingFoundrySnapshot = {
    skill: 'smithing',
    syncedAt: now,
    sources: [source(FOUNDRY_PAGE), source(MOULD_LIST_PAGE), mapping],
    moulds: parseMoulds(foundryPage, mouldList),
    rewards: parseFoundryRewards(foundryPage, items),
  };
  const smithables: SmithingSmithablesSnapshot = {
    skill: 'smithing',
    syncedAt: now,
    sources: [
      ...[SMITHING_PAGE, TABLE_HEAD_PAGE, ...metalTables.map((m) => m.template)].map(source),
      recipes,
      mapping,
    ],
    metals,
  };

  const errors = [
    ...validateBlastFurnace(furnace),
    ...validateFoundry(foundry),
    ...validateSmithables(smithables),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`smithing: ${errors.length} validation error(s); nothing written`);
  }

  const furnaceChanged = writeSnapshot(join(dir, 'blast-furnace.json'), furnace);
  const foundryChanged = writeSnapshot(join(dir, 'foundry.json'), foundry);
  const smithablesChanged = writeSnapshot(join(dir, 'smithables.json'), smithables);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const noId = (rows: { name: string; itemId: number | null }[]) => {
    const names = rows.filter((r) => r.itemId == null).map((r) => r.name);
    return `${names.length} without a GE id${names.length ? `: ${names.join(', ')}` : ''}`;
  };
  console.log(
    `smithing blast-furnace: ${furnace.rates.length} rates, ${bars.length} bars (${noId(bars)}), ` +
      `blast-furnace.json ${state(furnaceChanged)}`,
  );
  const bought = foundry.moulds.filter((m) => m.cost != null).length;
  console.log(
    `smithing foundry: ${foundry.moulds.length - bought} default and ${bought} purchasable moulds, ` +
      `${foundry.rewards.length} rewards (${noId(foundry.rewards)}), foundry.json ${state(foundryChanged)}`,
  );
  const made = metals.flatMap((m) => m.items);
  console.log(
    `smithing smithables: ${made.length} items in ${metals.length} metals (${noId(made)}), ` +
      `smithables.json ${state(smithablesChanged)}, hub.json ${state(hubChanged)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
