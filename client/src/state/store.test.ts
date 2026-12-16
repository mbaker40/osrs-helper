import { beforeEach, describe, expect, it } from 'vitest';
import { SKILL_IDS } from '../lib/skills';
import {
  addProfile,
  addRecentItem,
  clearRun,
  setWhatNextStrategy,
  setWhatNextTick,
  startRun,
  isWatched,
  setWatched,
  clearRecentItems,
  MAX_RECENT_ITEMS,
  normalize,
  applyHiscores,
  defaultState,
  exportCode,
  getActiveProfile,
  getState,
  importCode,
  KEY,
  load,
  migrateV1,
  removeProfile,
  resetState,
  setActiveProfile,
  setDiaryDone,
  setManualLevel,
  setQuestDone,
  setSkillTick,
  updateProfile,
  V1_KEY,
} from './store';

const V1 = {
  version: 1,
  username: 'Zézé',
  levels: { sailing: 34, construction: 80, fishing: 76, magic: 55 },
  sailingXp: 21_000,
  goalLevel: 50,
  lookahead: 12,
  account: { regicide: true, temporossSubdues: 7 },
  done: { 'q-pandemonium': true, 'skiff-helm-3': true },
  doneActions: {},
  compact: true,
  hiscoresFetchedAt: '2026-11-01T10:00:00.000Z',
};

function fakeStorage(init: Record<string, string> = {}) {
  const data = { ...init };
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

/** The old encoder, to make real OSRSH1 codes. */
const v1Code = (s: unknown) =>
  'OSRSH1:' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s))));

beforeEach(() => resetState());

describe('new installs', () => {
  it('start with one empty profile', () => {
    const s = defaultState();
    const ids = Object.keys(s.profiles);
    expect(ids).toHaveLength(1);
    expect(s.activeProfileId).toBe(ids[0]);
    const p = s.profiles[ids[0]!]!;
    expect(p.username).toBe('');
    expect(Object.keys(p.skills)).toEqual(SKILL_IDS);
    expect(Object.values(p.skills).every((x) => x.level === 1 && x.xp === null)).toBe(true);
    expect(Object.values(p.sailing.account).some(Boolean)).toBe(false);
    expect(p.done).toEqual({});
  });
});

describe('migration from v1', () => {
  it('builds one profile from the v1 save', () => {
    const p = getActiveProfile(migrateV1(V1));
    expect(p.username).toBe('Zézé');
    expect(p.skills.sailing).toEqual({ level: 34, xp: 21_000, rank: null });
    expect(p.skills.construction!.level).toBe(80);
    expect(p.skills.fishing!.level).toBe(76);
    expect(p.skills.magic!.level).toBe(55);
    expect(p.skills.mining).toEqual({ level: 1, xp: null, rank: null });
    expect(p.goals).toEqual({ sailing: 50 });
    expect(p.done).toEqual({ sailing: { 'skiff-helm-3': true } });
    expect(p.quests).toEqual({ Pandemonium: true });
    expect(p.sailing.lookahead).toBe(12);
    expect(p.sailing.account.regicide).toBe(true);
    expect(p.sailing.account.touristTrap).toBe(false);
    expect(p.sailing.account.temporossSubdues).toBe(7);
    // The old planner's view state is not carried over.
    expect(p.sailing).not.toHaveProperty('compact');
    expect(p.sailing).not.toHaveProperty('doneActions');
    expect(p.hiscoresFetchedAt).toBe('2026-11-01T10:00:00.000Z');
  });

  it('leaves goals empty when v1 had no goal level', () => {
    expect(getActiveProfile(migrateV1({ ...V1, goalLevel: null })).goals).toEqual({});
  });

  it('runs on load when only the v1 key exists, and keeps the v1 key', () => {
    const storage = fakeStorage({ [V1_KEY]: JSON.stringify(V1) });
    const s = load(storage);
    expect(getActiveProfile(s).username).toBe('Zézé');
    expect(storage.data[V1_KEY]).toBe(JSON.stringify(V1));
    expect(JSON.parse(storage.data[KEY]!)).toEqual(s);
  });

  it('does not run when a v2 save exists', () => {
    const v2 = defaultState();
    getActiveProfile(v2).username = 'Other';
    const storage = fakeStorage({ [V1_KEY]: JSON.stringify(V1), [KEY]: JSON.stringify(v2) });
    expect(getActiveProfile(load(storage)).username).toBe('Other');
  });

  it('falls back to a fresh state on unreadable storage', () => {
    const s = load(fakeStorage({ [KEY]: '{not json' }));
    expect(Object.keys(s.profiles)).toHaveLength(1);
  });
});

