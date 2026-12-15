/**
 * pnpm sync:gear
 * Writes server/data/shared/gear.json from the OSRS Wiki: the best obtainable equipment per slot
 * and level tier for the Strength, Ranged and Magic hubs, which share one Gear tab. It also lists
 * the tab in those hubs' hub.json `uniqueTabs`. Everything is fetched and validated first; on any
 * failure nothing is written and the exit code is non-zero. The rules are in lib/gear.ts.
 */
import { join } from 'node:path';
import {
  GEAR_SKILLS,
  SKILL_IDS,
  type GearSkill,
  type GearSnapshot,
  type HubConfig,
  type QuestsSnapshot,
} from '../src/snapshots/types.js';
import { parseLevelUpTable, setPieceRefs } from './lib/defence.js';
import {
  EXCLUDED_CATEGORIES,
  GEAR_BONUS_FIELDS,
  GEAR_ITEM_FIELDS,
  MIXED_CATEGORIES,
  PER_TIER,
  PER_UNKNOWN_TIER,
  buildCandidates,
  buildRequirements,
  foldVariants,
  parseGearBonusRow,
  parseGearItemRow,
  pickDepth,
  validateGear,
  type LevelTable,
} from './lib/gear.js';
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
} from './lib/wiki.js';

const LABELS: Record<GearSkill, string> = {
  strength: 'Strength gear',
  ranged: 'Ranged gear',
  magic: 'Magic gear',
};
/** Listed in every metal set, but gated by a quest instead of a level. */
const GLOVES_PAGE = "Culinaromancer's gloves";
const verbose = process.argv.includes('--verbose');

const tableTitle = (skill: string) => `${skill[0]!.toUpperCase()}${skill.slice(1)}/Level up table`;

function byPage<T extends { page: string }>(rows: readonly (T | null)[]): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const r of rows) if (r) out.set(r.page, [...(out.get(r.page) ?? []), r]);
  return out;
}

async function main(): Promise<void> {
  const hubs = GEAR_SKILLS.map((skill) => {
    const path = join(DATA_DIR, 'skills', skill, 'hub.json');
    const hub = readJson<HubConfig>(path);
    if (!hub) throw new Error(`No ${skill} hub.json. Run pnpm sync:skill ${skill} first.`);
    return { skill, path, hub };
  });
  const questFile = readJson<QuestsSnapshot>(join(DATA_DIR, 'shared', 'quests.json'));
  if (!questFile) throw new Error('No quests.json. Run pnpm sync:shared first.');
  const quests = new Set(questFile.quests.map((q) => q.name));

  const bonusQuery = bucketQuery('infobox_bonuses', GEAR_BONUS_FIELDS);
  const itemQuery = bucketQuery('infobox_item', GEAR_ITEM_FIELDS);
  const bonuses = byPage((await fetchBucket(bonusQuery)).map(parseGearBonusRow));
  const itemRows = byPage((await fetchBucket(itemQuery)).map(parseGearItemRow));
  if (bonuses.size < 1000) throw new Error('infobox_bonuses bucket looks truncated');
  if (itemRows.size < 5000) throw new Error('infobox_item bucket looks truncated');

  const tablePages = await fetchPages(SKILL_IDS.map(tableTitle));
  const tables: LevelTable[] = SKILL_IDS.map((skill) => {
    const page = tablePages.get(tableTitle(skill));
    if (!page) throw new Error(`"${tableTitle(skill)}" not found`);
    return { skill, text: page.text };
  });
  const linked = tables.flatMap((t) =>
    parseLevelUpTable(t.text)
      .filter((e) => e.kind === 'equip' && e.page)
      .map((e) => e.page!.split('#')[0]!),
  );
  const pages = await fetchPages(linked);
  const gloves = (await fetchPages([GLOVES_PAGE])).get(GLOVES_PAGE);
  const gloveRefs = new Set(setPieceRefs(gloves?.text ?? '').flatMap((g) => g.map((r) => r.page)));
  if (gloveRefs.size === 0) throw new Error(`"${GLOVES_PAGE}" lists no gloves`);

  const categories = new Map<string, Set<string>>();
  for (const c of [...EXCLUDED_CATEGORIES, ...MIXED_CATEGORIES]) {
    const members = await fetchCategoryMembers(c);
    // A renamed category would quietly let its items in.
    if (members.length === 0) throw new Error(`Category:${c} is empty`);
    categories.set(c, new Set(members));
  }
  const geNames = new Map((await fetchMapping()).map((m) => [m.id, m.name]));

  const { requirements, stats } = buildRequirements(tables, pages, bonuses, quests, gloveRefs);
  if (stats.lines < 500) throw new Error(`Only ${stats.lines} equipment lines in the level tables`);
  if (stats.withoutPieces.length > 5)
    throw new Error(`Table lines without items: ${stats.withoutPieces.join('; ')}`);
  const built = buildCandidates(bonuses, itemRows, categories, requirements, geNames);
  const folded = foldVariants(built.candidates);
  const items = pickDepth(folded);

  const snapshot: GearSnapshot = {
    syncedAt: new Date().toISOString(),
    sources: [
      ...[
        { label: 'infobox_bonuses bucket', query: bonusQuery },
        { label: 'infobox_item bucket', query: itemQuery },
      ].map(({ label, query }) => ({
        label,
        url: bucketUrl(`${query}.limit(${BUCKET_PAGE_SIZE}).run()`),
      })),
      { label: 'Skill level up tables', url: `${WIKI_BASE}/w/Strength/Level_up_table` },
      { label: 'GE item mapping', url: MAPPING_URL },
    ],
    perTier: PER_TIER,
    perUnknownTier: PER_UNKNOWN_TIER,
    items,
  };
  const errors = validateGear(snapshot, quests);
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`gear: ${errors.length} validation error(s); nothing written`);
  }

  const changed = writeSnapshot(join(DATA_DIR, 'shared', 'gear.json'), snapshot);
  const hubStates = hubs.map(({ skill, path, hub }) => {
    const uniqueTabs = hub.uniqueTabs.some((t) => t.id === 'gear')
      ? hub.uniqueTabs
      : [...hub.uniqueTabs, { id: 'gear', label: LABELS[skill] }];
    return `${skill} ${writeJsonIfChanged(path, { ...hub, uniqueTabs }) ? 'written' : 'unchanged'}`;
  });

  const dropped = [...built.excluded.values()].reduce((n, c) => n + c, 0);
  console.log(
    `gear: ${items.length} items (${GEAR_SKILLS.map((s) => `${s} ${items.filter((i) => i.skills.includes(s)).length}`).join(', ')}) ` +
      `from ${built.candidates.length} obtainable ones, ${built.candidates.length - folded.length} copies folded, ` +
      `${dropped} excluded, ${items.filter((i) => i.requirements == null).length} with unknown requirements, ` +
      `${items.filter((i) => i.itemId == null).length} without a GE id, gear.json ${changed ? 'written' : 'unchanged'}; ` +
      `hub.json: ${hubStates.join(', ')}`,
  );
  if (verbose) {
    console.log('  excluded:', Object.fromEntries(built.excluded));
    console.log(`  no item row: ${built.noItemRow.join(', ') || 'none'}`);
    console.log(`  lines without items: ${stats.withoutPieces.join('; ') || 'none'}`);
    console.log(`  conflicting levels: ${stats.conflicts.join('; ') || 'none'}`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
