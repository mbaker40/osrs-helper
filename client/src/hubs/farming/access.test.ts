import { describe, expect, it } from 'vitest';
import { both, checkReqs, NO_REQS, patchAccess, reqWords, USABLE, type Player } from './access';

const player = (over: Partial<Player> = {}): Player => ({
  levelOf: () => 60,
  quests: {},
  diaries: {},
  ...over,
});

describe('checkReqs', () => {
  it('is usable with nothing to check', () => {
    expect(checkReqs(NO_REQS, player())).toEqual(USABLE);
  });

  it('locks on a known level that is too low, and only checks an unknown one', () => {
    const reqs = { ...NO_REQS, skills: [{ skill: 'farming', level: 65 }] };
    expect(checkReqs(reqs, player())).toEqual({ kind: 'locked', needs: ['Farming 65'] });
    expect(checkReqs(reqs, player({ levelOf: () => null }))).toEqual({
      kind: 'unknown',
      checks: ['Farming 65'],
    });
  });

  it('reads the quest and diary ticks', () => {
    const reqs = {
      ...NO_REQS,
      quests: [{ name: 'Priest in Peril', partial: false }],
      diaries: [{ id: 'morytania-elite', name: 'Elite Morytania Diary' }],
    };
    expect(checkReqs(reqs, player())).toEqual({
      kind: 'locked',
      needs: ['Priest in Peril', 'Elite Morytania Diary'],
    });
    expect(
      checkReqs(
        reqs,
        player({ quests: { 'Priest in Peril': true }, diaries: { 'morytania-elite': true } }),
      ),
    ).toEqual(USABLE);
  });

  it('cannot tell whether an unticked quest is part done', () => {
    const reqs = { ...NO_REQS, quests: [{ name: "Mourning's End Part I", partial: true }] };
    expect(checkReqs(reqs, player()).kind).toBe('unknown');
    expect(checkReqs(reqs, player({ quests: { "Mourning's End Part I": true } }))).toEqual(USABLE);
  });
});

describe('both and patchAccess', () => {
  it('a locked half wins over an unknown one', () => {
    expect(both({ kind: 'unknown', checks: ['a'] }, { kind: 'locked', needs: ['b'] })).toEqual({
      kind: 'locked',
      needs: ['b'],
    });
    expect(both(USABLE, { kind: 'unknown', checks: ['a'] }).kind).toBe('unknown');
  });

  it('counts the level of the cheapest crop as a requirement', () => {
    expect(patchAccess({ requirements: NO_REQS, plantLevel: 83 }, player())).toEqual({
      kind: 'locked',
      needs: ['Farming 83'],
    });
  });

  it('puts requirements in words', () => {
    expect(
      reqWords({
        skills: [{ skill: 'sailing', level: 51 }],
        quests: [{ name: 'Troubled Tortugans', partial: true }],
        diaries: [],
        other: ['Visit Kourend at least once'],
      }),
    ).toEqual([
      'Sailing 51',
      'Troubled Tortugans (started or part done)',
      'Visit Kourend at least once',
    ]);
  });
});
