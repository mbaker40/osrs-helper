/**
 * pnpm sync:prayer
 * Writes the snapshots behind the Prayer hub's unique tabs:
 * - server/data/skills/prayer/bones.json: bones and ashes, and XP, rates and fees by method.
 * - server/data/skills/prayer/prayers.json: the prayer book, unlocks, conflicts and drain.
 * - server/data/skills/prayer/ensouled.json: ensouled heads and the spells that reanimate them.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  HubConfig,
  PrayerBonesSnapshot,
  PrayerEnsouledSnapshot,
  PrayerPrayersSnapshot,
  SnapshotSource,
} from '../src/snapshots/types.js';
import { buildItemIndex } from './lib/normalize.js';
import {
  BURNER_PAGE,
  CHAOS_PAGE,
  DEMONIC_PAGE,
  ECTOFUNTUS_PAGE,
  ENSOULED_PAGE,
  GILDED_PAGE,
  GUIDE_PAGE,
  LIBATION_PAGE,
  PRAYER_PAGE,
  REANIMATION_PAGE,
  REMAINS_PAGE,
  SINISTER_PAGE,
  SUNFIRE_PAGE,
  VIRILIS_PAGE,
  addAshesXp,
  buildHeads,
  buildPrayers,
  buildRemains,
  parseAltarTables,
  parseConflicts,
  parseDrainFormula,
  parseEnsouledHeads,
  parseHeadsPerHour,
  parseMethods,
  parsePrayers,
  parseRemains,
  parseRemainsList,
  parseUnlocks,
  spellMismatches,
  validateBones,
  validateEnsouled,
  validatePrayers,
  xpMismatches,
  type ParsedRemains,
} from './lib/prayer.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchPages, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'bones', label: 'Bones and altars' },
  { id: 'prayers', label: 'Prayers' },
  { id: 'ensouled', label: 'Ensouled heads' },
];

const METHOD_PAGES = [
  GUIDE_PAGE,
  GILDED_PAGE,
  CHAOS_PAGE,
  LIBATION_PAGE,
  SUNFIRE_PAGE,
  VIRILIS_PAGE,
  ECTOFUNTUS_PAGE,
  BURNER_PAGE,
  SINISTER_PAGE,
  DEMONIC_PAGE,
];

const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });
const MAPPING: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'prayer');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No prayer hub.json: run `pnpm sync:skill prayer` first.');

  const pages = await fetchPages([
    ...METHOD_PAGES,
    REMAINS_PAGE,
    PRAYER_PAGE,
    ENSOULED_PAGE,
    REANIMATION_PAGE,
  ]);
  const raw = (title: string): string => {
    const page = pages.get(title);
    if (!page) throw new Error(`"${title}" not found`);
    if (page.title !== title) throw new Error(`"${title}" now redirects to "${page.title}"`);
    return page.text;
  };

  const names = parseRemainsList(raw(REMAINS_PAGE));
  const remainsPages = await fetchPages(names);
  const skipped: string[] = [];
  const parsed = names.flatMap((name): ParsedRemains[] => {
    const page = remainsPages.get(name);
    if (!page) throw new Error(`"${name}" not found`);
    const row = parseRemains(page.title, page.text);
    if (!row) skipped.push(page.title);
    return row ? [row] : [];
  });
  const methodPages = {
    guide: raw(GUIDE_PAGE),
    gilded: raw(GILDED_PAGE),
    chaos: raw(CHAOS_PAGE),
    libation: raw(LIBATION_PAGE),
    sunfire: raw(SUNFIRE_PAGE),
    virilis: raw(VIRILIS_PAGE),
    ectofuntus: raw(ECTOFUNTUS_PAGE),
    sinister: raw(SINISTER_PAGE),
    demonic: raw(DEMONIC_PAGE),
  };
  const withAshes = addAshesXp(parsed, methodPages.demonic, raw(BURNER_PAGE));

  const prayerPage = raw(PRAYER_PAGE);
  const unlocks = parseUnlocks(prayerPage);
  const unlockPages = await fetchPages(unlocks.map((u) => u.name));
  const parsedHeads = parseEnsouledHeads(raw(ENSOULED_PAGE));
  const items = buildItemIndex(await fetchMapping());

  const now = new Date().toISOString();
  const bones: PrayerBonesSnapshot = {
    skill: 'prayer',
    syncedAt: now,
    sources: [...METHOD_PAGES, REMAINS_PAGE].map(source).concat(MAPPING),
    methods: parseMethods(methodPages, items),
    remains: buildRemains(withAshes, items),
  };
  const prayers: PrayerPrayersSnapshot = {
    skill: 'prayer',
    syncedAt: now,
    sources: [source(PRAYER_PAGE), MAPPING],
    ...parseDrainFormula(prayerPage),
    prayers: buildPrayers(
      parsePrayers(prayerPage),
      unlocks,
      parseConflicts(prayerPage),
      unlockPages,
      items,
    ),
  };
  const ensouled: PrayerEnsouledSnapshot = {
    skill: 'prayer',
    syncedAt: now,
    sources: [...[ENSOULED_PAGE, REANIMATION_PAGE, GUIDE_PAGE].map(source), MAPPING],
    headsPerHour: parseHeadsPerHour(methodPages.guide),
    heads: buildHeads(parsedHeads, items),
  };

  const errors = [
    ...validateBones(bones),
    ...xpMismatches(bones.remains, parseAltarTables(methodPages)),
    ...validatePrayers(prayers),
    ...validateEnsouled(ensouled),
    ...spellMismatches(parsedHeads, raw(REANIMATION_PAGE)),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`prayer: ${errors.length} validation error(s); nothing written`);
  }

  const bonesChanged = writeSnapshot(join(dir, 'bones.json'), bones);
  const prayersChanged = writeSnapshot(join(dir, 'prayers.json'), prayers);
  const ensouledChanged = writeSnapshot(join(dir, 'ensouled.json'), ensouled);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const list = (xs: string[]) => `${xs.length}${xs.length ? ` (${xs.join(', ')})` : ''}`;
  console.log(
    `prayer bones: ${bones.remains.length} bones and ashes, ${bones.methods.length} methods, ` +
      `bones.json ${state(bonesChanged)}`,
  );
  console.log(
    `  without a GE id: ${list(bones.remains.filter((r) => r.itemId == null).map((r) => r.name))}`,
  );
  console.log(`  no method takes: ${list(skipped)}`);
  const locked = prayers.prayers.filter((p) => p.unlock);
  console.log(
    `prayer prayers: ${prayers.prayers.length} prayers, ${locked.length} unlocks, ` +
      `prayers.json ${state(prayersChanged)}`,
  );
  console.log(
    `  unlocks without a GE id: ${list(locked.filter((p) => p.unlock!.itemId == null).map((p) => p.unlock!.name))}`,
  );
  console.log(
    `prayer ensouled: ${ensouled.heads.length} heads, ensouled.json ${state(ensouledChanged)}, ` +
      `hub.json ${state(hubChanged)}; without a GE id: ${list(ensouled.heads.filter((h) => h.itemId == null).map((h) => h.name))}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