describe('backup codes', () => {
  it('round-trips the whole state, including non-ASCII text', () => {
    updateProfile({ username: 'Zézé', accountType: 'IRONMAN' });
    setSkillTick('sailing', 'skiff-helm-1', true);
    addProfile({ username: 'Second' });
    const s = getState();
    const code = exportCode(s);
    expect(code.startsWith('OSRSH2:')).toBe(true);
    expect(importCode(code)).toEqual(s);
  });

  it('survives a state far larger than the argument limit of String.fromCharCode', () => {
    const s = defaultState();
    // One very long id keeps the comparison cheap while making the JSON ~400 KB.
    getActiveProfile(s).done.mining = { ['x'.repeat(400_000)]: true };
    expect(JSON.stringify(s).length).toBeGreaterThan(400_000);
    expect(importCode(exportCode(s))).toEqual(s);
  });

  it('migrates an OSRSH1 code', () => {
    const p = getActiveProfile(importCode(v1Code(V1)));
    expect(p.username).toBe('Zézé');
    expect(p.goals.sailing).toBe(50);
    expect(p.done.sailing).toEqual({ 'skiff-helm-3': true });
    expect(p.quests.Pandemonium).toBe(true);
  });

  it('rejects text that is not a code, and damaged codes', () => {
    expect(() => importCode('hello')).toThrow(/not an osrs-helper backup code/);
    expect(() => importCode('OSRSH2:%%%')).toThrow(/damaged/);
  });

  it('fills in fields missing from a partial v2 code', () => {
    const code = exportCode({
      version: 2,
      activeProfileId: 'gone',
      profiles: { a: { username: 'A' } },
    } as never);
    const s = importCode(code);
    expect(s.activeProfileId).toBe('a');
    expect(s.profiles.a!.id).toBe('a');
    expect(s.profiles.a!.skills.attack).toEqual({ level: 1, xp: null, rank: null });
    expect(s.profiles.a!.sailing.lookahead).toBe(10);
  });

  it('drops the old Sailing view state from a v2 code and keeps the rest', () => {
    const code = exportCode({
      version: 2,
      activeProfileId: 'a',
      profiles: {
        a: {
          done: { sailing: { 'skiff-helm-3': true } },
          sailing: {
            account: { regicide: true, temporossSubdues: 7 },
            lookahead: 4,
            doneActions: { x: { id: 'x' } },
            compact: true,
          },
        },
      },
    } as never);
    const p = importCode(code).profiles.a!;
    expect(p.sailing.lookahead).toBe(4);
    expect(p.sailing.account.regicide).toBe(true);
    expect(p.sailing.account.temporossSubdues).toBe(7);
    expect(Object.keys(p.sailing).sort()).toEqual(['account', 'lookahead']);
    expect(p.done.sailing).toEqual({ 'skiff-helm-3': true });
  });
});

