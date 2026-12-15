/**
 * pnpm sync:hitpoints
 * Writes the snapshots behind the Hitpoints hub's unique tabs:
 * - server/data/skills/hitpoints/planner.json: XP per point of damage for every combat style.
 * - server/data/skills/hitpoints/healing.json: regeneration and the ways to heal besides food.
 * It also lists the two tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  CookingFoodSnapshot,
  HitpointsHealingSnapshot,
  HitpointsPlannerSnapshot,
  HubConfig,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  BULLETS,
  CANNON_PAGE,
  DREAM_PAGE,
  HITPOINTS_PAGE,
  LEECH_PAGE,
  OVERHEAL_PAGE,
  SLAYER_PAGE,
  STAFF_PAGE,
  STYLES_PAGE,
  buildHealing,
  buildRegenRates,
  buildRegenRows,
  orderStyles,
  parseBulletRows,
  parseCannon,
  parseCombatStyles,
  parseDreamRates,
  parseHitpointsXpPerDamage,
  parseLeech,
  parseOverheal,
  parseOverhealDecay,
  parsePoweredStaff,
  parseRegenRule,
  parseSlayerXpPerHitpoint,
  validateHealing,
  validatePlanner,
} from './lib/hitpoints.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchPages, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'planner', label: 'Combat XP planner' },
  { id: 'healing', label: 'Healing and regeneration' },
];

const pageSource = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'hitpoints');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No hitpoints hub.json: run `pnpm sync:skill hitpoints` first.');
  const food = readJson<CookingFoodSnapshot>(join(DATA_DIR, 'skills', 'cooking', 'food.json'));
  if (!food) throw new Error('No cooking food.json: run `pnpm sync:cooking` first.');

  const titles = [
    HITPOINTS_PAGE,
    STYLES_PAGE,
    STAFF_PAGE,
    CANNON_PAGE,
    SLAYER_PAGE,
    DREAM_PAGE,
    LEECH_PAGE,
    OVERHEAL_PAGE,
  ];
  const main = await fetchPages(titles);
  const page = (title: string): string => {
    const found = main.get(title);
    if (!found) throw new Error(`"${title}" not found`);
    return found.text;
  };
  const items = buildItemIndex(await fetchMapping());
  const now = new Date().toISOString();

  const hitpointsXp = parseHitpointsXpPerDamage(page(HITPOINTS_PAGE));
  const planner: HitpointsPlannerSnapshot = {
    skill: 'hitpoints',
    syncedAt: now,
    sources: [HITPOINTS_PAGE, STYLES_PAGE, STAFF_PAGE, CANNON_PAGE, SLAYER_PAGE].map(pageSource),
    hitpointsXpPerDamage: hitpointsXp,
    slayerXpPerHitpoint: parseSlayerXpPerHitpoint(page(SLAYER_PAGE)),
    styles: orderStyles([
      ...parseCombatStyles(page(STYLES_PAGE)),
      parseCannon(page(CANNON_PAGE)),
      parsePoweredStaff(page(STAFF_PAGE), hitpointsXp),
    ]),
  };

  const regenRates = buildRegenRates(
    parseRegenRule(page(HITPOINTS_PAGE)),
    parseDreamRates(page(DREAM_PAGE)),
  );
  const inCooking = new Set(food.foods.map((f) => f.wikiPage));
  const boosts = parseOverheal(page(OVERHEAL_PAGE));
  const parsed = [
    ...buildRegenRows(page(HITPOINTS_PAGE), regenRates),
    ...parseBulletRows(page(HITPOINTS_PAGE)),
    ...parseLeech(page(LEECH_PAGE)),
    ...boosts.filter((b) => !inCooking.has(b.page)),
  ];
  const healing: HitpointsHealingSnapshot = {
    skill: 'hitpoints',
    syncedAt: now,
    sources: [
      ...[HITPOINTS_PAGE, DREAM_PAGE, LEECH_PAGE, OVERHEAL_PAGE].map(pageSource),
      { label: 'GE item mapping', url: MAPPING_URL },
    ],
    regenRates,
    overhealDecayPerMinute: parseOverhealDecay(page(HITPOINTS_PAGE)),
    rows: buildHealing(parsed, await fetchPages(parsed.map((p) => p.page)), items),
  };

  const errors = [...validatePlanner(planner), ...validateHealing(healing)];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`hitpoints: ${errors.length} validation error(s); nothing written`);
  }

  const plannerChanged = writeSnapshot(join(dir, 'planner.json'), planner);
  const healingChanged = writeSnapshot(join(dir, 'healing.json'), healing);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  const names = (rows: { name: string }[]) => rows.map((r) => r.name).join(', ') || 'none';
  console.log(
    `hitpoints planner: ${planner.styles.length} styles, planner.json ${state(plannerChanged)}`,
  );
  console.log(
    `hitpoints healing: ${healing.rows.length} rows, healing.json ${state(healingChanged)}, ` +
      `hub.json ${state(hubChanged)}`,
  );
  console.log(`  left to the Cooking hub: ${names(boosts.filter((b) => inCooking.has(b.page)))}`);
  console.log(
    `  bullets skipped: ${BULLETS.flatMap((b) => (b.skip ? [`${b.link} (${b.skip})`] : [])).join(', ')}`,
  );
  console.log(
    `  without a GE id: ${names(healing.rows.filter((r) => r.items.some((i) => i.itemId == null)))}`,
  );
  console.log(`  no stated amount: ${names(healing.rows.filter((r) => !r.amount))}`);
  console.log(
    `  boost without a formula: ${names(healing.rows.filter((r) => r.kind === 'overheal' && !r.byLevel))}`,
  );
  console.log(
    `  no stated requirement: ${names(healing.rows.filter((r) => !r.skillReqs.length && !r.quest))}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
