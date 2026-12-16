/**
 * Plans one farming run: which patches, which crop, what to carry, and what it gives and costs.
 * Pure: no React, no store, no fetching.
 */
import type { FarmingRunSetupQuery } from '../../gql/graphql';
import { xpForLevel } from '../../lib/xp';
import {
  ACCESS_RANK,
  both,
  checkReqs,
  NO_REQS,
  patchAccess,
  USABLE,
  type Access,
  type Player,
} from './access';
import {
  growthHours,
  patchCost,
  patchXp,
  planted,
  plantedPrice,
  totalXp,
  type Crop,
} from './crops';

type Hub = FarmingRunSetupQuery['farmingHub'];
export type Patch = Hub['patches']['patches'][number];
export type Transport = Patch['transport'][number];
export type Run = Hub['runSetup']['runs'][number];
export type Rules = NonNullable<Hub['runSetup']['rules']>;

/** The snapshots the planner reads. */
export interface RunData {
  runs: readonly Run[];
  rules: Rules;
  unlocks: Hub['runSetup']['unlocks'];
  crops: readonly Crop[];
  patches: readonly Patch[];
  spells: Hub['patches']['spells'];
  carried: Hub['patches']['carried'];
}

export const INVENTORY_SLOTS = 28;

/** The runs on offer. The last one is two of the Wiki's runs in one trip. */
export const RUN_CHOICES = [
  { value: 'tree', label: 'Trees', types: ['tree'] },
  { value: 'fruit-tree', label: 'Fruit trees', types: ['fruit-tree'] },
  { value: 'herb', label: 'Herbs', types: ['herb'] },
  { value: 'both', label: 'Trees and fruit trees', types: ['tree', 'fruit-tree'] },
] as const;
export type RunChoice = (typeof RUN_CHOICES)[number]['value'];
export const runTypes = (run: RunChoice): readonly string[] =>
  RUN_CHOICES.find((r) => r.value === run)!.types;

/* ---------- which crop ---------- */

/** Sales of one herb patch less its seeds, at the live prices. Null when either has no price. */
export function patchProfit(crop: Crop, picked: number): number | null {
  const cost = patchCost(crop, false);
  const price = crop.producePrice?.low;
  return cost == null || price == null ? null : price * picked - cost;
}

/** The crop of a type with the most XP, or profit, that the level can plant. Null if none. */
export function bestCrop(
  crops: readonly Crop[],
  type: string,
  level: number | null,
  by: 'xp' | 'profit',
  picked: number | null = null,
): Crop | null {
  if (level == null) return null;
  let best: Crop | null = null;
  let top = -Infinity;
  for (const c of crops) {
    if (c.type !== type || c.level > level) continue;
    const value = by === 'xp' ? totalXp(c, picked) : patchProfit(c, picked ?? c.harvestCount ?? 0);
    if (value != null && value > top) {
      top = value;
      best = c;
    }
  }
  return best;
}

/* ---------- how to get there ---------- */

export type TeleportStyle = 'tablets' | 'runes';

export interface WayThere {
  index: number;
  transport: Transport;
  access: Access;
  /** The item to bring, when the way uses one. */
  item: string | null;
  /** Runes to bring instead, when a spell is cast. */
  runes: readonly { item: string; quantity: number }[];
  /** "Arceuus spellbook", when a spell is cast. */
  spellbook: string | null;
  fairyRing: boolean;
  /** Everything it takes, by the names the Wiki's run inventories use. */
  takes: string[];
}