describe('applyHiscores', () => {
  const hiscores = {
    username: 'Zeze',
    fetchedAt: '2026-12-14T12:00:00.000Z',
    skills: [
      { id: 'overall', level: 1500, xp: 90_000_000, rank: 400_000 },
      { id: 'mining', level: 70, xp: 740_000, rank: 123 },
      { id: 'sailing', level: 1, xp: 0, rank: null },
      { id: 'agility', level: 1, xp: 0, rank: null },
    ],
    activities: [{ name: 'Zulrah', score: 12, rank: 9 }, { name: 'Vorkath' }],
  };

  it('writes ranked skills, activities and the fetch time', () => {
    const id = getState().activeProfileId;
    applyHiscores(id, hiscores);
    const p = getActiveProfile();
    expect(p.username).toBe('Zeze');
    expect(p.skills.mining).toEqual({ level: 70, xp: 740_000, rank: 123 });
    expect(p.skills.overall).toEqual({ level: 1500, xp: 90_000_000, rank: 400_000 });
    expect(p.activities).toEqual([
      { name: 'Zulrah', score: 12, rank: 9 },
      { name: 'Vorkath', score: null, rank: null },
    ]);
    expect(p.hiscoresFetchedAt).toBe('2026-12-14T12:00:00.000Z');
  });

  it('keeps a manually typed level when the Hiscores row is unranked', () => {
    setManualLevel('sailing', 34);
    const unranked = applyHiscores(getState().activeProfileId, hiscores);
    expect(getActiveProfile().skills.sailing).toEqual({
      level: 34,
      xp: null,
      rank: null,
      manual: true,
    });
    expect(getActiveProfile().skills.agility).toEqual({ level: 1, xp: null, rank: null });
    expect(unranked).toEqual(['sailing', 'agility']);
  });

  it('replaces a manual level once the skill is ranked', () => {
    setManualLevel('mining', 60);
    applyHiscores(getState().activeProfileId, hiscores);
    expect(getActiveProfile().skills.mining).toEqual({ level: 70, xp: 740_000, rank: 123 });
  });

  it('targets the given profile, not the active one', () => {
    const first = getState().activeProfileId;
    addProfile();
    applyHiscores(first, hiscores);
    expect(getActiveProfile().skills.mining!.level).toBe(1);
    expect(getState().profiles[first]!.skills.mining!.level).toBe(70);
  });
});

describe('profiles', () => {
  it('adds a profile and makes it active', () => {
    const first = getState().activeProfileId;
    const id = addProfile({ username: 'Iron Zeze', accountType: 'IRONMAN' });
    expect(id).not.toBe(first);
    expect(getState().activeProfileId).toBe(id);
    expect(Object.keys(getState().profiles)).toEqual([first, id]);
    expect(getActiveProfile()).toMatchObject({ id, username: 'Iron Zeze', accountType: 'IRONMAN' });
  });

  it('never removes the last profile', () => {
    const only = getState().activeProfileId;
    expect(removeProfile(only)).toBe(false);
    expect(Object.keys(getState().profiles)).toEqual([only]);
  });

  it('removes a profile and moves the active one if needed', () => {
    const first = getState().activeProfileId;
    const second = addProfile();
    expect(removeProfile(second)).toBe(true);
    expect(getState().activeProfileId).toBe(first);
    expect(Object.keys(getState().profiles)).toEqual([first]);
    expect(removeProfile('missing')).toBe(false);
  });

  it('switches the active profile and ignores unknown ids', () => {
    const first = getState().activeProfileId;
    addProfile();
    setActiveProfile(first);
    expect(getState().activeProfileId).toBe(first);
    setActiveProfile('missing');
    expect(getState().activeProfileId).toBe(first);
  });

  it('keeps ticks per profile and per skill', () => {
    const first = getState().activeProfileId;
    setSkillTick('sailing', 'skiff-helm-3', true);
    setSkillTick('mining', 'iron', true);
    setQuestDone("Cook's Assistant", true);
    setDiaryDone('ardougne-hard', true);
    addProfile();
    expect(getActiveProfile().done).toEqual({});
    setActiveProfile(first);
    setSkillTick('mining', 'iron', false);
    expect(getActiveProfile().done).toEqual({ sailing: { 'skiff-helm-3': true }, mining: {} });
    expect(getActiveProfile().quests).toEqual({ "Cook's Assistant": true });
    expect(getActiveProfile().diaries).toEqual({ 'ardougne-hard': true });
    setQuestDone("Cook's Assistant", false);
    expect(getActiveProfile().quests).toEqual({});
  });
});

