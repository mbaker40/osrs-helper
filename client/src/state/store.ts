import { useSyncExternalStore } from 'react';
import { SKILL_IDS } from '../lib/skills';

/**
 * Everything the app remembers lives in this one object in localStorage (key `osrs-helper:v2`).
 * It holds one or more profiles (OSRS accounts); exactly one is active.
 *
 * Changing the shape: bump `version`, add a migration step next to `migrateV1`, and extend
 * `normalize` so older saves and backup codes keep loading.
 */

export type AccountType = 'MAIN' | 'IRONMAN' | 'HARDCORE_IRONMAN' | 'ULTIMATE_IRONMAN';
export const ACCOUNT_TYPES: readonly AccountType[] = [
  'MAIN',
  'IRONMAN',
  'HARDCORE_IRONMAN',
  'ULTIMATE_IRONMAN',
];

export type Track = 'fast' | 'afk' | 'profit' | 'tick';

export interface SkillState {
  level: number;
  xp: number | null;
  rank: number | null;
  /** Typed by the user because the Hiscores had no rank for this skill. */
  manual?: boolean;
}

/**
 * Answers from the old Sailing-only planner about quests, a diary and Tempoross that gate Sailing
 * content. Quests and diaries are now ticked in `Profile.quests` / `Profile.diaries`; the flags
 * here are kept so an old answer still counts (see src/hubs/sailing/unlocks.ts). Only
 * `temporossSubdues` is still typed in.
 */
export interface Account {
  regicide: boolean;
  touristTrap: boolean;
  dragonSlayerI: boolean;
  restlessGhost: boolean;
  songOfTheElves: boolean;
  lunarDiplomacy: boolean;
  inAidOfTheMyreque: boolean;
  fremennikTrials: boolean;
  rfdPiratePete: boolean;
  childrenOfTheSun: boolean;
  royalTrouble: boolean;
  fremennikExiles: boolean;
  makingFriendsWithMyArm: boolean;
  animalMagnetism: boolean;
  hardFremennikDiary: boolean;
  swanSong: boolean;
  corsairCurse: boolean;
  temporossSubdues: number;
}

export interface ActivityState {
  name: string;
  score: number | null;
  rank: number | null;
}

/** A Grand Exchange item the player opened, newest first in `Profile.recentItems`. */
export interface RecentItem {
  id: number;
  name: string;
}
export const MAX_RECENT_ITEMS = 12;

/** An NPC or gathering activity starred on the Bot watch, in `Profile.watchlist`. */
export interface WatchedSource {
  kind: 'NPC' | 'ACTIVITY';
  /** Wiki page name, the id the `botWatchSource` query takes. */
  id: string;
  name: string;
}
export const MAX_WATCHED_SOURCES = 50;
const WATCH_KINDS: readonly WatchedSource['kind'][] = ['NPC', 'ACTIVITY'];

/**
 * What next page preferences. `tick`: let the guides' tick-manipulation track compete in the
 * active ranking. Off by default; saves from before it existed read as off.
 */
export interface WhatNextPrefs {
  strategy: WhatNextStrategy;
  tick: boolean;
}

/** How the What next page picks a skill. */
export type WhatNextStrategy = 'goals' | 'milestone' | 'lowest' | 'xphr';
export const WHAT_NEXT_STRATEGIES: readonly WhatNextStrategy[] = [
  'goals',
  'milestone',
  'lowest',
  'xphr',
];

/** A timed run (Farming patches, bird houses) the player started, in `Profile.runs`. */
export interface RunTimer {
  /** ISO time the run was done (planted or set). */
  startedAt: string;
  /** Id of the crop or bird house tier chosen, from the `planner` query's run options. */
  option: string;
  /** ISO time it is ready: `startedAt` plus the option's minutes, fixed when started. */
  readyAt: string;
  /** What to call it in an alert, e.g. "Herb run (Ranarr)". */
  label: string;
}

