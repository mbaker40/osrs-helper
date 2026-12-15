/** Standard OSRS experience table: XP needed to reach each level, 1–99. */
const TABLE: number[] = (() => {
  const t = [0, 0];
  let points = 0;
  for (let lvl = 1; lvl < 99; lvl++) {
    points += Math.floor(lvl + 300 * 2 ** (lvl / 7));
    t.push(Math.floor(points / 4));
  }
  return t;
})();

export const xpForLevel = (level: number): number =>
  TABLE[Math.max(1, Math.min(99, Math.floor(level)))]!;

export const levelForXp = (xp: number): number => {
  let lvl = 1;
  while (lvl < 99 && TABLE[lvl + 1]! <= xp) lvl++;
  return lvl;
};
