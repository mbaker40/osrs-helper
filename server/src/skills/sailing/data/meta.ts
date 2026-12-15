/** Update `lastChecked` whenever the hand-maintained Sailing data files are re-verified. */
export const SAILING_DATA_INFO = {
  lastChecked: '2026-12-14',
  sources: [
    { label: 'OSRS Wiki: Sailing', url: 'https://oldschool.runescape.wiki/w/Sailing' },
    {
      label: 'OSRS Wiki: Sailing training',
      url: 'https://oldschool.runescape.wiki/w/Sailing_training',
    },
    {
      label: 'OSRS Wiki: Sailing level up table',
      url: 'https://oldschool.runescape.wiki/w/Sailing/Level_up_table',
    },
    { label: 'OSRS Wiki: Shipbuilding', url: 'https://oldschool.runescape.wiki/w/Shipbuilding' },
    {
      label: 'OSRS Wiki: Crew Management',
      url: 'https://oldschool.runescape.wiki/w/Crew_Management',
    },
    {
      label: 'OSRS Wiki: Barracuda Trials',
      url: 'https://oldschool.runescape.wiki/w/Barracuda_Trials',
    },
    {
      label: 'OSRS Wiki: Shipwreck salvaging',
      url: 'https://oldschool.runescape.wiki/w/Shipwreck_salvaging',
    },
  ],
  notes: [
    'Sailing: boat part and facility levels and materials are read live from the OSRS Wiki recipe data; the hand-maintained copies (last checked 2026-12-14) are the fallback.',
  ],
};
