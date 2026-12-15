/**
 * pnpm sync:shared
 * Writes server/data/shared/{quests,diaries,moneymakers}.json from the OSRS Wiki.
 * All three are fetched and validated first; on any failure nothing is written and the exit
 * code is non-zero.
 */
import { join } from 'node:path';
import type {
  DiariesSnapshot,
  MoneyMakersSnapshot,
  QuestsSnapshot,
} from '../src/snapshots/types.js';
import { DIARY_PAGES, parseDiaryPage, validateDiaries } from './lib/diaries.js';
import { evalLuaModule } from './lib/lua.js';
import { MONEY_FIELDS, buildMoneyMakers, validateMoneyMakers } from './lib/moneymakers.js';
import { buildItemIndex, cmpStr, unmatchedItems } from './lib/normalize.js';
import {
  QUEST_FIELDS,
  buildQuests,
  parseQuestBucket,
  parseQuestPage,
  parseQuestReqs,
  parseQuestXpTables,
  validateQuests,
  type QuestPageFacts,
} from './lib/quests.js';
import { DATA_DIR, writeSnapshot } from './lib/snapshot.js';
import {
  BUCKET_PAGE_SIZE,
  MAPPING_URL,
  WIKI_BASE,
  bucketQuery,
  bucketUrl,
  fetchBucket,
  fetchMapping,
  fetchPages,
  fetchRawPage,
  rawPageUrl,
} from './lib/wiki.js';

const verbose = process.argv.includes('--verbose');
const QUESTREQ = 'Module:Questreq/data';
const XP_PAGE = 'Quest experience rewards';
const pageUrl = (title: string) =>
  `${WIKI_BASE}/w/${encodeURIComponent(title.replaceAll(' ', '_'))}`;

async function syncQuests(now: string): Promise<{ snap: QuestsSnapshot; summary: string }> {
  const query = bucketQuery('quest', QUEST_FIELDS);
  const list = parseQuestBucket(await fetchBucket(query));

  const lua = await fetchRawPage(QUESTREQ);
  if (lua == null) throw new Error(`${QUESTREQ} not found`);
  const reqs = parseQuestReqs(evalLuaModule(lua));

  const pages = await fetchPages(list.map((q) => q.wikiPage));
  const facts = new Map<string, QuestPageFacts>();
  for (const q of list) {
    const page = pages.get(q.wikiPage);
    if (page) facts.set(q.wikiPage, parseQuestPage(page.text));
  }

  // Cross-check XP against the wiki's summary tables. The quest's own page wins; the table
  // only fills quests whose page yielded no fixed XP at all.
  const xpText = await fetchRawPage(XP_PAGE);
  if (xpText == null) throw new Error(`"${XP_PAGE}" not found`);
  const table = parseQuestXpTables(xpText);
  let agree = 0;
  let filled = 0;
  const differ: string[] = [];
  for (const q of list) {
    const f = facts.get(q.wikiPage);
    const t = table.get(q.wikiPage);
    if (!t) continue;
    if (!f || f.xpRewards.length === 0) {
      facts.set(q.wikiPage, {
        members: f?.members ?? null,
        questPoints: f?.questPoints ?? null,
        xpRewards: t,
      });
      filled++;
    } else if (JSON.stringify(f.xpRewards) === JSON.stringify(t)) agree++;
    else
      differ.push(`${q.name}: page ${JSON.stringify(f.xpRewards)} vs table ${JSON.stringify(t)}`);
  }
  const pageOnly = list
    .filter((q) => (facts.get(q.wikiPage)?.xpRewards.length ?? 0) > 0 && !table.has(q.wikiPage))
    .map((q) => q.name);
  const tableOnly = [...table.keys()]
    .filter((k) => !list.some((q) => q.wikiPage === k))
    .sort(cmpStr);

  const quests = buildQuests(list, reqs, facts);
  const snap: QuestsSnapshot = {
    syncedAt: now,
    sources: [
      { label: 'quest bucket', url: bucketUrl(`${query}.limit(${BUCKET_PAGE_SIZE}).run()`) },
      { label: QUESTREQ, url: rawPageUrl(QUESTREQ) },
      { label: 'Quest pages ({{Infobox Quest}}, {{Quest rewards}})', url: pageUrl('Quests/List') },
      { label: XP_PAGE, url: pageUrl(XP_PAGE) },
    ],
    quests,
  };
  const noPage = list.filter((q) => !pages.has(q.wikiPage)).map((q) => q.name);
  const noMembers = list.filter((q) => facts.get(q.wikiPage)?.members == null).map((q) => q.name);
  const noReqEntry = list.filter((q) => !reqs.has(q.wikiPage)).map((q) => q.name);
  if (verbose) {
    console.log(`  quests: page fetch missing: ${noPage.join('; ') || '-'}`);
    console.log(`  quests: no members flag (assumed members): ${noMembers.join('; ') || '-'}`);
    console.log(`  quests: no Questreq entry: ${noReqEntry.join('; ') || '-'}`);
    console.log(
      `  quests: no quest points: ${
        quests
          .filter((q) => q.questPoints == null)
          .map((q) => q.name)
          .join('; ') || '-'
      }`,
    );
    console.log(`  quests: XP on page but not in table: ${pageOnly.join('; ') || '-'}`);
    console.log(`  quests: table rows for pages not in the bucket: ${tableOnly.join('; ') || '-'}`);
    for (const d of differ) console.log(`  quests: XP differs — ${d}`);
  }
  return {
    snap,
    summary:
      `quests: ${quests.length} rows (${quests.filter((q) => q.questPoints != null).length} with quest points, ` +
      `${quests.filter((q) => q.skillReqs.length).length} with skill reqs, ${quests.filter((q) => q.xpRewards.length).length} with XP rewards; ` +
      `XP cross-check: ${agree} agree, ${differ.length} differ, ${filled} filled from table, ${pageOnly.length} page-only; ` +
      `${noReqEntry.length} without Questreq entry (requirements read from the bucket instead), ${noMembers.length} without members flag)`,
  };
}

