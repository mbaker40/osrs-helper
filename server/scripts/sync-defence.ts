/**
 * pnpm sync:defence
 * Writes the snapshots behind the Defence hub's unique tabs from the OSRS Wiki:
 * - server/data/skills/defence/armour.json: armour gated by a Defence level, with bonuses.
 * - server/data/skills/defence/milestones.json: prayers and other gates from the level-up table.
 * It also lists the two tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import {
  ARMOUR_CLASSES,
  type ArmourClass,
  type DefenceArmourSnapshot,
  type DefenceMilestonesSnapshot,
  type HubConfig,
  type SnapshotSource,
} from '../src/snapshots/types.js';
import {
  BONUS_FIELDS,
  CLASS_CATEGORIES,
  EXCLUDED_PIECE_PAGES,
  LEVEL_TABLE_PAGE,
  armourCandidates,
  buildArmourPieces,
  buildMilestones,
  parseBonusRow,
  parseLevelUpTable,
  setPieceRefs,
  validateArmour,
  validateMilestones,
  type BonusRow,
} from './lib/defence.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import {
  BUCKET_PAGE_SIZE,
  MAPPING_URL,
  WIKI_BASE,
  bucketQuery,
  bucketUrl,
  fetchBucket,
  fetchCategoryMembers,
  fetchMapping,
  fetchPages,
  fetchRawPage,
  rawPageUrl,
} from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'armour', label: 'Armour' },
  { id: 'milestones', label: 'Milestones' },
];
const verbose = process.argv.includes('--verbose');
const pageUrl = (title: string) =>
  `${WIKI_BASE}/w/${encodeURIComponent(title.replaceAll(' ', '_')).replaceAll('%2F', '/').replaceAll('%3A', ':')}`;

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'defence');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No defence hub.json. Run pnpm sync:skill defence first.');

  const tableText = await fetchRawPage(LEVEL_TABLE_PAGE);
  if (tableText == null) throw new Error(`"${LEVEL_TABLE_PAGE}" not found`);
  const entries = parseLevelUpTable(tableText);
  const equip = entries.filter((e) => e.kind === 'equip' && e.page);
  if (equip.length < 50)
    throw new Error(`Only ${equip.length} equipment lines parsed from "${LEVEL_TABLE_PAGE}"`);

  const pages = await fetchPages(equip.map((e) => e.page!));

  const query = bucketQuery('infobox_bonuses', BONUS_FIELDS);
  const bonuses = new Map<string, BonusRow[]>();
  for (const raw of await fetchBucket(query)) {
    const row = parseBonusRow(raw);
    if (!row) continue;
    const list = bonuses.get(row.page);
    if (list) list.push(row);
    else bonuses.set(row.page, [row]);
  }
  if (bonuses.size < 1000) throw new Error('infobox_bonuses bucket looks truncated');

  const excluded = new Set<string>();
  const excludedPages = await fetchPages([...EXCLUDED_PIECE_PAGES]);
  for (const title of EXCLUDED_PIECE_PAGES) {
    const page = excludedPages.get(title);
    if (!page) throw new Error(`"${title}" not found`);
    for (const ref of setPieceRefs(page.text).flat()) excluded.add(ref.page);
  }

  const { candidates, stats } = armourCandidates(entries, pages, bonuses, undefined, excluded);

  const categories = {} as Record<ArmourClass, Set<string>>;
  for (const k of ARMOUR_CLASSES) {
    categories[k] = new Set(await fetchCategoryMembers(CLASS_CATEGORIES[k]));
    if (categories[k].size < 50)
      throw new Error(`Category:${CLASS_CATEGORIES[k]} has only ${categories[k].size} pages`);
  }

  const itemPages = new Map<string, string>();
  for (const [title, page] of await fetchPages(candidates.map((c) => c.page)))
    itemPages.set(title, page.text);

  const items = buildItemIndex(await fetchMapping());
  const built = buildArmourPieces(candidates, bonuses, categories, itemPages, items);

  const tableSource: SnapshotSource = {
    label: LEVEL_TABLE_PAGE,
    url: rawPageUrl(LEVEL_TABLE_PAGE),
  };
  const now = new Date().toISOString();
  const armour: DefenceArmourSnapshot = {
    skill: 'defence',
    syncedAt: now,
    sources: [
      tableSource,
      {
        label: 'infobox_bonuses bucket',
        url: bucketUrl(`${query}.limit(${BUCKET_PAGE_SIZE}).run()`),
      },
      ...ARMOUR_CLASSES.map((k) => ({
        label: `Category:${CLASS_CATEGORIES[k]}`,
        url: pageUrl(`Category:${CLASS_CATEGORIES[k]}`),
      })),
      { label: 'GE item mapping', url: MAPPING_URL },
    ],
    pieces: built.pieces,
  };
  const milestones: DefenceMilestonesSnapshot = {
    skill: 'defence',
    syncedAt: now,
    sources: [tableSource],
    milestones: buildMilestones(entries),
  };

  const errors = [...validateArmour(armour), ...validateMilestones(milestones)];
  if (stats.unresolvedEntries.length > 5)
    errors.push(`${stats.unresolvedEntries.length} table entries resolved to no page or pieces`);
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`defence: ${errors.length} validation error(s); nothing written`);
  }

  const armourChanged = writeSnapshot(join(dir, 'armour.json'), armour);
  const milestonesChanged = writeSnapshot(join(dir, 'milestones.json'), milestones);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const count = (kind: string) => entries.filter((e) => e.kind === kind).length;
  const rows = milestones.milestones;
  console.log(
    `defence armour: ${armour.pieces.length} pieces from ${stats.equipEntries} table lines ` +
      `(${stats.setEntries} sets, ${stats.itemEntries} single items, ${stats.skippedEntries.length} skipped, ` +
      `${stats.unresolvedEntries.length} unresolved), ${stats.nonArmour} non-armour slots dropped, ` +
      `${stats.excludedPieces} excluded set pieces, ${stats.unknownRefs.length} names without bonuses, ` +
      `${built.stats.levelFromItemPage.length} levels corrected from item pages, ` +
      `${built.stats.disagreements.length} single-item disagreements, ` +
      `${built.stats.classFromBonuses} classes from bonuses, ${built.stats.withoutGeId.length} without a GE id, ` +
      `armour.json ${armourChanged ? 'written' : 'unchanged'}`,
  );
  console.log(
    `defence milestones: ${rows.length} rows (${rows.filter((r) => r.kind === 'prayer').length} prayers, ` +
      `${rows.filter((r) => r.kind === 'other').length} other; ${count('requirement')} quest and diary lines ` +
      `left to the shared snapshots), milestones.json ${milestonesChanged ? 'written' : 'unchanged'}, ` +
      `hub.json ${hubChanged ? 'written' : 'unchanged'}`,
  );
  if (verbose) {
    console.log(`  skipped: ${stats.skippedEntries.join(', ')}`);
    console.log(`  unresolved: ${stats.unresolvedEntries.join(', ')}`);
    console.log(`  no bonuses: ${stats.unknownRefs.join(', ')}`);
    console.log(`  level from item page: ${built.stats.levelFromItemPage.join('; ')}`);
    console.log(`  disagreements: ${built.stats.disagreements.join('; ')}`);
    console.log(`  no GE id: ${built.stats.withoutGeId.join(', ')}`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
