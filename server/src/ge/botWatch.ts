/**
 * Grand Exchange Bot watch: items that NPCs drop (Combat tab) or gathering activities produce
 * (Skilling tab) whose price is falling, with the signals that bots may be behind it, plus a
 * detail view of one NPC or activity and a search across both.
 *
 * - Sources come from the `pnpm sync:drops` snapshots (shared/drops.json, shared/skilling.json).
 * - Confirmed sources come from the researched ge/botted-npcs.json and ge/botted-activities.json.
 * - Prices come live from the OSRS Wiki prices API: one call per day of history, shared by every
 *   item, never one call per item.
 *
 * Signals are hints, not proof; the page shows how each one is defined.
 */
import { GraphQLError } from 'graphql';
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../hub/hub.js';
import type {
  BottedActivity,
  BottedNpc,
  GatheringSkill,
  NpcDropsSnapshot,
  ShopFloor,
  SkillingSnapshot,
} from '../snapshots/types.js';
import {
  DAY_SECONDS,
  type MappingItem,
  type MarketItem,
  type PriceAverage,
  type PricesSource,
} from '../sources/prices.js';

export type TrendLookback = 'MONTH' | 'QUARTER';
export type BotWatchKind = 'COMBAT' | 'SKILLING';
export type SourceKind = 'NPC' | 'ACTIVITY';
export type BotSignal =
  | 'CONFIRMED_BOTTED_SOURCE'
  | 'SUPPLY_RISING'
  | 'EASY_SOURCE'
  | 'NEAR_ALCH_FLOOR'
  | 'NEAR_SHOP_FLOOR'
  | 'MULTI_YEAR_LOW'
  | 'VOLUME_GLUT'
  | 'SUPPLY_GONE';

/** Days in each averaging window. Weekly windows smooth out single-day spikes. */
export const WINDOW_DAYS = 7;
/** How many days back each baseline window starts. */
export const BASELINE_DAYS: Record<TrendLookback, number> = { MONTH: 30, QUARTER: 90 };
/** Supply rising: average daily volume up by at least this fraction against the baseline. */
export const SUPPLY_RISE = 0.25;
/** Below this many trades a day in the baseline week, a volume change is noise, not known. */
export const MIN_BASELINE_VOLUME = 1;
/** Easy source (combat only): an NPC below this level, with no Slayer level, drops it this often. */
export const EASY_MAX_COMBAT = 100;
export const EASY_MIN_CHANCE = 1 / 128;
/** Near alch or shop floor: the price is at most this fraction above the floor. */
export const NEAR_FLOOR = 0.1;
/** Every shop pays at least this share of an item's value, however overstocked it is. */
export const SHOP_MIN_SHARE = 0.1;
/**
 * Confirmed source: a botted NPC or activity gives it at least this often (or at a word rarity
 * such as "Common"). Rarer drops from a botted source do not move supply.
 */
export const CONFIRMED_MIN_CHANCE = 1 / 1000;
/** A botting source counts towards Confirmed source only if it is at most this old. */
export const CLAIM_MAX_AGE_YEARS = 3;
/** Sources listed per row; the rest are counted. */
export const MAX_SOURCES = 5;
export const NATURE_RUNE_ID = 561;
const DOWNLOAD_CONCURRENCY = 3;

/** Signals that point at bots; the floors and Supply gone are about timing and risk. */
export const BOT_SIGNALS = new Set<BotSignal>([
  'CONFIRMED_BOTTED_SOURCE',
  'SUPPLY_RISING',
  'EASY_SOURCE',
  'VOLUME_GLUT',
  'MULTI_YEAR_LOW',
]);

const KIND_OF: Record<BotWatchKind, SourceKind> = { COMBAT: 'NPC', SKILLING: 'ACTIVITY' };

/* ---------- catalog: NPCs or activities and what they supply, one shape for both ---------- */

