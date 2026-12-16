/**
 * Builds the snapshots behind the Grand Exchange Bot watch page:
 * - NPC drops, from two wiki Bucket tables: `dropsline` (one row per drop on a drops table) and
 *   `infobox_monster` (combat level, members flag and Slayer level per NPC version).
 * - Skilling sources for the gathering skills, from the skilling rows of `dropsline` (creatures,
 *   rocks, trees, fishing spots, pickpocket targets) plus the skills' own actions snapshots for
 *   products no drop table lists.
 * Pure functions only; the network side lives in scripts/sync-drops.ts.
 */
import {
  GATHERING_SKILLS,
  type ActionsSnapshot,
  type DropNpc,
  type GatheringSkill,
  type NpcDrop,
  type NpcDropsSnapshot,
  type SkillingActivity,
  type SkillingProduct,
  type ShopFloor,
  type SkillingSnapshot,
} from '../../src/snapshots/types.js';
import { cmpStr, parseNumber, round, stripWikiMarkup, type ItemIndex } from './normalize.js';
import type { BucketRow } from './wiki.js';

export const DROP_FIELDS = ['page_name', 'item_name', 'drop_json'];
export const MONSTER_FIELDS = ['page_name', 'is_members_only', 'combat_level', 'slayer_level'];

/**
 * Drops rarer than this per kill are left out: one NPC cannot flood the market with them, and
 * keeping them would more than double the snapshot. Word rarities ("Common") are kept.
 */
export const MIN_CHANCE = 1 / 10_000;

/** "Always" -> 1, "3/128" -> 0.0234375, "1/5,461.33" -> ..., words ("Common", "Varies") -> null. */
export function parseRarity(rarity: string): number | null {
  const s = rarity.trim();
  if (/^always$/i.test(s)) return 1;
  const m = /^([\d,.]+)\s*\/\s*([\d,.]+)$/.exec(s);
  if (!m) return null;
  const a = parseNumber(m[1]);
  const b = parseNumber(m[2]);
  if (a == null || b == null || a <= 0 || b <= 0 || a > b) return null;
  return a / b;
}

/** Chance per kill when the table is rolled `rolls` times (fractional rolls are averages). */
export function perKill(chance: number, rolls: number): number {
  if (!(rolls > 1) || chance >= 1) return chance;
  return round(1 - (1 - chance) ** rolls, 10);
}

interface DropJson {
  'Dropped item'?: unknown;
  'Drop type'?: unknown;
  'Drop level'?: unknown;
  Rarity?: unknown;
  Rolls?: unknown;
  'Drop Quantity'?: unknown;
}

/** One `dropsline` row of a tradeable item, before it is filed as an NPC drop or skilling product. */
export interface SourceRow {
  page: string;
  type: string;
  itemId: number;
  rarity: string;
  chance: number | null;
  quantity: string;
  /** The row's "Drop level": the skill level for skilling rows. Null when not a positive integer. */
  level: number | null;
}

/** Any `dropsline` row of a tradeable item that is not rarer than MIN_CHANCE, else null. */
export function parseSourceRow(row: BucketRow, items: ItemIndex): SourceRow | null {
  const page = typeof row.page_name === 'string' ? row.page_name.trim() : '';
  if (!page || typeof row.drop_json !== 'string') return null;
  let j: DropJson;
  try {
    j = JSON.parse(row.drop_json) as DropJson;
  } catch {
    return null;
  }
  const type = typeof j['Drop type'] === 'string' ? j['Drop type'] : '';
  const name =
    typeof j['Dropped item'] === 'string' && j['Dropped item'].trim()
      ? j['Dropped item'].trim()
      : typeof row.item_name === 'string'
        ? row.item_name.trim()
        : '';
  const itemId = items.get(name)?.id;
  if (itemId == null) return null;
  const rarity = typeof j.Rarity === 'string' ? j.Rarity.trim() : '';
  if (!rarity) return null;
  const base = parseRarity(rarity);
  const rolls = parseNumber(j.Rolls) ?? 1;
  const chance = base == null ? null : round(perKill(base, rolls), 10);
  if (chance != null && chance < MIN_CHANCE) return null;
  const quantity = j['Drop Quantity'] == null ? '' : String(j['Drop Quantity']).trim();
  return { page, type, itemId, rarity, chance, quantity, level: level(j['Drop level']) };
}

/** One `dropsline` row as a combat drop of a tradeable item, or null for anything else. */
export function parseDropRow(row: BucketRow, items: ItemIndex): NpcDrop | null {
  const r = parseSourceRow(row, items);
  if (!r || r.type !== 'combat') return null;
  return {
    npc: r.page,
    itemId: r.itemId,
    rarity: r.rarity,
    chance: r.chance,
    quantity: r.quantity,
  };
}

const flag = (v: unknown) => v === '' || v === true;
/** A level from 1 to 99 (combat levels go higher, so `max` is raised for those). */
const level = (v: unknown, max = 99) => {
  const n = parseNumber(v);
  return n != null && Number.isInteger(n) && n > 0 && n <= max ? n : null;
};
const minOf = (values: (number | null)[]) => {
  const nums = values.filter((v): v is number => v != null);
  return nums.length ? Math.min(...nums) : null;
};

