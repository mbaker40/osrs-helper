import type { Resolvers } from './__generated__/resolvers-types.js';
import {
  allDiaries,
  allQuests,
  buildSkillHub,
  DATA_NOTES,
  DATA_SOURCES,
  listSkills,
  requireSkill,
} from './hub/hub.js';
import { BOT_WATCH_DATA_INFO, botWatch, botWatchSource, searchSources } from './ge/botWatch.js';
import { botWatchHistory } from './ge/history.js';
import { PRICE_JUMPS_DATA_INFO, priceJumps } from './ge/priceJumps.js';
import { itemRatings } from './ge/ratings.js';
import { WATCHLIST_DATA_INFO, watchlist } from './ge/watchlist.js';
import { buildPlanner } from './hub/planner.js';
import { GEAR_DATA_INFO, gearFor } from './hub/gear.js';
import { gpPerXp, moneyMakerGpPerHour, netCost } from './hub/pricing.js';
import { AGILITY_DATA_INFO, agilityHub } from './skills/agility/index.js';
import { COOKING_DATA_INFO, cookingHub, gpPerHitpoint } from './skills/cooking/index.js';
import { FISHING_DATA_INFO, fishingHub } from './skills/fishing/index.js';
import {
  CONSTRUCTION_DATA_INFO,
  constructionHub,
  contractCost,
} from './skills/construction/index.js';
import { MAGIC_DATA_INFO, alchemyItems, magicHub } from './skills/magic/index.js';
import { HITPOINTS_DATA_INFO, healingCost, hitpointsHub } from './skills/hitpoints/index.js';
import { SLAYER_DATA_INFO, slayerHub } from './skills/slayer/index.js';
import { CRAFTING_DATA_INFO, craftingHub } from './skills/crafting/index.js';
import { FLETCHING_DATA_INFO, fletchingHub } from './skills/fletching/index.js';
import { FARMING_DATA_INFO, farmingHub } from './skills/farming/index.js';
import { DEFENCE_DATA_INFO, defenceHub } from './skills/defence/index.js';
import { THIEVING_DATA_INFO, thievingHub } from './skills/thieving/index.js';
import {
  FIREMAKING_DATA_INFO,
  firemakingHub,
  pyreMaterialsCost,
} from './skills/firemaking/index.js';
import { HUNTER_DATA_INFO, hunterHub, logCostPerRun } from './skills/hunter/index.js';
import { RANGED_DATA_INFO, gpPerStrength, rangedHub } from './skills/ranged/index.js';
import { PRAYER_DATA_INFO, costWith, prayerHub } from './skills/prayer/index.js';
import { RUNECRAFT_DATA_INFO, runecraftHub } from './skills/runecraft/index.js';
import { SAILING_DATA_INFO, sailingPlan } from './skills/sailing/index.js';
import {
  SMITHING_DATA_INFO,
  materialCost,
  saleValue,
  smithingHub,
} from './skills/smithing/index.js';
import { STRENGTH_DATA_INFO, strengthHub } from './skills/strength/index.js';
import { WOODCUTTING_DATA_INFO, treeGpPerXp, woodcuttingHub } from './skills/woodcutting/index.js';