describe('Bot watch watchlist', () => {
  it('loads older saves with an empty list and drops malformed entries', () => {
    const s = defaultState();
    const id = s.activeProfileId;
    const raw = JSON.parse(JSON.stringify(s)) as {
      profiles: Record<string, { watchlist?: unknown }>;
    };
    delete raw.profiles[id]!.watchlist;
    expect(normalize(raw).profiles[id]!.watchlist).toEqual([]);
    raw.profiles[id]!.watchlist = [
      { kind: 'NPC', id: 'Green dragon', name: 'Green dragon' },
      { kind: 'BOSS', id: 'Zulrah', name: 'Zulrah' },
      { kind: 'NPC', id: 'Green dragon', name: 'Green dragon' },
      { kind: 'ACTIVITY', id: '', name: 'x' },
      null,
    ];
    expect(normalize(raw).profiles[id]!.watchlist).toEqual([
      { kind: 'NPC', id: 'Green dragon', name: 'Green dragon' },
    ]);
  });

  it('stars and unstars per profile, keyed by kind and id', () => {
    const chin = {
      kind: 'ACTIVITY' as const,
      id: 'Black chinchompa (Hunter)',
      name: 'Black chinchompa (Hunter)',
    };
    setWatched(chin, true);
    setWatched(chin, true);
    setWatched({ kind: 'NPC', id: 'Black chinchompa (Hunter)', name: 'x' }, true);
    expect(getActiveProfile().watchlist).toHaveLength(2);
    expect(isWatched(getActiveProfile(), 'ACTIVITY', chin.id)).toBe(true);
    setWatched(chin, false);
    expect(isWatched(getActiveProfile(), 'ACTIVITY', chin.id)).toBe(false);
    expect(isWatched(getActiveProfile(), 'NPC', chin.id)).toBe(true);
    const first = getState().activeProfileId;
    addProfile();
    expect(getActiveProfile().watchlist).toEqual([]);
    setActiveProfile(first);
  });
});

describe('What next: run timers and strategy', () => {
  const HERB = {
    startedAt: '2026-12-15T10:00:00.000Z',
    option: 'ranarr',
    readyAt: '2026-12-15T11:20:00.000Z',
    label: 'Herb run (Ranarr)',
  };

  it('loads a save from before the fields existed, and drops malformed timers', () => {
    const s = defaultState();
    const id = s.activeProfileId;
    const raw = JSON.parse(JSON.stringify(s)) as {
      profiles: Record<string, { runs?: unknown; whatNext?: unknown }>;
    };
    delete raw.profiles[id]!.runs;
    delete raw.profiles[id]!.whatNext;
    expect(normalize(raw).profiles[id]).toMatchObject({
      runs: {},
      whatNext: { strategy: 'goals', tick: false },
    });
    raw.profiles[id]!.runs = {
      herb: HERB,
      tree: { ...HERB, startedAt: 'not a date' },
      hops: { ...HERB, readyAt: undefined },
      birdhouse: { option: 'yew' },
      bush: null,
    };
    raw.profiles[id]!.whatNext = { strategy: 'fastest' };
    const p = normalize(raw).profiles[id]!;
    expect(p.runs).toEqual({ herb: HERB });
    expect(p.whatNext).toEqual({ strategy: 'goals', tick: false });
    // A save from before the tick toggle keeps its strategy and reads the toggle as off.
    raw.profiles[id]!.whatNext = { strategy: 'xphr' };
    expect(normalize(raw).profiles[id]!.whatNext).toEqual({ strategy: 'xphr', tick: false });
    raw.profiles[id]!.whatNext = { strategy: 'xphr', tick: 'yes' };
    expect(normalize(raw).profiles[id]!.whatNext).toEqual({ strategy: 'xphr', tick: false });
  });

  it('starts, restarts and clears timers per profile, and survives a backup code', () => {
    const ranarr = { id: 'ranarr', minutes: 80, label: 'Herb run (Ranarr)' };
    startRun('herb', ranarr, new Date('2026-12-15T09:00:00.000Z'));
    startRun('herb', ranarr, new Date('2026-12-15T10:00:00.000Z'));
    startRun(
      'birdhouse',
      { id: 'yew', minutes: 50, label: 'Bird house run' },
      new Date('2026-12-15T12:05:00.000Z'),
    );
    expect(getActiveProfile().runs).toEqual({
      herb: HERB,
      birdhouse: {
        startedAt: '2026-12-15T12:05:00.000Z',
        option: 'yew',
        readyAt: '2026-12-15T12:55:00.000Z',
        label: 'Bird house run',
      },
    });
    setWhatNextTick(true);
    setWhatNextStrategy('milestone');
    const restored = importCode(exportCode());
    expect(restored.profiles[restored.activeProfileId]).toMatchObject({
      runs: { herb: HERB },
      whatNext: { strategy: 'milestone', tick: true },
    });
    clearRun('herb');
    expect(Object.keys(getActiveProfile().runs!)).toEqual(['birdhouse']);
    const first = getState().activeProfileId;
    addProfile();
    expect(getActiveProfile().runs).toEqual({});
    setActiveProfile(first);
  });
});