/** Infobox versions grouped by page: lowest combat and Slayer level, members unless any is F2P. */
export function parseMonsters(rows: BucketRow[]): Map<string, Omit<DropNpc, 'wikiPage'>> {
  const byPage = new Map<string, BucketRow[]>();
  for (const row of rows) {
    const page = typeof row.page_name === 'string' ? row.page_name.trim() : '';
    if (!page) continue;
    byPage.set(page, [...(byPage.get(page) ?? []), row]);
  }
  const out = new Map<string, Omit<DropNpc, 'wikiPage'>>();
  for (const [page, versions] of byPage) {
    out.set(page, {
      combatLevel: minOf(versions.map((v) => level(v.combat_level, Infinity))),
      members: versions.every((v) => flag(v.is_members_only)),
      slayerLevel: minOf(versions.map((v) => level(v.slayer_level))),
    });
  }
  return out;
}

/** A better chance wins; a known chance beats a word rarity. */
const better = (a: { chance: number | null }, b: { chance: number | null }) =>
  b.chance != null && (a.chance == null || b.chance > a.chance);

export function buildDrops(
  dropRows: BucketRow[],
  monsterRows: BucketRow[],
  items: ItemIndex,
): Pick<NpcDropsSnapshot, 'npcs' | 'drops'> {
  const best = new Map<string, NpcDrop>();
  for (const row of dropRows) {
    const drop = parseDropRow(row, items);
    if (!drop) continue;
    const key = `${drop.npc}\u0000${drop.itemId}`;
    const prev = best.get(key);
    if (!prev || better(prev, drop)) best.set(key, drop);
  }
  const drops = [...best.values()].sort((a, b) => cmpStr(a.npc, b.npc) || a.itemId - b.itemId);
  const monsters = parseMonsters(monsterRows);
  const npcs = [...new Set(drops.map((d) => d.npc))].sort(cmpStr).map((wikiPage): DropNpc => ({
    wikiPage,
    ...(monsters.get(wikiPage) ?? { combatLevel: null, members: null, slayerLevel: null }),
  }));
  return { npcs, drops };
}

export function validateDrops(snap: NpcDropsSnapshot): string[] {
  const errors: string[] = [];
  if (snap.npcs.length < 300) errors.push(`only ${snap.npcs.length} NPCs (expected 300+)`);
  if (snap.drops.length < 5000) errors.push(`only ${snap.drops.length} drops (expected 5000+)`);
  const pages = new Set(snap.npcs.map((n) => n.wikiPage));
  if (pages.size !== snap.npcs.length) errors.push('duplicate NPC pages');
  const seen = new Set<string>();
  for (const d of snap.drops) {
    const where = `${d.npc} / ${d.itemId}`;
    if (!pages.has(d.npc)) errors.push(`${where}: NPC missing from npcs`);
    if (!Number.isInteger(d.itemId) || d.itemId < 0) errors.push(`${where}: bad item id`);
    if (d.chance != null && !(d.chance >= MIN_CHANCE && d.chance <= 1))
      errors.push(`${where}: chance ${d.chance} out of range`);
    const key = `${d.npc}\u0000${d.itemId}`;
    if (seen.has(key)) errors.push(`${where}: duplicate drop`);
    seen.add(key);
  }
  return errors;
}

const GATHERING = new Set<string>(GATHERING_SKILLS);
/** Rarity shown for an actions-snapshot product: one comes with every successful action. */
export const PER_ACTION = 'Per action';

/**
 * Skilling activities and their tradeable products for the gathering skills. Drop-table rows
 * come first; an action adds an activity only for products its skill has no drop-table source
 * for (e.g. Hunter's chinchompas are covered by "Black chinchompa (Hunter)", so the action is
 * skipped).
 */
