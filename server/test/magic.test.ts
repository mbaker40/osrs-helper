/**
 * Magic unique tabs: the pure parsers behind `pnpm sync:magic` and the hub model.
 * Fixtures are trimmed copies of real OSRS Wiki pages; no network.
 */
import { describe, expect, it } from 'vitest';
import {
  buildAlchemy,
  buildSpells,
  crossCheckBucket,
  crossCheckStars,
  parseCastsPerHour,
  parseMaxHit,
  parseNeeds,
  parseSpellList,
  parseSpellPage,
  parseSpellbookPage,
  validateSpells,
} from '../scripts/lib/magic.js';
import { buildItemIndex } from '../scripts/lib/normalize.js';
import { alchemyItems, magicHub } from '../src/skills/magic/index.js';
import { emptyLoaders } from './helpers.js';

const STAMP = {
  skill: 'magic' as const,
  syncedAt: '2026-12-15T00:00:00.000Z',
  sources: [],
};

const LIST_HEAD = `{|class="wikitable sortable" style="text-align:center;"
! class="unsortable" |Icon
! class="unsortable" |[[Mobile]] icon
!Spell Name
!Level
![[Runes]]
!Experience
!Type
|-`;

const HOME = (name: string) => `|[[File:${name}.png]]
|[[File:${name} icon (mobile).png]]
|[[${name}]]
|0
|None
|0
|Teleport
|-`;

const LIST = (bindLevel = 20) => `Intro.

==Standard spellbook==
${LIST_HEAD}
${HOME('Lumbridge Home Teleport')}
|[[File:Bind.png]]
|[[File:Bind icon (mobile).png]]
|[[Bind]]
|${bindLevel}
|{{RuneReq|Nature=2|Earth=3|Water=3}}
|30
|Combat
|-
|[[File:Saradomin Strike.png]]
|[[File:Saradomin Strike icon (mobile).png]]
|[[Saradomin Strike]]
|60
|{{RuneReq|Blood=2|Fire=2|Air=4}}+[[File:Saradomin staff.png|link=Saradomin staff]]
|35
|Combat
|}

==Ancient Magicks==
${LIST_HEAD}
${HOME('Edgeville Home Teleport')}
|}

==Lunar spellbook==
${LIST_HEAD}
|[[File:Plank Make.png]]
|[[File:Plank Make icon (mobile).png]]
|[[Plank Make]]
|86
|{{RuneReq|Astral=2|Nature=1|Earth=15}}
|90
|Utility
|}

==Arceuus spellbook==
${LIST_HEAD}
${HOME('Arceuus Home Teleport')}
|}
`;

const STANDARD = `{|class="wikitable sortable" style="text-align:center; width:850px;"
!colspan=2|Spell
!Level
!class="unsortable"|[[Runes]]
!XP
!Base [[Maximum magic hit|max hit]]<ref>Maximum hit may be increased.</ref>
![[Members]]
|-
|{{plinkt|Saradomin Strike}}
|60 (80)
|{{RuneReq|Blood=2|Fire=2|Air=4}} +[[File:Saradomin staff.png|link=Saradomin staff]]<ref>[[Saradomin Strike]] can be autocast with [[staff of light]].</ref> (+[[File:Charge.png|link=Standard_spellbook#Support_spells]])
|35
|20 (→30)
|{{members|yes}}
|}

==Discontinued spells==
Not read.`;

const LUNAR = (star = '*') => `{|class="wikitable sortable" style="text-align:center; width:800px;"
!class="unsortable"|Icon
! class="unsortable" |[[Mobile]]<br/>icon
!Spell
!Level
!class="unsortable"|[[Runes]]
!XP
!Type
|-
|[[File:Plank Make.png]]
|[[File:Plank Make icon (mobile).png]]
|[[Plank Make]]${star}
|86
|{{RuneReq|Astral=2|Nature=1|Earth=15}}
|90
| style="text-align: left;" | Turns one log into a plank.
|}`;