export interface Profile {
  id: string;
  username: string;
  accountType: AccountType;
  /**
   * Keyed by skill id. Always has the 24 skills; `overall` is added by a Hiscores fetch (iterate
   * SKILL_IDS, not Object.keys, when you mean "the skills").
   */
  skills: Record<string, SkillState>;
  activities: ActivityState[];
  hiscoresFetchedAt: string | null;
  /** Target level per skill. Missing means the default; read it with `goalFor`. */
  goals: Record<string, number>;
  /** Chosen training track per skill. */
  track: Record<string, Track>;
  /** Completed quest names (manual ticks). */
  quests: Record<string, true>;
  /** Completed diary tier ids. */
  diaries: Record<string, true>;
  /** Per-skill tick ids, e.g. done.sailing['skiff-helm-3']. These ids are saved in people's browsers: never rename them. */
  done: Record<string, Record<string, true>>;
  sailing: {
    account: Account;
    /** How many levels ahead the Shopping tab looks. */
    lookahead: number;
  };
  /** Recently viewed Grand Exchange items, newest first. Optional: saves from before it lack it. */
  recentItems?: RecentItem[];
  /** Starred Bot watch sources, in the order they were starred. Optional: older saves lack it. */
  watchlist?: WatchedSource[];
  /**
   * Run timers keyed by run id (`herb`, `birdhouse`, …, from the `planner` query). These ids are
   * saved in people's browsers: never rename them. Optional: older saves lack it.
   */
  runs?: Record<string, RunTimer>;
  /** What next page preferences. Optional: older saves lack it. */
  whatNext?: WhatNextPrefs;
}

export interface SavedState {
  version: 2;
  activeProfileId: string;
  profiles: Record<string, Profile>;
}

/** The slice of the `hiscores` query that `applyHiscores` needs. */
export interface HiscoresInput {
  username: string;
  fetchedAt: string;
  skills: readonly { id: string; level: number; xp: number; rank?: number | null }[];
  activities: readonly { name: string; score?: number | null; rank?: number | null }[];
}

export const DEFAULT_GOAL = 99;
export const KEY = 'osrs-helper:v2';
export const V1_KEY = 'osrs-helper:v1';

const EMPTY_ACCOUNT: Account = {
  regicide: false,
  touristTrap: false,
  dragonSlayerI: false,
  restlessGhost: false,
  songOfTheElves: false,
  lunarDiplomacy: false,
  inAidOfTheMyreque: false,
  fremennikTrials: false,
  rfdPiratePete: false,
  childrenOfTheSun: false,
  royalTrouble: false,
  fremennikExiles: false,
  makingFriendsWithMyArm: false,
  animalMagnetism: false,
  hardFremennikDiary: false,
  swanSong: false,
  corsairCurse: false,
  temporossSubdues: 0,
};

let idCounter = 0;
function newId(taken: Record<string, unknown> = {}): string {
  let id: string;
  do {
    idCounter += 1;
    id = `p${Date.now().toString(36)}${idCounter.toString(36)}`;
  } while (id in taken);
  return id;
}

const clampLevel = (v: unknown) => Math.max(1, Math.min(99, Math.floor(Number(v) || 1)));
const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** A profile with no username, every skill at level 1 with unknown XP, and nothing ticked. */
export function emptyProfile(id: string = newId()): Profile {
  const skills: Record<string, SkillState> = {};
  for (const s of SKILL_IDS) skills[s] = { level: 1, xp: null, rank: null };
  return {
    id,
    username: '',
    accountType: 'MAIN',
    skills,
    activities: [],
    hiscoresFetchedAt: null,
    goals: {},
    track: {},
    quests: {},
    diaries: {},
    done: {},
    sailing: { account: { ...EMPTY_ACCOUNT }, lookahead: 10 },
    recentItems: [],
    watchlist: [],
    runs: {},
    whatNext: { strategy: 'goals', tick: false },
  };
}

function normalizeRuns(raw: unknown): Record<string, RunTimer> {
  if (!isObject(raw)) return {};
  const out: Record<string, RunTimer> = {};
  for (const [id, v] of Object.entries(raw)) {
    if (!isObject(v) || typeof v.option !== 'string') continue;
    if (typeof v.startedAt !== 'string' || Number.isNaN(Date.parse(v.startedAt))) continue;
    if (typeof v.readyAt !== 'string' || Number.isNaN(Date.parse(v.readyAt))) continue;
    out[id] = {
      startedAt: v.startedAt,
      option: v.option,
      readyAt: v.readyAt,
      label: typeof v.label === 'string' ? v.label : id,
    };
  }
  return out;
}

