/**
 * Training recommendations. These are editorial (from the OSRS Wiki's Sailing training guide,
 * trial pages and Jagex posts, Dec 2026), not structured wiki data, so they live here.
 * The wiki flags its own training guide as partly out of date; rates are rough guides.
 */

/** What a requirement check can see about the player. */
export interface ReqCtx {
  level: number;
  account: Record<string, boolean | number | null | undefined>;
  /** Highest built tier index of a part on a boat, or -1. */
  built: (boatId: string, part: string) => number;
  hasFacility: (boatId: string, fac: string) => boolean;
  done: (id: string) => boolean;
}

export interface Req {
  label: string;
  met: (c: ReqCtx) => boolean;
  /** Id to tick when done, so the UI can offer a tick box. */
  checkId?: string;
}

export interface MethodDef {
  from: number;
  to: number;
  title: string;
  rate: string;
  low?: number;
  high?: number;
  detail: string;
  estimated?: boolean;
  requires?: Req[];
  fallback?: string;
}

const part = (boat: string, p: string, tier: number, label: string): Req => ({
  label,
  met: (c) => c.built(boat, p) >= tier,
  checkId: `${boat}-${p}-${tier}`,
});
const fac = (boat: string, f: string, label: string): Req => ({
  label,
  met: (c) => c.hasFacility(boat, f),
  checkId: `${boat}-${f}`,
});
const tick = (id: string, label: string): Req => ({ label, met: (c) => c.done(id), checkId: id });
const acct = (key: string, label: string): Req => ({ label, met: (c) => !!c.account[key] });

const TEMPOR: Req[] = [
  part('skiff', 'helm', 1, 'Iron helm on the skiff'),
  part('skiff', 'mast', 1, 'Oak mast and linen sails on the skiff'),
];
const JUBBLY: Req[] = [
  part('skiff', 'helm', 3, 'Mithril helm on the skiff'),
  fac('skiff', 'inoc', 'Inoculation station on the skiff'),
];
const GWENITH: Req[] = [
  acct('regicide', 'Regicide'),
  part('skiff', 'keel', 4, 'Adamant keel on the skiff'),
  fac('skiff', 'wind', 'Wind catcher on the skiff (needs Jubbly Jive Shark rank)'),
];