/** One way to a patch: its own requirements, its networks, and one item or spell. */
export function wayThere(
  transport: Transport,
  index: number,
  data: Pick<RunData, 'unlocks' | 'spells' | 'carried'>,
  player: Player,
  style: TeleportStyle,
): WayThere {
  const unlock = (name: string) =>
    data.unlocks.find((u) => u.name === name)?.requirements ?? NO_REQS;
  const itemAccess = (name: string): Access => {
    const row = data.carried.find((c) => c.name === name);
    if (row?.tradeable) return USABLE;
    const access = both(
      checkReqs(row?.requirements ?? NO_REQS, player),
      checkReqs(unlock(name), player),
    );
    // Untradeable and nothing to check it by: only the player knows.
    return access.kind === 'usable' && !hasReqs(row?.requirements)
      ? { kind: 'unknown', checks: [`Owning ${name}`] }
      : access;
  };

  let access = checkReqs(transport.requirements, player);
  for (const n of transport.networks) {
    const known = data.unlocks.find((u) => u.name === n);
    // A network nothing is recorded for cannot be called usable.
    access = both(
      access,
      known ? checkReqs(known.requirements, player) : { kind: 'unknown', checks: [`Using ${n}`] },
    );
  }

  const carry: Pick<WayThere, 'item' | 'runes' | 'spellbook' | 'access'>[] = transport.items.map(
    (item) => ({ item, runes: [], spellbook: null, access: itemAccess(item) }),
  );
  const spell = data.spells.find((s) => s.name === transport.spell);
  // "House portal" lines list the spell beside the redirected tablet, which needs no portal.
  if (spell && transport.items.length === 0) {
    if (style === 'tablets' && spell.tablet)
      carry.push({
        item: spell.tablet,
        runes: [],
        spellbook: null,
        access: itemAccess(spell.tablet),
      });
    else
      carry.push({
        item: null,
        runes: spell.runes,
        spellbook: `${spell.spellbook} spellbook`,
        access: checkReqs(
          {
            ...NO_REQS,
            skills: [{ skill: 'magic', level: spell.magicLevel }],
            quests: spell.quests.map((name) => ({ name, partial: false })),
          },
          player,
        ),
      });
  }
  const pick = [...carry].sort(
    (a, b) => ACCESS_RANK[a.access.kind] - ACCESS_RANK[b.access.kind],
  )[0];
  return {
    index,
    transport,
    access: pick ? both(access, pick.access) : access,
    item: pick?.item ?? null,
    runes: pick?.runes ?? [],
    spellbook: pick?.spellbook ?? null,
    fairyRing: transport.networks.includes('Fairy ring'),
    takes: [
      ...transport.networks,
      ...(pick?.item ? [pick.item] : pick && spell?.tablet ? [spell.tablet] : []),
    ],
  };
}
const hasReqs = (r: RunData['carried'][number]['requirements'] | undefined) =>
  !!r && r.skills.length + r.quests.length + r.diaries.length + r.other.length > 0;

/**
 * Not locked first, then what the Wiki's guide to the run brings, then what is surely usable.
 * Between equals, an item already in the bag saves a slot.
 */
export function defaultWay(
  ways: readonly WayThere[],
  kit: ReadonlySet<string>,
  bag: ReadonlySet<string> = new Set(),
): WayThere | null {
  const inKit = (w: WayThere) => w.takes.length > 0 && w.takes.every((t) => kit.has(t));
  const score = (w: WayThere) =>
    (w.access.kind === 'locked' ? 4 : 0) +
    (inKit(w) ? 0 : 2) +
    (w.access.kind === 'unknown' ? 1 : 0) -
    (w.item != null && bag.has(w.item) ? 0.5 : 0);
  return [...ways].sort((a, b) => score(a) - score(b) || a.index - b.index)[0] ?? null;
}

/* ---------- the plan ---------- */

export interface RunOptions {
  run: RunChoice;
  /** The player's own choice of crop per patch type. */
  picked: Readonly<Record<string, string | undefined>>;
  herbsBy: 'xp' | 'profit';
  herbsPerPatch: number;
  /** Patch ids switched off. */
  off: ReadonlySet<string>;
  /** Patch id -> index of the chosen teleport. */
  ways: Readonly<Record<string, number | undefined>>;
  teleports: TeleportStyle;
  /** Pay gardeners; otherwise each tree gets ultracompost. */
  pay: boolean;
  bucket: boolean;
  /** Tools and compost wait at the Tool Leprechaun. */
  leprechaun: boolean;
  /** Barehanded planting: no seed dibber. */
  barehanded: boolean;
  /** Auto-weed: no rake. */
  autoWeed: boolean;
  outfit: boolean;
}

