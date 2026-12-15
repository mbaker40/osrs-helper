/**
 * pnpm sync:crafting
 * Writes the snapshots behind the Crafting hub's unique tabs:
 * - server/data/skills/crafting/jewellery.json: every piece of jewellery and its enchantment.
 * - server/data/skills/crafting/hides.json: tanning prices and what each leather makes.
 * - server/data/skills/crafting/gems.json: gem cutting, crush chances and bolt tips.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  ActionsSnapshot,
  CraftingGemsSnapshot,
  CraftingHidesSnapshot,
  CraftingJewellerySnapshot,
  HubConfig,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  CRAFTING_PAGE,
  CRUSHED_GEM_PAGE,
  JEWELLERY_PAGE,
  TANNER_PAGE,
  TAN_LEATHER_PAGE,
  THREAD_PAGE,
  YAK_PAGE,
  buildGems,
  buildHideItems,
  buildJewellery,
  buildLeathers,
  eodanDisagreements,
  parseBoltTips,
  parseCrushChart,
  parseEnchantSpell,
  parseEnchanted,
  parseItemTable,
  parseJewelleryLevels,
  parseSilver,
  parseTanLeather,
  parseTanners,
  parseThreadUses,
  parseUnenchanted,
  parseYakCuring,
  validateGems,
  validateHides,
  validateJewellery,
  withoutId,
} from './lib/crafting.js';
import { buildItemIndex, resolveItem } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchPages, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'jewellery', label: 'Jewellery' },
  { id: 'hides', label: 'Hides and leather' },
  { id: 'gems', label: 'Gems' },
];
/** Used as it drops: there is nothing to tan. */
const UNTANNED = ['Hueycoatl hide'];

