/** Pyramid Plunder sums: XP per room, and which rooms to loot at a level. */

export interface RoomLike {
  room: number;
  level: number;
  urns: number;
  urnXp: number;
  chestXp: number;
}

/** The sceptre's tick in saved progress. Never change it. */
export const plunderTickId = (id: string) => `pyramid-plunder-${id}`;

/**
 * Thieving XP for the spear trap, every urn and the golden chest. Doors are left out: how many
 * you open depends on luck.
 */
export const fullRoomXp = (r: RoomLike, spearTrapXp: number) =>
  spearTrapXp + r.urns * r.urnXp + r.chestXp;

/** The last room the level opens. Null when the level is unknown or below the first room. */
export function lastRoom<T extends RoomLike>(rooms: readonly T[], level: number | null): T | null {
  if (level == null) return null;
  return rooms.reduce<T | null>(
    (best, r) => (r.level <= level && (!best || r.room > best.room) ? r : best),
    null,
  );
}

export interface LootPlan {
  /** Rooms whose urns are worth searching: the last two you can enter. */
  urnRooms: number[];
  /** Rooms whose golden chest is worth opening. */
  chestRooms: number[];
}

/**
 * The Wiki's advice for XP: urns in the last and second to last room, and golden chests from
 * room 4 on. Below room 4 that leaves none, and the Wiki says to open the earlier ones.
 */
export function lootPlan(
  rooms: readonly RoomLike[],
  level: number | null,
  chestsFromRoom: number,
): LootPlan | null {
  const last = lastRoom(rooms, level)?.room;
  if (last == null) return null;
  const open = rooms.map((r) => r.room).filter((r) => r <= last);
  return {
    urnRooms: open.slice(-2),
    chestRooms: last >= chestsFromRoom ? open.filter((r) => r >= chestsFromRoom) : open,
  };
}

/** "room 3", "rooms 4 and 5" or "rooms 4 to 8". */
export function roomList(rooms: readonly number[]): string {
  if (rooms.length === 0) return 'no rooms';
  if (rooms.length === 1) return `room ${rooms[0]}`;
  return rooms.length === 2
    ? `rooms ${rooms[0]} and ${rooms[1]}`
    : `rooms ${rooms[0]} to ${rooms[rooms.length - 1]}`;
}

export const runOddsAt = <T extends { levelFrom: number; levelTo: number }>(
  runs: readonly T[],
  level: number | null,
): T | null =>
  (level != null && runs.find((r) => level >= r.levelFrom && level <= r.levelTo)) || null;
