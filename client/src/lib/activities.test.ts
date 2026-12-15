import { describe, expect, it } from 'vitest';
import { activityGroup } from './activities';

describe('activityGroup', () => {
  it('groups Hiscores activity names', () => {
    expect(activityGroup('Clue Scrolls (all)')).toBe('Clues');
    expect(activityGroup('Clue Scrolls (master)')).toBe('Clues');
    expect(activityGroup('Bounty Hunter - Rogue')).toBe('Minigames & other');
    expect(activityGroup('LMS - Rank')).toBe('Minigames & other');
    expect(activityGroup('Collections Logged')).toBe('Minigames & other');
    expect(activityGroup('Abyssal Sire')).toBe('Bosses');
    expect(activityGroup('Zulrah')).toBe('Bosses');
  });
});