const source = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });
const MAPPING: SnapshotSource = { label: 'GE item mapping', url: MAPPING_URL };

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'crafting');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  const actions = readJson<ActionsSnapshot>(join(dir, 'actions.json'))?.actions;
  if (!hub || !actions)
    throw new Error('No crafting hub.json or actions.json: run `pnpm sync:skill crafting` first.');

  const fixed = await fetchPages([
    CRAFTING_PAGE,
    JEWELLERY_PAGE,
    TANNER_PAGE,
    TAN_LEATHER_PAGE,
    YAK_PAGE,
    THREAD_PAGE,
    CRUSHED_GEM_PAGE,
    'Eodan',
  ]);
  const text = (pages: typeof fixed, title: string) => {
    const page = pages.get(title);
    if (!page) throw new Error(`"${title}" not found`);
    return page.text;
  };
  const crafting = text(fixed, CRAFTING_PAGE);
  const jewelleryText = text(fixed, JEWELLERY_PAGE);
  const enchanted = parseEnchanted(jewelleryText);
  const gemTable = parseItemTable(crafting, 'Gems');
  const spellNames = [...new Set(enchanted.map((e) => e.spell))];
  const linked = await fetchPages([...spellNames, ...gemTable.map((g) => g.page)]);
  const items = buildItemIndex(await fetchMapping());

  const jewelleryItems = buildJewellery(
    {
      unenchanted: parseUnenchanted(jewelleryText),
      enchanted,
      levels: parseJewelleryLevels(jewelleryText),
      silver: parseSilver(crafting),
      spells: new Map(spellNames.map((n) => [n, parseEnchantSpell(text(linked, n), n)])),
    },
    actions,
    items,
  );
  const tanner = parseTanners(text(fixed, TANNER_PAGE));
  const { leathers, groups } = buildLeathers(
    tanner,
    parseYakCuring(text(fixed, YAK_PAGE)),
    UNTANNED,
    items,
  );
  const hideItems = buildHideItems(
    crafting,
    actions,
    leathers,
    parseThreadUses(text(fixed, THREAD_PAGE)),
    items,
  );
  const spell = parseTanLeather(text(fixed, TAN_LEATHER_PAGE));

  // Links point at the page itself, not at a redirect to it.
  const titles = await fetchPages([
    ...jewelleryItems.flatMap((r) => [r.wikiPage, ...(r.enchant ? [r.enchant.wikiPage] : [])]),
    ...leathers.flatMap((l) => [l.wikiPage, ...l.hides.map((h) => h.wikiPage)]),
    ...hideItems.items.map((i) => i.wikiPage),
    ...groups.flatMap((g) => g.tanners.map((t) => t.wikiPage)),
  ]);
  const canonical = <T extends { wikiPage: string }>(row: T): T => {
    const page = titles.get(row.wikiPage);
    if (!page) throw new Error(`No Wiki page called "${row.wikiPage}"`);
    return { ...row, wikiPage: page.title };
  };

  const now = new Date().toISOString();
  const jewellery: CraftingJewellerySnapshot = {
    skill: 'crafting',
    syncedAt: now,
    sources: [JEWELLERY_PAGE, CRAFTING_PAGE, ...spellNames].map(source).concat(MAPPING),
    items: jewelleryItems.map((r) => ({
      ...canonical(r),
      enchant: r.enchant && canonical(r.enchant),
    })),
  };
  const hides: CraftingHidesSnapshot = {
    skill: 'crafting',
    syncedAt: now,
    sources: [CRAFTING_PAGE, TANNER_PAGE, TAN_LEATHER_PAGE, YAK_PAGE, THREAD_PAGE]
      .map(source)
      .concat(MAPPING),
    tannerGroups: groups.map((g) => ({ ...g, tanners: g.tanners.map((t) => canonical(t)) })),
    spell: { ...spell, runes: spell.runes.map((r) => resolveItem(items, r.item, r.quantity)) },
    leathers: leathers.map((l) => ({ ...canonical(l), hides: l.hides.map((h) => canonical(h)) })),
    items: hideItems.items.map((i) => canonical(i)),
  };
  const gems: CraftingGemsSnapshot = {
    skill: 'crafting',
    syncedAt: now,
    sources: [CRAFTING_PAGE, CRUSHED_GEM_PAGE, ...gemTable.map((g) => g.page)]
      .map(source)
      .concat(MAPPING),
    gems: buildGems(
      gemTable,
      parseCrushChart(text(fixed, CRUSHED_GEM_PAGE)),
      new Map(gemTable.map((g) => [g.page, parseBoltTips(text(linked, g.page), g.page)])),
      actions,
      items,
    ),
  };

  const errors = [...validateJewellery(jewellery), ...validateHides(hides), ...validateGems(gems)];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`crafting: ${errors.length} validation error(s); nothing written`);
  }

  const jewelleryChanged = writeSnapshot(join(dir, 'jewellery.json'), jewellery);
  const hidesChanged = writeSnapshot(join(dir, 'hides.json'), hides);
  const gemsChanged = writeSnapshot(join(dir, 'gems.json'), gems);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const named = (r: { name: string; itemId: number | null }) => ({
    item: r.name,
    itemId: r.itemId,
  });
  const noId = withoutId([
    ...jewellery.items.flatMap((r) => [
      named(r),
      ...r.inputs,
      ...(r.enchant ? [r.enchant, ...r.enchant.runes] : []),
    ]),
    ...hides.leathers.flatMap((l) => [
      named(l),
      ...l.hides.map((h) => ({ item: h.hide, itemId: h.hideItemId })),
    ]),
    ...hides.items.flatMap((i) => [named(i), ...i.otherInputs]),
    ...gems.gems.flatMap((g) => [
      named(g),
      { item: g.uncut, itemId: g.uncutItemId },
      ...(g.boltTips ? [g.boltTips] : []),
    ]),
  ]);
  console.log(
    `crafting jewellery: ${jewellery.items.length} items, ` +
      `${jewellery.items.filter((r) => r.enchant).length} with an enchantment, ` +
      `jewellery.json ${state(jewelleryChanged)}`,
  );
  console.log(
    `crafting hides: ${hides.leathers.length} leathers, ${hides.items.length} items, ` +
      `hides.json ${state(hidesChanged)}; left out, no hide: ${hideItems.skipped.join(', ')}`,
  );
  for (const d of eodanDisagreements(text(fixed, 'Eodan'), tanner.prices)) console.log(`  ! ${d}`);
  console.log(
    `crafting gems: ${gems.gems.length} gems, gems.json ${state(gemsChanged)}, ` +
      `hub.json ${state(hubChanged)}; ` +
      `${noId.length} items without a GE id${noId.length ? ` (${noId.join(', ')})` : ''}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
