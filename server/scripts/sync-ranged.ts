/**
 * pnpm sync:ranged
 * Writes the snapshot behind the Ranged hub's Ammunition tab:
 * - server/data/skills/ranged/ammunition.json: the Wiki's ammunition with Ranged strength, the
 *   weapons that fire it and whether it is recovered; enchanted bolt effects; Ava's devices.
 * It also lists the tab in hub.json `uniqueTabs`. Everything is fetched and validated first; on
 * any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  HubConfig,
  RangedAmmunitionSnapshot,
  SnapshotSource,
} from '../src/snapshots/types.js';
import { buildItemIndex } from './lib/normalize.js';
import {
  AMMO_PAGE,
  AVAS_PAGE,
  BONUS_FIELDS,
  BONUS_SLOTS,
  BRUTAL_PAGE,
  ENCHANTED_PAGE,
  RANGED_PAGE,
  WEAPON_PAGES,
  buildAmmunition,
  completeAmmo,
  parseAmmunition,
  parseBonuses,
  parseBrutalArrows,
  parseEnchantedBolts,
  parseRecoveredKinds,
  parseRecovery,
  parseWeapons,
  validateAmmunition,
} from './lib/ranged.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import {
  BUCKET_PAGE_SIZE,
  MAPPING_URL,
  bucketQuery,
  bucketUrl,
  fetchBucket,
  fetchMapping,
  fetchPages,
  rawPageUrl,
} from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [{ id: 'ammunition', label: 'Ammunition' }];

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'ranged');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No ranged hub.json: run `pnpm sync:skill ranged` first.');

  const titles = [
    AMMO_PAGE,
    BRUTAL_PAGE,
    ...Object.keys(WEAPON_PAGES),
    ENCHANTED_PAGE,
    RANGED_PAGE,
    AVAS_PAGE,
  ];
  const sourcePages = await fetchPages(titles);
  const page = (title: string): string => {
    const found = sourcePages.get(title);
    if (!found) throw new Error(`"${title}" not found`);
    return found.text;
  };

  const ammo = parseAmmunition(page(AMMO_PAGE));
  const brutal = parseBrutalArrows(page(BRUTAL_PAGE));
  const parsedWeapons = Object.keys(WEAPON_PAGES).flatMap((t) => parseWeapons(page(t), t));

  const queries = BONUS_SLOTS.map((slot) =>
    bucketQuery('infobox_bonuses', BONUS_FIELDS, ['equipment_slot', slot]),
  );
  const bonusRows = [];
  for (const q of queries) bonusRows.push(...(await fetchBucket(q)));
  const bonuses = parseBonuses(bonusRows);

  const itemPages = await fetchPages(completeAmmo(ammo, brutal, parsedWeapons).map((a) => a.page));
  const items = buildItemIndex(await fetchMapping());
  const built = buildAmmunition({
    ammo,
    brutal,
    weapons: parsedWeapons,
    bonuses,
    pages: itemPages,
    recovered: parseRecoveredKinds(page(AVAS_PAGE)),
    items,
  });

  const pageSource = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });
  const snapshot: RangedAmmunitionSnapshot = {
    skill: 'ranged',
    syncedAt: new Date().toISOString(),
    sources: [
      ...titles.map(pageSource),
      ...queries.map((q, i) => ({
        label: `infobox_bonuses bucket (${BONUS_SLOTS[i]})`,
        url: bucketUrl(`${q}.limit(${BUCKET_PAGE_SIZE}).run()`),
      })),
      { label: 'GE item mapping', url: MAPPING_URL },
    ],
    ammunition: built.ammunition,
    weapons: built.weapons,
    enchantedBolts: parseEnchantedBolts(page(ENCHANTED_PAGE), page(RANGED_PAGE), items, bonuses),
    recovery: parseRecovery(page(AVAS_PAGE)),
  };

  const errors = validateAmmunition(snapshot);
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`ranged: ${errors.length} validation error(s); nothing written`);
  }

  const changed = writeSnapshot(join(dir, 'ammunition.json'), snapshot);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (c: boolean) => (c ? 'written' : 'unchanged');
  const names = (rows: readonly { name: string }[]) => rows.map((r) => r.name).join(', ') || 'none';
  const rows = snapshot.ammunition;
  const noId = rows.filter((r) => r.itemId == null);
  const boltsNoId = snapshot.enchantedBolts.flatMap((e) => e.bolts).filter((b) => b.itemId == null);
  console.log(
    `ranged ammunition: ${rows.length} rows, ${snapshot.weapons.length} weapons, ` +
      `${noId.length} without a GE id (${names(noId)}), ` +
      `no level: ${names(rows.filter((r) => r.level == null))}, ` +
      `not recovered: ${names(rows.filter((r) => r.recoverable === false))}, ` +
      `item page differs from "${AMMO_PAGE}": ${built.differences.join('; ') || 'none'}`,
  );
  console.log(
    `ranged enchanted bolts: ${snapshot.enchantedBolts.length} effects, bolts without a GE id: ` +
      `${names(boltsNoId)}; ${snapshot.recovery.length} Ava's devices, ` +
      `ammunition.json ${state(changed)}, hub.json ${state(hubChanged)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