export interface Source {
  kind: SourceKind;
  /** Wiki page, also the source's id in URLs. */
  page: string;
  name: string;
  /** Combat level for an NPC; the lowest skill level for an activity. */
  level: number | null;
  skill: GatheringSkill | null;
  slayerLevel: number | null;
  members: boolean | null;
}

export interface Supply {
  source: string;
  itemId: number;
  rarity: string;
  chance: number | null;
  quantity: string;
  /** Level needed for this item from this source, when it differs from the source's. */
  level: number | null;
}

/** One researched claim, normalised across the NPC and activity lists. */
export interface Claim {
  /** Pages the claim names (NPCs, or one activity). Empty for item-only claims. */
  pages: string[];
  /** Items the claim names. Empty for NPC claims, which cover every drop. */
  itemIds: number[];
  title: string;
  skill: GatheringSkill | null;
  evidence: string;
  sourceUrl: string;
  sourceDate: string | null;
  estimated: boolean;
  /**
   * Dated within CLAIM_MAX_AGE_YEARS. Older or undated claims are historical: still listed, but
   * they do not confirm anything.
   */
  current: boolean;
}

/** Whether a source date is recent enough to confirm botting today. */
export function isCurrentClaim(sourceDate: string | null, nowMs: number): boolean {
  if (!sourceDate) return false;
  const t = Date.parse(`${sourceDate}T00:00:00Z`);
  if (Number.isNaN(t)) return false;
  const cutoff = new Date(nowMs);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - CLAIM_MAX_AGE_YEARS);
  cutoff.setUTCHours(0, 0, 0, 0);
  return t >= cutoff.getTime();
}

export interface Catalog {
  kind: SourceKind;
  sources: Map<string, Source>;
  byItem: Map<number, Supply[]>;
  bySource: Map<string, Supply[]>;
  claims: Claim[];
}

const group = <K, V>(rows: V[], key: (v: V) => K) => {
  const out = new Map<K, V[]>();
  for (const r of rows) out.set(key(r), [...(out.get(key(r)) ?? []), r]);
  return out;
};

/** NPC claims that share one source and sentence (the revenants, the Wilderness bosses) merge. */
export function npcClaims(npcs: BottedNpc[], nowMs: number): Claim[] {
  return [...group(npcs, (n) => `${n.sourceUrl}\u0000${n.evidence}`).values()].map((list) => ({
    pages: list.map((n) => n.wikiPage),
    itemIds: [],
    title: list.map((n) => n.wikiPage).join(', '),
    skill: null,
    evidence: list[0]!.evidence,
    sourceUrl: list[0]!.sourceUrl,
    sourceDate: list[0]!.sourceDate,
    estimated: list[0]!.estimated,
    current: isCurrentClaim(list[0]!.sourceDate, nowMs),
  }));
}

export function activityClaims(activities: BottedActivity[], nowMs: number): Claim[] {
  return activities.map((a) => ({
    pages: a.wikiPage ? [a.wikiPage] : [],
    itemIds: a.itemIds,
    title: a.name,
    skill: a.skill,
    evidence: a.evidence,
    sourceUrl: a.sourceUrl,
    sourceDate: a.sourceDate,
    estimated: a.estimated,
    current: isCurrentClaim(a.sourceDate, nowMs),
  }));
}

export function npcCatalog(
  drops: NpcDropsSnapshot | null,
  botted: BottedNpc[],
  nowMs: number = Date.now(),
): Catalog {
  const supplies: Supply[] = (drops?.drops ?? []).map((d) => ({
    source: d.npc,
    itemId: d.itemId,
    rarity: d.rarity,
    chance: d.chance,
    quantity: d.quantity,
    level: null,
  }));
  return {
    kind: 'NPC',
    sources: new Map(
      (drops?.npcs ?? []).map((n) => [
        n.wikiPage,
        {
          kind: 'NPC',
          page: n.wikiPage,
          name: n.wikiPage,
          level: n.combatLevel,
          skill: null,
          slayerLevel: n.slayerLevel,
          members: n.members,
        },
      ]),
    ),
    byItem: group(supplies, (s) => s.itemId),
    bySource: group(supplies, (s) => s.source),
    claims: npcClaims(botted, nowMs),
  };
}

