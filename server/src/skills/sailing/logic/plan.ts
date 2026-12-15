import { BOATS, boatSlots, crewSlots, facilityCheckId, partCheckId } from '../data/boats.js';
import type { BoatDef } from '../data/boats.js';
import { FACILITIES, PARTS, type BoatType, type Mat } from '../data/parts.js';
import { CREW } from '../data/world.js';
import { expandMaterial, facilityKey, partKey, type FactOverrides } from './wikiFacts.js';

/* ---------- input and output shapes (mirror schema.graphql) ---------- */

export interface Account {
  [key: string]: boolean | number | null | undefined;
  temporossSubdues?: number | null;
}

export interface PlanInput {
  sailing: number;
  construction: number;
  done: string[];
  account: Account;
  lookahead?: number | null;
}

export interface Tier {
  index: number;
  name: string;
  sailing: number;
  construction: number;
  materials: Mat[];
  notes: string | null;
}

export interface BoatPart {
  key: string;
  label: string;
  count: number;
  built: Tier | null;
  best: Tier | null;
  next: Tier | null;
  constructionBlocked: Tier | null;
  info: string;
  checkIds: string[];
  upgradeAvailable: boolean;
  facility: boolean;
  source: string;
}

/** What the player has ticked as built or done, read from the saved tick ids. */
export interface Ticks {
  /** Highest built tier index of a part on a boat, or -1. */
  built: (boatId: string, part: string) => number;
  hasFacility: (boatId: string, fac: string) => boolean;
  done: (id: string) => boolean;
}

/** A boat type can't use parts below the level you can own it at. */
const BOAT_MIN: Record<BoatType, number> = { raft: 1, skiff: 15, sloop: 50 };

/* ---------- helpers ---------- */

const clampLevel = (n: number) => Math.max(1, Math.min(99, Math.floor(n || 1)));

/** Facilities that count as having another (a gale catcher does the wind catcher's job). */
const SATISFIES: Record<string, string[]> = {
  wind: ['wind', 'gale'],
  tpf: ['tpf', 'gtp'],
  chum: ['chum', 'spr'],
  fath: ['fath', 'pearl'],
};

export function ticksFrom(done: readonly string[]): Ticks {
  const doneSet = new Set(done);
  return {
    done: (id) => doneSet.has(id),
    built: (boatId, part) => {
      let best = -1;
      const tiers = PARTS[part]?.tiers.length ?? 0;
      for (let i = 0; i < tiers; i++) if (doneSet.has(partCheckId(boatId, part, i))) best = i;
      return best;
    },
    hasFacility: (boatId, fac) =>
      (SATISFIES[fac] ?? [fac]).some((f) => doneSet.has(facilityCheckId(boatId, f))),
  };
}

const splitPart = (key: string) => {
  const count = key.endsWith('2') ? 2 : 1;
  return { base: count === 2 ? key.slice(0, -1) : key, count };
};

function tierOf(
  part: string,
  i: number,
  boat: BoatType,
  overrides?: FactOverrides,
): Tier & { fromWiki: boolean } {
  const def = PARTS[part]!;
  const t = def.tiers[i]!;
  const o = overrides?.get(partKey(part, i, boat)) ?? overrides?.get(partKey(part, i, null));
  return {
    index: i,
    name: t.name,
    sailing: o?.sailing ?? Math.max(t.sailing, BOAT_MIN[boat]),
    construction: o?.construction ?? t.construction,
    materials: o?.materials ?? def.materials(i, boat),
    notes: def.notes?.[i] ?? null,
    fromWiki: !!o,
  };
}

function facilityTier(f: string, overrides?: FactOverrides): Tier & { fromWiki: boolean } {
  const def = FACILITIES[f]!;
  const o = overrides?.get(facilityKey(f));
  return {
    index: 0,
    name: def.label,
    sailing: o?.sailing ?? def.sailing,
    construction: o?.construction ?? def.construction,
    materials: o?.materials ?? def.materials,
    notes: def.notes ?? null,
    fromWiki: !!o,
  };
}

const plainTier = ({ fromWiki: _f, ...t }: Tier & { fromWiki: boolean }): Tier => t;

/* ---------- boats ---------- */