export const ACTIVE: MethodDef[] = [
  {
    from: 1,
    to: 3,
    title: 'Pandemonium quest',
    rate: '~400 XP',
    low: 3000,
    high: 6000,
    estimated: true,
    detail: 'Takes you to about level 4 and gives you your raft.',
  },
  {
    from: 4,
    to: 11,
    title: 'Courier tasks + charting',
    rate: 'a few k/hr',
    low: 3000,
    high: 6000,
    estimated: true,
    detail: "Courier tasks plus Captain's log and spyglass charting as you sail between ports.",
  },
  {
    from: 12,
    to: 12,
    title: 'Prying Times, then courier + charting',
    rate: '800 XP quest',
    low: 3000,
    high: 6000,
    estimated: true,
    detail: 'Gives the crowbar for crate charting.',
  },
  {
    from: 13,
    to: 21,
    title: 'Courier tasks + charting',
    rate: 'a few k/hr',
    low: 3000,
    high: 6000,
    estimated: true,
    detail: 'Now with crowbar charting. Buy a skiff at 15.',
  },
  {
    from: 22,
    to: 22,
    title: 'Current Affairs, then charting',
    rate: '1,400 XP quest',
    low: 3000,
    high: 6000,
    estimated: true,
    detail: 'Gives the current duck (125 XP per charting task).',
  },
  {
    from: 23,
    to: 29,
    title: 'Charting + courier tasks',
    rate: '~10k/hr',
    low: 8000,
    high: 10000,
    detail: 'Current-duck charting plus ocean completion bonuses.',
  },
  {
    from: 30,
    to: 37,
    title: 'The Tempor Tantrum',
    rate: '~20–24k/hr',
    low: 20000,
    high: 24000,
    detail:
      'Skiff only, no crew. Get Shark rank first (barrel stand for a keg, plus whirlpool surprise), then Marlin (~24.5k/hr).',
    requires: TEMPOR,
    fallback: 'Courier tasks + charting until the skiff has an iron helm and oak mast',
  },
  {
    from: 38,
    to: 39,
    title: 'Diving charting, then Tempor Tantrum',
    rate: 'one-off XP',
    low: 20000,
    high: 24000,
    detail:
      "Diving tasks give 175 XP each. Hand in the Sunset (2k) and Ardent (5k) bonuses to Chartin' Charles, then go back to the trial.",
  },
  {
    from: 40,
    to: 45,
    title: 'The Tempor Tantrum (Marlin)',
    rate: '~24k/hr',
    low: 22000,
    high: 24500,
    detail: 'Crab Quest at 40 (10k XP), Troubled Tortugans at 45 (10k XP).',
    requires: TEMPOR,
  },
  {
    from: 46,
    to: 54,
    title: 'The Tempor Tantrum, or Summer Shore ↔ Aldarin couriers',
    rate: '~24k/hr',
    low: 22000,
    high: 25000,
    detail:
      'The courier route pays 5,348 XP per task. It is lower effort and may beat the trial since courier XP was buffed. The Red Reef at 52 (15k XP).',
    requires: TEMPOR,
  },
  {
    from: 55,
    to: 64,
    title: 'The Jubbly Jive',
    rate: '~65–90k/hr',
    low: 65000,
    high: 89000,
    detail:
      'Shark rank gives the captured wind mote, which the wind catcher needs before the Gwenith Glide. Fallen From Grace at 62.',
    requires: JUBBLY,
    fallback: 'The Tempor Tantrum (Marlin), ~24k/hr',
  },
  {
    from: 65,
    to: 71,
    title: 'Jubbly Jive Marlin, or Etceteria/Rellekka couriers',
    rate: '~89k/hr (couriers ~99k est.)',
    low: 85000,
    high: 95000,
    detail:
      "The Graveyard at 65 (35k XP). From 70, Prifddinas couriers (~71–77k/hr) also work. Courier rates are wiki estimates that haven't been retested.",
    requires: JUBBLY,
    fallback: 'Etceteria/Rellekka couriers',
  },
  {
    from: 72,
    to: 78,
    title: 'The Gwenith Glide',
    rate: '~113k → 184k/hr',
    low: 113000,
    high: 184000,
    detail:
      'Camphor hull and mast are recommended. Swordfish (~113–123k), then Shark (heart of Ithell for the crystal extractor at 73), then Marlin (~184k; ~198k with the extractor). From 76, Lunar Isle couriers (~130–160k/hr) are a lower-effort option.',
    requires: GWENITH,
    fallback: 'Jubbly Jive Marlin, ~89k/hr',
  },
  {
    from: 79,
    to: 92,
    title: 'The Gwenith Glide (Marlin)',
    rate: '~198k/hr',
    low: 184000,
    high: 198000,
    detail: 'Gale catcher at 79 and ironwood mast at 83 give more leeway on the timer.',
    requires: GWENITH,
    fallback: 'Lunar Isle couriers, ~130–160k/hr',
  },
  {
    from: 93,
    to: 99,
    title: 'The Gwenith Glide (Marlin)',
    rate: '~200–223k/hr',
    low: 198000,
    high: 223000,
    detail:
      'A rosewood hull (needs Construction 84) adds ~15% XP/hr; a fully maxed boat reaches ~223k/hr.',
    requires: GWENITH,
    fallback: 'Lunar Isle couriers, ~130–160k/hr',
  },
];

const HOOK = (tier: number, label: string, boat = 'skiff') => part(boat, 'hook', tier, label);