export interface PatchPlan {
  patch: Patch;
  access: Access;
  crop: Crop | null;
  ways: WayThere[];
  way: WayThere | null;
  /** Switched off by the player. */
  off: boolean;
  /** Counts in the totals: switched on, not locked, with a crop. */
  included: boolean;
  diseaseFree: boolean;
}

export interface InventoryLine {
  item: string;
  quantity: number;
  noted: boolean;
  slots: number;
  use: string;
}

export interface RunPlan {
  patches: PatchPlan[];
  /** Patch type -> crop planted there. */
  crops: { type: string; crop: Crop | null }[];
  included: number;
  inventory: InventoryLine[];
  /** Taken from the Tool Leprechaun at the patch. */
  stored: InventoryLine[];
  slots: number;
  spellbooks: string[];
  xp: { plant: number; check: number; harvest: number; total: number };
  cost: {
    seeds: number | null;
    payment: number | null;
    compost: number | null;
    clearing: number;
    /** Null when any part has no price. */
    total: number | null;
  };
  /** Live value of the herbs, before the Grand Exchange's tax. Null for trees or without a price. */
  sales: number | null;
  growthHours: number | null;
}

const add = (a: number | null, b: number | null) => (a == null || b == null ? null : a + b);

export function planRun(data: RunData, options: RunOptions, player: Player): RunPlan {
  const { rules } = data;
  const level = player.levelOf('farming');
  const types = runTypes(options.run);
  const runs = data.runs.filter((r) => types.includes(r.id));
  const kit = new Set(runs.flatMap((r) => r.kit));
  const isHerb = (type: string) => type === 'herb';

  const crops = types.map((type) => {
    const own = data.crops.filter((c) => c.type === type);
    const herbs = isHerb(type) ? options.herbsPerPatch : null;
    return {
      type,
      crop:
        own.find((c) => c.id === options.picked[type]) ??
        bestCrop(own, type, level, isHerb(type) ? options.herbsBy : 'xp', herbs),
    };
  });

  const bag = new Set<string>();
  const patches = data.patches
    .filter((p) => types.includes(p.type))
    .map((patch): PatchPlan => {
      const crop = crops.find((c) => c.type === patch.type)?.crop ?? null;
      const ways = patch.transport.map((t, i) => wayThere(t, i, data, player, options.teleports));
      const access = patchAccess(
        { ...patch, plantLevel: Math.max(patch.plantLevel, crop?.level ?? 0) },
        player,
      );
      const off = options.off.has(patch.id);
      const way =
        ways.find((w) => w.index === options.ways[patch.id]) ?? defaultWay(ways, kit, bag);
      const included = !off && access.kind !== 'locked' && crop != null;
      if (included && way?.item) bag.add(way.item);
      return {
        patch,
        access,
        crop,
        ways,
        way,
        off,
        included,
        diseaseFree: patch.bonuses.some(
          (b) => b.diseaseFree && checkReqs(b.requirements, player).kind === 'usable',
        ),
      };
    });

  const lines = new Map<string, InventoryLine>();
  const put = (item: string, quantity: number, use: string, stacks: boolean, noted = false) => {
    const key = noted ? `${item} (noted)` : item;
    const line = lines.get(key) ?? { item, quantity: 0, noted, slots: 0, use };
    line.quantity += quantity;
    line.slots = stacks ? 1 : line.quantity;
    lines.set(key, line);
  };

  const xp = { plant: 0, check: 0, harvest: 0, total: 0 };
  const cost: RunPlan['cost'] = { seeds: 0, payment: 0, compost: 0, clearing: 0, total: 0 };
  let sales: number | null = types.some(isHerb) ? 0 : null;
  let growth: number | null = null;
  let compost = 0;
  let clearing = 0;
  const included = patches.filter((p) => p.included);

  for (const { patch, crop, diseaseFree } of included) {
    if (!crop) continue;
    const n = patch.count;
    const herb = isHerb(patch.type);
    const each = patchXp(crop, herb ? options.herbsPerPatch : null);
    xp.plant += each.plant * n;
    xp.check += each.check * n;
    xp.harvest += (each.harvest ?? 0) * n;
    const seeds = (crop.seedsPerPatch ?? 1) * n;
    put(planted(crop), seeds, 'Plant', crop.sapling == null);
    const price = plantedPrice(crop);
    cost.seeds = add(cost.seeds, price == null ? null : price * seeds);
    if (!herb) clearing += n;
    if (herb && sales != null) {
      const low = crop.producePrice?.low;
      sales = low == null ? null : sales + low * options.herbsPerPatch * n;
    }
    if (!herb && options.pay) {
      if (!diseaseFree)
        for (const p of crop.payment) {
          put(
            p.item,
            p.quantity * n,
            'Gardener’s payment',
            rules.notedPayments,
            rules.notedPayments,
          );
          cost.payment = add(
            cost.payment,
            p.price?.high == null ? null : p.price.high * p.quantity * n,
          );
        }
    } else if (herb || !diseaseFree) compost += n;
    growth = Math.max(growth ?? 0, growthHours(crop));
  }

  if (clearing) {
    cost.clearing = clearing * rules.clearCost;
    put('Coins', cost.clearing, 'Clearing the grown trees', true);
  }

  // One spell's runes are added up over the patches that use it; items are brought once.
  const spellbooks = new Set<string>();
  for (const { way } of included) {
    if (!way) continue;
    if (way.item) {
      // Tablets and basalts are used up, one for each patch; jewellery and the like is not.
      const stackable = data.carried.some((c) => c.name === way.item && c.stackable);
      if (stackable || !lines.has(way.item)) put(way.item, 1, 'Teleport', stackable);
    }
    for (const r of way.runes) put(r.item, r.quantity, 'Teleport spell', true);
    if (way.spellbook) spellbooks.add(way.spellbook);
    if (way.fairyRing && !player.diaries[rules.noStaffDiary] && !lines.has(rules.fairyRingStaff))
      put(rules.fairyRingStaff, 1, 'Fairy rings', false);
  }

  const stored: InventoryLine[] = [];
  if (included.length) {
    const atPatch = (item: string, quantity: number, use: string) => {
      if (options.leprechaun && rules.leprechaunStores.includes(item))
        stored.push({ item, quantity, noted: false, slots: 0, use });
      else put(item, quantity, use, false);
    };
    for (const tool of new Set(runs.flatMap((r) => r.tools))) {
      if (tool === 'Rake' && options.autoWeed) continue;
      if (tool === 'Seed dibber' && options.barehanded) continue;
      atPatch(tool, 1, 'Tool');
    }
    if (compost) {
      const { item, bucket, usesPerBucket, price } = rules.compost;
      if (options.bucket) atPatch(bucket, 1, `${item} for ${compost} patches`);
      else atPatch(item, compost, 'Compost');
      const buckets = options.bucket ? compost / usesPerBucket : compost;
      cost.compost = price?.high == null ? null : price.high * buckets;
    }
  }

  const bonus = options.outfit ? 1 + rules.outfitBonus / 100 : 1;
  xp.plant *= bonus;
  xp.check *= bonus;
  xp.harvest *= bonus;
  xp.total = xp.plant + xp.check + xp.harvest;
  cost.total = add(add(cost.seeds, cost.payment), add(cost.compost, cost.clearing));

  const inventory = [...lines.values()];
  return {
    patches,
    crops,
    included: included.reduce((n, p) => n + p.patch.count, 0),
    inventory,
    stored,
    slots: inventory.reduce((n, l) => n + l.slots, 0),
    spellbooks: [...spellbooks],
    xp,
    cost,
    sales: included.length ? sales : null,
    growthHours: growth,
  };
}

/** Runs from the XP the player has to a goal level. Null when a run gives nothing. */
export function runsToGoal(fromXp: number, goal: number, xpPerRun: number): number | null {
  const needed = xpForLevel(goal) - fromXp;
  if (needed <= 0) return 0;
  return xpPerRun > 0 ? Math.ceil(needed / xpPerRun) : null;
}