export const resolvers: Resolvers = {
  Query: {
    skills: (_p, _a, ctx) => listSkills(ctx.snapshots),
    hiscores: (_p, { username, accountType }, ctx) =>
      ctx.sources.hiscores.lookup(username, accountType ?? 'MAIN'),
    skillHub: (_p, { skill }, ctx) => buildSkillHub(skill, ctx.snapshots),
    quests: (_p, _a, ctx) => allQuests(ctx.snapshots),
    diaries: (_p, _a, ctx) => allDiaries(ctx.snapshots),
    planner: (_p, _a, ctx) => buildPlanner(ctx.snapshots),
    efficiencyRates: (_p, { accountType }, ctx) =>
      ctx.sources.wom.efficiencyRates(accountType ?? 'MAIN'),
    xpHistory: (_p, { username, skill, period }, ctx) =>
      ctx.sources.wom.xpHistory(username, requireSkill(skill).id, period ?? 'MONTH'),
    itemSearch: (_p, { query, limit }, ctx) => ctx.sources.prices.search(query, limit ?? 20),
    item: (_p, { id }, ctx) => ctx.sources.prices.item(id),
    itemSeries: (_p, { id, lookback }, ctx) => ctx.sources.prices.series(id, lookback ?? 'DAY'),
    prices: async (_p, { itemNames }, ctx) => {
      const book = await ctx.sources.prices.book();
      return itemNames.flatMap((name) => book.byName(name) ?? []);
    },
    itemGuideHistory: (_p, { id }, ctx) => ctx.sources.exchange.history(id),
    botWatch: (_p, { kind, lookback, minDecline, minDailyVolume, confirmedOnly }, ctx) =>
      botWatch(
        {
          kind: kind ?? 'COMBAT',
          lookback: lookback ?? 'MONTH',
          minDecline: Math.max(0, Math.min(1, minDecline ?? 0.1)),
          minDailyVolume: Math.max(0, minDailyVolume ?? 50),
          confirmedOnly: confirmedOnly ?? false,
        },
        ctx.snapshots,
        ctx.sources.prices,
      ),
    botWatchSource: (_p, { kind, id, lookback }, ctx) =>
      botWatchSource(kind, id, lookback ?? 'MONTH', ctx.snapshots, ctx.sources.prices),
    botWatchHistory: (_p, { itemIds }, ctx) =>
      botWatchHistory(itemIds, ctx.sources.prices, ctx.sources.exchange),
    botMarketHistory: async (_p, _a, ctx) => {
      const h = await ctx.snapshots.loadBotMarketHistory();
      return {
        writtenAt: h?.writtenAt ?? null,
        banWaves: [...(h?.banWaves ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
        caseStudies: [...(h?.caseStudies ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
        patterns: h?.patterns ?? [],
      };
    },
    priceJumps: (_p, { window, direction, minChange, minDailyVolume, minPrice }, ctx) =>
      priceJumps(
        {
          window: window ?? 'DAY',
          direction: direction ?? 'UP',
          minChange: Math.max(0, minChange ?? 0.1),
          minDailyVolume: Math.max(0, minDailyVolume ?? 50),
          minPrice: Math.max(0, minPrice ?? 100),
        },
        ctx.snapshots,
        ctx.sources.prices,
        ctx.sources.news,
      ),
    watchlist: (_p, { view, minDailyVolume, minPrice }, ctx) =>
      watchlist(
        {
          view: view ?? 'TAILWINDS',
          minDailyVolume: Math.max(0, minDailyVolume ?? 500),
          minPrice: Math.max(0, minPrice ?? 100),
        },
        ctx.snapshots,
        ctx.sources.prices,
        ctx.sources.news,
      ),
    itemRatings: (_p, { itemIds }, ctx) =>
      itemRatings(itemIds, ctx.snapshots, ctx.sources.prices, ctx.sources.news),
    botWatchSearch: (_p, { query, limit }, ctx) => searchSources(query, limit ?? 20, ctx.snapshots),
    dataInfo: async (_p, _a, ctx) => ({
      // Loader order: per-skill actions in skill-tab order, then the shared snapshots.
      snapshots: (await ctx.snapshots.listSnapshots()).map(({ name, syncedAt, rows }) => ({
        name,
        syncedAt,
        rows,
      })),
      sources: [...DATA_SOURCES, ...SAILING_DATA_INFO.sources],
      notes: [
        ...DATA_NOTES,
        ...SAILING_DATA_INFO.notes,
        ...DEFENCE_DATA_INFO.notes,
        ...RUNECRAFT_DATA_INFO.notes,
        ...WOODCUTTING_DATA_INFO.notes,
        ...HUNTER_DATA_INFO.notes,
        ...AGILITY_DATA_INFO.notes,
        ...SMITHING_DATA_INFO.notes,
        ...COOKING_DATA_INFO.notes,
        ...FISHING_DATA_INFO.notes,
        ...FIREMAKING_DATA_INFO.notes,
        ...CONSTRUCTION_DATA_INFO.notes,
        ...STRENGTH_DATA_INFO.notes,
        ...GEAR_DATA_INFO.notes,
        ...RANGED_DATA_INFO.notes,
        ...PRAYER_DATA_INFO.notes,
        ...MAGIC_DATA_INFO.notes,
        ...HITPOINTS_DATA_INFO.notes,
        ...SLAYER_DATA_INFO.notes,
        ...CRAFTING_DATA_INFO.notes,
        ...FLETCHING_DATA_INFO.notes,
        ...THIEVING_DATA_INFO.notes,
        ...FARMING_DATA_INFO.notes,
        ...BOT_WATCH_DATA_INFO.notes,
        ...PRICE_JUMPS_DATA_INFO.notes,
        ...WATCHLIST_DATA_INFO.notes,
      ],
    }),
    sailingPlan: (_p, { input }, ctx) => sailingPlan(input, ctx.sources.sailingWiki),
    defenceHub: (_p, _a, ctx) => defenceHub(ctx.snapshots),
    runecraftHub: (_p, _a, ctx) => runecraftHub(ctx.snapshots),
    woodcuttingHub: (_p, _a, ctx) => woodcuttingHub(ctx.snapshots),
    hunterHub: (_p, _a, ctx) => hunterHub(ctx.snapshots),
    agilityHub: (_p, _a, ctx) => agilityHub(ctx.snapshots),
    smithingHub: (_p, _a, ctx) => smithingHub(ctx.snapshots),
    cookingHub: (_p, _a, ctx) => cookingHub(ctx.snapshots),
    fishingHub: (_p, _a, ctx) => fishingHub(ctx.snapshots),
    firemakingHub: (_p, _a, ctx) => firemakingHub(ctx.snapshots),
    constructionHub: (_p, _a, ctx) => constructionHub(ctx.snapshots),
    strengthHub: (_p, _a, ctx) => strengthHub(ctx.snapshots),
    gear: (_p, { skill }, ctx) => gearFor(skill, ctx.snapshots),
    rangedHub: (_p, _a, ctx) => rangedHub(ctx.snapshots),
    prayerHub: (_p, _a, ctx) => prayerHub(ctx.snapshots),
    magicHub: (_p, _a, ctx) => magicHub(ctx.snapshots),
    hitpointsHub: (_p, _a, ctx) => hitpointsHub(ctx.snapshots),
    slayerHub: (_p, _a, ctx) => slayerHub(ctx.snapshots),
    craftingHub: (_p, _a, ctx) => craftingHub(ctx.snapshots),
    fletchingHub: (_p, _a, ctx) => fletchingHub(ctx.snapshots),
    thievingHub: (_p, _a, ctx) => thievingHub(ctx.snapshots),
    farmingHub: (_p, _a, ctx) => farmingHub(ctx.snapshots),
  },
  Item: {
    latest: (item, _a, ctx) => ctx.sources.prices.byId(item.id),
    fiveMinute: (item, _a, ctx) => ctx.sources.prices.average(item.id, '5m'),
    oneHour: (item, _a, ctx) => ctx.sources.prices.average(item.id, '1h'),
  },
  ItemQty: {
    price: async (q, _a, ctx) => (await ctx.sources.prices.book()).find(q.itemId, q.item),
  },
  // book() is cached and shares in-flight requests, so pricing every action of a hub is one
  // upstream call however many of these run.
  SkillAction: {
    netCost: async (a, _a, ctx) => netCost(a.inputs, a.outputs, await ctx.sources.prices.book()),
    gpPerXp: async (a, _a, ctx) =>
      gpPerXp(netCost(a.inputs, a.outputs, await ctx.sources.prices.book()), a.xp),
  },
  MoneyMaker: {
    gpPerHour: async (m, _a, ctx) =>
      moneyMakerGpPerHour(m, await ctx.sources.prices.book()).gpPerHour,
    live: async (m, _a, ctx) => moneyMakerGpPerHour(m, await ctx.sources.prices.book()).live,
  },
  ArmourPiece: {
    price: async (p, _a, ctx) => (await ctx.sources.prices.book()).find(p.itemId, p.name),
  },
  Rune: {
    price: async (r, _a, ctx) => (await ctx.sources.prices.book()).find(r.itemId, r.name),
  },
  RuneEssence: {
    price: async (e, _a, ctx) => (await ctx.sources.prices.book()).find(e.itemId, e.name),
  },
  RiftReward: {
    price: async (r, _a, ctx) => (await ctx.sources.prices.book()).find(r.itemId, r.name),
  },
  Axe: {
    price: async (a, _a, ctx) => (await ctx.sources.prices.book()).find(a.itemId, a.name),
  },
  ForestryReward: {
    price: async (r, _a, ctx) => (await ctx.sources.prices.book()).find(r.itemId, r.item),
  },
  WoodcuttingTree: {
    price: async (t, _a, ctx) => (await ctx.sources.prices.book()).find(t.itemId, t.item),
    gpPerXp: async (t, _a, ctx) =>
      treeGpPerXp(t, (await ctx.sources.prices.book()).find(t.itemId, t.item)),
  },
  BirdhouseTier: {
    logPrice: async (t, _a, ctx) => (await ctx.sources.prices.book()).find(t.logItemId, t.log),
    logCostPerRun: async (t, _a, ctx) =>
      logCostPerRun(t, (await ctx.sources.prices.book()).find(t.logItemId, t.log)),
  },
  SepulchreReward: {
    // By id only: a reward without a GE id is untradeable, so a name match would be wrong.
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
  },
  SmithingFurnaceBar: {
    materialCost: async (b, _a, ctx) => materialCost(b.inputs, await ctx.sources.prices.book()),
    value: async (b, _a, ctx) => saleValue(b.itemId, 1, await ctx.sources.prices.book()),
  },
  SmithingFoundryReward: {
    // By id only: "Ore pack" without an id is untradeable, so a name match would be wrong.
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
  },
  SmithingItem: {
    materialCost: async (i, _a, ctx) => materialCost(i.inputs, await ctx.sources.prices.book()),
    value: async (i, _a, ctx) => saleValue(i.itemId, i.quantity, await ctx.sources.prices.book()),
  },
  // By id only, as for Sepulchre rewards.
  CookingHealingFood: {
    price: async (f, _a, ctx) =>
      f.itemId == null ? null : (await ctx.sources.prices.book()).byId(f.itemId),
    gpPerHitpointLow: async (f, _a, ctx) =>
      f.itemId == null
        ? null
        : gpPerHitpoint((await ctx.sources.prices.book()).byId(f.itemId), f.healsHigh),
    gpPerHitpointHigh: async (f, _a, ctx) =>
      f.itemId == null
        ? null
        : gpPerHitpoint((await ctx.sources.prices.book()).byId(f.itemId), f.healsLow),
  },

  FishingReward: {
    // By id only: a reward without a GE id is untradeable.
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
  },
  FishingFish: {
    // By id only: a fish without a GE id is untradeable.
    rawPrice: async (f, _a, ctx) =>
      f.itemId == null ? null : (await ctx.sources.prices.book()).byId(f.itemId),
    cookedPrice: async (f, _a, ctx) =>
      f.cookedItemId == null ? null : (await ctx.sources.prices.book()).byId(f.cookedItemId),
  },
  FiremakingPyreLog: {
    price: async (l, _a, ctx) =>
      l.itemId == null ? null : (await ctx.sources.prices.book()).byId(l.itemId),
    materialsCost: async (l, _a, ctx) => pyreMaterialsCost(l, await ctx.sources.prices.book()),
  },
  FiremakingShadeRemains: {
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
  },
  FiremakingLog: {
    // By id only: a log without a GE id is not sold there.
    price: async (l, _a, ctx) =>
      l.itemId == null ? null : (await ctx.sources.prices.book()).byId(l.itemId),
  },
  ConstructionContractTier: {
    plankPrice: async (t, _a, ctx) =>
      (await ctx.sources.prices.book()).find(t.plankItemId, t.plank),
    costPerContract: async (t, _a, ctx) => {
      const book = await ctx.sources.prices.book();
      return contractCost(t, book.find(t.plankItemId, t.plank), book.find(t.barItemId, t.bar));
    },
  },
  ConstructionPlank: {
    price: async (p, _a, ctx) => (await ctx.sources.prices.book()).find(p.itemId, p.name),
    logPrice: async (p, _a, ctx) => (await ctx.sources.prices.book()).find(p.logItemId, p.log),
  },
  ConstructionSpellRune: {
    price: async (r, _a, ctx) => (await ctx.sources.prices.book()).find(r.itemId, r.item),
  },
  GearItem: {
    // By id only: an item without a GE id is not sold there.
    price: async (i, _a, ctx) =>
      i.itemId == null ? null : (await ctx.sources.prices.book()).byId(i.itemId),
  },
  RangedAmmo: {
    // By id only: ammunition without a GE id is not sold there.
    price: async (a, _a, ctx) =>
      a.itemId == null ? null : (await ctx.sources.prices.book()).byId(a.itemId),
    gpPerStrength: async (a, _a, ctx) =>
      a.itemId == null
        ? null
        : gpPerStrength((await ctx.sources.prices.book()).byId(a.itemId), a.rangedStrength),
  },
  RangedEnchantedBolt: {
    price: async (b, _a, ctx) =>
      b.itemId == null ? null : (await ctx.sources.prices.book()).byId(b.itemId),
  },
  PrayerItem: {
    price: async (i, _a, ctx) => (await ctx.sources.prices.book()).find(i.itemId, i.item),
  },
  PrayerRemains: {
    // By id only: bones without a GE id are not sold there.
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
  },
  PrayerRemainsMethod: {
    costPerBone: async (m, _a, ctx) => {
      if (m.itemId == null) return null;
      const book = await ctx.sources.prices.book();
      return costWith(book.byId(m.itemId), m.extras, (i) => book.find(i.itemId, i.item));
    },
  },
  PrayerUnlock: {
    price: async (u, _a, ctx) =>
      u.itemId == null ? null : (await ctx.sources.prices.book()).byId(u.itemId),
  },
  PrayerEnsouledHead: {
    price: async (h, _a, ctx) => (await ctx.sources.prices.book()).find(h.itemId, h.name),
    costPerHead: async (h, _a, ctx) => {
      const book = await ctx.sources.prices.book();
      return costWith(book.find(h.itemId, h.name), h.runes, (r) => book.find(r.itemId, r.item));
    },
  },
  MagicRune: {
    price: async (r, _a, ctx) => (await ctx.sources.prices.book()).find(r.itemId, r.item),
  },
  MagicAlchemy: {
    items: async (_p, _a, ctx) => alchemyItems(await ctx.sources.prices.market()),
  },
  HitpointsHealingSource: {
    // By id only: a thing without a GE id is untradeable.
    cost: async (h, _a, ctx) => healingCost(h.items, await ctx.sources.prices.book()),
  },
  // By id only, here and below: an item without a GE id is not sold there.
  CraftingJewelleryItem: {
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
    materialCost: async (r, _a, ctx) => materialCost(r.inputs, await ctx.sources.prices.book()),
  },
  CraftingEnchant: {
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
    runeCost: async (r, _a, ctx) => materialCost(r.runes, await ctx.sources.prices.book()),
  },
  CraftingTanSpell: {
    runeCost: async (r, _a, ctx) => materialCost(r.runes, await ctx.sources.prices.book()),
  },
  CraftingLeather: {
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
  },
  CraftingHideSource: {
    price: async (r, _a, ctx) =>
      r.hideItemId == null ? null : (await ctx.sources.prices.book()).byId(r.hideItemId),
  },
  CraftingHideItem: {
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
    otherCost: async (r, _a, ctx) => materialCost(r.otherInputs, await ctx.sources.prices.book()),
  },
  CraftingGem: {
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
    uncutPrice: async (r, _a, ctx) =>
      r.uncutItemId == null ? null : (await ctx.sources.prices.book()).byId(r.uncutItemId),
  },
  CraftingBoltTips: {
    price: async (r, _a, ctx) =>
      r.itemId == null ? null : (await ctx.sources.prices.book()).byId(r.itemId),
  },
  // By id only: an item without a GE id is untradeable.
  FletchingItem: {
    price: async (i, _a, ctx) =>
      i.itemId == null ? null : (await ctx.sources.prices.book()).byId(i.itemId),
  },
  ValeTotem: {
    logPrice: async (t, _a, ctx) =>
      t.logItemId == null ? null : (await ctx.sources.prices.book()).byId(t.logItemId),
  },
  ThievingLoot: {
    price: async (l, _a, ctx) =>
      l.itemId == null ? null : (await ctx.sources.prices.book()).byId(l.itemId),
  },
  ThievingArtefact: {
    price: async (a, _a, ctx) =>
      a.itemId == null ? null : (await ctx.sources.prices.book()).byId(a.itemId),
  },
  ThievingPlunderUnique: {
    price: async (u, _a, ctx) =>
      u.itemId == null ? null : (await ctx.sources.prices.book()).byId(u.itemId),
  },
  FarmingCrop: {
    seedPrice: async (c, _a, ctx) => (await ctx.sources.prices.book()).find(c.seedItemId, c.seed),
    saplingPrice: async (c, _a, ctx) =>
      c.sapling == null ? null : (await ctx.sources.prices.book()).find(c.saplingItemId, c.sapling),
    producePrice: async (c, _a, ctx) =>
      c.produce == null ? null : (await ctx.sources.prices.book()).find(c.produceItemId, c.produce),
  },
  FarmingCompost: {
    price: async (c, _a, ctx) => (await ctx.sources.prices.book()).find(c.itemId, c.item),
  },
  Material: {
    price: (m, _a, ctx) => ctx.sources.prices.byName(m.item),
  },
  ShoppingLine: {
    price: (l, _a, ctx) => ctx.sources.prices.byName(l.item),
    total: async (l, _a, ctx) => {
      const p = await ctx.sources.prices.byName(l.item);
      return p?.high != null ? p.high * l.quantity : null;
    },
  },
};