export const SEMI_AFK: MethodDef[] = [
  {
    from: 1,
    to: 14,
    title: 'No salvaging yet',
    rate: '—',
    detail:
      'Salvaging unlocks at 15. Charting and courier tasks are the most relaxed options until then.',
  },
  {
    from: 15,
    to: 20,
    title: 'Small shipwrecks, bronze hook',
    rate: '~2–2.8k/hr',
    low: 2000,
    high: 2800,
    detail: "Put the hook on the skiff (or the raft's one slot).",
    requires: [HOOK(0, 'Bronze hook on the skiff')],
  },
  {
    from: 21,
    to: 25,
    title: 'Small shipwrecks, iron hook',
    rate: '~3k/hr',
    low: 3000,
    high: 3200,
    detail: '',
    requires: [HOOK(1, 'Iron hook on the skiff')],
  },
  {
    from: 26,
    to: 34,
    title: "Fisherman's shipwrecks, steel hook",
    rate: '~4.7–5.8k/hr',
    low: 4700,
    high: 5800,
    detail: 'Steel hook from 27.',
    requires: [HOOK(2, 'Steel hook on the skiff')],
  },
  {
    from: 35,
    to: 43,
    title: 'Barracuda shipwrecks, steel hook',
    rate: '~9.5–11k/hr',
    low: 9500,
    high: 11000,
    detail:
      'In the Storm Tempor, so you need an oak mast or better. Jobless Jim on a second hook from 40. Build the salvaging station at 42.',
    requires: [
      HOOK(2, 'Steel hook on the skiff'),
      part('skiff', 'mast', 1, 'Oak mast on the skiff (stormy seas)'),
    ],
  },
  {
    from: 44,
    to: 49,
    title: 'Barracuda shipwrecks, mithril hook',
    rate: '~12.5–14.5k/hr',
    low: 12500,
    high: 14500,
    detail: '',
    requires: [HOOK(3, 'Mithril hook on the skiff')],
  },
  {
    from: 50,
    to: 52,
    title: 'Barracuda shipwrecks, sloop with 2 mithril hooks',
    rate: '~16–18k/hr',
    low: 16000,
    high: 18000,
    detail: 'You work one hook and a crewmate works the other.',
    requires: [HOOK(3, 'Mithril hooks on the sloop', 'sloopA')],
  },
  {
    from: 53,
    to: 58,
    title: 'Large shipwrecks, 2 mithril hooks',
    rate: '~24–26k/hr',
    low: 24000,
    high: 26000,
    detail: '',
    requires: [HOOK(3, 'Mithril hooks on the sloop', 'sloopA')],
  },
  {
    from: 59,
    to: 63,
    title: 'Large shipwrecks, 2 adamant hooks',
    rate: '~25–30k/hr',
    low: 25000,
    high: 30000,
    detail: '',
    requires: [HOOK(4, 'Adamant hooks on the sloop', 'sloopA')],
  },
  {
    from: 64,
    to: 72,
    title: 'Pirate shipwrecks, 2 adamant hooks',
    rate: '~44–47k/hr',
    low: 44000,
    high: 47000,
    detail: '',
    requires: [HOOK(4, 'Adamant hooks on the sloop', 'sloopA')],
  },
  {
    from: 73,
    to: 73,
    title: 'Mercenary shipwrecks, 2 adamant hooks',
    rate: '~55–60k/hr',
    low: 55000,
    high: 60000,
    detail:
      'Plus ~10k/hr from the crystal extractor if you click it too. Mercenary wrecks need an adamant helm.',
    requires: [
      HOOK(4, 'Adamant hooks on the sloop', 'sloopA'),
      part('sloopA', 'helm', 4, 'Adamant helm on the sloop'),
    ],
  },
  {
    from: 74,
    to: 79,
    title: 'Mercenary shipwrecks, 2 rune hooks',
    rate: '~65–70k/hr',
    low: 65000,
    high: 70000,
    detail: 'Plus the crystal extractor.',
    requires: [
      HOOK(5, 'Rune hooks on the sloop', 'sloopA'),
      part('sloopA', 'helm', 4, 'Adamant helm on the sloop'),
    ],
  },
  {
    from: 80,
    to: 85,
    title: 'Fremennik shipwrecks, 2 rune hooks',
    rate: '~65–85k/hr',
    low: 65000,
    high: 85000,
    detail: 'Northern Ocean, so you need the eternal brazier.',
    requires: [
      HOOK(5, 'Rune hooks on the sloop', 'sloopA'),
      fac('sloopA', 'braz', 'Eternal brazier on the sloop'),
    ],
  },
  {
    from: 86,
    to: 86,
    title: 'Fremennik shipwrecks, 2 dragon hooks',
    rate: '~70–85k/hr',
    low: 70000,
    high: 85000,
    detail: 'Only Deckhandiness 4 crew (Jenkins, Jolly Jim) can work dragon hooks.',
    requires: [
      HOOK(6, 'Dragon hooks on the sloop', 'sloopA'),
      fac('sloopA', 'braz', 'Eternal brazier on the sloop'),
    ],
  },
  {
    from: 87,
    to: 99,
    title: 'Merchant shipwrecks, 2 dragon hooks',
    rate: '~80–95k/hr',
    low: 80000,
    high: 95000,
    detail: 'Players report up to ~110k/hr with the extractor.',
    requires: [
      HOOK(6, 'Dragon hooks on the sloop', 'sloopA'),
      fac('sloopA', 'braz', 'Eternal brazier on the sloop'),
    ],
  },
];

