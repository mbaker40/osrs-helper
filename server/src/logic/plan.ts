import {
  BOATS,
  boatSlots,
  crewSlots,
  facilityCheckId,
  partCheckId,
  portTaskSlots,
} from '../data/boats.js';
import type { BoatDef } from '../data/boats.js';
import { CREW_HOWTO, PICKUP_STEPS, QUEST_STEPS } from '../data/guides.js';
import { FACILITIES, PARTS, type BoatType, type Mat } from '../data/parts.js';
import {
  ACTIVE,
  BOUNTY,
  CHARTING,
  COURIER,
  FULL_AFK,
  FULL_AFK_NOTE,
  SEMI_AFK,
  SHOALS,
  pick,
  type MethodDef,
  type ReqCtx,
} from '../data/training.js';
import {
  CREW,
  FACILITY_NEEDS_PICKUP,
  HAZARDS,
  LOADOUTS,
  PICKUPS,
  type PickupDef,
  QUESTS,
  UNLOCKS,
} from '../data/world.js';
import { levelForXp, xpForLevel } from '../data/xp.js';
import { expandMaterial, facilityKey, partKey, type FactOverrides } from './wikiFacts.js';

/* ---------- input and output shapes (mirror schema.graphql) ---------- */

export interface Account {
  [key: string]: boolean | number | null | undefined;
  temporossSubdues?: number | null;
}

