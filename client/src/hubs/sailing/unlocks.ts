import type { AccountInput } from '../../gql/graphql';
import {
  setDiaryDone,
  setQuestDone,
  updateProfile,
  type Account,
  type Profile,
} from '../../state/store';

type FlagKey = Exclude<keyof Account, 'temporossSubdues'>;

export interface Unlock {
  /** The key the old Sailing planner saved this answer under (`profile.sailing.account`). */
  key: FlagKey;
  label: string;
  /** Where the tick lives now: a quest name in `profile.quests` or a tier id in `profile.diaries`. */
  source: { quest: string } | { diary: string };
  /** What it opens up in Sailing. */
  unlocks: string;
  /** True when the server's crew list reads it (GraphQL AccountInput). */
  crew: boolean;
}

const quest = (
  key: FlagKey,
  name: string,
  unlocks: string,
  crew = false,
  label: string = name,
): Unlock => ({ key, label, source: { quest: name }, unlocks, crew });

/** Quests and diaries outside Sailing that gate Sailing content, crew first. */
export const UNLOCKS: readonly Unlock[] = [
  quest('touristTrap', 'The Tourist Trap', 'Ex-Captain Siad (50)', true),
  quest('dragonSlayerI', 'Dragon Slayer I', 'Cabin Boy Jenkins (60)', true),
  quest('restlessGhost', 'The Restless Ghost', 'Cabin Boy Jenkins (60)', true),
  quest('inAidOfTheMyreque', 'In Aid of the Myreque', 'Oarswoman Olga (65)', true),
  quest('royalTrouble', 'Royal Trouble', 'Bosun Zarah (80), Etceteria couriers (65)', true),
  {
    key: 'hardFremennikDiary',
    label: 'Hard Fremennik Diary',
    source: { diary: 'fremennik-hard' },
    unlocks: 'Bosun Zarah (80)',
    crew: true,
  },
  quest(
    'rfdPiratePete',
    'Recipe for Disaster/Freeing Pirate Pete',
    'Diving charting (38)',
    false,
    'Recipe for Disaster: Freeing Pirate Pete',
  ),
  quest('corsairCurse', 'The Corsair Curse', 'Corsair Cove dock (40)'),
  quest('animalMagnetism', 'Animal Magnetism', 'Ballistic attractor (50)'),
  quest('childrenOfTheSun', 'Children of the Sun', 'Civitas illa Fortis and Aldarin docks'),
  quest('fremennikTrials', 'The Fremennik Trials', 'Rellekka couriers (62)'),
  quest('fremennikExiles', 'The Fremennik Exiles', 'The Graveyard quest (65)'),
  quest('songOfTheElves', 'Song of the Elves', 'Prifddinas couriers (70)'),
  quest('regicide', 'Regicide', 'The Gwenith Glide (72)'),
  quest('swanSong', 'Swan Song', 'Piscatoris dock (75)'),
  quest('lunarDiplomacy', 'Lunar Diplomacy', 'Lunar Isle couriers (76)'),
  quest('makingFriendsWithMyArm', 'Making Friends with My Arm', 'Weiss dock (80)'),
];

/** Spotter Virginia (90) needs this many Tempoross subdues. */
export const TEMPOROSS_NEEDED = 100;
const TEMPOROSS_ACTIVITY = 'Tempoross';

/**
 * Whether an unlock is done: its tick in the shared quest or diary list, or the answer the old
 * Sailing planner saved (so nobody is asked again for what they already answered).
 */
export function unlockDone(profile: Profile, unlock: Unlock): boolean {
  const ticked =
    'quest' in unlock.source
      ? profile.quests[unlock.source.quest]
      : profile.diaries[unlock.source.diary];
  return !!ticked || !!profile.sailing.account[unlock.key];
}

/** Tempoross subdues from the last Hiscores fetch, or null when the Hiscores did not list them. */
export function temporossFromHiscores(profile: Profile): number | null {
  return profile.activities.find((a) => a.name === TEMPOROSS_ACTIVITY)?.score ?? null;
}

/** The larger of the Hiscores count and the typed count: neither can overstate the real one. */
export function temporossSubdues(profile: Profile): number {
  return Math.max(temporossFromHiscores(profile) ?? 0, profile.sailing.account.temporossSubdues);
}

/** The GraphQL `AccountInput`: just the unlocks the crew list reads. */
export function planAccount(profile: Profile): AccountInput {
  const out: Record<string, boolean | number> = { temporossSubdues: temporossSubdues(profile) };
  for (const u of UNLOCKS) if (u.crew) out[u.key] = unlockDone(profile, u);
  return out;
}

/**
 * Ticks or unticks an unlock in the shared quest or diary list. Unticking also clears the old
 * planner's saved answer, which would otherwise keep it done.
 */
export function setUnlock(unlock: Unlock, on: boolean) {
  if ('quest' in unlock.source) setQuestDone(unlock.source.quest, on);
  else setDiaryDone(unlock.source.diary, on);
  if (!on) {
    updateProfile((p) =>
      p.sailing.account[unlock.key]
        ? { sailing: { ...p.sailing, account: { ...p.sailing.account, [unlock.key]: false } } }
        : {},
    );
  }
}

export function setTemporossSubdues(count: number) {
  updateProfile((p) => ({
    sailing: {
      ...p.sailing,
      account: { ...p.sailing.account, temporossSubdues: Math.max(0, Math.floor(count) || 0) },
    },
  }));
}
