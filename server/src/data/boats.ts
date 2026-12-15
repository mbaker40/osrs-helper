import type { BoatType } from './parts.js';

export interface BoatDef {
  id: string;
  from: number;
  type: BoatType;
  name: string;
  role: string;
  cost: number;
  /** Tiered parts; "hook2" means two of them. */
  parts: string[];
  /** Single-tier facilities. */
  facilities: string[];
}

/** The fleet this planner recommends. One boat per job means you never move facilities around. */
export const BOATS: BoatDef[] = [
  {
    id: 'raft',
    from: 1,
    type: 'raft',
    name: 'Raft',
    role: 'Charting boat. Some charting spots are raft-only, so keep it until charting is finished (possible from 78). It only needs the helm and mast that let it reach charting spots.',
    cost: 1000,
    parts: ['helm', 'mast'],
    facilities: [],
  },
  {
    id: 'skiff',
    from: 15,
    type: 'skiff',
    name: 'Skiff',
    role: 'Barracuda Trials boat (the only boat allowed in trials) and courier boat. Also your salvager until the sloop at 50.',
    cost: 15000,
    parts: ['hull', 'helm', 'keel', 'mast', 'hold', 'hook'],
    facilities: ['keg', 'inoc', 'wind', 'gale', 'ext'],
  },
  {
    id: 'sloopA',
    from: 50,
    type: 'sloop',
    name: 'Sloop: salvager and warship',
    role: 'Salvaging with two hooks, and bounty tasks with two cannons.',
    cost: 200000,
    parts: ['hull', 'helm', 'keel', 'mast', 'hold', 'hook2', 'cannon2'],
    facilities: ['salv', 'keg', 'keg2', 'attr', 'work', 'tpf', 'gtp', 'ext', 'braz'],
  },
  {
    id: 'sloopB',
    from: 78,
    type: 'sloop',
    name: 'Sloop 2: trawler',
    role: 'Deep sea trawling, so you never swap nets and hooks between boats.',
    cost: 200000,
    parts: ['hull', 'helm', 'keel', 'mast', 'hold', 'net2'],
    facilities: ['chum', 'spr', 'keg', 'fath', 'pearl', 'gale', 'braz'],
  },
  {
    id: 'skiff2',
    from: 91,
    type: 'skiff',
    name: 'Skiff 2: courier',
    role: 'Parked courier boat with a greater teleport focus. For double-XP courier tasks that send you to another port to collect the cargo, teleport here instead of sailing.',
    cost: 15000,
    parts: ['hull', 'helm', 'keel', 'mast', 'hold'],
    facilities: ['gtp', 'keg'],
  },
];

export const boatSlots = (L: number) => (L >= 91 ? 5 : L >= 78 ? 4 : L >= 50 ? 3 : L >= 15 ? 2 : 1);
export const crewSlots = (L: number) =>
  L >= 95 ? 5 : L >= 85 ? 4 : L >= 70 ? 3 : L >= 55 ? 2 : L >= 40 ? 1 : 0;
export const portTaskSlots = (L: number) =>
  L >= 84 ? 5 : L >= 56 ? 4 : L >= 28 ? 3 : L >= 7 ? 2 : 1;

/** Check ids, shared by the server and the browser's saved ticks. Never rename these. */
export const partCheckId = (boatId: string, part: string, tier: number) =>
  `${boatId}-${part}-${tier}`;
export const facilityCheckId = (boatId: string, fac: string) => `${boatId}-${fac}`;
