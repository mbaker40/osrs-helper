/**
 * The shared Gear tab: the pure rules behind `pnpm sync:gear`. Bonuses, infobox rows and wikitext
 * are trimmed copies of real OSRS Wiki responses; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildCandidates,
  buildRequirements,
  excludedReason,
  foldVariants,
  gearTier,
  gearVersion,
  parseGearBonusRow,
  parseGearItemRow,
  parseRequirementText,
  pickDepth,
  requirementsFor,
  validateGear,
  type GearBonusRow,
  type GearCandidate,
  type GearItemRow,
} from '../scripts/lib/gear.js';
import { gearFor } from '../src/hub/gear.js';
import type { GearRequirements } from '../src/snapshots/types.js';
import { emptyLoaders } from './helpers.js';

const QUESTS = new Set([
  'Dragon Slayer I',
  'Dragon Slayer II',
  'The Slug Menace',
  'The Fremennik Isles',
  'Mage Arena I',
  'Monkey Madness I',
]);

type Extra = Record<string, unknown>;
const bonus = (page: string, slot: string, extra: Extra = {}, version?: string) =>
  parseGearBonusRow({
    page_name: page,
    page_name_sub: version ? `${page}#${version}` : page,
    equipment_slot: slot,
    ...extra,
  })!;
const item = (page: string, id: number, extra: Extra = {}, version?: string) =>
  parseGearItemRow({
    page_name: page,
    page_name_sub: version ? `${page}#${version}` : page,
    item_name: page,
    item_id: [String(id)],
    // The bucket API sends true as "" and leaves false out.
    is_members_only: '',
    default_version: '',
    ...extra,
  })!;
const byPage = <T extends { page: string }>(rows: T[]) => {
  const out = new Map<string, T[]>();
  for (const r of rows) out.set(r.page, [...(out.get(r.page) ?? []), r]);
  return out;
};

describe('obtainable items', () => {
  const categories = new Map([
    ['Discontinued content', new Set(['Dragon chainbody (beta)'])],
    ['Last Man Standing in-game items', new Set(['Abyssal whip (Last Man Standing)'])],
    ['Event rewards', new Set(['Giant bronze dagger'])],
    ['The Gauntlet', new Set(['Crystal bow (basic)', 'Corrupted bow (basic)', 'Blade of saeldor'])],
    ["Emir's Arena", new Set(['Calamity chest', 'Centurion cuirass', 'Rune defender (or)'])],
    ['Barbarian Assault', new Set(['Bullet arrow', 'Fighter torso'])],
    ['Arrows', new Set(['Bullet arrow', 'Rune arrow'])],
  ]);
  const why = (page: string) => excludedReason(page, categories);

  it.each([
    ['Dragon chainbody (beta)', 'Discontinued content'],
    ['Abyssal whip (Last Man Standing)', 'Last Man Standing in-game items'],
    ['Giant bronze dagger', 'Event rewards'],
    ['Voidwaker (Deadman)', 'name ends in (deadman)'],
    ['Barrelchest anchor (bh)', 'name ends in (bh)'],
    ['Crystal bow (basic)', 'The Gauntlet'],
    ['Corrupted bow (basic)', 'The Gauntlet'],
    ['Centurion cuirass', "Emir's Arena"],
    ['Bullet arrow', 'Barbarian Assault arrows'],
    ['Dawnbringer', 'exists only inside one fight'],
    ['Lunar staff - pt1', 'unfinished item'],
  ])('leaves out %s', (page, reason) => expect(why(page)).toBe(reason));

  it.each([
    'Abyssal whip',
    'Blade of saeldor',
    'Rune defender (or)',
    'Fighter torso',
    'Rune arrow',
    'Lunar staff',
  ])('keeps %s', (page) => expect(why(page)).toBeNull());
});

describe('gearVersion', () => {
  it('never picks a broken version, and names no version when the rest agree', () => {
    const axe = { slash_attack_bonus: 103, strength_bonus: 105, weapon_attack_speed: 7 };
    const rows = [
      bonus("Dharok's greataxe", '2h', {}, '(broken)'),
      bonus("Dharok's greataxe", '2h', axe, '25'),
      bonus("Dharok's greataxe", '2h', axe, 'Undamaged'),
    ];
    const infos = [
      item("Dharok's greataxe", 4718, {}, 'Undamaged'),
      item("Dharok's greataxe", 4889, { default_version: undefined }, '25'),
    ];
    expect(gearVersion(rows, infos)).toMatchObject({
      row: { version: 'Undamaged', speed: 7, strength: { melee: 105 } },
      version: null,
    });
  });

  it('takes the charged version and says which one it is', () => {
    const rows = [
      bonus('Scythe of vitur', '2h', { slash_attack_bonus: 75, strength_bonus: 45 }, 'Uncharged'),
      bonus('Scythe of vitur', '2h', { slash_attack_bonus: 125, strength_bonus: 75 }, 'Charged'),
      bonus('Scythe of vitur', '2h', { slash_attack_bonus: 999 }, 'Removed'),
    ];
    const infos = [
      item('Scythe of vitur', 22325, {}, 'Charged'),
      item('Scythe of vitur', 1, { removal_date: '1 January 2020' }, 'Removed'),
    ];
    expect(gearVersion(rows, infos)?.row.version).toBe('Charged');
  });

  it('keeps an uncharged version when the page has nothing else', () => {
    const rows = [bonus('Torag', 'body', { strength_bonus: 1 }, 'Uncharged')];
    expect(gearVersion(rows, [])?.row.version).toBe('Uncharged');
  });
});

describe('requirements', () => {
  it('reads skills, quests and combat level, with the line level for a bare skill', () => {
    expect(
      parseRequirementText('Attack 42, Strength, and Prayer 22', 42, QUESTS),
    ).toEqual<GearRequirements>({
      skills: [
        { skill: 'attack', level: 42 },
        { skill: 'strength', level: 42 },
        { skill: 'prayer', level: 22 },
      ],
      quests: [],
      other: [],
    });
    expect(parseRequirementText('Strength 20 and 40 combat', 10, QUESTS)).toMatchObject({
      skills: [{ skill: 'strength', level: 20 }],
      other: ['Combat level 40'],
    });
  });

  it('tells Dragon Slayer II from I and allows a missing "The"', () => {
    expect(parseRequirementText('Dragon Slayer II completed', 1, QUESTS).quests).toEqual([
      'Dragon Slayer II',
    ]);
    expect(parseRequirementText('Slug Menace completed', 1, QUESTS).quests).toEqual([
      'The Slug Menace',
    ]);
  });

  it('applies "for the ..." only to the pieces it names, and refuses to guess', () => {
    const barrows =
      "Ranged 70 for Karil the Tainted's equipment, or Magic 70 for Ahrim the Blighted's equipment";
    const need = (page: string, slot: string, text: string) =>
      requirementsFor(text, 70, { page, slot }, QUESTS);
    expect(need("Karil's leathertop", 'body', barrows).skills).toEqual([
      { skill: 'ranged', level: 70 },
    ]);
    expect(need("Ahrim's hood", 'head', barrows).skills).toEqual([{ skill: 'magic', level: 70 }]);
    expect(need("Dharok's helm", 'head', barrows).skills).toEqual([]);
    const rune = 'Dragon Slayer I completed for platebody';
    expect(need('Rune platebody', 'body', rune).quests).toEqual(['Dragon Slayer I']);
    expect(need('Rune full helm', 'head', rune).quests).toEqual([]);
    expect(() => need('X', 'head', 'Attack 70 for the widget')).toThrow('Cannot tell');
  });

  // Excerpts of the Attack, Defence and Magic level up tables and the pages they link.
  const ATTACK = `{{Level up table
|freeplay40 =
* Wield {{plink|Rune equipment#Weapons|pic=Rune shortsword|txt=rune melee weapons}}{{efn|Excluding warhammers|name=wh}}
|members70 =
* Wield {{plink|Abyssal whip}}
}}`;
  const DEFENCE = `{{Level up table
|freeplay40 =
* Wear {{plink|rune armour|pic=Rune platebody}} (with {{SCP|Quest}} [[Dragon Slayer I]] completed for [[Rune platebody|platebody]])
|members55 =
* Wear the {{plink|Helm of Neitiznot}} (with {{SCP|Quest}} [[The Fremennik Isles]] completed)
|members80 =
* Wear {{plink|Avernic treads}} and its [[Avernic treads (max)|maxed variants]] (with {{SCP|Strength|80}}, {{SCP|Ranged|80}}, and {{SCP|Magic|80}})
}}`;
  const MAGIC = `{{Level up table
|members60 =
* Wear {{plink|God capes|pic=Saradomin cape}} (with [[Mage Arena I]] completed)
}}`;
  const runePage = {
    title: 'Rune equipment',
    text: `==Weapons==
===One-handed melee weapons===
{{Infotable Bonuses|Rune scimitar|Rune warhammer|sort=str|nototals=yes}}
===Ranged weapons and ammo===
{{Infotable Bonuses|Rune knife#(unp)|sort=rstr|nototals=yes}}
==Armour==
{{Infotable Bonuses|Rune full helm|Rune platebody|Rune gloves|sort=dslash|nototals=yes}}`,
  };
  const pages = new Map([
    ['Rune equipment', runePage],
    ['Rune armour', runePage],
    ['Abyssal whip', { title: 'Abyssal whip', text: '' }],
    ['Helm of Neitiznot', { title: 'Helm of Neitiznot', text: '' }],
    ['Avernic treads', { title: 'Avernic treads', text: '' }],
    [
      'God capes',
      { title: 'God capes', text: 'the [[Saradomin cape]], [[Guthix cape]] and [[Zamorak cape]]' },
    ],
  ]);
  const god = { magic_attack_bonus: 10 };
  const bonuses = byPage([
    bonus('Rune scimitar', 'weapon', { slash_attack_bonus: 45 }),
    bonus('Rune warhammer', 'weapon', { crush_attack_bonus: 53 }),
    bonus('Rune knife', 'weapon', { range_attack_bonus: 25 }),
    bonus('Rune full helm', 'head'),
    bonus('Rune platebody', 'body'),
    bonus('Rune gloves', 'hands', { strength_bonus: 8 }),
    bonus('Abyssal whip', 'weapon', { slash_attack_bonus: 82 }),
    bonus('Helm of Neitiznot', 'head', { strength_bonus: 3 }),
    bonus('Avernic treads', 'feet', { strength_bonus: 4 }),
    bonus('Avernic treads (max)', 'feet', { strength_bonus: 6 }),
    bonus('Saradomin cape', 'cape', god),
    bonus('Guthix cape', 'cape', god),
    bonus('Zamorak cape', 'cape', god),
    bonus('Imbued Zamorak cape', 'cape', { magic_attack_bonus: 15 }),
  ]);
  const build = (excluded = new Set(['Rune gloves'])) =>
    buildRequirements(
      [
        { skill: 'attack', text: ATTACK },
        { skill: 'defence', text: DEFENCE },
        { skill: 'magic', text: MAGIC },
      ],
      pages,
      bonuses,
      QUESTS,
      excluded,
    );

  it('spreads a set line over the pieces it covers', () => {
    const { requirements, stats } = build();
    expect(requirements.get('Rune scimitar')?.skills).toEqual([{ skill: 'attack', level: 40 }]);
    // The table's footnote leaves warhammers out, and knives are not melee weapons.
    expect(requirements.has('Rune warhammer')).toBe(false);
    expect(requirements.has('Rune knife')).toBe(false);
    expect(requirements.get('Rune platebody')).toMatchObject({
      skills: [{ skill: 'defence', level: 40 }],
      quests: ['Dragon Slayer I'],
    });
    expect(requirements.get('Rune full helm')?.quests).toEqual([]);
    // Gated by a quest, not by the metal's level.
    expect(requirements.has('Rune gloves')).toBe(false);
    expect(stats.withoutPieces).toEqual([]);
    expect(stats.conflicts).toEqual([]);
  });

  it('covers variants linked on the same line and capes without a template', () => {
    const { requirements } = build();
    expect(requirements.get('Avernic treads (max)')).toEqual(requirements.get('Avernic treads'));
    expect(requirements.get('Avernic treads')?.skills).toHaveLength(4);
    for (const cape of ['Saradomin cape', 'Guthix cape', 'Zamorak cape'])
      expect(requirements.get(cape)).toMatchObject({
        skills: [{ skill: 'magic', level: 60 }],
        quests: ['Mage Arena I'],
      });
    expect(requirements.has('Imbued Zamorak cape')).toBe(false);
  });
});

describe('candidates', () => {
  const whip = { slash_attack_bonus: 82, strength_bonus: 82, weapon_attack_speed: 4 };
  const bonuses = byPage<GearBonusRow>([
    bonus('Abyssal whip', 'weapon', whip),
    bonus('Volcanic abyssal whip', 'weapon', whip),
    bonus('Wooden shield', 'shield', { stab_defence_bonus: 4 }),
    bonus('No infobox', 'head', { strength_bonus: 1 }),
    bonus('Old hat', 'head', { strength_bonus: 1 }),
  ]);
  const items = byPage<GearItemRow>([
    item('Abyssal whip', 4151),
    item('Volcanic abyssal whip', 12773),
    item('Wooden shield', 1171),
    item('Old hat', 5, { removal_date: '1 January 2010' }),
  ]);
  const requirements = new Map([
    ['Abyssal whip', { skills: [{ skill: 'attack' as const, level: 70 }], quests: [], other: [] }],
  ]);
  const built = buildCandidates(
    bonuses,
    items,
    new Map(),
    requirements,
    new Map([[4151, 'Abyssal whip']]),
  );

  it('keeps items with a useful bonus and takes ids only from the GE mapping', () => {
    expect(built.candidates.map((c) => [c.name, c.itemId, c.members, c.speed])).toEqual([
      ['Abyssal whip', 4151, true, 4],
      ['Volcanic abyssal whip', null, true, 4],
    ]);
    expect(built.noItemRow).toEqual(['No infobox']);
    expect([...built.excluded]).toEqual([['every version has a removal date', 1]]);
  });

  it('lists a recolour under the item it copies', () => {
    expect(foldVariants(built.candidates)).toMatchObject([
      { name: 'Abyssal whip', variants: ['Volcanic abyssal whip'] },
    ]);
  });

  it('does not fold items whose names are unrelated or whose requirements differ', () => {
    const base = built.candidates[0]!;
    const other: GearCandidate = { ...base, name: 'Abyssal tentacle' };
    const harder: GearCandidate = {
      ...base,
      name: 'Abyssal whip (x)',
      requirements: { skills: [{ skill: 'attack', level: 80 }], quests: [], other: [] },
    };
    expect(foldVariants([base, other, harder])).toHaveLength(3);
  });
});

describe('pickDepth', () => {
  const make = (
    name: string,
    strength: number,
    level: number | null,
    over: Partial<GearCandidate> = {},
  ) => ({
    name,
    wikiPage: name,
    version: null,
    slot: 'body' as const,
    members: true,
    stab: 0,
    slash: 0,
    crush: 0,
    ranged: 0,
    magic: 0,
    strength,
    rangedStrength: 0,
    magicDamage: 0,
    speed: null,
    requirements:
      level == null
        ? null
        : { skills: [{ skill: 'defence' as const, level }], quests: [], other: [] },
    itemId: 1,
    itemName: name,
    variants: [],
    ...over,
  });

  it('keeps the best few of every tier, so a low level still has something to wear', () => {
    const kept = pickDepth(
      [
        make('A', 1, 40),
        make('B', 2, 40),
        make('C', 3, 40),
        make('D', 4, 70),
        make('E', 1, null),
        make('F', 2, null),
      ],
      2,
      1,
    );
    expect(kept.map((i) => i.name)).toEqual(['F', 'B', 'C', 'D']);
    expect(kept.every((i) => i.skills.join() === 'strength')).toBe(true);
  });

  it('prefers an item sold on the GE in a tie', () => {
    const kept = pickDepth([make('A', 2, 1, { itemId: null }), make('B', 2, 1)], 1);
    expect(kept.map((i) => i.name)).toEqual(['B']);
  });

  it('does not call a dagger with +1 Magic attack a Magic weapon', () => {
    const kept = pickDepth([
      make('Dagger', 10, 1, { slot: 'weapon', magic: 1 }),
      make('Staff', 3, 1, { slot: 'weapon', magic: 10 }),
    ]);
    expect(kept.map((i) => [i.name, i.skills])).toEqual([
      ['Dagger', ['strength']],
      ['Staff', ['strength', 'magic']],
    ]);
  });

  it('puts an item in the tier of its highest skill; unknown is a tier of its own', () => {
    expect(gearTier(make('A', 1, 70))).toBe(70);
    expect(gearTier(make('A', 1, null))).toBe(0);
    expect(gearTier({ requirements: { skills: [], quests: [], other: [] } })).toBe(1);
  });
});

describe('validateGear and gearFor', () => {
  const row = {
    id: 'x',
    name: 'X',
    wikiPage: 'Helm of X',
    version: null,
    slot: 'head' as const,
    skills: ['strength' as const],
    members: true,
    stab: 0,
    slash: 0,
    crush: 0,
    ranged: 0,
    magic: 0,
    strength: 3,
    rangedStrength: 0,
    magicDamage: 0,
    speed: null,
    requirements: {
      skills: [{ skill: 'defence' as const, level: 120 }],
      quests: ['No such quest'],
      other: [],
    },
    itemId: null,
    itemName: null,
    variants: [],
  };
  const snapshot = {
    syncedAt: '2026-12-15T00:00:00.000Z',
    sources: [],
    perTier: 3,
    perUnknownTier: 8,
    items: [row, row],
  };

  it('reports thin data, duplicates, impossible levels and unknown quests', () => {
    const errors = validateGear(snapshot, QUESTS).join('\n');
    for (const part of [
      'only 2 items',
      'duplicate id x',
      'defence 120',
      'no quest "No such quest"',
    ])
      expect(errors).toContain(part);
  });

  it('gives each skill its own items, and an empty tab without a snapshot', async () => {
    const loaders = emptyLoaders({ loadGear: () => snapshot });
    expect((await gearFor('strength', loaders)).items).toHaveLength(2);
    expect((await gearFor('strength', loaders)).items[0]).toMatchObject({
      wikiUrl: 'https://oldschool.runescape.wiki/w/Helm_of_X',
    });
    expect((await gearFor('magic', loaders)).items).toEqual([]);
    expect(await gearFor('ranged', emptyLoaders())).toMatchObject({ syncedAt: null, items: [] });
    await expect(gearFor('nonsense', loaders)).rejects.toThrow('not an OSRS skill');
  });
});