export const FULL_AFK: MethodDef[] = [
  {
    from: 1,
    to: 39,
    title: 'Not really possible yet',
    rate: '—',
    detail: 'No crew until 40, so hooks only run while you click. Use semi-AFK salvaging instead.',
  },
  {
    from: 40,
    to: 49,
    title: 'Jobless Jim salvages alone',
    rate: '≈2–4k/hr',
    low: 2000,
    high: 4000,
    estimated: true,
    detail: 'Park at barracuda wrecks; come back to sort when the hold fills.',
    requires: [tick('crew-jobless', 'Recruit Jobless Jim')],
  },
  {
    from: 50,
    to: 54,
    title: 'Jim on one sloop hook',
    rate: '≈4–6k/hr',
    low: 4000,
    high: 6000,
    estimated: true,
    detail: 'You still have only 1 crew slot.',
    requires: [tick('crew-jobless', 'Recruit Jobless Jim')],
  },
  {
    from: 55,
    to: 59,
    title: 'Jim + Siad on both hooks, large wrecks',
    rate: '≈8–10k/hr',
    low: 8000,
    high: 10000,
    estimated: true,
    detail: '',
    requires: [tick('crew-siad', 'Recruit Ex-Captain Siad')],
  },
  {
    from: 60,
    to: 63,
    title: 'Jenkins + Siad, adamant hooks',
    rate: '≈10–12k/hr',
    low: 10000,
    high: 12000,
    estimated: true,
    detail: '',
    requires: [tick('crew-jenkins', 'Recruit Cabin Boy Jenkins')],
  },
  {
    from: 64,
    to: 72,
    title: 'Jenkins + Siad, pirate wrecks',
    rate: '≈15–18k/hr',
    low: 15000,
    high: 18000,
    estimated: true,
    detail: '',
    requires: [tick('crew-jenkins', 'Recruit Cabin Boy Jenkins')],
  },
  {
    from: 73,
    to: 79,
    title: 'Jenkins + Siad, mercenary wrecks',
    rate: '≈22–28k/hr',
    low: 22000,
    high: 28000,
    estimated: true,
    detail: 'Rune hooks from 74.',
  },
  {
    from: 80,
    to: 84,
    title: 'Jenkins + Siad, Fremennik wrecks',
    rate: '≈28–32k/hr',
    low: 28000,
    high: 32000,
    estimated: true,
    detail: '',
  },
  {
    from: 85,
    to: 99,
    title: 'Jenkins + Jolly Jim, best wrecks',
    rate: '≈30–40k/hr',
    low: 30000,
    high: 40000,
    detail: 'Jagex measured 35–40k/hr fully AFK with 2 dragon hooks and D4 crew at 97.',
    requires: [tick('crew-jolly', 'Recruit Jolly Jim')],
  },
];

export const FULL_AFK_NOTE =
  'Fully AFK rates before 85 are estimates scaled from Jagex’s one measured figure; the wiki has no consistent numbers.';

export const COURIER: [number, string][] = [
  [1, "Land's End tasks (up to 183 XP)"],
  [10, "Land's End / Piscarilius (up to 506 XP)"],
  [20, 'Piscarilius ↔ Port Sarim (2,022 XP)'],
  [30, 'Ardougne ↔ Piscarilius (2,068 XP)'],
  [46, 'Summer Shore ↔ Aldarin (5,348 XP)'],
  [55, 'Port Roberts ↔ Ardougne (8,112 XP)'],
  [62, 'Rellekka route (~66k/hr est.)'],
  [65, 'Etceteria ↔ Sunset Coast (10,587 XP; ~99k/hr est.)'],
  [70, 'Prifddinas route (~71–77k/hr)'],
  [76, 'Lunar Isle ↔ Red Rock (13,143 XP; ~130–160k/hr)'],
];

export const BOUNTY: [number, string, number][] = [
  [30, 'bull shark, eagle ray, sea mogre, osprey, tern', 3465],
  [40, 'butterfly ray, hammerhead shark', 8800],
  [45, 'frigatebird, stingray', 11825],
  [50, 'albatross, pygmy kraken', 14575],
  [55, 'tiger shark', 19910],
  [60, 'manta ray', 25135],
  [62, 'narwhal (needs the eternal brazier)', 19910],
  [65, 'spined kraken', 30965],
  [75, 'armoured kraken, great white shark', 40370],
  [80, 'orca, vampyre kraken, veiled kraken', 47080],
];

export const CHARTING: [number, string][] = [
  [1, "Captain's log (35 XP) and spyglass (50 XP) charting"],
  [12, 'Crowbar crate charting (75 XP each)'],
  [22, 'Current duck charting (125 XP each)'],
  [38, 'Diving charting (175 XP each); claim the Sunset (2k) and Ardent (5k) bonuses'],
  [47, 'Claim the Unquiet Ocean bonus (6k)'],
  [57, 'Weather charting (250 XP each); claim the Miscellaneous bonus (15k)'],
  [66, 'Chart the Western Ocean with the adamant keel; claim its bonus (20k)'],
  [
    72,
    'Chart the Shrouded Ocean with the adamant helm and inoculation station; claim its bonus (30k)',
  ],
  [
    78,
    'Chart the Northern Ocean with the eternal brazier (35k), then claim 100% completion (100k)',
  ],
];

/** [Fishing level, shoal, depth: 0 shallow, 1 moderate, 2 deep]. */
export const SHOALS: [number, string, number][] = [
  [69, 'Giant krill', 0],
  [73, 'Haddock', 0],
  [79, 'Yellowfin', 1],
  [83, 'Halibut', 1],
  [87, 'Bluefin', 2],
  [91, 'Marlin', 2],
];

export const pick = <T extends { from: number; to: number }>(list: T[], L: number): T =>
  list.find((r) => L >= r.from && L <= r.to) ?? list[list.length - 1]!;