export interface PlanInput {
  sailing: number;
  construction: number;
  fishing: number;
  magic?: number | null;
  sailingXp?: number | null;
  goalLevel?: number | null;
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

export interface Method {
  kind: string;
  title: string;
  rate: string;
  xpPerHourLow: number | null;
  xpPerHourHigh: number | null;
  detail: string;
  blockedBy: string[];
  fallback: string | null;
  estimated: boolean;
}

export interface Action {
  id: string;
  kind: string;
  title: string;
  detail: string;
  checkId: string | null;
  /** How to do it, one short bullet each. Built from the planner's own data. */
  steps: string[];
  wikiUrl: string | null;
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

export function makeCtx(input: PlanInput): ReqCtx & { doneSet: Set<string> } {
  const doneSet = new Set(input.done);
  return {
    level: clampLevel(input.sailing),
    account: input.account,
    doneSet,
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

function evalMethod(kind: string, def: MethodDef, ctx: ReqCtx): Method {
  const blocked = (def.requires ?? []).filter((r) => !r.met(ctx)).map((r) => r.label);
  return {
    kind,
    title: def.title,
    rate: def.rate,
    xpPerHourLow: def.low ?? null,
    xpPerHourHigh: def.high ?? null,
    detail: def.detail,
    blockedBy: blocked,
    fallback: blocked.length ? (def.fallback ?? null) : null,
    estimated: !!def.estimated,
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
  ctx: ReqCtx,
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

function crewPlan(L: number, ctx: ReqCtx & { doneSet: Set<string> }, account: Account) {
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

/* ---------- extras ---------- */

function extras(L: number, C: number, F: number, ctx: ReqCtx): Method[] {
  const out: Method[] = [];
  const m = (kind: string, title: string, rate: string, detail: string): Method => ({
    kind,
    title,
    rate,
    detail,
    xpPerHourLow: null,
    xpPerHourHigh: null,
    blockedBy: [],
    fallback: null,
    estimated: false,
  });
  const ch = CHARTING.filter(([lvl]) => lvl <= L).slice(-3);
  out.push(
    m(
      'charting',
      'Sea charting',
      'One-off XP',
      ch.map(([, t]) => t).join(' · ') +
        ". All charting is worth ~691k XP. Charting 50 and 70 seas unlocks the Trawler's trust and Horizon's lure (+2.5% XP) ales.",
    ),
  );
  const co = [...COURIER].reverse().find(([lvl]) => lvl <= L);
  if (co)
    out.push(
      m(
        'courier',
        'Courier tasks',
        co[1],
        `Hold up to ${portTaskSlots(L)} port tasks. Tasks that send you to another port to collect the cargo pay double XP.`,
      ),
    );
  const bo = [...BOUNTY].reverse().find(([lvl]) => lvl <= L);
  if (bo) {
    const cannon = [...PARTS.cannon!.tiers]
      .reverse()
      .find((t) => t.sailing <= L && t.construction <= C);
    out.push(
      m(
        'bounty',
        'Bounty tasks (profit)',
        `${bo[2].toLocaleString('en-US')} XP per task`,
        `Newest targets: ${bo[1]}. Use ${/^[aeiou]/i.test(cannon?.name ?? 'b') ? 'an' : 'a'} ${cannon?.name.toLowerCase() ?? 'bronze'} cannon${L >= 50 ? ', two on the sloop' : ' on the skiff'}.`,
      ),
    );
  }
  if (L >= 56) {
    const net = [...PARTS.net!.tiers]
      .map((t, i) => ({ t, i }))
      .reverse()
      .find(({ t }) => t.sailing <= L && t.construction <= C);
    const depth = net ? ([0, 1, 2, 2][net.i] ?? 0) : 0;
    const shoal = [...SHOALS]
      .reverse()
      .find(
        ([f, name, d]) =>
          f <= F && d <= depth && (name !== 'Marlin' || ctx.hasFacility('sloopB', 'braz')),
      );
    const rate =
      L >= 84 ? '~44–60k Sailing/hr' : L >= 65 ? '~16–23k Sailing/hr' : '~7–10k Sailing/hr';
    out.push(
      m(
        'trawling',
        shoal ? `Deep sea trawling: ${shoal[1]}` : 'Deep sea trawling (needs 69 Fishing)',
        rate,
        L < 78
          ? 'Weak until cotton nets at 84. Before your second sloop at 78, nets have to share the salvaging sloop’s hook slots.'
          : 'Use the trawler sloop. Nets switch off after 5 minutes without input.',
      ),
    );
  }
  return out;
}

/* ---------- next actions ---------- */

const wikiSearch = (q: string) =>
  `https://oldschool.runescape.wiki/?search=${encodeURIComponent(q)}`;
const sentences = (t: string) =>
  t
    .split(/(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
const TICK = 'Tick it off here when you are done.';

/** Hull, helm, keel and mast are built from the schematics board; everything else on a hotspot. */
const CORE_PARTS = new Set(['hull', 'helm', 'keel', 'mast']);

/** Where a facility goes, from the OSRS Wiki's Facility hotspot page. */
function hotspotHint(boat: BoatDef, key: string): string | null {
  const base = splitPart(key).base;
  if (boat.type === 'raft') return 'The raft has a single hotspot, so it shares that spot.';
  if (base === 'hold') return 'Use the dedicated cargo hold slot at the front of the boat.';
  if (base === 'inoc') return 'Use the dedicated inoculation station slot, second from the front.';
  if (base === 'hook' || base === 'net')
    return boat.type === 'skiff'
      ? 'Use the right-side slot, third from the front. It takes a salvaging hook or a trawling net.'
      : 'Use one of the two hook/net slots right behind the cargo hold and inoculation slots.';
  return null;
}

/** How to fit a part or facility, from the OSRS Wiki's Shipyard and Boat pages. */
function fitSteps(boat: BoatDef, key: string, name: string): string[] {
  const boatName = boat.name.toLowerCase();
  const dock = [
    `Sail your ${boatName} to a port with a shipwright and dock it there (the boat has to be in the same port).`,
    'Talk to the Shipwright and choose Customise-boat (enter your Bank PIN if you have one). That takes you to the Shipyard.',
    'Crates of saws and hammers in the Shipyard give you the tools for free.',
  ];
  if (CORE_PARTS.has(splitPart(key).base))
    return [
      ...dock,
      `In the Shipyard, use the Boat schematics board (next to Shipwright Seb) and choose ${name}.`,
    ];
  const hint = hotspotHint(boat, key);
  return [
    ...dock,
    `Click the facility hotspot on your boat (a translucent square) and choose ${name} from the menu.`,
    ...(hint ? [hint] : []),
  ];
}

function matsLine(mats: Mat[], times = 1): string {
  const list = mats
    .flatMap(expandMaterial)
    .map((x) => `${x.quantity * times}× ${x.item}`)
    .join(', ');
  return list ? `Gather: ${list}.` : '';
}

/** Steps for a boat part or facility named by its tick id (`boat-part-tier` or `boat-facility`). */
function reqFitSteps(checkId: string | undefined): string[] | null {
  const bits = checkId?.split('-') ?? [];
  const boat = BOATS.find((b) => b.id === bits[0]);
  if (!boat || bits.length < 2 || bits.length > 3) return null;
  const key = bits[1]!;
  const tier = bits.length === 3 ? Number(bits[2]) : 0;
  const def = PARTS[key];
  const fac = FACILITIES[key];
  if (!def && !fac) return null;
  const t = def ? tierOf(key, tier, boat.type) : facilityTier(key);
  return [
    matsLine(t.materials),
    `Needs Sailing ${t.sailing} and Construction ${t.construction}.`,
    ...fitSteps(boat, key, def && key !== 'mast' ? `${t.name} ${def.label.toLowerCase()}` : t.name),
    ...(key === 'hook'
      ? [
          'Then assign a crewmate with enough Deckhandiness to run the hook, or run it yourself, near a shipwreck.',
        ]
      : []),
  ].filter(Boolean);
}

function pickupSteps(p: PickupDef): string[] {
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(p.label);
  return [
    `Unlock: ${m ? m[1] : p.label}.`,
    ...(PICKUP_STEPS[p.id] ?? (m ? [`Hint: ${m[2]}.`] : [])),
    ...(p.needs ?? []).map(([, label]) => `Needs: ${label}.`),
    `Available from Sailing ${p.level}.`,
    TICK,
  ];
}

function upgradeSteps(def: BoatDef, p: BoatPart, pickup: string | undefined): string[] {
  const best = p.best!;
  const first = pickup ? PICKUPS.find((x) => x.id === pickup) : undefined;
  return [
    matsLine(best.materials, p.count),
    `Needs Sailing ${best.sailing} and Construction ${best.construction}.`,
    ...(first ? [`Unlock first: ${first.label}.`] : []),
    ...(best.notes ? sentences(best.notes) : []),
    ...fitSteps(
      def,
      p.key,
      p.facility || p.key === 'mast' ? best.name : `${best.name} ${p.label.toLowerCase()}`,
    ),
    `What it does: ${p.info}`,
    TICK,
  ].filter(Boolean);
}

function nextActions(
  L: number,
  input: PlanInput,
  ctx: ReqCtx & { doneSet: Set<string> },
  active: MethodDef,
  semi: MethodDef,
  boats: { def: BoatDef; parts: BoatPart[] }[],
  recruits: ReturnType<typeof crewPlan>['recruits'],
): Action[] {
  const out: Action[] = [];
  const seen = new Set<string>();
  const add = (a: Action) => {
    const key = a.checkId ?? a.id;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(a);
  };

  for (const r of active.requires ?? [])
    if (!r.met(ctx))
      add({
        id: `req-${r.checkId ?? r.label}`,
        kind: 'unblock',
        title: r.label,
        detail: `Needed for ${active.title}.`,
        checkId: r.checkId ?? null,
        steps: [
          `You need it for ${active.title}.`,
          ...(reqFitSteps(r.checkId) ?? [`Get: ${r.label}.`]),
          TICK,
        ],
        wikiUrl: wikiSearch(r.label),
      });

  for (const q of QUESTS)
    if (q.level <= L && !ctx.done(q.id) && (q.needs ?? []).every(([k]) => input.account[k]))
      add({
        id: q.id,
        kind: 'quest',
        title: `Do ${q.name}`,
        detail: `${q.xp.toLocaleString('en-US')} Sailing XP. ${q.notes}`,
        checkId: q.id,
        steps: [
          `Quest: ${q.name} (Sailing ${q.level}).`,
          ...(q.needs ?? []).map(([, label]) => `Also needs: ${label}.`),
          ...(QUEST_STEPS[q.id] ?? sentences(q.notes)),
          `Reward: ${q.xp.toLocaleString('en-US')} Sailing XP.`,
          TICK,
        ],
        wikiUrl: wikiSearch(q.name),
      });

  const skipPickup = (id: string) =>
    (id === 'tt1' && ctx.done('tt2')) ||
    (id === 'tt3' && L >= 55) ||
    (id === 'jj1' && ctx.done('jj2')) ||
    (id === 'jj3' && L >= 72) ||
    (id === 'gg1' && ctx.done('gg2'));
  for (const p of PICKUPS)
    if (
      p.level <= L &&
      !ctx.done(p.id) &&
      !skipPickup(p.id) &&
      (p.needs ?? []).every(([k]) => input.account[k])
    )
      add({
        id: p.id,
        kind: 'pickup',
        title: p.label,
        detail: `Available from Sailing ${p.level}.`,
        checkId: p.id,
        steps: pickupSteps(p),
        wikiUrl: wikiSearch(p.label.replace(/\s*\(.*$/, '')),
      });

  for (const r of semi.requires ?? [])
    if (!r.met(ctx))
      add({
        id: `req-${r.checkId ?? r.label}`,
        kind: 'unblock',
        title: r.label,
        detail: `Needed for ${semi.title} (AFK).`,
        checkId: r.checkId ?? null,
        steps: [
          `You need it for ${semi.title} (AFK).`,
          ...(reqFitSteps(r.checkId) ?? [`Get: ${r.label}.`]),
          TICK,
        ],
        wikiUrl: wikiSearch(r.label),
      });

  for (const { def, parts } of boats)
    for (const p of parts) {
      if (!p.upgradeAvailable || !p.best) continue;
      const pickup = p.facility ? FACILITY_NEEDS_PICKUP[p.key] : undefined;
      if (pickup && !ctx.done(pickup)) continue;
      const checkId = p.facility ? p.checkIds[0]! : p.checkIds[p.checkIds.length - 1]!;
      add({
        id: `up-${checkId}`,
        kind: 'upgrade',
        title: `${def.name}: ${p.facility || p.key === 'mast' ? p.best.name : `${p.best.name} ${p.label.toLowerCase()}`}${p.count > 1 ? ' ×2' : ''}`,
        detail: p.info,
        checkId,
        steps: upgradeSteps(def, p, pickup),
        wikiUrl: wikiSearch(p.best.name),
      });
    }

  for (const r of recruits)
    if (r.available && !r.recruited)
      add({
        id: `crew-${r.id}`,
        kind: 'crew',
        title: `Recruit ${r.name}`,
        detail: r.location,
        checkId: `crew-${r.id}`,
        steps: [
          `Go to: ${r.location}.`,
          `Requirements: ${r.requirements}.`,
          `Stats (Helmsmanship/Privateering/Deckhandiness): ${r.stats}.`,
          ...CREW_HOWTO,
          TICK,
        ],
        wikiUrl: wikiSearch(r.name),
      });

  return out;
}

/* ---------- shopping ---------- */

export interface ShoppingLine {
  item: string;
  quantity: number;
  forUpgrades: string[];
}

function shopping(L: number, C: number, lookahead: number, ctx: ReqCtx, overrides?: FactOverrides) {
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

/* ---------- XP goal ---------- */

function rateAt(level: number, list: MethodDef[]): number | null {
  const d = pick(list, level);
  return d.low && d.high ? (d.low + d.high) / 2 : null;
}

function hoursBetween(fromXp: number, goal: number, list: MethodDef[]): number | null {
  let hours = 0;
  let xp = fromXp;
  for (let lvl = levelForXp(fromXp); lvl < goal; lvl++) {
    const rate = rateAt(lvl, list);
    if (!rate) return null;
    const need = xpForLevel(lvl + 1) - xp;
    hours += need / rate;
    xp = xpForLevel(lvl + 1);
  }
  return Math.round(hours * 10) / 10;
}

/* ---------- breakpoints ---------- */

export function breakpoints(input: PlanInput): { level: number; changes: string[] }[] {
  const out: { level: number; changes: string[] }[] = [];
  for (let L = 2; L <= 99; L++) {
    const changes: string[] = [];
    const a = pick(ACTIVE, L).title;
    if (a !== pick(ACTIVE, L - 1).title) changes.push(`Active: ${a}`);
    const s = pick(SEMI_AFK, L).title;
    if (s !== pick(SEMI_AFK, L - 1).title) changes.push(`Semi-AFK: ${s}`);
    const f = pick(FULL_AFK, L).title;
    if (f !== pick(FULL_AFK, L - 1).title) changes.push(`Fully AFK: ${f}`);
    if (boatSlots(L) !== boatSlots(L - 1)) changes.push(`Boat slot ${boatSlots(L)}`);
    if (crewSlots(L) !== crewSlots(L - 1)) changes.push(`Crew slot ${crewSlots(L)}`);
    for (const q of QUESTS) if (q.level === L) changes.push(`Quest: ${q.name}`);
    for (const c of CREW)
      if (c.level === L && crewMissing(c, input.account).length === 0)
        changes.push(`Crewmate: ${c.name}`);
    if (changes.length) out.push({ level: L, changes });
  }
  return out;
}

/* ---------- the plan ---------- */

export function buildPlan(input: PlanInput, overrides?: FactOverrides) {
  const L = clampLevel(input.sailing);
  const C = clampLevel(input.construction);
  const F = clampLevel(input.fishing);
  const ctx = makeCtx(input);
  const activeDef = pick(ACTIVE, L);
  const semiDef = pick(SEMI_AFK, L);
  const fullDef = pick(FULL_AFK, L);
  const fullAfk = evalMethod('fullAfk', fullDef, ctx);
  if (fullDef.estimated) fullAfk.detail = `${fullAfk.detail} ${FULL_AFK_NOTE}`.trim();

  const owned = BOATS.filter((b) => L >= b.from).map((def) => ({
    def,
    parts: boatParts(def, L, C, ctx, overrides),
  }));
  const crew = crewPlan(L, ctx, input.account);

  const curXp = Math.max(input.sailingXp ?? 0, xpForLevel(L));
  const bps = breakpoints(input);
  const nextActive = bps.find((b) => b.level > L && b.changes.some((c) => c.startsWith('Active')));
  let goal = clampLevel(input.goalLevel ?? nextActive?.level ?? 99);
  if (goal <= L) goal = Math.min(99, L + 1);

  const loadoutKeys = new Set<string>();
  if (/Tantrum|Jive|Glide/.test(activeDef.title)) loadoutKeys.add('trials');
  if (/courier/i.test(activeDef.title)) loadoutKeys.add('courier');
  if (L >= 15) loadoutKeys.add('salvaging');
  if (L >= 30) loadoutKeys.add('bounty');
  if (L >= 56) loadoutKeys.add('trawling');
  if (L < 78 || !ctx.done('ch-78')) loadoutKeys.add('charting');
  const loadoutNames: Record<string, string> = {
    trials: 'Barracuda Trials',
    salvaging: 'Salvaging',
    courier: 'Courier tasks',
    bounty: 'Bounty tasks',
    trawling: 'Trawling',
    charting: 'Charting',
  };

  return {
    level: L,
    active: evalMethod('active', activeDef, ctx),
    semiAfk: evalMethod('semiAfk', semiDef, ctx),
    fullAfk,
    extras: extras(L, C, F, ctx),
    nextActions: nextActions(L, input, ctx, activeDef, semiDef, owned, crew.recruits),
    boats: owned.map(({ def, parts }) => ({
      id: def.id,
      name: def.name,
      type: def.type,
      role: def.role,
      cost: def.cost,
      parts,
    })),
    boatSlots: boatSlots(L),
    portTaskSlots: portTaskSlots(L),
    crew,
    waters: HAZARDS.map((h) => ({
      name: h.name,
      where: h.where,
      protection: h.protection,
      level: h.level > 99 ? 0 : h.level,
      unlockable: h.level <= L,
      boatsProtected: owned
        .filter(({ def }) =>
          h.part
            ? def.parts.some((p) => splitPart(p).base === h.part![0]) &&
              ctx.built(def.id, h.part[0]) >= h.part[1]
            : h.facility
              ? ctx.hasFacility(def.id, h.facility)
              : false,
        )
        .map(({ def }) => def.name),
    })),
    loadouts: [...loadoutKeys].map((k) => ({
      activity: loadoutNames[k]!,
      items: LOADOUTS[k] ?? [],
    })),
    unlocksNow: UNLOCKS[L] ?? [],
    quests: QUESTS.map((q) => {
      const missing = (q.needs ?? []).filter(([k]) => !input.account[k]);
      return {
        level: q.level,
        name: q.name,
        xp: q.xp,
        notes: missing.length
          ? `${q.notes} Needs ${missing.map(([, l]) => l).join(', ')}.`
          : q.notes,
        status: ctx.done(q.id)
          ? 'done'
          : q.level > L
            ? 'upcoming'
            : missing.length
              ? 'blocked'
              : 'now',
      };
    }),
    checklist: [
      {
        title: 'Quests',
        items: QUESTS.filter((q) => q.level <= L).map((q) => ({
          id: q.id,
          label: q.name,
          detail: `Sailing ${q.level} · ${q.xp.toLocaleString('en-US')} XP`,
          done: ctx.done(q.id),
        })),
      },
      {
        title: 'Trial ranks and pickups',
        items: PICKUPS.filter((p) => p.level <= L).map((p) => ({
          id: p.id,
          label: p.label,
          detail: `From Sailing ${p.level}`,
          done: ctx.done(p.id),
        })),
      },
      {
        title: 'Charting milestones',
        items: CHARTING.filter(([lvl]) => lvl <= L).map(([lvl, t]) => ({
          id: `ch-${lvl}`,
          label: t,
          detail: `From Sailing ${lvl}`,
          done: ctx.done(`ch-${lvl}`),
        })),
      },
      {
        title: 'Crew recruited',
        items: crew.recruits
          .filter((r) => r.available)
          .map((r) => ({
            id: `crew-${r.id}`,
            label: r.name,
            detail: r.location,
            done: r.recruited,
          })),
      },
    ].filter((g) => g.items.length),
    shopping: shopping(L, C, input.lookahead ?? 10, ctx, overrides),
    xpGoal: {
      currentXp: curXp,
      currentLevel: L,
      goalLevel: goal,
      goalXp: xpForLevel(goal),
      remaining: Math.max(0, xpForLevel(goal) - curXp),
      activeTitle: activeDef.title,
      activeHours: hoursBetween(curXp, goal, ACTIVE),
      semiAfkTitle: semiDef.title,
      semiAfkHours: hoursBetween(curXp, goal, SEMI_AFK),
      xpIsEstimate: input.sailingXp == null,
    },
  };
}

export type Plan = ReturnType<typeof buildPlan>;
