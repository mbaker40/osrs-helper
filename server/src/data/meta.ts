/** Update `lastChecked` whenever the hand-maintained data files are re-verified. */
export const DATA_INFO = {
  lastChecked: '2026-12-14',
  sources: [
    'https://oldschool.runescape.wiki/w/Sailing',
    'https://oldschool.runescape.wiki/w/Sailing_training',
    'https://oldschool.runescape.wiki/w/Sailing/Level_up_table',
    'https://oldschool.runescape.wiki/w/Shipbuilding',
    'https://oldschool.runescape.wiki/w/Crew_Management',
    'https://oldschool.runescape.wiki/w/Barracuda_Trials',
    'https://oldschool.runescape.wiki/w/Shipwreck_salvaging',
  ],
  notes: [
    'The wiki marks its Sailing training guide as partly out of date; XP rates are rough guides.',
    'Courier route rates were not retested after the June 2026 courier buff.',
    'Fully AFK salvaging rates below level 85 are estimates.',
    'Boat part and facility levels and materials are read live from the OSRS Wiki recipe data; the copies in data/parts.ts are the fallback.',
  ],
};
