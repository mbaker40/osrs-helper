/**
 * pnpm sync:drops
 * Writes the two snapshots behind the Grand Exchange Bot watch page:
 * - server/data/shared/drops.json: every tradeable item each NPC drops in combat, with the NPC's
 *   combat level, members flag and Slayer level.
 * - server/data/shared/skilling.json: what the gathering skills' creatures, rocks, trees, spots
 *   and targets produce, from the same drop tables plus each skill's actions snapshot (so run
 *   `pnpm sync:skill <id>` for those skills first when they change).
 * Both are validated first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import {
  GATHERING_SKILLS,
  type ActionsSnapshot,
  type NpcDropsSnapshot,
  type ShopFloorsSnapshot,
  type SkillingSnapshot,
} from '../src/snapshots/types.js';
import {
  DROP_FIELDS,
  MIN_CHANCE,
  MONSTER_FIELDS,
  STORE_FIELDS,
  buildShopFloors,
  validateShopFloors,
  buildDrops,
  buildSkilling,
  validateDrops,
  validateSkilling,
} from './lib/drops.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeSnapshot } from './lib/snapshot.js';
import {
  BUCKET_PAGE_SIZE,
  MAPPING_URL,
  bucketQuery,
  bucketUrl,
  fetchBucket,
  fetchMapping,
} from './lib/wiki.js';

async function main(): Promise<void> {
  const dropQuery = bucketQuery('dropsline', DROP_FIELDS);
  const monsterQuery = bucketQuery('infobox_monster', MONSTER_FIELDS);
  const dropRows = await fetchBucket(dropQuery);
  const monsterRows = await fetchBucket(monsterQuery);
  const storeQuery = bucketQuery('storeline', STORE_FIELDS);
  const storeRows = await fetchBucket(storeQuery);
  const items = buildItemIndex(await fetchMapping());

  const { npcs, drops } = buildDrops(dropRows, monsterRows, items);
  const snap: NpcDropsSnapshot = {
    syncedAt: new Date().toISOString(),
    sources: [
      {
        label: 'dropsline bucket',
        url: bucketUrl(`${dropQuery}.limit(${BUCKET_PAGE_SIZE}).run()`),
      },
      {
        label: 'infobox_monster bucket',
        url: bucketUrl(`${monsterQuery}.limit(${BUCKET_PAGE_SIZE}).run()`),
      },
      { label: 'GE item mapping', url: MAPPING_URL },
    ],
    npcs,
    drops,
  };
  const actions = GATHERING_SKILLS.flatMap((skill) => {
    const a = readJson<ActionsSnapshot>(join(DATA_DIR, 'skills', skill, 'actions.json'));
    return a ? [a] : [];
  });
  const skilling = buildSkilling(dropRows, actions, items);
  const skillingSnap: SkillingSnapshot = {
    syncedAt: snap.syncedAt,
    sources: [
      snap.sources[0]!,
      ...actions.map((a) => ({
        label: `${a.skill} actions snapshot (pnpm sync:skill ${a.skill})`,
        url: `https://oldschool.runescape.wiki/w/${a.skill.charAt(0).toUpperCase()}${a.skill.slice(1)}`,
      })),
      snap.sources[2]!,
    ],
    ...skilling,
  };

  const shopSnap: ShopFloorsSnapshot = {
    syncedAt: snap.syncedAt,
    sources: [
      {
        label: 'storeline bucket (shop buy prices)',
        url: bucketUrl(`${storeQuery}.limit(${BUCKET_PAGE_SIZE}).run()`),
      },
      snap.sources[2]!,
    ],
    floors: buildShopFloors(storeRows, items),
  };

  const errors = [
    ...validateShopFloors(shopSnap.floors).map((e) => `shops: ${e}`),
    ...validateDrops(snap),
    ...validateSkilling(skillingSnap).map((e) => `skilling: ${e}`),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`drops: ${errors.length} validation error(s); nothing written`);
  }
  const changed = writeSnapshot(join(DATA_DIR, 'shared', 'drops.json'), snap);
  const skillingChanged = writeSnapshot(join(DATA_DIR, 'shared', 'skilling.json'), skillingSnap);
  const shopsChanged = writeSnapshot(join(DATA_DIR, 'shared', 'shops.json'), shopSnap);
  console.log(
    `shops: ${new Set(shopSnap.floors.map((f) => f.itemId)).size} items shops buy ` +
      `(${shopSnap.floors.filter((f) => f.flat).length} flat-price floors), shops.json ${shopsChanged ? 'written' : 'unchanged'}`,
  );
  const bySkill = GATHERING_SKILLS.map(
    (s) => `${s} ${skilling.activities.filter((a) => a.skill === s).length}`,
  ).join(', ');
  console.log(
    `skilling: ${skilling.products.length} products from ${skilling.activities.length} activities ` +
      `(${bySkill}; ${skilling.activities.filter((a) => a.origin === 'actions').length} from actions snapshots), ` +
      `skilling.json ${skillingChanged ? 'written' : 'unchanged'}`,
  );
  console.log(
    `drops: ${drops.length} tradeable combat drops from ${npcs.length} NPCs ` +
      `(${dropRows.length} dropsline rows, rarer than 1/${Math.round(1 / MIN_CHANCE)} left out; ` +
      `${npcs.filter((n) => n.members == null).length} NPCs without a monster infobox), ` +
      `drops.json ${changed ? 'written' : 'unchanged'}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