export function normalizeWhatNext(raw: unknown): WhatNextPrefs {
  const strategy = isObject(raw) ? (raw.strategy as WhatNextStrategy) : undefined;
  return {
    strategy: strategy && WHAT_NEXT_STRATEGIES.includes(strategy) ? strategy : 'goals',
    tick: isObject(raw) && raw.tick === true,
  };
}

function normalizeRecentItems(raw: unknown): RecentItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: RecentItem[] = [];
  for (const v of raw) {
    if (!isObject(v) || !Number.isInteger(v.id) || typeof v.name !== 'string') continue;
    const id = v.id as number;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name: v.name });
    if (out.length === MAX_RECENT_ITEMS) break;
  }
  return out;
}

function normalizeWatchlist(raw: unknown): WatchedSource[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: WatchedSource[] = [];
  for (const v of raw) {
    if (!isObject(v) || typeof v.id !== 'string' || !v.id || typeof v.name !== 'string') continue;
    const kind = v.kind as WatchedSource['kind'];
    if (!WATCH_KINDS.includes(kind)) continue;
    const key = `${kind}:${v.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind, id: v.id, name: v.name });
    if (out.length === MAX_WATCHED_SOURCES) break;
  }
  return out;
}

export function defaultState(): SavedState {
  const p = emptyProfile();
  return { version: 2, activeProfileId: p.id, profiles: { [p.id]: p } };
}

/** Sailing quests were ticked as `done.sailing['q-*']` in the v1 planner; they are shared quests now. */
const V1_SAILING_QUESTS: Record<string, string> = {
  'q-pandemonium': 'Pandemonium',
  'q-prying': 'Prying Times',
  'q-current': 'Current Affairs',
  'q-crab': 'Crab Quest',
  'q-tortugans': 'Troubled Tortugans',
  'q-redreef': 'The Red Reef',
  'q-fallen': 'Fallen From Grace',
  'q-graveyard': 'The Graveyard',
};

/** Moves v1 Sailing quest ticks to the shared quest list. Safe to run on every load. */
function liftSailingQuests(p: Profile): Profile {
  const sailing = p.done.sailing;
  if (!sailing || !Object.keys(V1_SAILING_QUESTS).some((id) => sailing[id])) return p;
  const rest = { ...sailing };
  const quests = { ...p.quests };
  for (const [id, name] of Object.entries(V1_SAILING_QUESTS)) {
    if (rest[id]) quests[name] = true;
    delete rest[id];
  }
  return { ...p, quests, done: { ...p.done, sailing: rest } };
}

function normalizeProfile(raw: unknown, id: string): Profile {
  return liftSailingQuests(normalizeProfileShape(raw, id));
}

function normalizeProfileShape(raw: unknown, id: string): Profile {
  const base = emptyProfile(id);
  if (!isObject(raw)) return base;
  const r = raw as Partial<Profile>;
  const skills = { ...base.skills };
  if (isObject(r.skills)) {
    for (const [k, v] of Object.entries(r.skills)) {
      if (!isObject(v)) continue;
      const s = v as Partial<SkillState>;
      skills[k] = {
        level:
          k === 'overall' ? Math.max(1, Math.floor(Number(s.level) || 1)) : clampLevel(s.level),
        xp: typeof s.xp === 'number' ? s.xp : null,
        rank: typeof s.rank === 'number' ? s.rank : null,
        ...(s.manual ? { manual: true } : {}),
      };
    }
  }
  const sailing = isObject(r.sailing) ? (r.sailing as Partial<Profile['sailing']>) : {};
  return {
    id,
    username: typeof r.username === 'string' ? r.username : '',
    accountType: ACCOUNT_TYPES.includes(r.accountType as AccountType)
      ? (r.accountType as AccountType)
      : 'MAIN',
    skills,
    activities: Array.isArray(r.activities) ? r.activities : [],
    hiscoresFetchedAt: typeof r.hiscoresFetchedAt === 'string' ? r.hiscoresFetchedAt : null,
    goals: isObject(r.goals) ? { ...r.goals } : {},
    track: isObject(r.track) ? { ...r.track } : {},
    quests: isObject(r.quests) ? { ...r.quests } : {},
    diaries: isObject(r.diaries) ? { ...r.diaries } : {},
    done: isObject(r.done)
      ? Object.fromEntries(Object.entries(r.done).map(([k, v]) => [k, isObject(v) ? { ...v } : {}]))
      : {},
    sailing: {
      account: { ...EMPTY_ACCOUNT, ...(isObject(sailing.account) ? sailing.account : {}) },
      lookahead: typeof sailing.lookahead === 'number' ? sailing.lookahead : 10,
    },
    recentItems: normalizeRecentItems(r.recentItems),
    watchlist: normalizeWatchlist(r.watchlist),
    runs: normalizeRuns(r.runs),
    whatNext: normalizeWhatNext(r.whatNext),
  };
}

/** Fills in anything missing so hand-edited or partial v2 saves still load. */
export function normalize(raw: unknown): SavedState {
  if (!isObject(raw) || !isObject(raw.profiles)) return defaultState();
  const profiles: Record<string, Profile> = {};
  for (const [id, p] of Object.entries(raw.profiles)) profiles[id] = normalizeProfile(p, id);
  const ids = Object.keys(profiles);
  if (ids.length === 0) return defaultState();
  const active =
    typeof raw.activeProfileId === 'string' && profiles[raw.activeProfileId]
      ? raw.activeProfileId
      : ids[0]!;
  return { version: 2, activeProfileId: active, profiles };
}

/** Builds a v2 state with one profile from a v1 save (the Sailing-only planner). */
export function migrateV1(raw: unknown): SavedState {
  const v1 = isObject(raw) ? raw : {};
  const p = emptyProfile();
  if (typeof v1.username === 'string') p.username = v1.username;
  const levels = isObject(v1.levels) ? v1.levels : {};
  for (const k of ['sailing', 'construction', 'fishing', 'magic']) {
    // v1 levels were typed in or fetched; there is no record of which, and no rank was kept.
    if (levels[k] != null) p.skills[k] = { level: clampLevel(levels[k]), xp: null, rank: null };
  }
  if (typeof v1.sailingXp === 'number') p.skills.sailing!.xp = v1.sailingXp;
  if (typeof v1.goalLevel === 'number') p.goals.sailing = v1.goalLevel;
  if (typeof v1.hiscoresFetchedAt === 'string') p.hiscoresFetchedAt = v1.hiscoresFetchedAt;
  if (isObject(v1.done)) p.done.sailing = { ...(v1.done as Record<string, true>) };
  p.sailing = {
    account: {
      ...EMPTY_ACCOUNT,
      ...(isObject(v1.account) ? (v1.account as Partial<Account>) : {}),
    },
    lookahead: typeof v1.lookahead === 'number' ? v1.lookahead : 10,
  };
  const lifted = liftSailingQuests(p);
  return { version: 2, activeProfileId: lifted.id, profiles: { [lifted.id]: lifted } };
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Reads the saved state. If only a v1 save exists it is migrated and written under the v2 key;
 * the v1 key is left in place so an older build still finds its data.
 */
export function load(storage: StorageLike): SavedState {
  try {
    const v2 = storage.getItem(KEY);
    if (v2) return normalize(JSON.parse(v2));
    const v1 = storage.getItem(V1_KEY);
    if (v1) {
      const migrated = migrateV1(JSON.parse(v1));
      storage.setItem(KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    // Unreadable or blocked storage: start fresh for this session.
  }
  return defaultState();
}

const storage = (): StorageLike | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

let state: SavedState = (() => {
  const s = storage();
  return s ? load(s) : defaultState();
})();
const listeners = new Set<() => void>();

function commit(next: SavedState) {
  state = next;
  try {
    storage()?.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the app keeps working for this session.
  }
  listeners.forEach((l) => l());
}

// Another browser tab saved: adopt its state so the two tabs cannot overwrite each other's ticks.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      state = normalize(JSON.parse(e.newValue));
      listeners.forEach((l) => l());
    } catch {
      // A malformed write from elsewhere is ignored; this tab keeps its state.
    }
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const getState = () => state;
export const getActiveProfile = (s: SavedState = state): Profile => s.profiles[s.activeProfileId]!;

export function useStore(): SavedState {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function useActiveProfile(): Profile {
  return getActiveProfile(useStore());
}

/** Replaces the whole state (restore from a backup code). */
export function replaceState(next: SavedState) {
  commit(normalize(next));
}

/** Wipes everything back to one empty profile. */
export function resetState() {
  commit(defaultState());
}

/* ---------- profiles ---------- */

type ProfilePatch = Partial<Omit<Profile, 'id'>>;

/** Shallow-merges a patch into a profile (the active one unless `profileId` is given). */
export function updateProfile(
  update: ProfilePatch | ((p: Profile) => ProfilePatch),
  profileId: string = state.activeProfileId,
) {
  const current = state.profiles[profileId];
  if (!current) return;
  const patch = typeof update === 'function' ? update(current) : update;
  const next = { ...current, ...patch, id: current.id };
  commit({
    ...state,
    profiles: {
      ...state.profiles,
      [profileId]: patch.skills ? next : dropStaleHiscores(current, next),
    },
  });
}

const sameName = (a: string, b: string) =>
  a
    .trim()
    .toLowerCase()
    .replace(/[ _-]+/g, ' ') ===
  b
    .trim()
    .toLowerCase()
    .replace(/[ _-]+/g, ' ');

/**
 * Levels fetched from the Hiscores belong to one username and account type. When either
 * changes, they are forgotten (typed-in levels are kept) so one account's levels are never
 * shown beside another account's data.
 */
function dropStaleHiscores(before: Profile, after: Profile): Profile {
  if (sameName(before.username, after.username) && before.accountType === after.accountType)
    return after;
  if (!before.hiscoresFetchedAt) return after;
  const skills: Record<string, SkillState> = {};
  for (const [id, s] of Object.entries(after.skills)) {
    if (s.manual) skills[id] = s;
    else if (id !== 'overall') skills[id] = { level: 1, xp: null, rank: null };
  }
  return { ...after, skills, activities: [], hiscoresFetchedAt: null };
}

/** Adds an empty profile, makes it active and returns its id. */
export function addProfile(init: Pick<ProfilePatch, 'username' | 'accountType'> = {}): string {
  const p = { ...emptyProfile(newId(state.profiles)), ...init };
  commit({ ...state, activeProfileId: p.id, profiles: { ...state.profiles, [p.id]: p } });
  return p.id;
}

/** Removes a profile. The last remaining profile is never removed; returns whether it was. */
export function removeProfile(profileId: string): boolean {
  const ids = Object.keys(state.profiles);
  if (ids.length <= 1 || !state.profiles[profileId]) return false;
  const profiles = { ...state.profiles };
  delete profiles[profileId];
  const activeProfileId =
    state.activeProfileId === profileId ? Object.keys(profiles)[0]! : state.activeProfileId;
  commit({ ...state, activeProfileId, profiles });
  return true;
}

export function setActiveProfile(profileId: string) {
  if (state.profiles[profileId] && state.activeProfileId !== profileId) {
    commit({ ...state, activeProfileId: profileId });
  }
}

/* ---------- per-profile helpers (all act on the active profile) ---------- */

export const goalFor = (p: Profile, skill: string): number => p.goals[skill] ?? DEFAULT_GOAL;

function toggle(map: Record<string, true>, id: string, on: boolean): Record<string, true> {
  const next = { ...map };
  if (on) next[id] = true;
  else delete next[id];
  return next;
}

/** Ticks or unticks one id in a skill's checklist (`done[skill][id]`). */
export function setSkillTick(skill: string, id: string, on: boolean) {
  updateProfile((p) => ({ done: { ...p.done, [skill]: toggle(p.done[skill] ?? {}, id, on) } }));
}

export function setQuestDone(name: string, on: boolean) {
  updateProfile((p) => ({ quests: toggle(p.quests, name, on) }));
}

export function setDiaryDone(id: string, on: boolean) {
  updateProfile((p) => ({ diaries: toggle(p.diaries, id, on) }));
}

/** Puts an item at the front of the recently viewed list (no duplicates, capped). */
export function addRecentItem(item: RecentItem) {
  const first = getActiveProfile().recentItems?.[0];
  if (first?.id === item.id && first.name === item.name) return;
  updateProfile((p) => ({
    recentItems: [
      { id: item.id, name: item.name },
      ...(p.recentItems ?? []).filter((r) => r.id !== item.id),
    ].slice(0, MAX_RECENT_ITEMS),
  }));
}

export const isWatched = (p: Profile, kind: WatchedSource['kind'], id: string) =>
  (p.watchlist ?? []).some((w) => w.kind === kind && w.id === id);

/** Stars or unstars a Bot watch source for the active profile. */
export function setWatched(source: WatchedSource, on: boolean) {
  updateProfile((p) => {
    const rest = (p.watchlist ?? []).filter((w) => !(w.kind === source.kind && w.id === source.id));
    return {
      watchlist: on
        ? [...rest, { kind: source.kind, id: source.id, name: source.name }].slice(
            -MAX_WATCHED_SOURCES,
          )
        : rest,
    };
  });
}

/** Starts (or restarts) a run's timer for the active profile: ready `minutes` after `at`. */
export function startRun(
  runId: string,
  option: { id: string; minutes: number; label: string },
  at: Date = new Date(),
) {
  const timer: RunTimer = {
    startedAt: at.toISOString(),
    option: option.id,
    readyAt: new Date(at.getTime() + option.minutes * 60_000).toISOString(),
    label: option.label,
  };
  updateProfile((p) => ({ runs: { ...(p.runs ?? {}), [runId]: timer } }));
}

/** Clears a run's timer. */
export function clearRun(runId: string) {
  updateProfile((p) => {
    const runs = { ...(p.runs ?? {}) };
    delete runs[runId];
    return { runs };
  });
}

export function setWhatNextStrategy(strategy: WhatNextStrategy) {
  updateProfile((p) => ({ whatNext: { ...normalizeWhatNext(p.whatNext), strategy } }));
}

export function setWhatNextTick(tick: boolean) {
  updateProfile((p) => ({ whatNext: { ...normalizeWhatNext(p.whatNext), tick } }));
}

export function clearRecentItems() {
  updateProfile({ recentItems: [] });
}

/** Records a level the user typed. XP is cleared unless given, because it no longer matches. */
export function setManualLevel(skill: string, level: number, xp: number | null = null) {
  updateProfile((p) => ({
    skills: { ...p.skills, [skill]: { level: clampLevel(level), xp, rank: null, manual: true } },
  }));
}

/**
 * Writes a Hiscores result into a profile. A skill the Hiscores has no rank for is left exactly
 * as it was (its level and XP are unknown there, not 1 and 0), so a manually typed level
 * survives. Returns the ids of the skills that were unranked.
 */
export function applyHiscores(profileId: string, hiscores: HiscoresInput): string[] {
  const current = state.profiles[profileId];
  if (!current) return [];
  const skills = { ...current.skills };
  const unranked: string[] = [];
  for (const row of hiscores.skills) {
    if (row.rank == null) {
      if (row.id !== 'overall') unranked.push(row.id);
      continue;
    }
    skills[row.id] = { level: row.level, xp: row.xp, rank: row.rank };
  }
  updateProfile(
    {
      username: hiscores.username,
      skills,
      activities: hiscores.activities.map((a) => ({
        name: a.name,
        score: a.score ?? null,
        rank: a.rank ?? null,
      })),
      hiscoresFetchedAt: hiscores.fetchedAt,
    },
    profileId,
  );
  return unranked;
}

/* ---------- export / import ---------- */

const PREFIX = 'OSRSH2:';
const V1_PREFIX = 'OSRSH1:';

function toBase64(json: string): string {
  const bytes = new TextEncoder().encode(json);
  // Chunked: spreading a large array into String.fromCharCode overflows the call stack.
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(b64: string): unknown {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function exportCode(s: SavedState = state): string {
  return PREFIX + toBase64(JSON.stringify(s));
}

/** Reads a backup code. `OSRSH1:` codes from the Sailing-only planner are migrated. */
export function importCode(code: string): SavedState {
  const trimmed = code.trim();
  const v1 = trimmed.startsWith(V1_PREFIX);
  if (!v1 && !trimmed.startsWith(PREFIX)) {
    throw new Error('That is not an osrs-helper backup code.');
  }
  let raw: unknown;
  try {
    raw = fromBase64(trimmed.slice(PREFIX.length));
  } catch {
    throw new Error('That backup code is damaged or incomplete.');
  }
  return v1 ? migrateV1(raw) : normalize(raw);
}