async function syncDiaries(now: string): Promise<{ snap: DiariesSnapshot; summary: string }> {
  const pages = await fetchPages(DIARY_PAGES);
  const tiers = DIARY_PAGES.flatMap((title) => {
    const page = pages.get(title);
    if (!page) throw new Error(`Diary page "${title}" not found`);
    return parseDiaryPage(title, page.text);
  });
  return {
    snap: {
      syncedAt: now,
      sources: DIARY_PAGES.map((t) => ({ label: t, url: pageUrl(t) })),
      tiers,
    },
    summary: `diaries: ${tiers.length} tiers (${tiers.reduce((n, t) => n + t.skillReqs.length, 0)} skill reqs, ${tiers.reduce((n, t) => n + t.questReqs.length, 0)} quest reqs)`,
  };
}

async function syncMoneyMakers(
  now: string,
): Promise<{ snap: MoneyMakersSnapshot; summary: string }> {
  const query = bucketQuery('money_making_guide', MONEY_FIELDS);
  const rows = await fetchBucket(query);
  const items = buildItemIndex(await fetchMapping());
  const guides = buildMoneyMakers(rows, items);
  const unmatched = unmatchedItems(guides.flatMap((g) => [g.inputs, g.outputs]));
  if (verbose) console.log(`  moneymakers: no GE id: ${unmatched.join('; ')}`);
  return {
    snap: {
      syncedAt: now,
      sources: [
        {
          label: 'money_making_guide bucket',
          url: bucketUrl(`${query}.limit(${BUCKET_PAGE_SIZE}).run()`),
        },
        { label: 'GE item mapping', url: MAPPING_URL },
      ],
      guides,
    },
    summary: `moneymakers: ${guides.length} rows from ${rows.length} bucket rows (${guides.filter((g) => g.skillReqs.length).length} with skill reqs, ${unmatched.length} item names without a GE id)`,
  };
}

async function main(): Promise<void> {
  const now = new Date().toISOString();
  const quests = await syncQuests(now);
  const diaries = await syncDiaries(now);
  const money = await syncMoneyMakers(now);
  const errors = [
    ...validateQuests(quests.snap),
    ...validateDiaries(diaries.snap),
    ...validateMoneyMakers(money.snap),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`shared: ${errors.length} validation error(s); nothing written`);
  }
  const dir = join(DATA_DIR, 'shared');
  const w = (name: string, changed: boolean) => `${name} ${changed ? 'written' : 'unchanged'}`;
  console.log(
    `${quests.summary}, ${w('quests.json', writeSnapshot(join(dir, 'quests.json'), quests.snap))}`,
  );
  console.log(
    `${diaries.summary}, ${w('diaries.json', writeSnapshot(join(dir, 'diaries.json'), diaries.snap))}`,
  );
  console.log(
    `${money.summary}, ${w('moneymakers.json', writeSnapshot(join(dir, 'moneymakers.json'), money.snap))}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