export function activityCatalog(
  skilling: SkillingSnapshot | null,
  botted: BottedActivity[],
  nowMs: number = Date.now(),
): Catalog {
  const supplies: Supply[] = (skilling?.products ?? []).map((p) => ({
    source: p.activity,
    itemId: p.itemId,
    rarity: p.rarity,
    chance: p.chance,
    quantity: p.quantity,
    level: p.level,
  }));
  return {
    kind: 'ACTIVITY',
    sources: new Map(
      (skilling?.activities ?? []).map((a) => [
        a.wikiPage,
        {
          kind: 'ACTIVITY',
          page: a.wikiPage,
          name: a.name,
          level: a.level,
          skill: a.skill,
          slayerLevel: null,
          members: null,
        },
      ]),
    ),
    byItem: group(supplies, (s) => s.itemId),
    bySource: group(supplies, (s) => s.source),
    claims: activityClaims(botted, nowMs),
  };
}

/** Claims, current or historical, about this supply: they name its source (and item, if they list items). */
export function claimsAbout(catalog: Catalog, s: Supply): Claim[] {
  const skill = catalog.sources.get(s.source)?.skill ?? null;
  return catalog.claims.filter((c) => {
    const itemOk = c.itemIds.length === 0 || c.itemIds.includes(s.itemId);
    if (!itemOk) return false;
    if (c.pages.length) return c.pages.includes(s.source);
    // An item-only claim ("F2P ores") confirms any source of that item in the same skill.
    return c.skill === skill;
  });
}

/** Current claims that confirm this supply, at a rate common enough to move supply. */
export function claimsFor(catalog: Catalog, s: Supply): Claim[] {
  if (s.chance != null && s.chance < CONFIRMED_MIN_CHANCE) return [];
  return claimsAbout(catalog, s).filter((c) => c.current);
}

const isEasy = (catalog: Catalog, s: Supply) => {
  if (catalog.kind !== 'NPC') return false;
  const src = catalog.sources.get(s.source);
  return (
    src != null &&
    src.slayerLevel == null &&
    src.level != null &&
    src.level < EASY_MAX_COMBAT &&
    s.chance != null &&
    s.chance >= EASY_MIN_CHANCE
  );
};

/* ---------- prices ---------- */

/** One week of trading for one item. */
export interface WindowStats {
  /** Volume-weighted average of the instant-buy and instant-sell prices. Null when untraded. */
  price: number | null;
  /** Average units traded per day, counting untraded days as 0. */
  dailyVolume: number;
}

/** Start of each day in a window ending `daysBack` days before today (UTC). */
export function windowDays(todayStart: number, daysBack: number): number[] {
  return Array.from({ length: WINDOW_DAYS }, (_, i) => todayStart - (daysBack + i) * DAY_SECONDS);
}

export function windowStats(itemId: number, days: Map<number, PriceAverage>[]): WindowStats {
  let gp = 0;
  let volume = 0;
  for (const day of days) {
    const a = day.get(itemId);
    if (!a) continue;
    const hv = a.avgHigh != null ? (a.highVolume ?? 0) : 0;
    const lv = a.avgLow != null ? (a.lowVolume ?? 0) : 0;
    gp += (a.avgHigh ?? 0) * hv + (a.avgLow ?? 0) * lv;
    volume += hv + lv;
  }
  return { price: volume > 0 ? gp / volume : null, dailyVolume: volume / days.length };
}

export interface PriceWindows {
  recent: Map<number, PriceAverage>[];
  baseline: Map<number, PriceAverage>[];
  natureRune: number | null;
  /** Best flat-price shop per item (shops whose price never drops as they fill). */
  shopFloors?: Map<number, ShopFloor>;
}

