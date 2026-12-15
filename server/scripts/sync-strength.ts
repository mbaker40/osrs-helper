/**
 * pnpm sync:strength
 * Writes server/data/skills/strength/max-hit.json, the numbers behind the Max hit tab, from the
 * OSRS Wiki, and lists the tab first in hub.json `uniqueTabs`. Everything is fetched and
 * validated first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type { HubConfig, StrengthMaxHitSnapshot } from '../src/snapshots/types.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import {
  BOOST_PAGE,
  MAX_HIT_PAGE,
  PRAYER_PAGE,
  buildMaxHit,
  parseBoosts,
  parseMaxHit,
  parseStrengthPrayers,
  validateMaxHit,
} from './lib/strength.js';
import { fetchRawPage, rawPageUrl } from './lib/wiki.js';

const TAB: HubConfig['uniqueTabs'][number] = { id: 'max-hit', label: 'Max hit' };

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'strength');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No strength hub.json. Run pnpm sync:skill strength first.');

  const parsed = parseMaxHit(await rawPage(MAX_HIT_PAGE));
  const boosts = parseBoosts(await rawPage(BOOST_PAGE));
  const prayers = parseStrengthPrayers(await rawPage(PRAYER_PAGE));
  const snapshot: StrengthMaxHitSnapshot = {
    skill: 'strength',
    syncedAt: new Date().toISOString(),
    sources: [MAX_HIT_PAGE, BOOST_PAGE, PRAYER_PAGE].map((label) => ({
      label,
      url: rawPageUrl(label),
    })),
    ...buildMaxHit(parsed, boosts.boosts, prayers),
  };
  const errors = validateMaxHit(snapshot);
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`strength: ${errors.length} validation error(s); nothing written`);
  }

  const changed = writeSnapshot(join(dir, 'max-hit.json'), snapshot);
  const uniqueTabs = hub.uniqueTabs.some((t) => t.id === TAB.id)
    ? hub.uniqueTabs
    : [TAB, ...hub.uniqueTabs];
  const hubChanged = writeJsonIfChanged(hubPath, { ...hub, uniqueTabs });
  console.log(
    `strength max hit: ${snapshot.boosts.length} boosts from ${boosts.boosts.length} items, ` +
      `${snapshot.prayers.length} prayers, ${snapshot.styles.length} styles, ` +
      `${snapshot.effects.length} effects, max-hit.json ${changed ? 'written' : 'unchanged'}, ` +
      `hub.json ${hubChanged ? 'written' : 'unchanged'}`,
  );
  console.log(`  boosts without a formula: ${boosts.noFormula.join(', ')}`);
  console.log(`  boosts whose formula and range disagree: ${boosts.disagree.join(', ') || 'none'}`);
  console.log(`  effects without a fixed multiplier: ${snapshot.variableEffects.join(', ')}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
