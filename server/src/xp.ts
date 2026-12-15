/** XP is capped at 200M in every skill. */
export const MAX_XP = 200_000_000;
export const MAX_LEVEL = 99;
export const MAX_VIRTUAL_LEVEL = 126;

/** Standard OSRS experience table: XP needed to reach each level, 1–126 (100+ are virtual). */
const TABLE: number[] = (() => {
  const t = [0, 0];
  let points = 0;
  for (let lvl = 1; lvl < MAX_VIRTUAL_LEVEL; lvl++) {
    points += Math.floor(lvl + 300 * 2 ** (lvl / 7));
    t.push(Math.floor(points / 4));
  }
  return t;
})();

export interface LevelOptions {
  /** Count virtual levels 100–126 instead of stopping at 99. */
  virtual?: boolean;
}

const cap = (o?: LevelOptions) => (o?.virtual ? MAX_VIRTUAL_LEVEL : MAX_LEVEL);

/** XP needed to reach a level. Levels above 99 need `{ virtual: true }`, else they clamp to 99. */
export const xpForLevel = (level: number, options?: LevelOptions): number =>
  TABLE[Math.max(1, Math.min(cap(options), Math.floor(level) || 1))]!;

export const levelForXp = (xp: number, options?: LevelOptions): number => {
  const max = cap(options);
  const capped = Math.min(xp, MAX_XP);
  let lvl = 1;
  while (lvl < max && TABLE[lvl + 1]! <= capped) lvl++;
  return lvl;
};