/** Trend metrics and signals for one item from one catalog. Fields are null when untraded. */
export interface ItemMetrics {
  price: number | null;
  baselinePrice: number | null;
  change: number | null;
  dailyVolume: number;
  volumeChange: number | null;
  alchFloor: number | null;
  floorGap: number | null;
  /** The most a shop reliably pays: a flat-price shop, or any shop's 10%-of-value minimum. */
  shopFloor: number | null;
  /** The flat-price shop behind `shopFloor`; null when it is the any-shop minimum. */
  shopFloorShop: string | null;
  /** True for a flat-price shop (sell any amount at that price); false for the 10% minimum. */
  shopFloorHard: boolean;
  /** price / shopFloor - 1. */
  shopFloorGap: number | null;
  signals: BotSignal[];
}

/** The best floor shops give an item: a flat-price shop if one pays more than 10% of value. */
export function shopFloorFor(
  item: MappingItem,
  flat: ShopFloor | undefined,
): { price: number; shop: string | null; hard: boolean } | null {
  const minimum = item.value ? Math.floor(item.value * SHOP_MIN_SHARE) : 0;
  if (flat && flat.buyPrice >= minimum)
    return { price: flat.buyPrice, shop: flat.shop, hard: true };
  return minimum > 0 ? { price: minimum, shop: null, hard: false } : null;
}

export function itemMetrics(
  item: MappingItem,
  catalog: Catalog,
  windows: PriceWindows,
): ItemMetrics {
  const now = windowStats(item.id, windows.recent);
  const then = windowStats(item.id, windows.baseline);
  const change =
    now.price != null && then.price != null && then.price > 0 ? now.price / then.price - 1 : null;
  const volumeChange =
    then.dailyVolume >= MIN_BASELINE_VOLUME ? now.dailyVolume / then.dailyVolume - 1 : null;
  const alchFloor =
    item.highAlch && windows.natureRune != null ? item.highAlch - windows.natureRune : null;
  const floorGap =
    alchFloor != null && alchFloor > 0 && now.price != null ? now.price / alchFloor - 1 : null;
  const shop = shopFloorFor(item, windows.shopFloors?.get(item.id));
  const shopFloorGap = shop && now.price != null ? now.price / shop.price - 1 : null;

  const supplies = catalog.byItem.get(item.id) ?? [];
  const signals: BotSignal[] = [];
  if (supplies.some((s) => claimsFor(catalog, s).length)) signals.push('CONFIRMED_BOTTED_SOURCE');
  if (change != null && change < 0 && volumeChange != null && volumeChange >= SUPPLY_RISE)
    signals.push('SUPPLY_RISING');
  if (supplies.some((s) => isEasy(catalog, s))) signals.push('EASY_SOURCE');
  if (floorGap != null && floorGap <= NEAR_FLOOR) signals.push('NEAR_ALCH_FLOOR');
  if (shopFloorGap != null && shopFloorGap <= NEAR_FLOOR) signals.push('NEAR_SHOP_FLOOR');
  return {
    price: now.price,
    baselinePrice: then.price,
    change,
    dailyVolume: now.dailyVolume,
    volumeChange,
    alchFloor,
    floorGap,
    shopFloor: shop?.price ?? null,
    shopFloorShop: shop?.shop ?? null,
    shopFloorHard: shop?.hard ?? false,
    shopFloorGap,
    signals,
  };
}

/* ---------- output models (mirror schema.graphql) ---------- */

export interface SourceRefModel {
  kind: SourceKind;
  id: string;
  name: string;
  wikiUrl: string;
  level: number | null;
  skill: GatheringSkill | null;
}

export interface BotWatchSourceModel extends SourceRefModel {
  rarity: string;
  quantity: string;
  slayerLevel: number | null;
  botted: boolean;
}