const BIND = `{{Infobox Spell
|name = Bind
|members = No
|level = 20
|spellbook = Normal
|type = Combat
|exp = 31
|damage = 0
|cost = {{RuneReq|Nature=2|Earth=3|Water=3}}
|speed = 5 ticks
}}`;
const SARADOMIN = `{{Infobox Spell
|name = Saradomin Strike
|members = Yes
|level = 60
|spellbook = Normal
|type = Combat
|exp = 35
|element = God
|damage = {{*}} 20 <br/>'''Charged & Saradomin cape worn:'''<br/> {{*}} 30
|cost = {{RuneReq|Air=4|Fire=2|Blood=2}}
|quest = [[Mage Arena]]
}}`;
const PLANK = `{{Infobox Spell
|name = Plank Make
|members = Yes
|level = 86
|spellbook = Lunar
|type = Utility
|exp = 90
|cost = {{RuneReq|Astral=2|Nature=1|Earth=15}}<sup></sup>{{plinkp|Coins|pic=Coins 25}}
|quest = [[Dream Mentor]]
}}`;
const homePage = (name: string, book: string) => `{{Infobox Spell
|name = ${name}
|members = No
|level = 0
|spellbook = ${book}
|type = Teleport
|exp = 0
|cost = None (see article)
}}`;

const ITEMS = buildItemIndex(
  ['Air', 'Water', 'Earth', 'Fire', 'Nature', 'Blood', 'Astral'].map((r, i) => ({
    id: 550 + i,
    name: `${r} rune`,
  })),
);

const sources = (list = LIST(), lunar = LUNAR()) => ({
  list: parseSpellList(list),
  books: new Map([
    ['Standard spellbook', parseSpellbookPage(STANDARD, 'Standard spellbook')],
    ['Lunar spellbook', parseSpellbookPage(lunar, 'Lunar spellbook')],
  ]),
  pages: new Map(
    Object.entries({
      'Lumbridge Home Teleport': homePage('Lumbridge Home Teleport', 'Normal'),
      'Edgeville Home Teleport': homePage('Edgeville Home Teleport', 'Ancient'),
      'Arceuus Home Teleport': homePage('Arceuus Home Teleport', 'Arceuus'),
      Bind: BIND,
      'Saradomin Strike': SARADOMIN,
      'Plank Make': PLANK,
    }).map(([title, text]) => [title, { title, text }]),
  ),
});

describe('spell cells', () => {
  it('reads runes in name order and the items beside them', () => {
    expect(parseNeeds('{{RuneReq|Nature=2|Earth=3}}', 'x').runes).toEqual([
      { item: 'Earth rune', quantity: 3 },
      { item: 'Nature rune', quantity: 2 },
    ]);
    expect(
      parseNeeds(
        '{{RuneReq|Cosmic=1|Air=2}}<sup>10</sup>[[File:Opal bolts 5.png|link=Opal bolts]]',
        'x',
      ).items,
    ).toEqual([{ item: 'Opal bolts', quantity: 10 }]);
  });

  it('reads "None" as no runes and fails on anything else it does not know', () => {
    expect(parseNeeds('None (see article)', 'x')).toEqual({ runes: [], items: [] });
    expect(() => parseNeeds('two airs', 'x')).toThrow('x: no runes');
    expect(() => parseNeeds('{{RuneReq|Plasma=1}}', 'x')).toThrow('"Plasma" is not a rune');
  });

  it('reads fixed, tiered, conditional and formula max hits', () => {
    expect(parseMaxHit('30', 'x')).toEqual({ maxHit: 30, maxHitTop: 30, maxHitNote: null });
    expect(parseMaxHit('2, 4, 6, or 8', 'x')).toMatchObject({ maxHit: 2, maxHitTop: 8 });
    expect(parseMaxHit('0', 'x').maxHit).toBeNull();
    expect(
      parseMaxHit(
        "{{*}} 10% of level + 10<br/>'''Slayer's staff (e) & on task:'''<br/> {{*}} 16.6% of level + 13",
        'x',
      ),
    ).toMatchObject({
      maxHit: null,
      maxHitNote: expect.stringContaining('10% of level + 10. Slayer'),
    });
    expect(() => parseMaxHit('lots', 'x')).toThrow('cannot read the max hit');
  });

  it("reads a spell's own page", () => {
    expect(parseSpellPage(SARADOMIN, 'Saradomin Strike')).toMatchObject({
      spellbook: 'standard',
      type: 'combat',
      level: 60,
      xp: 35,
      members: true,
      maxHit: 20,
      maxHitNote: 'Charged & Saradomin cape worn: 30',
      quests: ['Mage Arena I'],
    });
    expect(parseSpellPage(PLANK, 'Plank Make').quests).toEqual(['Lunar Diplomacy', 'Dream Mentor']);
    expect(() => parseSpellPage(BIND.replace('|exp = 31', ''), 'Bind')).toThrow('Bind: no');
    expect(() => parseSpellPage('text', 'Bind')).toThrow('no {{Infobox Spell}}');
  });
});