export function buildSkilling(
  dropRows: BucketRow[],
  actions: ActionsSnapshot[],
  items: ItemIndex,
): Pick<SkillingSnapshot, 'activities' | 'products'> {
  const activities = new Map<string, SkillingActivity>();
  const best = new Map<string, SkillingProduct>();
  const add = (p: SkillingProduct) => {
    const key = `${p.activity}\u0000${p.itemId}`;
    const prev = best.get(key);
    if (!prev || better(prev, p)) best.set(key, p);
  };

  for (const row of dropRows) {
    const r = parseSourceRow(row, items);
    if (!r || !GATHERING.has(r.type)) continue;
    const prev = activities.get(r.page);
    if (prev && prev.skill !== r.type) continue; // a page under two skills keeps its first
    activities.set(r.page, {
      wikiPage: r.page,
      name: r.page,
      skill: r.type as GatheringSkill,
      level:
        prev?.level != null && r.level != null
          ? Math.min(prev.level, r.level)
          : (prev?.level ?? r.level),
      origin: 'drops',
    });
    add({
      activity: r.page,
      itemId: r.itemId,
      rarity: r.rarity,
      chance: r.chance,
      quantity: r.quantity,
      level: r.level,
    });
  }

  const covered = new Set(
    [...best.values()].map((p) => `${activities.get(p.activity)!.skill}\u0000${p.itemId}`),
  );
  for (const snap of actions) {
    if (!GATHERING.has(snap.skill)) continue;
    const skill = snap.skill as GatheringSkill;
    for (const a of snap.actions) {
      const outputs = a.outputs.filter(
        (o) => o.itemId != null && items.has(o.item) && !covered.has(`${skill}\u0000${o.itemId}`),
      );
      if (!outputs.length || activities.has(a.wikiPage)) continue;
      activities.set(a.wikiPage, {
        wikiPage: a.wikiPage,
        name: stripWikiMarkup(a.name.replace(/<br\s*\/?>/gi, ' ')).replace(/\s+/g, ' '),
        skill,
        level: a.level > 0 ? a.level : null,
        origin: 'actions',
      });
      for (const o of outputs)
        add({
          activity: a.wikiPage,
          itemId: o.itemId!,
          rarity: PER_ACTION,
          chance: 1,
          quantity: String(round(o.quantity, 4)),
          level: a.level > 0 ? a.level : null,
        });
    }
  }

  const products = [...best.values()].sort(
    (a, b) => cmpStr(a.activity, b.activity) || a.itemId - b.itemId,
  );
  const used = new Set(products.map((p) => p.activity));
  return {
    activities: [...activities.values()]
      .filter((a) => used.has(a.wikiPage))
      .sort((a, b) => cmpStr(a.wikiPage, b.wikiPage)),
    products,
  };
}

export function validateSkilling(snap: SkillingSnapshot): string[] {
  const errors: string[] = [];
  if (snap.activities.length < 150)
    errors.push(`only ${snap.activities.length} activities (expected 150+)`);
  const pages = new Set(snap.activities.map((a) => a.wikiPage));
  if (pages.size !== snap.activities.length) errors.push('duplicate activity pages');
  for (const skill of GATHERING_SKILLS)
    if (!snap.activities.some((a) => a.skill === skill)) errors.push(`no ${skill} activities`);
  const seen = new Set<string>();
  for (const p of snap.products) {
    const where = `${p.activity} / ${p.itemId}`;
    if (!pages.has(p.activity)) errors.push(`${where}: activity missing`);
    if (p.chance != null && !(p.chance >= MIN_CHANCE && p.chance <= 1))
      errors.push(`${where}: chance ${p.chance} out of range`);
    const key = `${p.activity}\u0000${p.itemId}`;
    if (seen.has(key)) errors.push(`${where}: duplicate product`);
    seen.add(key);
  }
  return errors;
}

export const STORE_FIELDS = [
  'sold_by',
  'sold_item',
  'store_buy_price',
  'store_currency',
  'store_delta',
];

/**
 * Best coin buy price per tradeable item, keeping the best flat shop (store_delta 0: the price
 * never drops as the shop fills) and the best shop overall. Shops that pay nothing are skipped.
 */
export function buildShopFloors(rows: BucketRow[], items: ItemIndex): ShopFloor[] {
  const flat = new Map<number, ShopFloor>();
  const any = new Map<number, ShopFloor>();
  for (const r of rows) {
    if (r.store_currency !== 'Coins') continue;
    const name = typeof r.sold_item === 'string' ? r.sold_item.trim() : '';
    const shop = typeof r.sold_by === 'string' ? r.sold_by.trim().replace(/\.$/, '') : '';
    const itemId = items.get(name)?.id;
    const buyPrice = parseNumber(r.store_buy_price);
    const delta = parseNumber(r.store_delta);
    if (itemId == null || !shop || buyPrice == null || !(buyPrice > 0)) continue;
    const row: ShopFloor = { itemId, shop, buyPrice, flat: delta === 0 };
    const keep = (m: Map<number, ShopFloor>) => {
      const prev = m.get(itemId);
      if (
        !prev ||
        buyPrice > prev.buyPrice ||
        (buyPrice === prev.buyPrice && cmpStr(shop, prev.shop) < 0)
      )
        m.set(itemId, row);
    };
    keep(any);
    if (row.flat) keep(flat);
  }
  const out: ShopFloor[] = [];
  for (const [id, best] of any) {
    const f = flat.get(id);
    if (f && f !== best) out.push(f);
    out.push(best);
  }
  return out.sort((a, b) => a.itemId - b.itemId || Number(b.flat) - Number(a.flat));
}

export function validateShopFloors(floors: ShopFloor[]): string[] {
  const errors: string[] = [];
  if (floors.length < 300) errors.push(`only ${floors.length} shop floors (expected 300+)`);
  for (const f of floors)
    if (!(f.buyPrice > 0 && f.buyPrice < 1e9))
      errors.push(`${f.itemId} / ${f.shop}: price ${f.buyPrice}`);
  return errors;
}