export interface BotWatchArgs {
  kind: BotWatchKind;
  lookback: TrendLookback;
  /** Minimum fall in price over the lookback, as a fraction (0.1 = 10%). */
  minDecline: number;
  /** Minimum average units traded per day in the last week. */
  minDailyVolume: number;
  confirmedOnly: boolean;
}

export interface BotWatchRowModel extends ItemMetrics {
  itemId: number;
  name: string;
  members: boolean;
  price: number;
  baselinePrice: number;
  change: number;
  sources: BotWatchSourceModel[];
  sourceCount: number;
}

export interface BotEvidenceModel {
  title: string;
  skill: GatheringSkill | null;
  /** The NPCs or activity the claim names that are in the snapshot. */
  sources: SourceRefModel[];
  /** Items an activity claim names. */
  itemNames: string[];
  evidence: string;
  sourceUrl: string;
  sourceDate: string | null;
  estimated: boolean;
  /** Older than CLAIM_MAX_AGE_YEARS or undated: shown for context, confirms nothing. */
  historical: boolean;
  /** Rows on this page (after filters) the claim confirms. */
  fallingItems: number;
}

export interface BotWatchModel {
  kind: BotWatchKind;
  lookback: TrendLookback;
  /** First day (YYYY-MM-DD, UTC) of the recent and baseline windows. */
  recentFrom: string;
  baselineFrom: string;
  rows: BotWatchRowModel[];
  evidence: BotEvidenceModel[];
  evidenceWrittenAt: string | null;
  syncedAt: string | null;
  sources: DataSource[];
}

export function sourceRef(src: Source): SourceRefModel {
  return {
    kind: src.kind,
    id: src.page,
    name: src.name,
    wikiUrl: wikiUrl(src.page),
    level: src.level,
    skill: src.skill,
  };
}

/** Sources that confirm the item first, then by chance (word rarities last), then by name. */
const sourceOrder = (catalog: Catalog) => (a: Supply, b: Supply) =>
  Number(claimsFor(catalog, b).length > 0) - Number(claimsFor(catalog, a).length > 0) ||
  (b.chance ?? -1) - (a.chance ?? -1) ||
  (a.source < b.source ? -1 : a.source > b.source ? 1 : 0);

export function sourceModel(catalog: Catalog, s: Supply): BotWatchSourceModel {
  const src = catalog.sources.get(s.source);
  const ref = src
    ? sourceRef(src)
    : {
        kind: catalog.kind,
        id: s.source,
        name: s.source,
        wikiUrl: wikiUrl(s.source),
        level: null,
        skill: null,
      };
  return {
    ...ref,
    level: s.level ?? ref.level,
    rarity: s.rarity,
    quantity: s.quantity,
    slayerLevel: src?.slayerLevel ?? null,
    botted: claimsFor(catalog, s).length > 0,
  };
}

export interface BotWatchInputs {
  args: BotWatchArgs;
  mapping: MappingItem[];
  windows: PriceWindows;
  catalog: Catalog;
}

/** Pure: joins sources, price windows and the confirmed list into filtered, ranked rows. */
export function buildRows({ args, mapping, windows, catalog }: BotWatchInputs): BotWatchRowModel[] {
  const rows: BotWatchRowModel[] = [];
  for (const item of mapping) {
    const supplies = catalog.byItem.get(item.id);
    if (!supplies) continue;
    const m = itemMetrics(item, catalog, windows);
    if (m.price == null || m.baselinePrice == null || m.change == null) continue;
    if (m.dailyVolume < args.minDailyVolume) continue;
    if (m.change > -args.minDecline) continue;
    if (args.confirmedOnly && !m.signals.includes('CONFIRMED_BOTTED_SOURCE')) continue;
    rows.push({
      ...m,
      price: m.price,
      baselinePrice: m.baselinePrice,
      change: m.change,
      itemId: item.id,
      name: item.name,
      members: item.members,
      sources: [...supplies]
        .sort(sourceOrder(catalog))
        .slice(0, MAX_SOURCES)
        .map((s) => sourceModel(catalog, s)),
      sourceCount: supplies.length,
    });
  }
  // Bot signals (not the alch floor, which is about risk) first, then the steepest fall.
  const botScore = (r: BotWatchRowModel) => r.signals.filter((s) => BOT_SIGNALS.has(s)).length;
  return rows.sort(
    (a, b) => botScore(b) - botScore(a) || a.change - b.change || a.itemId - b.itemId,
  );
}

