/**
 * Step-by-step guides for quests, trial ranks, schematics and ales, keyed by the same ids the
 * planner ticks off. Condensed from the OSRS Wiki's quest, Barracuda Trial, lockbox and Chartin'
 * Charles pages (checked Dec 2026). Each is a short route, not a full walkthrough: the Wiki link
 * on every action covers the detail, such as fight mechanics and puzzle answers.
 */

export const QUEST_STEPS: Record<string, string[]> = {
  'q-prying': [
    "Free a Port Task slot and carry your captain's log, then go to The Pandemonium and ask 'Squawking' Steve Beanie about Old Grog.",
    'Take the crate of looty from the ledger table at Port Sarim, carry it to The Pandemonium in your boat’s cargo hold and deposit it at the ledger table on the docks.',
    'Tell Steve you delivered it. Pick up a hammer from the crate next to Junior Jim if you have none.',
    'Bring a steel bar, a hammer and a redberry pie to Thurgo (hut south of Port Sarim) so he can make the crowbar.',
    'Return to Steve and follow his tasks to test the crowbar on another crate.',
  ],
  'q-current': [
    'Talk to Arhein at the north end of the Catherby docks about the duck.',
    'Go to Councillor Catherine in the council office (north-east Catherby, north of the Archery shop). Take charcoal from the cabinet if you have none.',
    'Fill in form cr-4p with the charcoal. Pick the first answer every time: you are quizzed on the same answers later.',
    'Ask Arhein about the mayor, then go to Harry in the most eastern building (the fishing shop). Buy a mayoral fishbowl and tiny net for 50 coins.',
    'Fish the Mayor of Catherby from one of the two aquariums, show Arhein, then show Catherine.',
  ],
  'q-crab': [
    'Sail to Dognose Island and drink from the bottle on the beach.',
    'Talk to the crab, then pick up all nine shells around the island.',
    'Pick up the big fishing net to the north, fish the flotsam on the southern edge of the beach, and use the weathered rosewood plank on the sea-soaked bowstring to make an instrument. Give it to the crab.',
    'Find all 12 crabs by investigating trees and bushes. If one hides, use the sit down emote and wait. The magic tree crab takes the longest.',
    'Answer the counting crab with 1, 2, 3, 10… then 100 years, then On the beach. For the paces question pick any answer except 142.',
    'Return to the crab on the beach to finish the quest.',
  ],
  'q-tortugans': [
    'Sail to the remote island north-west of The Great Conch and talk to the injured tortugan. Make bandages from a palm leaf (shake the palm trees) and a seaweed spawn, then give her the bandages.',
    'Take Floopa to the pier at the south end of the Great Conch and talk to her, then to Elder Korel. Ask to stay as a tourist.',
    'Go to Elder Raley’s hut (east of the town entrance) and make the six repairs in the town centre. Jatoba trees, scutes, sea shells, a hammer and a saw can all be found around the village.',
    'Report to Raley, then track the gryphon: inspect the statue in the village centre and follow the tracks west and north to the cave. Clear the growth with an axe and fight the level 95 gryphon (Protect from Melee, stand by the wall).',
    'Report back to Raley, take the tortugan shield from Elder Blunn in the marketplace, then sail south-east to the Little Pearl.',
    'Fight the shellbane gryphon with the shield equipped the whole time (Protect from Melee up close, or Protect from Missiles by the shore), then speak to Elder Korel.',
  ],
  'q-redreef': [
    'Speak to Elder Raley south of the bank at the Summer Shore, then to a tortugan in the marketplace. Go to the Sacred Grove (north-east) and talk to Elder Katt, then Floopa.',
    'Sail to Red Rock (far west of the Great Conch). Inspect the Sailors’ Marker next to Shipwright Sylvia to unlock the sailors’ amulet teleport.',
    'Talk to the receptionist in the headquarters, inspect the four history displays anti-clockwise, then talk to Theodore Paxton.',
    'Sail south to Last Light with a boat that has cannons (a sloop with both cannons on one side works best; bring repair kits). Sink or kill the crews of both ships, then beat six pirates and Black Eye Bethel.',
    'Return to Theodore, then sail east to The Zenith and talk to Spencer Brentwood. Dive with him and repair the northern coral dredger (a giant lobster appears).',
    'Go back to Elder Raley’s house at the Summer Shore and report to him and Floopa for your reward.',
  ],
  'q-fallen': [
    'Sail a raft or skiff (not a sloop) to Wyrmscraig, south-west of Charred Island. Bring all combat gear and food: you cannot bank or teleport out until the quest is done.',
    'Run to Auchrie and talk to Cormac, then Muriel in the building to the north-east. Get a pickaxe, hammer and chisel from the tent if you have none.',
    'Mine the sunstone monolith, chisel the sunstone to make a sunstone core, then follow the dust trail to the south-west tip and investigate the hat.',
    'Tell Cormac, then sail your boat into Wyrmscraig Cavern on the south side. Defeat the three mountain trolls and talk to Mortimer.',
    'Follow the path north to the broken golem, remove the dull stone core, then use the sunstone core to open the basement.',
    'Open the chest with the cipher answer (Right, Left, Down, Down), chisel the ancient sunstone core into a key, and fight the Mad Angel (Protect from Melee, crush weapons).',
    'Inspect the body and read the letter. Solve the lock to leave: start with every tumbler at 1 and keep any that turn green.',
  ],
  'q-graveyard': [
    'Talk to Olaf Hradson north-east of Rellekka, then take his parchment to Volf Olafson next to the helmet shop in Rellekka.',
    'Sail to The Graveyard (west of Weiss) with an eternal brazier on your boat, or pay 5,000 coins to use Volf’s boat if you do not have one.',
    'Take a bronze axe from the crate, chop the prow, open the chest for the captain’s log and give it to Volf. Climb the mast with the spyglass and fight the skeletons.',
    'Talk to Brundt the Chieftain in the longhall, then Fossegrimen on the peninsula south of Rellekka. Make seven infused stakes at a rune altar.',
    'Talk to Brundt again, board at the long north dock, and plant a stake at each Echo of Ræun in Weissmere (kill the skeleton captain at each one first).',
    'Finish the fight at the end to complete the quest, then claim the two skill lamps.',
  ],
};

