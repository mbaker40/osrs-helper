/** Crewmates you can recruit (OSRS Wiki, Dec 2026). */

export interface CrewDef {
  id: string;
  name: string;
  level: number;
  stats: string;
  location: string;
  /** Account keys that must be true, with labels. */
  needs: [string, string][];
  /** Minimum Tempoross subdues, if any. */
  tempoross?: number;
}

export const CREW: CrewDef[] = [
  {
    id: 'jobless',
    name: 'Jobless Jim',
    level: 40,
    stats: '2/1/3',
    location: 'Rusty Anchor Inn, Port Sarim',
    needs: [],
  },
  {
    id: 'siad',
    name: 'Ex-Captain Siad',
    level: 50,
    stats: '3/2/3',
    location: 'Desert Mining Camp, upstairs',
    needs: [['touristTrap', 'The Tourist Trap']],
  },
  {
    id: 'ada',
    name: 'Adventurer Ada',
    level: 55,
    stats: '3/2/1',
    location: 'The Pandemonium, near the bar',
    needs: [],
  },
  {
    id: 'jenkins',
    name: 'Cabin Boy Jenkins',
    level: 60,
    stats: '2/2/4',
    location: 'Wreck on Crandor, through the dungeon (wear a ghostspeak amulet)',
    needs: [
      ['dragonSlayerI', 'Dragon Slayer I'],
      ['restlessGhost', 'The Restless Ghost'],
    ],
  },
  {
    id: 'olga',
    name: 'Oarswoman Olga',
    level: 65,
    stats: '2/4/2',
    location: 'Burgh de Rott, west dock',
    needs: [['inAidOfTheMyreque', 'In Aid of the Myreque']],
  },
  {
    id: 'jittery',
    name: 'Jittery Jim',
    level: 70,
    stats: '1/4/1',
    location: 'Port Khazard, building with the anvil',
    needs: [],
  },
  {
    id: 'zarah',
    name: 'Bosun Zarah',
    level: 80,
    stats: '3/3/2',
    location: 'Etceteria, south dock',
    needs: [
      ['royalTrouble', 'Royal Trouble'],
      ['hardFremennikDiary', 'Hard Fremennik Diary'],
    ],
  },
  {
    id: 'jolly',
    name: 'Jolly Jim',
    level: 85,
    stats: '1/1/4',
    location: "Dead Man's Chest, Brimhaven",
    needs: [],
  },
  {
    id: 'virginia',
    name: 'Spotter Virginia',
    level: 90,
    stats: '4/2/2',
    location: 'Ruins of Unkah, east of the fishing shop',
    needs: [],
    tempoross: 100,
  },
  {
    id: 'jakob',
    name: 'Sailor Jakob',
    level: 95,
    stats: '4/1/1',
    location: 'Catherby dock',
    needs: [],
  },
];
