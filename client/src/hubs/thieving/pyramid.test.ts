import { describe, expect, it } from 'vitest';
import { fullRoomXp, lastRoom, lootPlan, plunderTickId, roomList, runOddsAt } from './pyramid';

// Levels and XP from the Wiki's Pyramid Plunder page.
const rooms = [
  [60, 40],
  [90, 60],
  [150, 100],
  [215, 140],
  [300, 200],
  [450, 300],
  [675, 450],
  [825, 550],
].map(([urnXp, chestXp], i) => ({
  room: i + 1,
  level: 21 + i * 10,
  urns: i === 2 ? 12 : 13,
  urnXp: urnXp!,
  chestXp: chestXp!,
}));

describe('Pyramid Plunder', () => {
  it('adds up a full room', () => {
    expect(fullRoomXp(rooms[0]!, 10)).toBe(10 + 13 * 60 + 40);
    expect(fullRoomXp(rooms[2]!, 10)).toBe(10 + 12 * 150 + 100);
  });
  it('finds the last room a level opens', () => {
    expect(lastRoom(rooms, 20)).toBeNull();
    expect(lastRoom(rooms, null)).toBeNull();
    expect(lastRoom(rooms, 70)?.room).toBe(5);
    expect(lastRoom(rooms, 99)?.room).toBe(8);
  });
  it('plans the last two rooms of urns and the chests from room 4', () => {
    expect(lootPlan(rooms, 91, 4)).toEqual({ urnRooms: [7, 8], chestRooms: [4, 5, 6, 7, 8] });
    expect(lootPlan(rooms, 51, 4)).toEqual({ urnRooms: [3, 4], chestRooms: [4] });
    expect(lootPlan(rooms, 41, 4)).toEqual({ urnRooms: [2, 3], chestRooms: [1, 2, 3] });
    expect(lootPlan(rooms, 21, 4)).toEqual({ urnRooms: [1], chestRooms: [1] });
    expect(lootPlan(rooms, null, 4)).toBeNull();
  });
  it('names rooms', () => {
    expect([roomList([4]), roomList([7, 8]), roomList([4, 5, 6])]).toEqual([
      'room 4',
      'rooms 7 and 8',
      'rooms 4 to 6',
    ]);
  });
  it('finds the run odds for a level', () => {
    const runs = [
      { levelFrom: 21, levelTo: 30 },
      { levelFrom: 31, levelTo: 40 },
    ];
    expect(runOddsAt(runs, 31)).toBe(runs[1]);
    expect(runOddsAt(runs, 20)).toBeNull();
    expect(runOddsAt(runs, null)).toBeNull();
  });
  it('keeps the shipped tick id', () => {
    expect(plunderTickId('pharaohs-sceptre')).toBe('pyramid-plunder-pharaohs-sceptre');
  });
});