const trial = (
  master: string,
  where: string,
  needs: string[],
  ranks: string[],
  extra: string[] = [],
): string[] => [
  `Talk to ${master} ${where} to start the trial.`,
  ...needs,
  'You cannot use crewmates in the trial: the trial master can dismiss your crew, and you reassign them afterwards at the Crew Registrar.',
  ...ranks,
  ...extra,
];

export const PICKUP_STEPS: Record<string, string[]> = {
  tt1: trial(
    'Rum-dashed Ralph',
    'in the Storm Tempor, just south of The Pandemonium',
    [
      'Use a skiff with at least an iron helm and an oak mast.',
      'Sail the course, deliver the rum shipments and collect all the lost supplies before the time limit.',
    ],
    ['Do the ranks in order: Swordfish first, then Shark, then Marlin.'],
  ),
  tt2: trial(
    'Rum-dashed Ralph',
    'in the Storm Tempor, just south of The Pandemonium',
    [
      'Use a skiff with at least an iron helm and an oak mast.',
      'Beat the Shark target time (you carry one rum shipment at a time, so expect several loops).',
    ],
    [
      'Swordfish rank has to be done first.',
      'Rewards include the barrel stand (needed to build a keg). Talk to Ralph afterwards to get whirlpool surprise.',
    ],
  ),
  tt3: trial(
    'Rum-dashed Ralph',
    'in the Storm Tempor, just south of The Pandemonium',
    [
      'Use a skiff with at least an iron helm and an oak mast.',
      'Beat the Marlin target time. Hull and mast upgrades make the biggest difference.',
    ],
    ['Shark rank has to be done first.'],
  ),
  jj1: trial(
    'Gurtob',
    'in the Backwater (the nearest mooring is Corsair Cove, which has a shipwright and a bank)',
    [
      'Use a skiff with at least a mithril helm and an inoculation station.',
      'Throw balloon toads at outcrops to lure a jubbly bird to Gurtob’s boat, and collect 20 boxes within 2:03.',
    ],
    ['Use Trim Sail just before entering a fetid pool to avoid being slowed.'],
  ),
  jj2: trial(
    'Gurtob',
    'in the Backwater (the nearest mooring is Corsair Cove, which has a shipwright and a bank)',
    [
      'Use a skiff with at least a mithril helm and an inoculation station.',
      'Lure 2 jubbly birds to Gurtob and collect 38 boxes within 3:00.',
    ],
    ['Swordfish rank has to be done first.', 'Shark rank gives the captured wind mote.'],
  ),
  jj3: trial(
    'Gurtob',
    'in the Backwater (the nearest mooring is Corsair Cove, which has a shipwright and a bank)',
    [
      'Use a skiff with at least a mithril helm and an inoculation station.',
      'Lure 3 jubbly birds to Gurtob and collect 56 boxes within 5:21.',
    ],
    ['Shark rank has to be done first.'],
  ),
  gg1: trial(
    'Gwyna',
    'at Porth Gwenith: sail through the green portal east of Lledrith Island, then south, then east past Ynysdail',
    [
      'Use a skiff with at least an adamant keel and a wind or gale catcher. Nobody else may be aboard.',
      'Imbue the coloured crystals by entering their portals in the southern expanse, and collect the lost supplies.',
    ],
    ['Camphor hull and mast help for the Marlin time.'],
  ),
  gg2: trial(
    'Gwyna',
    'at Porth Gwenith: sail through the green portal east of Lledrith Island, then south, then east past Ynysdail',
    [
      'Use a skiff with at least an adamant keel and a wind or gale catcher. Nobody else may be aboard.',
      'Beat the Shark target time.',
    ],
    ['Swordfish rank has to be done first.', 'Shark rank gives the heart of Ithell.'],
  ),
  gg3: trial(
    'Gwyna',
    'at Porth Gwenith: sail through the green portal east of Lledrith Island, then south, then east past Ynysdail',
    [
      'Use a skiff with at least an adamant keel and a wind or gale catcher. Nobody else may be aboard.',
      'Beat the Marlin target time. Keep the sails trimmed with crystal motes for the whole run.',
    ],
    ['Shark rank has to be done first.'],
  ),
  sch1: [
    'Dig with a spade on The Pandemonium on dry land, as far east as you can go, to get the small key.',
    'Sail to Chinchompa Island (south-east of Hosidius, in the Hosidian Sea). Docking needs 42 Sailing, which cannot be boosted.',
    'Open the lockbox on the north end of the island with the key to get the salvaging station schematic, then read it.',
  ],
  sch2: [
    'Finish Animal Magnetism and Pandemonium first.',
    'Talk to Ava in Draynor Manor to get the ballistic attractor schematic, then read it.',
    'To build it you need 50 Sailing and 44 Construction.',
  ],
  sch3: [
    'Dig on the Onyx Crest next to the gem rocks (where lots of gold is close, but gems are closer) to get the small key.',
    'Sail to Anglers’ Retreat (south of the Myths’ Guild, in the Mythic Sea). Mooring needs 51 Sailing, which cannot be boosted. An inoculation station on your boat is highly recommended.',
    'Open the lockbox with the key to get the gale catcher schematic, then read it.',
    'To build it you need 79 Sailing, 70 Construction and a captured wind mote in your inventory (it is not used up).',
  ],
  sch4: [
    'Sail to Buccaneers’ Haven. Docking needs 76 Sailing, which cannot be boosted.',
    'Open the lockbox there for the eternal brazier schematic. If you have no key, use the lockbox directions: on the Tear of the Soul, dig directly between the longest straight line ’tween two pieces of green.',
    'Read the schematic. The brazier is built from the Boat schematics board in the Shipyard (78 Sailing, 72 Construction).',
  ],
  ale2: [
    'Completely chart 50 seas across all oceans.',
    'Show your captain’s log to Chartin’ Charles McAtless (in the cave on The Pandemonium, next to the Bank Crab).',
    'Talk to him again: What do I get from charting the sea? Then Can you tell me about these drinks?',
    'Buy ales for 300 coins each, or 25 noted for 7,500 coins (enough to fill a keg).',
  ],
  ale1: [
    'Completely chart 70 seas across all oceans. This needs 78 Sailing (boostable) and a boat with an adamant keel, adamant helm and eternal brazier.',
    'Show your captain’s log to Chartin’ Charles McAtless (in the cave on The Pandemonium, next to the Bank Crab).',
    'Talk to him again: What do I get from charting the sea? Then Can you tell me about these drinks?',
    'Buy ales for 300 coins each, or 25 noted for 7,500 coins (enough to fill a keg).',
  ],
};

/** How to recruit and use any crewmate, from the Wiki's Crewmates page. */
export const CREW_HOWTO = [
  'Talk to the crewmate on land to unlock them. It costs nothing.',
  'Then talk to the Crew Registrar on The Pandemonium or at Port Roberts and assign them to an open crew slot.',
];
