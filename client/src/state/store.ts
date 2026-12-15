import { useSyncExternalStore } from 'react';

/**
 * Everything the app remembers lives in this one object in localStorage. Bump `version` and add
 * a step in `migrate` when the shape changes, so saved progress and export codes keep working.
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

export interface Levels {
  sailing: number;
  construction: number;
  fishing: number;
  magic: number;
}

/** A "Do these next" item kept on screen (struck through) after it was ticked, so a misclick can be undone. */
export interface SavedAction {
  id: string;
  kind: string;
  title: string;
  detail: string;
  checkId: string;
  steps: string[];
  wikiUrl: string | null;
  /** Position in the list when it was ticked. */
  order: number;
}

export interface SavedState {
  version: 1;
  username: string;
  levels: Levels;
  sailingXp: number | null;
  goalLevel: number | null;
  lookahead: number;
  account: Account;
  done: Record<string, true>;
  doneActions: Record<string, SavedAction>;
  compact: boolean;
  hiscoresFetchedAt: string | null;
}

export const DEFAULT_STATE: SavedState = {
  version: 1,
  username: '',
  levels: { sailing: 34, construction: 80, fishing: 76, magic: 1 },
  sailingXp: null,
  goalLevel: null,
  lookahead: 10,
  account: {
    regicide: true,
    touristTrap: true,
    dragonSlayerI: true,
    restlessGhost: true,
    songOfTheElves: true,
    lunarDiplomacy: true,
    inAidOfTheMyreque: true,
    fremennikTrials: true,
    rfdPiratePete: true,
    childrenOfTheSun: true,
    royalTrouble: true,
    fremennikExiles: true,
    makingFriendsWithMyArm: true,
    animalMagnetism: false,
    hardFremennikDiary: false,
    swanSong: false,
    corsairCurse: false,
    temporossSubdues: 0,
  },
  // Sailing quests up to level 34 were already done when this app was set up.
  done: { 'q-pandemonium': true, 'q-prying': true, 'q-current': true },
  doneActions: {},
  compact: false,
  hiscoresFetchedAt: null,
};

const KEY = 'osrs-helper:v1';

/** Fills in anything missing so older or hand-edited saves still load. */
export function migrate(raw: unknown): SavedState {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<SavedState>;
  return {
    ...DEFAULT_STATE,
    ...s,
    version: 1,
    levels: { ...DEFAULT_STATE.levels, ...s.levels },
    account: { ...DEFAULT_STATE.account, ...s.account },
    done: { ...(s.done ?? {}) },
    doneActions: { ...(s.doneActions ?? {}) },
  };
}

function load(): SavedState {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? migrate(JSON.parse(raw)) : DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

let state = load();
const listeners = new Set<() => void>();

export function setState(update: Partial<SavedState> | ((s: SavedState) => Partial<SavedState>)) {
  const patch = typeof update === 'function' ? update(state) : update;
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the app keeps working for this session.
  }
  listeners.forEach((l) => l());
}

export const getState = () => state;

export function useStore(): SavedState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export function setDone(id: string, on: boolean, keep?: SavedAction) {
  setState((s) => {
    const done = { ...s.done };
    const doneActions = { ...s.doneActions };
    if (on) {
      done[id] = true;
      if (keep) doneActions[id] = keep;
    } else {
      delete done[id];
      delete doneActions[id];
    }
    return { done, doneActions };
  });
}

/** Sets exactly one built tier for a part: ticks `keep` and unticks the part's other tiers. */
export function setBuiltTier(allIds: string[], keep: string | null) {
  setState((s) => {
    const done = { ...s.done };
    for (const id of allIds) delete done[id];
    if (keep) done[keep] = true;
    return { done };
  });
}

/* ---------- export / import ---------- */

const PREFIX = 'OSRSH1:';

export function exportCode(s: SavedState = state): string {
  const json = JSON.stringify(s);
  return PREFIX + btoa(String.fromCharCode(...new TextEncoder().encode(json)));
}

export function importCode(code: string): SavedState {
  const trimmed = code.trim();
  if (!trimmed.startsWith(PREFIX)) throw new Error('That is not an osrs-helper backup code.');
  const bytes = Uint8Array.from(atob(trimmed.slice(PREFIX.length)), (c) => c.charCodeAt(0));
  return migrate(JSON.parse(new TextDecoder().decode(bytes)));
}

export function replaceState(next: SavedState) {
  setState(next);
}
