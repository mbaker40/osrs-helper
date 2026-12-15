/**
 * Defence unique tabs: the pure parsers behind `pnpm sync:defence` and the per-request
 * milestone assembly. Fixtures are trimmed copies of real OSRS Wiki responses; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  armourCandidates,
  buildArmourPieces,
  buildMilestones,
  classesFromBonuses,
  parseBonusRow,
  parseLevelUpTable,
  pickVersion,
  plainText,
  setPieceRefs,
  statedDefenceLevel,
  validateArmour,
  validateMilestones,
  type BonusRow,
} from '../scripts/lib/defence.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { defenceHub, defenceMilestones, summarise } from '../src/skills/defence/index.js';
import type { ArmourPiece, DefenceArmourSnapshot } from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

// Defence/Level up table, trimmed.
const LEVEL_TABLE = `{{Level up table
|freeplayall =
* Each level contributes to a player's combat level
|membersall =
|freeplay1 =
* Wear {{plink|bronze armour|pic=Bronze platebody}}
|members1 =
|freeplay10 =
* Wear {{plink|black armour|pic=Black platebody}}
* Wear {{plink|Hardleather body|txt=hardleather bodies}}
|members10 =
* Wear {{plink|Black mask}}s (with {{SCP|Strength|20}} and {{SCP|Combat|40}} combat)
* Wear {{plink|white armour|pic=White platebody}} (with {{SCP|Quest}} [[Wanted!]] completed)
* Wield {{plink|oak shield}}s
* Required to complete {{SCP|Diary}} [[hard Desert Diary]]
|freeplay20 =
|members20 =
* Wear {{plink|Shayzien armour|pic=Shayzien body (5)}} - Tiers 2-5 require the previous tier to obtain when fighting soldiers in the [[Combat Ring (Shayzien)|Combat Ring]]
* Required for {{SCP|Quest}} [[Rag and Bone Man II]]
* Wear {{plink|Ancient Warriors' equipment|pic=Corrupted vesta's chainbody (bh)|txt=corrupted Ancient Warriors' equipment}} (only usable in [[Bounty Hunter]])
|members30 =
* Wear {{plink|Masori armour|pic=Masori body}} (with {{SCP|Ranged|80}})
|freeplay40 =
* Wear {{plink|rune armour|pic=Rune platebody}} (with {{SCP|Quest}} [[Dragon Slayer I]] completed for [[Rune platebody|platebody]])
|members40 =
* Wield {{plink|rune defender}}s (with {{SCP|Attack|40}})
|members42 =
* Wear {{plink|Void Knight equipment|pic=Void knight top}} (with {{SCP|Attack|42}}, {{SCP|Strength}}, {{SCP|Magic}}, {{SCP|Ranged}}, {{SCP|Hitpoints}}, and {{SCP|Prayer|22}})
|members55 =
* Wear the {{plink|Helm of Neitiznot}} (with {{SCP|Quest}} [[The Fremennik Isles]] completed)
|members65 =
* Use {{plink|Chivalry}} (with {{SCP|Prayer|60}} and completing the [[Knight Waves Training Grounds]])
* Highest possible requirement for the {{plink|Clue scroll (elite)|txt=elite clue scrolls}}
|members70 =
* Wear {{plink|Barrows equipment|pic=Dharok's platebody}} (with {{SCP|Ranged|70}} for {{plink|Karil the Tainted's equipment|pic=Karil's leathertop}}, or {{SCP|Magic|70}} for {{plink|Ahrim the Blighted's equipment|pic=Ahrim's robetop}})
|members75 =
* Wield {{plink|Dinh's bulwark}}s (with {{SCP|Attack|75}})
|members80 =
* Wear {{plink|Masori armour|pic=Masori body (f)|txt=Fortified Masori armour}} (with {{SCP|Ranged|80}})
* Wear {{plink|Avernic treads}} and its [[Avernic treads (max)|maxed variants]] (with {{SCP|Strength|80}}, {{SCP|Ranged|80}}, and {{SCP|Magic|80}})
|freeplay99 =
* [[Skill mastery]]
|members99 =
* Jump-over the [[Rockslide_(Mac)#Mined|Rockslide]] to reach [[Mac's island]]
}}
{{Skill tables}}`;

// One infobox_bonuses bucket row, as the API returns it.
const bucketRow = (
  page: string,
  slot: string,
  def: [number, number, number, number, number],
  extra: Record<string, unknown> = {},
) => ({
  page_name: page,
  page_name_sub: page,
  equipment_slot: slot,
  stab_defence_bonus: def[0],
  slash_defence_bonus: def[1],
  crush_defence_bonus: def[2],
  range_defence_bonus: def[3],
  magic_defence_bonus: def[4],
  prayer_bonus: 0,
  strength_bonus: 0,
  ranged_strength_bonus: 0,
  magic_damage_bonus: 0,
  stab_attack_bonus: 0,
  slash_attack_bonus: 0,
  crush_attack_bonus: 0,
  range_attack_bonus: 0,
  magic_attack_bonus: 0,
  ...extra,
});

const BUCKET = [
  bucketRow('Rune platebody', 'body', [82, 80, 72, 80, -6], {
    magic_attack_bonus: -30,
    range_attack_bonus: -15,
  }),
  bucketRow('Rune full helm', 'head', [30, 32, 27, 30, -1], { magic_attack_bonus: -6 }),
  bucketRow('Rune scimitar', 'weapon', [0, 0, 0, 0, 0], { slash_attack_bonus: 45 }),
  bucketRow('Rune gloves', 'hands', [8, 8, 8, 8, 4], { strength_bonus: 8 }),
  bucketRow('Rune defender', 'shield', [20, 19, 18, -2, -3], {
    page_name_sub: 'Rune defender#Broken',
    strength_bonus: 5,
  }),
  bucketRow('Rune defender', 'shield', [20, 19, 18, -2, -3], {
    page_name_sub: 'Rune defender#Normal',
    strength_bonus: 5,
  }),
  bucketRow('Black platebody', 'body', [41, 40, 30, 40, -6], { magic_attack_bonus: -30 }),
  bucketRow('Elite black platebody', 'body', [46, 44, 38, 44, -6], {
    prayer_bonus: 8,
    magic_attack_bonus: -30,
  }),
  bucketRow("Dharok's platebody", 'body', [122, 120, 107, 132, -6], {
    page_name_sub: "Dharok's platebody#Undamaged",
  }),
  bucketRow("Dharok's platebody", 'body', [0, 0, 0, 0, 0], {
    page_name_sub: "Dharok's platebody#(broken)",
  }),
  bucketRow("Dharok's greataxe", '2h', [0, 0, 0, 0, 0], {
    page_name_sub: "Dharok's greataxe#Undamaged",
  }),
  bucketRow('Masori body', 'body', [37, 35, 38, 33, 25], { ranged_strength_bonus: 4 }),
  bucketRow('Masori body (f)', 'body', [59, 52, 64, 60, 74], { ranged_strength_bonus: 4 }),
  bucketRow('Void knight top', 'body', [45, 45, 45, 45, 45], {
    page_name_sub: 'Void knight top#Normal',
  }),
  bucketRow("Dinh's bulwark", '2h', [106, 109, 109, 148, -10]),
  bucketRow('Oak shield', 'shield', [5, 6, 4, 5, 1]),
];

const bonusIndex = () => {
  const out = new Map<string, BonusRow[]>();
  for (const raw of BUCKET) {
    const row = parseBonusRow(raw)!;
    out.set(row.page, [...(out.get(row.page) ?? []), row]);
  }
  return out;
};

// Set pages, trimmed to the templates that list pieces.
const PAGES = new Map([
  [
    'Rune armour',
    {
      title: 'Rune equipment',
      text: `{{Infotable Bonuses|Rune dagger#(unp)|Rune scimitar|sort=str|nototals=yes}}
==Armour==
{{Infotable Bonuses|Rune full helm|Rune platebody|Rune gloves|Rune defender#Normal|colwidth=42px}}`,
    },
  ],
  [
    'Black armour',
    {
      title: 'Black equipment',
      text: `{{Infotable Bonuses|Black platebody|sort=dslash}}
{{Infotable Bonuses|Elite black platebody|sort=dslash|nototals=yes}}`,
    },
  ],
  [
    'Barrows equipment',
    {
      title: 'Barrows equipment',
      text: "{{Infotable Bonuses|Dharok's platebody#Undamaged|Dharok's greataxe#Undamaged}}",
    },
  ],
  [
    'Masori armour',
    {
      title: 'Masori armour',
      text: `{{Infotable Bonuses|Masori mask|Masori body|Masori chaps}}
{{Infotable Bonuses|Masori mask (f)|Masori body (f)|Masori chaps (f)}}`,
    },
  ],
  [
    'Void Knight equipment',
    {
      title: 'Void Knight equipment',
      text: `{{Infotable Bonuses|Void melee helm#Normal|Void knight top#Normal}}
{{Infotable Bonuses|Void ranger helm#Normal|Void knight top#Normal}}`,
    },
  ],
  ["Ancient Warriors' equipment", { title: "Ancient Warriors' equipment", text: '' }],
  ['Rune defender', { title: 'Rune defender', text: '' }],
  ["Dinh's bulwark", { title: "Dinh's bulwark", text: '' }],
  ['Oak shield', { title: 'Oak shield', text: '' }],
]);

const ITEM_PAGES = new Map([
  [
    'Rune platebody',
    "A '''rune platebody''' is an armour used in [[melee]]. It requires 40 [[Defence]] and completion of the [[quest]] [[Dragon Slayer I]] to equip.\n==Creation==\nrequires 99 [[Smithing]]",
  ],
  [
    'Elite black platebody',
    "'''Elite black platebody''' is a piece of [[elite black armour]] which requires 40 [[Defence]] to equip.",
  ],
]);

const CATEGORIES = {
  melee: new Set(['Rune platebody', 'Rune full helm', 'Black platebody', "Dharok's platebody"]),
  ranged: new Set(['Masori body', 'Masori body (f)']),
  magic: new Set<string>(),
};

const ITEMS = buildItemIndex([
  { id: 1127, name: 'Rune platebody', members: false },
  { id: 4720, name: "Dharok's platebody", members: true },
]);

describe('plainText', () => {
  it('renders skill icons, item links and wiki links as words', () => {
    expect(
      plainText('(with {{SCP|Prayer|10}} and {{SCP|Quest}} [[Recruitment Drive]] completed)'),
    ).toBe('(with Prayer 10 and Recruitment Drive completed)');
    expect(plainText('{{SCP|Strength|20}} and {{SCP|Combat|40}} combat')).toBe(
      'Strength 20 and 40 combat',
    );
    expect(plainText('the {{plink|Clue scroll (elite)|txt=elite clue scrolls}}')).toBe(
      'the elite clue scrolls',
    );
    expect(plainText("the [[Rockslide_(Mac)#Mined|Rockslide]] to [[Mac's island]]")).toBe(
      "the Rockslide to Mac's island",
    );
  });
});

describe('parseLevelUpTable', () => {
  const entries = parseLevelUpTable(LEVEL_TABLE);
  const find = (page: string, level?: number) =>
    entries.find((e) => e.page === page && (level == null || e.level === level))!;

  it('reads the level and members flag from the template key', () => {
    expect(find('Rune armour')).toMatchObject({ level: 40, members: false, kind: 'equip' });
    expect(find('Rune defender')).toMatchObject({ level: 40, members: true, kind: 'equip' });
    expect(find('Barrows equipment').level).toBe(70);
  });

  it('ignores the all-levels keys', () => {
    expect(entries.some((e) => e.label.includes('combat level'))).toBe(false);
  });

  it('keeps the pic that tells two tiers of one set page apart', () => {
    expect(find('Masori armour', 30).pic).toBe('Masori body');
    expect(find('Masori armour', 80).pic).toBe('Masori body (f)');
  });

  it('turns the other requirements into plain text', () => {
    expect(find('Rune armour').requirements).toBe('Dragon Slayer I completed for platebody');
    expect(find('Black mask').requirements).toBe('Strength 20 and 40 combat');
    expect(find('Oak shield').requirements).toBe('');
    expect(find('Helm of Neitiznot').requirements).toBe('The Fremennik Isles completed');
    expect(find('Shayzien armour').requirements).toBe(
      'Tiers 2-5 require the previous tier to obtain when fighting soldiers in the Combat Ring',
    );
    expect(find('Barrows equipment').requirements).toBe(
      "Ranged 70 for Karil the Tainted's equipment, or Magic 70 for Ahrim the Blighted's equipment",
    );
    expect(find('Avernic treads').requirements).toBe('Strength 80, Ranged 80, and Magic 80');
    expect(find('Void Knight equipment').requirements).toBe(
      'Attack 42, Strength, Magic, Ranged, Hitpoints, and Prayer 22',
    );
  });

  it('separates prayers, quest and diary lines, and other gates', () => {
    expect(find('Chivalry')).toMatchObject({
      level: 65,
      kind: 'prayer',
      requirements: 'Prayer 60 and completing the Knight Waves Training Grounds',
    });
    expect(entries.filter((e) => e.kind === 'requirement').map((e) => e.label)).toEqual([
      'Required to complete hard Desert Diary',
      'Required for Rag and Bone Man II',
    ]);
    expect(find('Clue scroll (elite)')).toMatchObject({
      kind: 'other',
      label: 'Highest possible requirement for the elite clue scrolls',
    });
    expect(find('Rockslide (Mac)')).toMatchObject({
      level: 99,
      kind: 'other',
      label: "Jump-over the Rockslide to reach Mac's island",
    });
  });
});

describe('setPieceRefs', () => {
  it('reads one group per Infotable Bonuses template, with versions', () => {
    expect(setPieceRefs(PAGES.get('Barrows equipment')!.text)).toEqual([
      [
        { page: "Dharok's platebody", version: 'Undamaged' },
        { page: "Dharok's greataxe", version: 'Undamaged' },
      ],
    ]);
    expect(setPieceRefs('{{Infotable Bonuses|Blood_Moon_helm#New|Dual macuahuitl}}')).toEqual([
      [
        { page: 'Blood Moon helm', version: 'New' },
        { page: 'Dual macuahuitl', version: null },
      ],
    ]);
  });

  it('falls back to CostLine rows on pages with no bonuses table', () => {
    const text = `'''Blessed body''' may refer to:
{{CostTableHead|class=sortable}}
{{CostLine|Ancient d'hide body}}
{{CostLine|Armadyl d'hide body}}
{{CostTableBottom}}`;
    expect(setPieceRefs(text)).toEqual([
      [
        { page: "Ancient d'hide body", version: null },
        { page: "Armadyl d'hide body", version: null },
      ],
    ]);
    expect(setPieceRefs('No templates here.')).toEqual([]);
  });
});

describe('bonuses', () => {
  it('parses a bucket row and splits the version off page_name_sub', () => {
    const row = parseBonusRow(BUCKET[8]!)!;
    expect(row).toMatchObject({
      page: "Dharok's platebody",
      version: 'Undamaged',
      slot: 'body',
      stab: 122,
      slash: 120,
      crush: 107,
      ranged: 132,
      magic: -6,
      prayer: 0,
    });
    expect(parseBonusRow({ page_name: 'X' })).toBeNull();
  });

  it('picks the named version, else the one with the most defence', () => {
    const rows = bonusIndex().get("Dharok's platebody")!;
    expect(pickVersion(rows, '(broken)')!.stab).toBe(0);
    expect(pickVersion(rows, null)!.version).toBe('Undamaged');
    expect(pickVersion(rows, 'No such version')!.version).toBe('Undamaged');
    expect(pickVersion([], null)).toBeNull();
  });

  it('derives a class from bonuses for uncategorised items', () => {
    const b = bonusIndex();
    expect(classesFromBonuses(b.get('Rune defender')![0]!)).toEqual(['melee']);
    expect(classesFromBonuses(b.get('Masori body')![0]!)).toEqual(['ranged']);
    // Only the metal-armour attack penalty: melee.
    expect(classesFromBonuses(b.get('Black platebody')![0]!)).toEqual(['melee']);
    // No lean at all: every class.
    expect(classesFromBonuses(b.get('Void knight top')![0]!)).toEqual(['melee', 'ranged', 'magic']);
  });
});

describe('statedDefenceLevel', () => {
  it('reads only a level that directly follows "requires", in the lead', () => {
    expect(statedDefenceLevel(ITEM_PAGES.get('Rune platebody')!)).toBe(40);
    expect(statedDefenceLevel('The gloves require level 34 [[Defence]] to equip.')).toBe(34);
    expect(
      statedDefenceLevel(
        'have defence bonuses similar to [[black boots]], which only require 10 Defence.',
      ),
    ).toBeNull();
    expect(statedDefenceLevel('Intro.\n==Use==\nIt requires 70 [[Defence]].')).toBeNull();
  });
});

describe('armour pipeline', () => {
  const entries = parseLevelUpTable(LEVEL_TABLE);
  const bonuses = bonusIndex();
  const { candidates, stats } = armourCandidates(
    entries,
    PAGES,
    bonuses,
    undefined,
    new Set(['Rune gloves']),
  );
  const built = buildArmourPieces(candidates, bonuses, CATEGORIES, ITEM_PAGES, ITEMS);
  const piece = (name: string) => built.pieces.find((p) => p.name === name);

  it('expands sets to armour-slot pieces and drops weapons', () => {
    expect(built.pieces.map((p) => p.name)).toEqual([
      'Black platebody',
      'Oak shield',
      'Masori body',
      'Elite black platebody',
      'Rune defender',
      'Rune full helm',
      'Rune platebody',
      'Void knight top',
      "Dharok's platebody",
      'Masori body (f)',
    ]);
    expect(stats.skippedEntries).toEqual([
      "Ancient Warriors' equipment (20)",
      // Listed once here, twice (20 and 78) on the real page.
    ]);
    expect(stats.excludedPieces).toBe(1);
    // Rune scimitar, Dharok's greataxe and Dinh's bulwark.
    expect(stats.nonArmour).toBe(3);
    // Pages the fixture has no text for.
    expect(stats.unresolvedEntries).toContain('Bronze armour');
  });

  it('gives each piece its set level, bonuses, price id and class', () => {
    expect(piece('Rune platebody')).toEqual<ArmourPiece>({
      id: 'rune-platebody',
      name: 'Rune platebody',
      itemId: 1127,
      version: null,
      slot: 'body',
      classes: ['melee'],
      classSource: 'category',
      defenceLevel: 40,
      levelSource: 'level-table',
      members: false,
      set: 'Rune armour',
      setWikiPage: 'Rune armour',
      requirements: 'Dragon Slayer I completed for platebody',
      stab: 82,
      slash: 80,
      crush: 72,
      ranged: 80,
      magic: -6,
      prayer: 0,
    });
    expect(piece("Dharok's platebody")).toMatchObject({
      defenceLevel: 70,
      version: 'Undamaged',
      itemId: 4720,
      members: true,
    });
  });

  it('lets a piece with its own table line keep it', () => {
    expect(piece('Rune defender')).toMatchObject({
      set: null,
      requirements: 'Attack 40',
      members: true,
      classSource: 'bonuses',
      classes: ['melee'],
      // Broken and Normal have the same bonuses, so no version is named.
      version: null,
      itemId: null,
    });
  });

  it('splits a set page listed at two levels by the entry pic', () => {
    expect(piece('Masori body')!.defenceLevel).toBe(30);
    expect(piece('Masori body (f)')!.defenceLevel).toBe(80);
  });

  it('uses the item page level when it contradicts the set level', () => {
    expect(piece('Elite black platebody')).toMatchObject({
      defenceLevel: 40,
      levelSource: 'item-page',
      set: 'Black armour',
    });
    expect(piece('Black platebody')).toMatchObject({
      defenceLevel: 10,
      levelSource: 'level-table',
    });
    expect(built.stats.levelFromItemPage).toHaveLength(1);
  });

  it('fails when two sets give one piece different levels', () => {
    const pages = new Map(PAGES);
    pages.set('Black armour', {
      title: 'Black equipment',
      text: '{{Infotable Bonuses|Rune full helm}}',
    });
    expect(() => armourCandidates(entries, pages, bonuses)).toThrow(/Rune full helm gets Defence/);
  });

  it('validates the snapshot', () => {
    const snapshot: DefenceArmourSnapshot = {
      skill: 'defence',
      syncedAt: '2026-12-15T00:00:00.000Z',
      sources: [],
      pieces: built.pieces,
    };
    expect(validateArmour(snapshot)).toEqual([
      'only 10 armour pieces; the level-up table lists far more',
    ]);
    const bad = { ...snapshot, pieces: [{ ...built.pieces[0]!, defenceLevel: 0, classes: [] }] };
    expect(validateArmour(bad).join('\n')).toMatch(/Defence level 0[\s\S]*no combat class/);
  });
});

describe('milestones', () => {
  const rows = buildMilestones(parseLevelUpTable(LEVEL_TABLE));

  it('keeps prayers and other gates, not equipment, quests or diaries', () => {
    expect(rows.map((r) => [r.level, r.id])).toEqual([
      [65, 'other-highest-possible-requirement-for-the-elite-clue-scrolls'],
      [65, 'prayer-chivalry'],
      [99, 'other-jump-over-the-rockslide-to-reach-macs-island'],
      [99, 'other-skill-mastery'],
    ]);
    expect(rows[1]).toMatchObject({
      title: 'Chivalry',
      detail: 'Prayer 60 and completing the Knight Waves Training Grounds',
      wikiPage: 'Chivalry',
      members: true,
    });
    expect(
      validateMilestones({ skill: 'defence', syncedAt: '', sources: [], milestones: rows }),
    ).toEqual([]);
    expect(
      validateMilestones({ skill: 'defence', syncedAt: '', sources: [], milestones: [] }),
    ).toEqual(['no prayer lines found in the level-up table']);
  });

  const armour = (name: string, level: number, set: string | null): ArmourPiece => ({
    id: name.toLowerCase().replaceAll(' ', '-'),
    name,
    itemId: null,
    version: null,
    slot: 'body',
    classes: ['melee'],
    classSource: 'category',
    defenceLevel: level,
    levelSource: 'level-table',
    members: true,
    set,
    setWikiPage: set,
    requirements: '',
    stab: 0,
    slash: 0,
    crush: 0,
    ranged: 0,
    magic: 0,
    prayer: 0,
  });
  const quest = (name: string, level: number, ironmanOnly = false) => ({
    name,
    wikiPage: name,
    difficulty: null,
    length: null,
    members: true,
    questPoints: 1,
    skillReqs: [{ skill: 'defence' as const, level, boostable: false, ironmanOnly }],
    questReqs: [],
    xpRewards: [],
  });
  const PIECES = [
    armour('Bronze platebody', 1, 'Bronze armour'),
    armour('Lunar helm', 40, 'Lunar equipment'),
    armour('Rune full helm', 40, 'Rune armour'),
    armour('Rune platebody', 40, 'Rune armour'),
    armour('Maple shield', 40, null),
  ];
  const QUESTS = [
    quest('Lunar Diplomacy', 40),
    quest("King's Ransom", 65),
    quest('Iron only', 50, true),
  ];
  const DIARIES = [
    {
      area: 'Desert',
      tier: 'Hard' as const,
      wikiPage: 'Desert Diary',
      skillReqs: [{ skill: 'defence' as const, level: 40 }],
      questReqs: [],
    },
    {
      area: 'Desert',
      tier: 'Elite' as const,
      wikiPage: 'Desert Diary',
      skillReqs: [{ skill: 'defence' as const, level: 40 }],
      questReqs: [],
    },
  ];

  it('summarises long lists', () => {
    expect(summarise(['a', 'b', 'c'])).toBe('a, b, c');
    expect(summarise(['a', 'b', 'c', 'd', 'e'])).toBe('a, b, c and 2 more');
  });

  it('merges armour tiers, quests, diaries and table rows by level', () => {
    const out = defenceMilestones(PIECES, rows, QUESTS, DIARIES);
    expect(out.map((m) => [m.level, m.kind, m.title])).toEqual([
      [40, 'ARMOUR', 'Rune armour, Lunar equipment, Maple shield'],
      [40, 'QUEST', 'Lunar Diplomacy'],
      [40, 'DIARY', 'Desert Hard, Desert Elite'],
      [65, 'PRAYER', 'Chivalry'],
      [65, 'QUEST', "King's Ransom"],
      [65, 'OTHER', 'Highest possible requirement for the elite clue scrolls'],
      [99, 'OTHER', "Jump-over the Rockslide to reach Mac's island"],
      [99, 'OTHER', 'Skill mastery'],
    ]);
    expect(out[0]).toMatchObject({ id: 'armour-40', detail: '4 pieces', tab: 'armour', url: null });
    expect(out[1]).toMatchObject({
      id: 'quests-40',
      tab: 'quests',
      url: 'https://oldschool.runescape.wiki/w/Lunar_Diplomacy',
    });
    // Two diary tiers share the row, so it links to the tab only.
    expect(out[2]).toMatchObject({ id: 'diaries-40', tab: 'quests', url: null });
    expect(out[3]).toMatchObject({
      id: 'prayer-chivalry',
      tab: null,
      url: 'https://oldschool.runescape.wiki/w/Chivalry',
    });
  });

  it('answers with empty lists before the sync has run', async () => {
    const hub = await defenceHub(emptyLoaders());
    expect(hub).toEqual({ armour: { syncedAt: null, sources: [], pieces: [] }, milestones: [] });
  });

  it('maps snapshot rows to the schema shape', async () => {
    const hub = await defenceHub(
      emptyLoaders({
        loadDefenceArmour: () => ({
          skill: 'defence',
          syncedAt: '2026-12-15T00:00:00.000Z',
          sources: [{ label: 'x', url: 'https://example.org/' }],
          pieces: [
            { ...armour("Verac's brassard", 70, 'Barrows equipment'), levelSource: 'item-page' },
          ],
        }),
      }),
    );
    expect(hub.armour.pieces[0]).toMatchObject({
      slot: 'BODY',
      classes: ['MELEE'],
      classFromBonuses: false,
      levelFromItemPage: true,
      wikiUrl: "https://oldschool.runescape.wiki/w/Verac's_brassard",
      setWikiUrl: 'https://oldschool.runescape.wiki/w/Barrows_equipment',
    });
    expect(hub.milestones).toHaveLength(1);
  });
});