export function boatParts(
  boat: BoatDef,
  L: number,
  C: number,
  ctx: Ticks,
  overrides?: FactOverrides,
): BoatPart[] {
  const parts: BoatPart[] = boat.parts.map((key) => {
    const { base, count } = splitPart(key);
    const def = PARTS[base]!;
    const full = def.tiers.map((_, i) => tierOf(base, i, boat.type, overrides));
    const tiers = full.map(plainTier);
    let best = -1;
    let cBlocked: Tier | null = null;
    tiers.forEach((t, i) => {
      if (t.sailing <= L) {
        if (t.construction <= C) best = i;
        else if (!cBlocked) cBlocked = t;
      }
    });
    const next = tiers.find((t) => t.index > best && t.sailing > L) ?? null;
    const built = ctx.built(boat.id, base);
    return {
      key,
      label: def.label,
      count,
      built: built >= 0 ? tiers[built]! : null,
      best: best >= 0 ? tiers[best]! : null,
      next,
      constructionBlocked: cBlocked,
      info: def.info,
      checkIds: tiers.slice(0, best + 1).map((_, i) => partCheckId(boat.id, base, i)),
      upgradeAvailable: best >= 0 && built < best,
      facility: false,
      source: full.every((t) => t.fromWiki)
        ? 'wiki'
        : full.some((t) => t.fromWiki)
          ? 'mixed'
          : 'curated',
    };
  });

  for (const f of boat.facilities) {
    const def = FACILITIES[f]!;
    const rep = def.replacedBy ? facilityTier(def.replacedBy, overrides) : undefined;
    if (rep && rep.sailing <= L && rep.construction <= C) continue;
    const full = facilityTier(f, overrides);
    const tier = plainTier(full);
    const available = tier.sailing <= L && tier.construction <= C;
    const built = ctx.hasFacility(boat.id, f);
    parts.push({
      key: f,
      label: def.label,
      count: 1,
      built: built ? tier : null,
      best: available ? tier : null,
      next: tier.sailing > L ? tier : null,
      constructionBlocked: tier.sailing <= L && tier.construction > C ? tier : null,
      info: def.info,
      checkIds: available ? [facilityCheckId(boat.id, f)] : [],
      upgradeAvailable: available && !built,
      facility: true,
      source: full.fromWiki ? 'wiki' : 'curated',
    });
  }
  return parts;
}

/* ---------- crew ---------- */

function crewMissing(c: (typeof CREW)[number], account: Account): string[] {
  const miss = c.needs.filter(([k]) => !account[k]).map(([, label]) => label);
  if (c.tempoross && (Number(account.temporossSubdues) || 0) < c.tempoross)
    miss.push(`${c.tempoross} Tempoross subdues`);
  return miss;
}

function crewPlan(L: number, ctx: Ticks, account: Account) {
  const slots = crewSlots(L);
  const recruits = CREW.map((c) => {
    const missing = crewMissing(c, account);
    return {
      id: c.id,
      name: c.name,
      level: c.level,
      stats: c.stats,
      location: c.location,
      requirements: c.needs.map(([, l]) => l).join(', ') || 'None',
      available: c.level <= L && missing.length === 0,
      missing,
      recruited: ctx.done(`crew-${c.id}`),
    };
  });
  const has = (id: string) => recruits.find((r) => r.id === id)?.available ?? false;
  const deck = [
    has('jenkins') && 'Cabin Boy Jenkins',
    has('jolly') && 'Jolly Jim',
    has('jobless') && 'Jobless Jim',
    has('siad') && 'Ex-Captain Siad',
  ].filter(Boolean) as string[];
  const helm = has('virginia')
    ? 'Spotter Virginia'
    : has('siad')
      ? 'Ex-Captain Siad'
      : has('ada')
        ? 'Adventurer Ada'
        : 'you';
  const gunners = [has('olga') && 'Oarswoman Olga', has('jittery') && 'Jittery Jim'].filter(
    Boolean,
  ) as string[];

  const assignments: { activity: string; crew: string }[] = [];
  if (slots > 0) {
    assignments.push({
      activity: 'Salvaging (semi-AFK)',
      crew: `${deck[0] ?? 'Nobody yet'} on the second hook`,
    });
    assignments.push({
      activity: 'Salvaging (fully AFK)',
      crew: `${deck.slice(0, Math.min(2, slots)).join(' + ') || 'Nobody yet'} on the hooks`,
    });
    const carriers = deck.slice(0, L >= 50 ? slots : Math.min(2, slots));
    assignments.push({
      activity: 'Courier tasks',
      crew: carriers.length ? `${carriers.join(', ')} carrying crates` : 'Nobody yet',
    });
    const guns = gunners.length ? gunners.slice(0, 2) : deck.slice(0, 1);
    assignments.push({
      activity: 'Bounty tasks',
      crew: `${guns.join(' + ') || 'Nobody yet'} on the cannons${L >= 50 && slots > guns.length ? `, ${helm} at the helm` : ''}`,
    });
    if (L >= 56)
      assignments.push({
        activity: 'Trawling',
        crew: `${deck.slice(0, 1).join('') || 'A crewmate'} on a net${slots >= 3 ? `, ${helm} at the helm` : ''}`,
      });
  }
  assignments.push({ activity: 'Barracuda Trials', crew: 'None allowed' });

  return {
    slots,
    note: slots
      ? `${slots} crew slot${slots > 1 ? 's' : ''}. Stats are Helmsmanship / Privateering / Deckhandiness. A sloop needs Helmsmanship 3+ to be steered by crew.`
      : 'No crew yet. Your first crew slot opens at 40 (Jobless Jim, Rusty Anchor Inn, Port Sarim).',
    assignments,
    recruits,
  };
}