describe('recently viewed items', () => {
  it('loads a save from before the field existed with an empty list', () => {
    const old = JSON.parse(JSON.stringify(defaultState())) as ReturnType<typeof defaultState>;
    const id = old.activeProfileId;
    delete old.profiles[id]!.recentItems;
    expect(normalize(old).profiles[id]!.recentItems).toEqual([]);
    expect(load(fakeStorage({ [KEY]: JSON.stringify(old) })).profiles[id]!.recentItems).toEqual([]);
  });

  it('drops malformed and duplicate entries when loading', () => {
    const s = defaultState();
    const id = s.activeProfileId;
    const raw = JSON.parse(JSON.stringify(s)) as {
      profiles: Record<string, { recentItems: unknown }>;
    };
    raw.profiles[id]!.recentItems = [
      { id: 4151, name: 'Abyssal whip' },
      { id: '2', name: 'Cannonball' },
      null,
      { id: 4151, name: 'Abyssal whip' },
      { id: 561 },
    ];
    expect(normalize(raw).profiles[id]!.recentItems).toEqual([{ id: 4151, name: 'Abyssal whip' }]);
  });

  it('keeps the newest first, without duplicates, capped, per profile', () => {
    addRecentItem({ id: 1, name: 'One' });
    addRecentItem({ id: 2, name: 'Two' });
    addRecentItem({ id: 1, name: 'One' });
    expect(getActiveProfile().recentItems).toEqual([
      { id: 1, name: 'One' },
      { id: 2, name: 'Two' },
    ]);
    for (let i = 10; i < 10 + MAX_RECENT_ITEMS + 3; i++)
      addRecentItem({ id: i, name: `Item ${i}` });
    const list = getActiveProfile().recentItems!;
    expect(list).toHaveLength(MAX_RECENT_ITEMS);
    expect(list[0]).toEqual({
      id: 10 + MAX_RECENT_ITEMS + 2,
      name: `Item ${10 + MAX_RECENT_ITEMS + 2}`,
    });
    const first = getState().activeProfileId;
    addProfile();
    expect(getActiveProfile().recentItems).toEqual([]);
    setActiveProfile(first);
    clearRecentItems();
    expect(getActiveProfile().recentItems).toEqual([]);
  });
});

describe('v1 Sailing quest ticks', () => {
  it('moves q-* ticks to the shared quest list and keeps other Sailing ticks', () => {
    const s = migrateV1({ done: { 'q-prying': true, 'skiff-helm-3': true } });
    const p = s.profiles[s.activeProfileId]!;
    expect(p.quests['Prying Times']).toBe(true);
    expect(p.done.sailing).toEqual({ 'skiff-helm-3': true });
  });

  it('also lifts them from an already-migrated v2 save', () => {
    const base = migrateV1({});
    const id = base.activeProfileId;
    const raw = JSON.parse(JSON.stringify(base));
    raw.profiles[id].done.sailing = { 'q-crab': true };
    const p = normalize(raw).profiles[id]!;
    expect(p.quests['Crab Quest']).toBe(true);
    expect(p.done.sailing).toEqual({});
  });
});

describe('changing who a profile is', () => {
  const fetched = {
    username: 'Alice',
    accountType: 'MAIN' as const,
    fetchedAt: '2026-12-15T00:00:00.000Z',
    skills: [{ id: 'mining', level: 71, xp: 885363, rank: 5 }],
    activities: [{ name: 'Zulrah', score: 10, rank: 3 }],
  };

  it('forgets fetched levels when the username changes, but keeps typed ones', () => {
    resetState();
    const id = getState().activeProfileId;
    applyHiscores(id, fetched);
    setManualLevel('fishing', 50);
    updateProfile({ username: 'Bob' });
    const p = getActiveProfile();
    expect(p.skills.mining).toEqual({ level: 1, xp: null, rank: null });
    expect(p.skills.fishing?.level).toBe(50);
    expect(p.activities).toEqual([]);
    expect(p.hiscoresFetchedAt).toBeNull();
  });

  it('keeps them when only the spelling of the same name changes', () => {
    resetState();
    const id = getState().activeProfileId;
    applyHiscores(id, { ...fetched, username: 'Frito Lay' });
    updateProfile({ username: 'frito_lay' });
    expect(getActiveProfile().skills.mining?.xp).toBe(885363);
  });
});