describe('buildSpells', () => {
  it('takes the figures from the spell page and keeps what other pages say', () => {
    const rows = buildSpells(sources(), ITEMS);
    expect(rows.map((r) => [r.id, r.level])).toEqual([
      ['lumbridge-home-teleport', 1],
      ['bind', 20],
      ['saradomin-strike', 60],
      ['edgeville-home-teleport', 1],
      ['plank-make', 86],
      ['arceuus-home-teleport', 1],
    ]);
    const bind = rows.find((r) => r.id === 'bind')!;
    expect(bind.xp).toBe(31);
    expect(bind.conflicts).toEqual([{ page: 'List of spells', field: 'xp', says: '30' }]);
    const strike = rows.find((r) => r.id === 'saradomin-strike')!;
    expect(strike.conflicts).toEqual([]);
    expect(strike.alsoNeeds).toEqual([{ item: 'Saradomin staff', quantity: null }]);
  });

  it('fails when two pages give different levels', () => {
    expect(() => buildSpells(sources(LIST(21)), ITEMS)).toThrow(
      'Bind: level 20, but 21 on List of spells',
    );
  });

  it('fails without a spellbook section', () => {
    expect(() => parseSpellList('==Standard spellbook==\nnothing')).toThrow('no spell tables');
    expect(() => parseSpellList('nothing')).toThrow('no "Standard spellbook" section');
  });

  it('compares Dream Mentor with the stars on the Lunar page', () => {
    const rows = buildSpells(sources(), ITEMS);
    expect(crossCheckStars(rows, parseSpellbookPage(LUNAR(), 'L'))).toEqual([]);
    expect(crossCheckStars(rows, parseSpellbookPage(LUNAR(''), 'L'))).toEqual([
      'Plank Make: its page and the Lunar spellbook disagree on Dream Mentor',
    ]);
  });

  it('compares every row with the bucket and names what was left out', () => {
    const bind = buildSpells(sources(), ITEMS).filter((r) => r.id === 'bind');
    const row = {
      page_name: 'Bind',
      uses_material: ['Earth rune', 'Water rune', 'Nature rune'],
      json: '{"slayerlevel":"","exp":"31","level":"20","type":"Combat","spellbook":"Normal"}',
    };
    const leagues = { page_name: 'Alchemic Divergence', json: '{}' };
    expect(crossCheckBucket(bind, [row, leagues])).toEqual({
      errors: [],
      leftOut: ['Alchemic Divergence'],
    });
    expect(crossCheckBucket(bind, []).errors).toHaveLength(1);
    expect(crossCheckBucket(bind, [{ ...row, uses_material: ['Air rune'] }]).errors).toEqual([
      'Bind: the bucket says Air rune',
    ]);
  });

  it('validates counts, GE ids and quest names', () => {
    const spells = buildSpells(sources(), buildItemIndex([]));
    const errors = validateSpells({ ...STAMP, spells }, new Set(['Lunar Diplomacy']));
    expect(errors[0]).toContain('only 6 spells');
    expect(errors).toContain('spell bind: no GE id for Earth rune');
    expect(errors).toContain('spell saradomin-strike: unknown quest "Mage Arena I"');
  });
});

describe('high alchemy', () => {
  it('reads the casts per hour, or fails', () => {
    expect(
      parseCastsPerHour(
        'As High Level Alchemy can recast every 5 ticks (3.0 seconds), it is possible to alch around 1,200 items per hour',
      ),
    ).toBe(1200);
    expect(() => parseCastsPerHour('nothing')).toThrow('no sentence');
  });

  it('fails when the list has no such spell', () => {
    expect(() => buildAlchemy([], 1200)).toThrow('no High Level Alchemy');
  });

  it('keeps unpriced items and drops the ones worth nothing', () => {
    const item = { id: 1, name: 'A', members: true, limit: 70, highAlch: 100, icon: null };
    const rest = { high: null, highTime: null, volume: null };
    const market = [
      { item, ...rest },
      { item: { ...item, id: 2, highAlch: 0 }, ...rest },
      { item: { ...item, id: 3, highAlch: null }, ...rest },
    ] as unknown as Parameters<typeof alchemyItems>[0];
    expect(alchemyItems(market)?.map((i) => [i.itemId, i.buyPrice])).toEqual([[1, null]]);
    expect(alchemyItems(null)).toBeNull();
  });
});

describe('magicHub', () => {
  it('gives empty tabs before the first sync', async () => {
    expect(await magicHub(emptyLoaders())).toEqual({
      spells: { syncedAt: null, sources: [], spells: [] },
      alchemy: {
        syncedAt: null,
        sources: [],
        level: null,
        xp: null,
        castsPerHour: null,
        wikiUrl: null,
        runes: [],
      },
    });
  });
});
