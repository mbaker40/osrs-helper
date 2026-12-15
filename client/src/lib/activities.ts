export type ActivityGroup = 'Bosses' | 'Clues' | 'Minigames & other';
export const ACTIVITY_GROUPS: ActivityGroup[] = ['Bosses', 'Clues', 'Minigames & other'];

/**
 * The Hiscores list activities by name only. Clue rows start with "Clue Scrolls"; the handful of
 * point, rank and minigame rows are matched by name; everything else is a boss kill count. A
 * minigame added to the Hiscores later would show under Bosses until it is added here.
 */
const OTHER =
  /^(League Points|Deadman Points|Bounty Hunter|LMS|PvP Arena|Soul Wars Zeal|Rifts closed|Colosseum Glory|Collections Logged|Grid Points)/i;

export function activityGroup(name: string): ActivityGroup {
  if (/^Clue Scrolls/i.test(name)) return 'Clues';
  return OTHER.test(name) ? 'Minigames & other' : 'Bosses';
}