export function evidenceModels(
  catalog: Catalog,
  itemNames: (id: number) => string | null,
  confirmedRows: { itemId: number; supplies: Supply[] }[] = [],
): BotEvidenceModel[] {
  return catalog.claims.map((c) => ({
    title: c.title,
    skill: c.skill,
    sources: c.pages.flatMap((p) => {
      const src = catalog.sources.get(p);
      return src ? [sourceRef(src)] : [];
    }),
    itemNames: c.itemIds.flatMap((id) => itemNames(id) ?? []),
    evidence: c.evidence,
    sourceUrl: c.sourceUrl,
    sourceDate: c.sourceDate,
    estimated: c.estimated,
    historical: !c.current,
    fallingItems: confirmedRows.filter((r) =>
      r.supplies.some((s) => claimsFor(catalog, s).includes(c)),
    ).length,
  }));
}

/* ---------- loading ---------- */

const isoDay = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 10);

/** Runs `fn` over `items` with at most `limit` calls in flight. */
export async function mapLimited<T, R>(
  items: T[],
  limit: number,
  fn: (t: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const unavailable = () =>
  new GraphQLError('The OSRS Wiki prices API could not be reached. Try again shortly.', {
    extensions: { code: 'UPSTREAM_UNAVAILABLE' },
  });

export async function loadCatalog(
  kind: SourceKind,
  loaders: SnapshotLoaders,
  nowMs: number = Date.now(),
): Promise<{
  catalog: Catalog;
  syncedAt: string | null;
  writtenAt: string | null;
  sources: DataSource[];
}> {
  if (kind === 'NPC') {
    const [drops, botted] = await Promise.all([loaders.loadNpcDrops(), loaders.loadBottedNpcs()]);
    return {
      catalog: npcCatalog(drops, botted?.npcs ?? [], nowMs),
      syncedAt: drops?.syncedAt ?? null,
      writtenAt: botted?.writtenAt ?? null,
      sources: drops?.sources ?? [],
    };
  }
  const [skilling, botted] = await Promise.all([
    loaders.loadSkilling(),
    loaders.loadBottedActivities(),
  ]);
  return {
    catalog: activityCatalog(skilling, botted?.activities ?? [], nowMs),
    syncedAt: skilling?.syncedAt ?? null,
    writtenAt: botted?.writtenAt ?? null,
    sources: skilling?.sources ?? [],
  };
}

export interface LoadedWindows extends PriceWindows {
  market: MarketItem[];
  recentFrom: string;
  baselineFrom: string;
}

/** The market plus this week's and the baseline week's daily averages (14 shared downloads). */
export async function loadWindows(
  lookback: TrendLookback,
  prices: PricesSource,
  nowMs: number,
  loaders?: SnapshotLoaders,
): Promise<LoadedWindows> {
  const shopSnap = loaders ? await loaders.loadShopFloors() : null;
  const shopFloors = new Map<number, ShopFloor>();
  for (const f of shopSnap?.floors ?? []) if (f.flat) shopFloors.set(f.itemId, f);
  const todayStart = Math.floor(nowMs / 1000 / DAY_SECONDS) * DAY_SECONDS;
  const recentDays = windowDays(todayStart, 1);
  const baselineDays = windowDays(todayStart, BASELINE_DAYS[lookback]);
  const market = await prices.market();
  if (!market) throw unavailable();
  let days: Map<number, PriceAverage>[];
  try {
    days = await mapLimited([...recentDays, ...baselineDays], DOWNLOAD_CONCURRENCY, (d) =>
      prices.daily(d),
    );
  } catch {
    throw unavailable();
  }
  return {
    market,
    natureRune: market.find((m) => m.item.id === NATURE_RUNE_ID)?.high ?? null,
    recent: days.slice(0, WINDOW_DAYS),
    baseline: days.slice(WINDOW_DAYS),
    shopFloors,
    recentFrom: isoDay(recentDays[recentDays.length - 1]!),
    baselineFrom: isoDay(baselineDays[baselineDays.length - 1]!),
  };
}

export const PRICES_SOURCE: DataSource = {
  label: 'OSRS Wiki real-time prices API (daily averages)',
  url: 'https://oldschool.runescape.wiki/w/RuneScape:Real-time_Prices',
};

export async function botWatch(
  args: BotWatchArgs,
  loaders: SnapshotLoaders,
  prices: PricesSource,
  nowMs: number = Date.now(),
): Promise<BotWatchModel> {
  const loaded = await loadCatalog(KIND_OF[args.kind], loaders, nowMs);
  const { catalog } = loaded;
  const todayStart = Math.floor(nowMs / 1000 / DAY_SECONDS) * DAY_SECONDS;
  let recentFrom = isoDay(todayStart - WINDOW_DAYS * DAY_SECONDS);
  let baselineFrom = isoDay(
    todayStart - (BASELINE_DAYS[args.lookback] + WINDOW_DAYS - 1) * DAY_SECONDS,
  );

  let rows: BotWatchRowModel[] = [];
  let names: (id: number) => string | null = () => null;
  if (catalog.byItem.size) {
    const w = await loadWindows(args.lookback, prices, nowMs, loaders);
    ({ recentFrom, baselineFrom } = w);
    const byId = new Map(w.market.map((m) => [m.item.id, m.item.name]));
    names = (id) => byId.get(id) ?? null;
    rows = buildRows({ args, mapping: w.market.map((m) => m.item), windows: w, catalog });
  }

  return {
    kind: args.kind,
    lookback: args.lookback,
    recentFrom,
    baselineFrom,
    rows,
    evidence: evidenceModels(
      catalog,
      names,
      rows.map((r) => ({ itemId: r.itemId, supplies: catalog.byItem.get(r.itemId) ?? [] })),
    ),
    evidenceWrittenAt: loaded.writtenAt,
    syncedAt: loaded.syncedAt,
    sources: [...loaded.sources, PRICES_SOURCE],
  };
}

/* ---------- one NPC or activity ---------- */

export interface SourceItemModel extends ItemMetrics {
  itemId: number;
  name: string;
  members: boolean;
  limit: number | null;
  rarity: string;
  quantity: string;
  chance: number | null;
  /** Level needed for this item from this source. */
  level: number | null;
  /** Average units per kill or action: chance × average quantity. Null for word rarities. */
  perAction: number | null;
  /** perAction × this week's price. */
  gpPerAction: number | null;
  /** NPCs or activities (of this kind) that supply the item, this one included. */
  sourceCount: number;
  /** This source confirms the item (a claim names it). */
  botted: boolean;
}

export interface BotWatchSourceDetailModel extends SourceRefModel {
  slayerLevel: number | null;
  members: boolean | null;
  lookback: TrendLookback;
  recentFrom: string;
  baselineFrom: string;
  /** Most gp per kill or action first; items without a known rate last. */
  items: SourceItemModel[];
  evidence: BotEvidenceModel[];
  syncedAt: string | null;
  sources: DataSource[];
}

/** "5" -> 5, "5–15" -> 10, "100 (noted)" -> 100, "1,000" -> 1000; anything else -> null. */
export function averageQuantity(quantity: string): number | null {
  const nums = quantity
    .replace(/\(.*?\)/g, '')
    .replaceAll(',', '')
    .split(/[–-]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number);
  if (!nums.length || nums.length > 2 || nums.some((n) => !Number.isFinite(n) || n < 0))
    return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export async function botWatchSource(
  kind: SourceKind,
  id: string,
  lookback: TrendLookback,
  loaders: SnapshotLoaders,
  prices: PricesSource,
  nowMs: number = Date.now(),
): Promise<BotWatchSourceDetailModel | null> {
  const loaded = await loadCatalog(kind, loaders, nowMs);
  const { catalog } = loaded;
  const src = catalog.sources.get(id);
  if (!src) return null;
  const w = await loadWindows(lookback, prices, nowMs, loaders);
  const byId = new Map(w.market.map((m) => [m.item.id, m.item]));

  const items: SourceItemModel[] = (catalog.bySource.get(id) ?? []).flatMap((s) => {
    const item = byId.get(s.itemId);
    if (!item) return [];
    const m = itemMetrics(item, catalog, w);
    const qty = averageQuantity(s.quantity);
    const perAction = s.chance != null && qty != null ? s.chance * qty : null;
    return [
      {
        ...m,
        itemId: item.id,
        name: item.name,
        members: item.members,
        limit: item.limit,
        rarity: s.rarity,
        quantity: s.quantity,
        chance: s.chance,
        level: s.level,
        perAction,
        gpPerAction: perAction != null && m.price != null ? perAction * m.price : null,
        sourceCount: catalog.byItem.get(item.id)?.length ?? 1,
        botted: claimsFor(catalog, s).length > 0,
      },
    ];
  });
  items.sort(
    (a, b) => (b.gpPerAction ?? -1) - (a.gpPerAction ?? -1) || a.name.localeCompare(b.name, 'en'),
  );

  const supplies = catalog.bySource.get(id) ?? [];
  const claims = new Set(supplies.flatMap((s) => claimsAbout(catalog, s)));
  const evidence = evidenceModels(catalog, (i) => byId.get(i)?.name ?? null).filter((_, i) =>
    claims.has(catalog.claims[i]!),
  );
  return {
    ...sourceRef(src),
    slayerLevel: src.slayerLevel,
    members: src.members,
    lookback,
    recentFrom: w.recentFrom,
    baselineFrom: w.baselineFrom,
    items,
    evidence,
    syncedAt: loaded.syncedAt,
    sources: [...loaded.sources, PRICES_SOURCE],
  };
}

/* ---------- search ---------- */

const norm = (s: string) => s.trim().toLowerCase();

/** NPCs and activities whose name contains the query: exact, then prefix, then the rest. */
export async function searchSources(
  query: string,
  limit: number,
  loaders: SnapshotLoaders,
): Promise<SourceRefModel[]> {
  const q = norm(query);
  if (q.length < 2) return [];
  const [npcs, activities] = await Promise.all([
    loadCatalog('NPC', loaders),
    loadCatalog('ACTIVITY', loaders),
  ]);
  const all = [...npcs.catalog.sources.values(), ...activities.catalog.sources.values()].filter(
    (s) => norm(s.name).includes(q),
  );
  const rank = (s: Source) => (norm(s.name) === q ? 0 : norm(s.name).startsWith(q) ? 1 : 2);
  return all
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'en'))
    .slice(0, Math.max(1, Math.min(50, Math.floor(limit) || 20)))
    .map(sourceRef);
}

export const BOT_WATCH_DATA_INFO = {
  notes: [
    'The Grand Exchange Bot watch joins NPC drops and gathering-skill products from the Wiki\'s drop tables and the skills\' actions (pnpm sync:drops) with daily price averages from the OSRS Wiki prices API, and long-run guide prices from the Weird Gloop exchange API. Its "confirmed" sources are researched lists with a source for each; its other signals are computed hints, not proof of botting.',
  ],
};
