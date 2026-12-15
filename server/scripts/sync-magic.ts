/**
 * pnpm sync:magic
 * Writes the snapshots behind the Magic hub's unique tabs:
 * - server/data/skills/magic/spells.json: every spell, its runes, XP, max hit and quests.
 * - server/data/skills/magic/alchemy.json: High Level Alchemy's runes and casts per hour. Items
 *   and prices are live.
 * It also lists the two tabs in hub.json `uniqueTabs`. Everything is fetched and validated first;
 * on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  HubConfig,
  MagicAlchemySnapshot,
  MagicSpellsSnapshot,
  QuestsSnapshot,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  ALCHEMY_PAGE,
  BUCKET_FIELDS,
  LIST_PAGE,
  SPELLBOOK_PAGES,
  buildAlchemy,
  buildSpells,
  crossCheckBucket,
  crossCheckStars,
  parseCastsPerHour,
  parseSpellList,
  parseSpellbookPage,
  validateSpells,
} from './lib/magic.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import {
  MAPPING_URL,
  bucketQuery,
  bucketUrl,
  fetchBucket,
  fetchMapping,
  fetchPages,
  rawPageUrl,
} from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'spells', label: 'Spells' },
  { id: 'alchemy', label: 'High alchemy' },
];

const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });
const MAPPING: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'magic');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No magic hub.json: run `pnpm sync:skill magic` first.');
  const quests = readJson<QuestsSnapshot>(join(DATA_DIR, 'shared', 'quests.json'));
  if (!quests) throw new Error('No quests.json: run `pnpm sync:shared` first.');

  const bookPages = Object.values(SPELLBOOK_PAGES);
  const tables = await fetchPages([LIST_PAGE, ...bookPages]);
  const textOf = (title: string) => {
    const page = tables.get(title);
    if (!page) throw new Error(`"${title}" not found`);
    return page.text;
  };
  const list = parseSpellList(textOf(LIST_PAGE));
  const books = new Map(bookPages.map((p) => [p, parseSpellbookPage(textOf(p), p)]));
  const pages = await fetchPages(list.map((s) => s.page));
  const query = bucketQuery('infobox_spell', BUCKET_FIELDS);
  const bucket = await fetchBucket(query);
  const items = buildItemIndex(await fetchMapping());

  const now = new Date().toISOString();
  const spells: MagicSpellsSnapshot = {
    skill: 'magic',
    syncedAt: now,
    sources: [
      ...[LIST_PAGE, ...bookPages].map(source),
      { label: 'infobox_spell bucket', url: bucketUrl(`${query}.limit(5000).run()`) },
      MAPPING,
    ],
    spells: buildSpells({ list, books, pages }, items),
  };
  const alchemyPage = pages.get(ALCHEMY_PAGE);
  if (!alchemyPage) throw new Error(`"${ALCHEMY_PAGE}" not found`);
  const alchemy: MagicAlchemySnapshot = {
    skill: 'magic',
    syncedAt: now,
    sources: [source(ALCHEMY_PAGE), MAPPING],
    ...buildAlchemy(spells.spells, parseCastsPerHour(alchemyPage.text)),
  };

  const check = crossCheckBucket(spells.spells, bucket);
  const errors = [
    ...check.errors,
    ...crossCheckStars(spells.spells, books.get(SPELLBOOK_PAGES.lunar)!),
    ...validateSpells(spells, new Set(quests.quests.map((q) => q.name))),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`magic: ${errors.length} validation error(s); nothing written`);
  }

  const spellsChanged = writeSnapshot(join(dir, 'spells.json'), spells);
  const alchemyChanged = writeSnapshot(join(dir, 'alchemy.json'), alchemy);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const disputed = spells.spells.filter((s) => s.conflicts.length);
  for (const s of disputed)
    for (const c of s.conflicts)
      console.log(`  ! ${s.wikiPage}: ${c.page} has ${c.field} ${c.says}`);
  console.log(
    `magic spells: ${spells.spells.length} spells, ${disputed.length} where another page differs, ` +
      `left out as not in the list: ${check.leftOut.join(', ') || 'none'}; ` +
      `spells.json ${state(spellsChanged)}`,
  );
  console.log(
    `magic alchemy: ${alchemy.castsPerHour} casts an hour, alchemy.json ${state(alchemyChanged)}, ` +
      `hub.json ${state(hubChanged)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
