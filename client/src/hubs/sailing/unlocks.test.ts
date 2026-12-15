import { beforeEach, describe, expect, it } from 'vitest';
import {
  getActiveProfile,
  migrateV1,
  resetState,
  setDiaryDone,
  setQuestDone,
  updateProfile,
} from '../../state/store';
import { levelKnown, planInput } from './planInput';
import {
  planAccount,
  setTemporossSubdues,
  setUnlock,
  temporossSubdues,
  unlockDone,
  UNLOCKS,
  type Unlock,
} from './unlocks';

const unlock = (key: string): Unlock => UNLOCKS.find((u) => u.key === key)!;
const profile = () => getActiveProfile();

beforeEach(() => resetState());

describe('UNLOCKS', () => {
  it('has one entry per old account flag', () => {
    const flags = Object.keys(profile().sailing.account).filter((k) => k !== 'temporossSubdues');
    expect(UNLOCKS.map((u) => u.key).sort()).toEqual(flags.sort());
  });
});

describe('deriving unlocks from quest and diary ticks', () => {
  it('starts with nothing unlocked', () => {
    expect(UNLOCKS.some((u) => unlockDone(profile(), u))).toBe(false);
    expect(planAccount(profile())).toEqual({
      touristTrap: false,
      dragonSlayerI: false,
      restlessGhost: false,
      inAidOfTheMyreque: false,
      royalTrouble: false,
      hardFremennikDiary: false,
      temporossSubdues: 0,
    });
  });

  it('reads a quest from the shared quest ticks', () => {
    setQuestDone('Dragon Slayer I', true);
    expect(unlockDone(profile(), unlock('dragonSlayerI'))).toBe(true);
    expect(unlockDone(profile(), unlock('restlessGhost'))).toBe(false);
    expect(planAccount(profile()).dragonSlayerI).toBe(true);
    setQuestDone('Dragon Slayer I', false);
    expect(planAccount(profile()).dragonSlayerI).toBe(false);
  });

  it('reads the Recipe for Disaster subquest by its quest-list name', () => {
    setQuestDone('Recipe for Disaster/Freeing Pirate Pete', true);
    expect(unlockDone(profile(), unlock('rfdPiratePete'))).toBe(true);
  });

  it('reads the Hard Fremennik Diary from the diary ticks', () => {
    setDiaryDone('fremennik-hard', true);
    expect(planAccount(profile()).hardFremennikDiary).toBe(true);
  });

  it('sends the server only the unlocks its crew list reads', () => {
    setQuestDone('Regicide', true);
    expect(unlockDone(profile(), unlock('regicide'))).toBe(true);
    expect(planAccount(profile())).not.toHaveProperty('regicide');
  });

  it('still counts an answer saved by the old planner', () => {
    const migrated = getActiveProfile(
      migrateV1({ account: { touristTrap: true, temporossSubdues: 120 } }),
    );
    expect(migrated.quests).toEqual({});
    expect(unlockDone(migrated, unlock('touristTrap'))).toBe(true);
    expect(planAccount(migrated)).toMatchObject({ touristTrap: true, temporossSubdues: 120 });
  });
});

describe('setUnlock', () => {
  it('ticks the shared quest, not a Sailing-only flag', () => {
    setUnlock(unlock('touristTrap'), true);
    expect(profile().quests).toEqual({ 'The Tourist Trap': true });
    expect(profile().sailing.account.touristTrap).toBe(false);
  });

  it('ticks the shared diary tier', () => {
    setUnlock(unlock('hardFremennikDiary'), true);
    expect(profile().diaries).toEqual({ 'fremennik-hard': true });
  });

  it('unticking clears both the shared tick and an old saved answer', () => {
    updateProfile((p) => ({
      quests: { Regicide: true },
      sailing: { ...p.sailing, account: { ...p.sailing.account, regicide: true } },
    }));
    setUnlock(unlock('regicide'), false);
    expect(profile().quests).toEqual({});
    expect(profile().sailing.account.regicide).toBe(false);
    expect(unlockDone(profile(), unlock('regicide'))).toBe(false);
  });
});

describe('Tempoross subdues', () => {
  it('uses the typed count when the Hiscores have none', () => {
    setTemporossSubdues(42);
    expect(temporossSubdues(profile())).toBe(42);
    setTemporossSubdues(-5);
    expect(temporossSubdues(profile())).toBe(0);
  });

  it('uses the Hiscores count when it is higher', () => {
    setTemporossSubdues(42);
    updateProfile({ activities: [{ name: 'Tempoross', score: 130, rank: 9 }] });
    expect(planAccount(profile()).temporossSubdues).toBe(130);
    updateProfile({ activities: [{ name: 'Tempoross', score: null, rank: null }] });
    expect(planAccount(profile()).temporossSubdues).toBe(42);
  });
});

describe('planInput', () => {
  it('sends levels, sorted ticks, the account and the lookahead', () => {
    updateProfile((p) => ({
      skills: {
        ...p.skills,
        sailing: { level: 34, xp: 21_000, rank: 5 },
        construction: { level: 80, xp: null, rank: null, manual: true },
      },
      done: { sailing: { 'skiff-helm-1': true, 'crew-jobless': true } },
      sailing: { ...p.sailing, lookahead: 7 },
    }));
    expect(planInput(profile())).toEqual({
      sailing: 34,
      construction: 80,
      done: ['crew-jobless', 'skiff-helm-1'],
      account: planAccount(profile()),
      lookahead: 7,
    });
  });
});

describe('levelKnown', () => {
  it('is false for the placeholder level 1 and true once fetched or typed', () => {
    expect(levelKnown(profile(), 'construction')).toBe(false);
    updateProfile((p) => ({
      skills: { ...p.skills, construction: { level: 1, xp: 0, rank: 900_000 } },
    }));
    expect(levelKnown(profile(), 'construction')).toBe(true);
    updateProfile((p) => ({
      skills: { ...p.skills, construction: { level: 1, xp: null, rank: null, manual: true } },
    }));
    expect(levelKnown(profile(), 'construction')).toBe(true);
    // A v1 save kept levels without saying where they came from.
    updateProfile((p) => ({
      skills: { ...p.skills, construction: { level: 80, xp: null, rank: null } },
    }));
    expect(levelKnown(profile(), 'construction')).toBe(true);
  });
});