/* ---------- shopping ---------- */

export interface ShoppingLine {
  item: string;
  quantity: number;
  forUpgrades: string[];
}

function shopping(L: number, C: number, lookahead: number, ctx: Ticks, overrides?: FactOverrides) {
  const to = Math.min(99, L + Math.max(0, lookahead));
  const lines = new Map<string, ShoppingLine>();
  const upgrades: { id: string; label: string; sailing: number }[] = [];
  const addMats = (label: string, mats: Mat[], times: number) => {
    for (const mat of mats.flatMap(expandMaterial)) {
      const line = lines.get(mat.item) ?? { item: mat.item, quantity: 0, forUpgrades: [] };
      line.quantity += mat.quantity * times;
      if (!line.forUpgrades.includes(label)) line.forUpgrades.push(label);
      lines.set(mat.item, line);
    }
  };

  for (const boat of BOATS) {
    if (boat.from > to) continue;
    if (boat.from > L)
      upgrades.push({
        id: `buy-${boat.id}`,
        label: `Buy the ${boat.name.toLowerCase()} (${boat.cost.toLocaleString('en-US')} coins)`,
        sailing: boat.from,
      });
    for (const key of boat.parts) {
      const { base, count } = splitPart(key);
      const def = PARTS[base]!;
      const built = ctx.built(boat.id, base);
      const tiers = def.tiers.map((_, i) => tierOf(base, i, boat.type, overrides));
      const nowBest = [...tiers].reverse().find((t) => t.sailing <= L && t.construction <= C);
      const wanted = tiers.filter(
        (t) =>
          t.index > built &&
          t.construction <= C &&
          t.sailing <= to &&
          (t.sailing > L || t.index === nowBest?.index),
      );
      for (const t of wanted) {
        const label = `${base === 'mast' ? t.name : `${t.name} ${def.label.toLowerCase()}`}${count > 1 ? ' ×2' : ''} (${boat.name})`;
        upgrades.push({ id: partCheckId(boat.id, base, t.index), label, sailing: t.sailing });
        addMats(label, t.materials, count);
      }
    }
    for (const f of boat.facilities) {
      const def = FACILITIES[f]!;
      const t = facilityTier(f, overrides);
      if (ctx.hasFacility(boat.id, f) || t.sailing > to || t.construction > C) continue;
      const rep = def.replacedBy ? facilityTier(def.replacedBy, overrides) : undefined;
      if (rep && rep.sailing <= to && rep.construction <= C) continue;
      const label = `${def.label} (${boat.name})`;
      upgrades.push({ id: facilityCheckId(boat.id, f), label, sailing: t.sailing });
      addMats(label, t.materials, 1);
    }
  }
  upgrades.sort((a, b) => a.sailing - b.sailing);
  return {
    fromLevel: L,
    toLevel: to,
    lines: [...lines.values()].sort((a, b) => a.item.localeCompare(b.item)),
    upgrades,
  };
}

/* ---------- the plan ---------- */

/** Boats, crew and shopping list for one account at one Sailing level. */
export function buildPlan(input: PlanInput, overrides?: FactOverrides) {
  const L = clampLevel(input.sailing);
  const C = clampLevel(input.construction);
  const ctx = ticksFrom(input.done);
  return {
    level: L,
    boats: BOATS.filter((b) => L >= b.from).map((def) => ({
      id: def.id,
      name: def.name,
      type: def.type,
      role: def.role,
      cost: def.cost,
      parts: boatParts(def, L, C, ctx, overrides),
    })),
    boatSlots: boatSlots(L),
    crew: crewPlan(L, ctx, input.account),
    shopping: shopping(L, C, input.lookahead ?? 10, ctx, overrides),
  };
}

export type Plan = ReturnType<typeof buildPlan>;
